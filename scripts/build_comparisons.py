"""Atom maps and rigid alignments for the linked comparison view.

For each curated pair: maximum common substructure on heavy atoms (element-exact,
bond order ignored so a catechol maps onto its quinone), then a rigid fit of B onto A
over the mapped atoms. Output: src/data/comparisons.json.
The fit is a visual aid over the shared scaffold, not a docking pose or a claim
that the two molecules adopt related conformations.
"""
from pathlib import Path
import json
import numpy as np
from rdkit import Chem
from rdkit.Chem import rdFMCS
from rdkit.Geometry import Point3D

ROOT = Path(__file__).resolve().parents[1]
mols = {m["id"]: m for m in json.loads((ROOT / "src/data/molecules.json").read_text())}

PAIRS = [
    ("dopamine", "dopal"), ("dopal", "dopac"), ("dopal", "dopet"), ("dopamine", "daq"), ("dopamine", "3mt"),
    ("dopal", "dopal-q"), ("dopal", "dopal-h"), ("dopac", "dopacq"), ("leuco", "amino"), ("dhi", "iq"),
    ("ldopa", "dopamine"), ("hydroquinone", "bq14"), ("catechol", "bq12"), ("bq14", "duro"),
    ("bq14", "bq-sq"), ("bq12", "bq12-sq"), ("duro", "duro-sq"), ("menadione", "mena-sq"),
    ("daq", "da-sq"), ("dopacq", "dopac-sq"), ("dopal-q", "dopal-sq"), ("amino", "amino-sq"),
    ("2oh-e1", "e1q23"), ("4oh-e1", "e1q34"), ("2oh-e2", "e2q23"), ("4oh-e2", "e2q34"), ("cgen", "cgenq"),
]


def positions(rec):
    q = ROOT / f"public/radicals/{rec['id']}.json"
    if q.exists():
        data = json.loads(q.read_text())
        if data.get("accepted"):
            return np.array(data["positions"])
    return np.array([a["pos"] for a in rec["atoms"]])


def graph(rec):
    rw = Chem.RWMol()
    for a in rec["atoms"]:
        rw.AddAtom(Chem.Atom(a["element"]))
    for b in rec["bonds"]:
        rw.AddBond(b["a"], b["b"], Chem.BondType.SINGLE)
    m = rw.GetMol()
    Chem.FastFindRings(m)
    return m


def kabsch(P, Q):
    """Rotation R and translation t minimizing |R·Q + t − P|."""
    pc, qc = P.mean(0), Q.mean(0)
    H = (Q - qc).T @ (P - pc)
    U, _, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U.T))
    R = Vt.T @ np.diag([1, 1, d]) @ U.T
    return R, pc - R @ qc


out = []
for a, b in PAIRS:
    A, B = mols[a], mols[b]
    ga, gb = graph(A), graph(B)
    res = rdFMCS.FindMCS([ga, gb], atomCompare=rdFMCS.AtomCompare.CompareElements, bondCompare=rdFMCS.BondCompare.CompareAny,
                         ringMatchesRingOnly=True, completeRingsOnly=True, timeout=20)
    core = Chem.MolFromSmarts(res.smartsString)
    Chem.FastFindRings(core)
    ma, mb = ga.GetSubstructMatch(core), gb.GetSubstructMatch(core)
    pairs = [(i, j) for i, j in zip(ma, mb) if A["atoms"][i]["element"] != "H"]
    PA, PB = positions(A), positions(B)
    # Try every symmetry-equivalent match of B and keep the best fit.
    best = None
    for alt in gb.GetSubstructMatches(core, uniquify=False, maxMatches=2000):
        pr = [(i, j) for i, j in zip(ma, alt) if A["atoms"][i]["element"] != "H"]
        ia, ib = [p[0] for p in pr], [p[1] for p in pr]
        R, t = kabsch(PA[ia], PB[ib])
        fit = (R @ PB[ib].T).T + t
        rmsd = float(np.sqrt(((fit - PA[ia]) ** 2).sum(1).mean()))
        if best is None or rmsd < best[0]:
            best = (rmsd, pr, R, t)
    rmsd, pairs, R, t = best
    mapped_a, mapped_b = {i for i, _ in pairs}, {j for _, j in pairs}
    heavy_a = [i for i, x in enumerate(A["atoms"]) if x["element"] != "H"]
    heavy_b = [i for i, x in enumerate(B["atoms"]) if x["element"] != "H"]
    # Mapped atoms whose attached atoms, formal charge or radical count differ: where the chemistry changed.
    def env(rec, i):
        other = lambda bd: rec["atoms"][bd["b"] if bd["a"] == i else bd["a"]]["element"]
        near = [other(bd) for bd in rec["bonds"] if i in (bd["a"], bd["b"])]
        return sorted(near), rec["atoms"][i].get("charge", 0), rec["atoms"][i].get("radicals", 0)
    changed = [[i, j] for i, j in pairs if env(A, i) != env(B, j)]
    out.append({
        "a": a, "b": b,
        "map": [[int(i), int(j)] for i, j in pairs],
        "changed": changed,
        "onlyA": [i for i in heavy_a if i not in mapped_a],
        "onlyB": [j for j in heavy_b if j not in mapped_b],
        "rmsd": round(rmsd, 3),
        "bAligned": [[round(float(v), 4) for v in (R @ p + t)] for p in PB],
    })
    print(a, b, "mapped", len(pairs), "changed", len(changed), "onlyA", len(out[-1]["onlyA"]), "onlyB", len(out[-1]["onlyB"]), "rmsd", round(rmsd, 3))

(ROOT / "src/data/comparisons.json").write_text(json.dumps(out, separators=(",", ":")))
