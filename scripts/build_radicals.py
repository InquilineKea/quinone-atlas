"""Open-shell DFT for the semiquinone radical anions.

UKS PBE0/def2-SVPD with density fitting, gas phase, charge -1, doublet. For each radical:
geometry optimization (geomeTRIC), wavefunction stability check, analytic Hessian, harmonic
modes with rigid-body motions projected out, and Mulliken spin populations.

These are computed gas-phase estimates for an isolated anion. They are not measured spectra,
not solution structures, and Mulliken spin populations are basis-set dependent.
A radical is written only if every acceptance check passes; otherwise the failure is recorded.
"""
from pathlib import Path
import json, sys, time
import numpy as np
from pyscf import gto, dft, lib
from pyscf.geomopt.geometric_solver import optimize
from pyscf.hessian import thermo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/radicals"
METHOD = "UKS PBE0/def2-SVPD, density fitting, gas phase"
S2_IDEAL, S2_TOL = 0.75, 0.05
GPU = "--gpu" in sys.argv  # same method through gpu4pyscf; results must match the CPU reference
if GPU:
    from gpu4pyscf import dft as gdft


def aligned_rmsd(a, b):
    """RMSD after removing rigid translation and rotation (Kabsch)."""
    a, b = np.asarray(a) - np.mean(a, 0), np.asarray(b) - np.mean(b, 0)
    u, _, vt = np.linalg.svd(a.T @ b)
    d = np.sign(np.linalg.det(u @ vt))
    rot = u @ np.diag([1, 1, d]) @ vt
    return float(np.sqrt(((a @ rot - b) ** 2).sum(1).mean()))


def build(mol):
    mf = (gdft if GPU else dft).UKS(mol).density_fit()
    mf.xc = "PBE0"
    mf.grids.level = 3
    mf.conv_tol = 1e-9
    mf.max_cycle = 150
    return mf


def run(rec):
    mol = gto.M(atom=[(a["element"], a["pos"]) for a in rec["atoms"]], basis="def2-svpd",
                charge=rec["formalCharge"], spin=rec["radicalElectrons"], verbose=0)
    start = np.array([a["pos"] for a in rec["atoms"]])
    report = attempt(rec, mol, start)
    # A saddle point is not a minimum: step off along the imaginary mode and optimize again, once.
    if report.get("imaginaryModes") == 1 and "saddleMode" in report:
        xyz = np.array(report.pop("saddleXyz")) + 0.15 * np.array(report.pop("saddleMode"))
        mol = mol.set_geom_(xyz, unit="Angstrom", inplace=False)
        report = attempt(rec, mol, start)
        report["restartedFromSaddle"] = True
    report.pop("saddleXyz", None), report.pop("saddleMode", None)
    return report


def attempt(rec, mol, start):
    mf = build(mol)
    mf.kernel()
    mol = optimize(mf, maxsteps=200)
    mf = build(mol)
    mf.kernel()
    report = {"id": rec["id"], "method": METHOD, "charge": mol.charge, "multiplicity": mol.spin + 1,
              "scfConverged": bool(mf.converged), "energyHartree": float(mf.e_tot)}
    # Follow an internal instability once, then require stability.
    cpu = mf.to_cpu() if GPU else mf  # stability analysis runs on the CPU object
    mo, _, stable, _ = cpu.stability(return_status=True)
    if not stable:
        mf.kernel(cpu.make_rdm1(mo, cpu.mo_occ))
        cpu = mf.to_cpu() if GPU else mf
        _, _, stable, _ = cpu.stability(return_status=True)
        report["energyHartree"] = float(mf.e_tot)
    report["wavefunctionStable"] = bool(stable)
    report["spinSquare"] = float(mf.spin_square()[0])
    hess = mf.Hessian().kernel()
    if GPU:
        hess, mf = np.asarray(hess.get() if hasattr(hess, "get") else hess), cpu
    info = thermo.harmonic_analysis(mol, hess, exclude_trans=True, exclude_rot=True, imaginary_freq=True)
    freqs = [complex(f) for f in info["freq_wavenumber"]]
    report["imaginaryModes"] = sum(1 for f in freqs if abs(f.imag) > 1e-6)
    report["expected"] = 3 * mol.natm - 6
    xyz = mol.atom_coords(unit="Angstrom")
    dm = mf.make_rdm1()
    s = mf.get_ovlp()
    spin_ao = np.einsum("ij,ji->i", dm[0] - dm[1], s)
    spin = [float(spin_ao[p0:p1].sum()) for _, _, p0, p1 in mol.aoslice_by_atom()]
    report["spinPopulationSum"] = float(sum(spin))
    ok = (report["scfConverged"] and report["wavefunctionStable"] and report["imaginaryModes"] == 0
          and len(freqs) == report["expected"] and abs(report["spinSquare"] - S2_IDEAL) < S2_TOL)
    report["accepted"] = bool(ok)
    imag = [i for i, f in enumerate(freqs) if abs(f.imag) > 1e-6]
    if len(imag) == 1:
        report["imaginaryCm"] = round(abs(freqs[imag[0]].imag), 1)
        v = np.array(info["norm_mode"][imag[0]])
        report["saddleMode"] = (v / np.linalg.norm(v, axis=1).max()).tolist()
        report["saddleXyz"] = mol.atom_coords(unit="Angstrom").tolist()
    report["shiftFromParentRmsd"] = aligned_rmsd(xyz, start)
    if ok:
        modes = []
        for f, v in zip(freqs, info["norm_mode"]):
            d = np.array(v)
            d = d / np.linalg.norm(d, axis=1).max()
            modes.append({"cm": round(f.real, 1), "d": [round(float(z), 3) for z in d.ravel()]})
        modes.sort(key=lambda m: m["cm"])
        report["positions"] = [[round(float(z), 5) for z in p] for p in xyz]
        report["spinPopulation"] = [round(z, 4) for z in spin]
        report["modes"] = modes
    return report


def main():
    data = json.loads((ROOT / "src/data/molecules.json").read_text())
    OUT.mkdir(exist_ok=True)
    if "--realign" in sys.argv:  # recompute the shift readout of stored results without rerunning DFT
        for rec in data:
            f = OUT / f"{rec['id']}.json"
            if f.exists() and "positions" in (r := json.loads(f.read_text())):
                r["shiftFromParentRmsd"] = aligned_rmsd(r["positions"], [a["pos"] for a in rec["atoms"]])
                f.write_text(json.dumps(r, separators=(",", ":")))
                print(rec["id"], round(r["shiftFromParentRmsd"], 3))
        return
    only = set(a for a in sys.argv[1:] if not a.startswith("--"))
    lib.num_threads(8)
    for rec in data:
        if not rec.get("radicalElectrons") or (only and rec["id"] not in only):
            continue
        t = time.time()
        try:
            report = run(rec)
        except Exception as e:  # recorded, never silently dropped
            report = {"id": rec["id"], "method": METHOD, "accepted": False, "error": repr(e)}
        report["hardware"] = "GPU (gpu4pyscf)" if GPU else "CPU"
        report["seconds"] = round(time.time() - t, 1)
        (OUT / f"{rec['id']}.json").write_text(json.dumps(report, separators=(",", ":")))
        print({k: v for k, v in report.items() if k not in ("modes", "positions", "spinPopulation")}, flush=True)


if __name__ == "__main__":
    main()
