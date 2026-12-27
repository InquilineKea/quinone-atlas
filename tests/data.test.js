import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  sources,
  kineticConstants,
  redoxPotentials,
  referenceRows,
  decayRows,
  pairs,
} from "../src/data/evidence.js";
import { filterMolecules } from "../src/library.js";
const molecules = JSON.parse(
  fs.readFileSync(new URL("../src/data/molecules.json", import.meta.url)),
);
const ids = new Set(molecules.map((m) => m.id));
test("all 35 molecules have unique IDs, finite coordinates, bonds, identity, and files", () => {
  assert.equal(molecules.length, 35);
  assert.equal(ids.size, 35);
  for (const m of molecules) {
    assert.ok(m.smiles && m.inchiKey && m.provenance.url && m.formula);
    assert.ok(
      m.atoms.every((a) => a.pos.length === 3 && a.pos.every(Number.isFinite)),
    );
    assert.ok(
      m.bonds.every(
        (b) => m.atoms[b.a] && m.atoms[b.b] && [1, 1.5, 2, 3].includes(b.order),
      ),
    );
    for (const ext of ["sdf", "svg"])
      assert.ok(
        fs.statSync(
          new URL(`../public/structures/${m.id}.${ext}`, import.meta.url),
        ).size > 100,
      );
    for (const s of m.sources) assert.ok(sources[s], s);
  }
});
test("reference values have source, unit, conditions, status and a real substrate", () => {
  assert.equal(
    new Set(referenceRows.map((r) => r.id)).size,
    referenceRows.length,
  );
  for (const r of referenceRows) {
    assert.ok(sources[r.source]);
    assert.ok(r.unit && r.conditions && r.note && r.status);
    assert.ok(Number.isFinite(r.value));
    assert.ok(r.molecules.every((id) => ids.has(id)));
  }
  for (const r of kineticConstants) assert.ok(r.value > 0);
});
test("values are not transferred between compounds or relabeled as measured", () => {
  for (const id of ["e2q23", "e2q34", "dopacq", "bq12", "menadione", "coq10"])
    assert.equal(
      referenceRows.filter((r) => r.molecules.includes(id)).length,
      0,
      id,
    );
  assert.equal(kineticConstants.find((r) => r.id === "e1q34-half").value, 732);
  assert.equal(kineticConstants.find((r) => r.id === "e1q23-half").value, 42);
  assert.equal(kineticConstants.find((r) => r.id === "cgenq-half").value, 4);
  assert.equal(kineticConstants.find((r) => r.id === "daq-k").value, 0.15);
  for (const r of referenceRows.filter((r) => r.status === "Measured"))
    assert.ok(["iverson", "zhang"].includes(r.source));
  for (const r of redoxPotentials) assert.equal(r.status, "Review value");
  for (const r of kineticConstants.filter((r) => r.id.startsWith("bq-gsh")))
    assert.ok(["Approximate", "Estimated"].includes(r.status));
  for (const r of kineticConstants.filter((r) => r.status === "Derived")) {
    const d = decayRows.find((d) => r.molecules.includes(d.id));
    const expected = r.unit === "s" ? d.halfLife : Math.LN2 / d.halfLife;
    assert.ok(Math.abs(r.value - expected) < 1e-12);
  }
});
test("precursor and quinone pairs differ by exactly two hydrogens", () => {
  const h = (f) => +(f.match(/H(\d*)/)?.[1] || 1);
  const by = Object.fromEntries(molecules.map((m) => [m.id, m]));
  for (const [from, to] of pairs) {
    assert.ok(by[from] && by[to], from + to);
    assert.equal(h(by[from].formula) - h(by[to].formula), 2, from);
    assert.equal(
      by[from].formula.replace(/H\d*/, ""),
      by[to].formula.replace(/H\d*/, ""),
    );
  }
});
test("library filter searches names, formulas and families", () => {
  assert.ok(
    filterMolecules(molecules, "menadione", "All molecules").length >= 1,
  );
  assert.equal(filterMolecules(molecules, "C6H4O2", "All molecules").length, 2);
  assert.equal(filterMolecules(molecules, "zzzz", "All molecules").length, 0);
  assert.equal(
    filterMolecules(molecules, "", "Anthraquinones").length,
    molecules.filter((m) => m.family === "Anthraquinones").length,
  );
});
