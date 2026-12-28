"""Harmonic normal modes from a numerical MMFF94s Hessian of each shipped conformer.

These are classical force-field estimates for an isolated molecule, not measured
IR/Raman bands and not quantum-chemical frequencies.
"""
from pathlib import Path
import json, sys
import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem

ROOT = Path(__file__).resolve().parents[1]
CM = 108.5913  # sqrt(kcal mol^-1 A^-2 amu^-1) -> cm^-1
H = 5e-3
NOISE = 20  # cm^-1; curvature below this is not resolved by the finite differences


def modes_at(mol, ff, start):
    for _ in range(40):
        if ff.Minimize(maxIts=5000, forceTol=1e-7, energyTol=1e-10) == 0:
            break
    x0 = np.array(ff.Positions())
    n = len(x0)
    # RDKit rescales large MMFF gradients, so the Hessian uses energy differences only.
    energy = lambda x: ff.CalcEnergy(x.tolist())
    grad = lambda x: np.array([(energy(x + d) - energy(x - d)) / (2 * H) for d in np.eye(n) * H])
    hess = np.zeros((n, n))
    e0 = energy(x0)
    eye = np.eye(n) * H
    for i in range(n):
        hess[i, i] = (energy(x0 + eye[i]) - 2 * e0 + energy(x0 - eye[i])) / H**2
        for j in range(i):
            hess[i, j] = hess[j, i] = (
                energy(x0 + eye[i] + eye[j]) - energy(x0 + eye[i] - eye[j])
                - energy(x0 - eye[i] + eye[j]) + energy(x0 - eye[i] - eye[j])) / (4 * H**2)
    hess = (hess + hess.T) / 2
    mass = np.repeat([a.GetMass() for a in mol.GetAtoms()], 3)
    w = hess / np.sqrt(np.outer(mass, mass))
    # Remove the six rigid-body motions before diagonalizing.
    xyz = x0.reshape(-1, 3)
    m = mass[::3]
    c = xyz - (m[:, None] * xyz).sum(0) / m.sum()
    rigid = []
    for k in range(3):
        t = np.zeros((len(m), 3)); t[:, k] = 1
        r = np.cross(np.eye(3)[k], c)
        rigid += [(t * np.sqrt(m)[:, None]).ravel(), (r * np.sqrt(m)[:, None]).ravel()]
    q, _ = np.linalg.qr(np.array(rigid).T)
    full, _ = np.linalg.qr(np.hstack([q, np.eye(n)]))
    basis = full[:, 6:]
    val, vec = np.linalg.eigh(basis.T @ w @ basis)
    cart = (basis @ vec) / np.sqrt(mass)[:, None]
    out = []
    for lam, v in zip(val, cart.T):
        d = v.reshape(-1, 3)
        d = d / np.linalg.norm(d, axis=1).max()
        out.append({"cm": round(float(np.sign(lam) * np.sqrt(abs(lam)) * CM), 1),
                    "d": [round(float(z), 3) for z in d.ravel()]})
    rms_grad = float(np.sqrt((grad(x0) ** 2).mean()))
    shift = float(np.sqrt(((x0 - start) ** 2).reshape(-1, 3).sum(1).mean()))
    return out, rms_grad, shift, x0, cart[:, 0]


def modes(mol):
    props = AllChem.MMFFGetMoleculeProperties(mol, mmffVariant="MMFF94s")
    ff = AllChem.MMFFGetMoleculeForceField(mol, props)
    start = np.array(ff.Positions())
    for _ in range(6):
        out, g, shift, x0, soft = modes_at(mol, ff, start)
        if out[0]["cm"] > -NOISE:
            break
        # A negative curvature means a saddle point: step off it and minimize again.
        step = x0 + 0.1 * soft / np.abs(soft).max()
        conf = mol.GetConformer()
        for i, p in enumerate(step.reshape(-1, 3)):
            conf.SetAtomPosition(i, p.tolist())
        ff = AllChem.MMFFGetMoleculeForceField(mol, props)
    return out, g, shift


def main():
    data = json.loads((ROOT / "src/data/molecules.json").read_text())
    outdir = ROOT / "public/modes"
    outdir.mkdir(exist_ok=True)
    only = set(sys.argv[1:])
    for mrec in data:
        if only and mrec["id"] not in only:
            continue
        id = mrec["id"]
        mol = Chem.MolFromMolFile(str(ROOT / "public/structures" / f"{id}.sdf"), removeHs=False)
        assert mol.GetNumAtoms() == len(mrec["atoms"]), id
        if mrec.get("normalModesAvailable") is False:
            assert sum(a.GetNumRadicalElectrons() for a in mol.GetAtoms()) > 0, id
            print(f"{id}: skipped (open-shell radical)", flush=True)
            continue
        ms, g, shift = modes(mol)
        total = len(ms)
        assert total == 3 * mol.GetNumAtoms() - 6, id
        lowest = ms[0]["cm"]
        assert lowest > -NOISE, (id, lowest)
        unresolved = sum(1 for x in ms if x["cm"] <= 0)
        assert unresolved <= max(2, total // 100), (id, unresolved)
        ms = ms[unresolved:]
        (outdir / f"{id}.json").write_text(json.dumps(
            {"id": id, "method": "MMFF94s finite-difference Hessian", "rmsGradient": g,
             "reminimizationRmsd": round(shift, 4), "expected": total,
             "unresolved": unresolved, "modes": ms}, separators=(",", ":")))
        print(f"{id}: {len(ms)} modes ({unresolved} unresolved), {ms[0]['cm']} to {ms[-1]['cm']} cm^-1, rms grad {g:.1e}, shift {shift:.3f} A", flush=True)


if __name__ == "__main__":
    main()
