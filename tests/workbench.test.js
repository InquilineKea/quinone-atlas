import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { validateDataset, validateQuantumResult, validateModes, STATUSES } from "../shared/chem-schema.js";
import { reactions, reactionEndpoints, layout } from "../src/data/reactions.js";
import { sources, kineticConstants } from "../src/data/evidence.js";
import { dopamineBranches, pathwayEndpoints } from "../src/data/pathways.js";
import { simulateConditions, sensitivity, rateSet, dismutationK, thiolK, defaultConditions as d, QUINONE_POOLS, scaffolds } from "../src/conditions.js";
import { mergeQuantum } from "../src/data/quantum.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const molecules = read("../src/data/molecules.json"), comparisons = read("../src/data/comparisons.json"), radicals = read("../src/data/radicals.json");
const byId = Object.fromEntries(molecules.map((m) => [m.id, m]));

test("shared contract matches its pinned hash", () => {
  const hash = createHash("sha256").update(readFileSync(new URL("../shared/chem-schema.js", import.meta.url))).digest("hex");
  assert.equal(hash, readFileSync(new URL("../shared/chem-schema.sha256", import.meta.url), "utf8").trim());
});

test("whole dataset passes the shared contract", () => {
  assert.deepEqual(validateDataset({ molecules, sources, constants: kineticConstants, reactions, endpoints: { ...pathwayEndpoints, ...reactionEndpoints } }), []);
});

test("every reaction arrow carries source, conditions, limits and an explicit rate state", () => {
  for (const r of reactions) {
    assert.ok(sources[r.evidence.source], r.id);
    for (const k of ["temperature", "pH", "oxygen"]) assert.ok(r.evidence.conditions[k], `${r.id} ${k}`);
    assert.ok(r.evidence.limits.length > 20, r.id);
    assert.ok(STATUSES.includes(r.evidence.rate.status), r.id);
    if (r.evidence.rate.status === "Not found") assert.equal((r.evidence.rate.constants || []).length, 0, r.id);
    else assert.ok(r.evidence.rate.constants.length, r.id);
    assert.ok(layout[r.from] && layout[r.to], r.id);
  }
});

test("rates are never transferred between compounds", () => {
  const k = Object.fromEntries(kineticConstants.map((c) => [c.id, c]));
  for (const r of reactions)
    for (const id of r.evidence.rate.constants || [])
      assert.ok(k[id].molecules.includes(r.from) || k[id].molecules.includes(r.to), `${r.id} uses ${id}`);
  for (const r of reactions.filter((x) => ["da-sq", "dopal-sq", "dopac-sq", "amino-sq"].includes(x.from) || ["da-sq", "dopal-sq", "dopac-sq", "amino-sq"].includes(x.to)))
    assert.equal(r.evidence.rate.status, "Not found", r.id);
});

test("pathway canvas keeps every earlier dopamine-branch relationship", () => {
  const have = new Set(reactions.map((r) => `${r.from}>${r.to}`));
  for (const b of dopamineBranches) for (const [from, to] of b.steps) assert.ok(have.has(`${from}>${to}`), `${from}>${to}`);
});

test("condition model conserves quinone-derived mass and stays nonnegative", () => {
  const cases = [
    { ...d, kRed1: 1 }, { ...d, kRed1: 10, sod: 20, gsh: 5, pH: 7.4 }, { ...d, scaffold: "duro", kRed1: 1, kRed2: 1, sod: 1 },
    { ...d, scaffold: "daq", kThiolAssumed: 1000, gsh: 1 }, { ...d, o2: 0, kRed1: 5, time: 600 }, { ...d, q0: 100, kRed1: 10, pH: 6 },
  ];
  for (const c of cases) {
    const r = simulateConditions(c);
    for (const row of r.rows) {
      assert.ok(row.values.every((v) => v >= 0 && Number.isFinite(v)), JSON.stringify(c));
      assert.ok(Math.abs(QUINONE_POOLS.reduce((a, i) => a + row.values[i], 0) - c.q0) < 1e-6 * c.q0, JSON.stringify(c));
    }
  }
});

test("condition model matches closed forms", () => {
  // Dopamine quinone, no thiol: first-order cyclization only.
  const a = simulateConditions({ ...d, scaffold: "daq", time: 5 });
  assert.ok(Math.abs(a.end[0] - 10 * Math.exp(-0.15 * 5)) < 0.05);
  // Benzoquinone + excess GSH at pH 6: pseudo-first-order, k' = 1e5 M⁻¹s⁻¹ × 1e-5 M = 1 s⁻¹.
  const b = simulateConditions({ ...d, pH: 6, gsh: 0.01, time: 1 });
  assert.ok(Math.abs(b.end[0] - 10 * Math.exp(-1)) < 0.05);
  // Nothing switched on: nothing happens.
  assert.deepEqual(simulateConditions({ ...d }).end, [10, 0, 0, 0, 0, 0, 0]);
});

test("conditions act only through sourced or assumed steps", () => {
  assert.equal(thiolK(7), 1e6);
  assert.ok(dismutationK(7) > 4e5 && dismutationK(7) < 8e5 && dismutationK(6) > dismutationK(7.4));
  // No oxygen constant for dopamine semiquinone: oxygen must change nothing, and the gap is stated.
  const lo = simulateConditions({ ...d, scaffold: "daq", kRed1: 1, o2: 0 }).end, hi = simulateConditions({ ...d, scaffold: "daq", kRed1: 1, o2: 250 }).end;
  assert.deepEqual(lo, hi);
  assert.equal(rateSet({ ...d, scaffold: "daq" }).forward.status, "Not found");
  assert.equal(rateSet({ ...d, scaffold: "daq" }).thiol.status, "Not found");
  assert.ok(scaffolds.daq.gaps.some((g) => /not transferred/.test(g)));
  // Duroquinone has no free ring position.
  assert.equal(simulateConditions({ ...d, scaffold: "duro", gsh: 10 }).end[3], 0);
  // Without oxygen a reduced benzoquinone makes no superoxide.
  assert.equal(simulateConditions({ ...d, kRed1: 1, o2: 0 }).peakSuperoxide, 0);
  // SOD lowers superoxide.
  assert.ok(simulateConditions({ ...d, kRed1: 1, sod: 5 }).peakSuperoxide < simulateConditions({ ...d, kRed1: 1 }).peakSuperoxide);
});

test("sensitivity range brackets the central run", () => {
  const c = { ...d, kRed1: 1, sod: 1 }, mid = simulateConditions(c).rows, band = sensitivity(c, 2);
  mid.forEach((row, i) => row.values.forEach((v, j) => assert.ok(band.lo[i].values[j] <= v + 1e-9 && band.hi[i].values[j] >= v - 1e-9)));
  const daqKeys = sensitivity({ ...d, scaffold: "daq", kRed1: 1 }, 2).keys;
  assert.ok(daqKeys.includes("cyclization") && !daqKeys.includes("forward") && !daqKeys.includes("thiol"));
});

test("accepted open-shell results pass every acceptance check", () => {
  const dir = new URL("../public/radicals/", import.meta.url);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  for (const f of files) {
    const q = JSON.parse(readFileSync(new URL(f, dir)));
    if (!q.accepted) {
      assert.equal(radicals[q.id], undefined, `${q.id} is rejected but indexed`);
      continue;
    }
    assert.deepEqual(validateQuantumResult(q, byId[q.id]), [], q.id);
    assert.deepEqual(validateModes({ method: q.method, modes: q.modes }, byId[q.id].atoms.length), [], q.id);
    assert.ok(radicals[q.id], `${q.id} accepted but not indexed; run scripts/index_radicals.mjs`);
    assert.ok(q.modes.every((m) => m.cm > 0));
    assert.ok(Math.abs(q.spinSquare - 0.75) < 0.05);
  }
  assert.ok(files.length >= 1);
});

test("a rejected or tampered quantum result is refused", () => {
  const good = JSON.parse(readFileSync(new URL("../public/radicals/bq-sq.json", import.meta.url))), m = byId["bq-sq"];
  for (const bad of [{ scfConverged: false }, { wavefunctionStable: false }, { imaginaryModes: 1 }, { spinSquare: 1.2 }, { charge: 0 }, { multiplicity: 1 }])
    assert.ok(validateQuantumResult({ ...good, ...bad }, m).length, JSON.stringify(bad));
  assert.equal(mergeQuantum([m], { "bq-sq": { ...good, accepted: false } })[0].quantum, undefined);
});

test("only accepted radicals gain geometry and modes; the rest stay disabled", () => {
  const merged = mergeQuantum(molecules, radicals);
  for (const m of merged.filter((x) => x.radicalElectrons)) {
    if (radicals[m.id]) {
      assert.equal(m.modesPath, "radicals");
      assert.notDeepEqual(m.atoms[0].pos, byId[m.id].atoms[0].pos);
    } else {
      assert.equal(m.normalModesAvailable, false);
      assert.ok(m.normalModesReason);
      assert.ok(!existsSync(new URL(`../public/modes/${m.id}.json`, import.meta.url)));
    }
  }
});

test("comparison maps pair like elements and aligned coordinates cover every atom", () => {
  for (const c of comparisons) {
    const A = byId[c.a], B = byId[c.b];
    assert.ok(A && B, `${c.a}/${c.b}`);
    assert.equal(c.bAligned.length, B.atoms.length);
    assert.ok(c.map.length >= 6 && c.rmsd < 1.0, `${c.a}/${c.b}`);
    for (const [i, j] of c.map) assert.equal(A.atoms[i].element, B.atoms[j].element);
    assert.equal(new Set(c.map.map((p) => p[0])).size, c.map.length);
    for (const i of c.onlyA) assert.ok(!c.map.some((p) => p[0] === i));
  }
  const pair = (a, b) => comparisons.find((c) => c.a === a && c.b === b);
  // Dopamine → DOPAL swaps the amine nitrogen for the aldehyde oxygen.
  assert.equal(byId.dopamine.atoms[pair("dopamine", "dopal").onlyA[0]].element, "N");
  assert.equal(byId.dopal.atoms[pair("dopamine", "dopal").onlyB[0]].element, "O");
  assert.equal(pair("bq14", "bq-sq").onlyA.length + pair("bq14", "bq-sq").onlyB.length, 0);
});
