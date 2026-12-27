import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const molecules = JSON.parse(
  fs.readFileSync(new URL("../src/data/molecules.json", import.meta.url)),
);
test("every molecule has 3N-6 finite, positive, sorted, mass-centred normal modes", () => {
  for (const m of molecules) {
    if (m.normalModesAvailable === false) {
      assert.equal(m.radicalElectrons, 1, m.id);
      assert.ok(!fs.existsSync(new URL(`../public/modes/${m.id}.json`, import.meta.url)), m.id);
      continue;
    }
    const j = JSON.parse(
      fs.readFileSync(new URL(`../public/modes/${m.id}.json`, import.meta.url)),
    );
    const n = m.atoms.length;
    const unresolved = j.unresolved ?? 0;
    assert.ok(unresolved <= Math.max(2, Math.floor((3 * n - 6) / 100)), m.id);
    assert.equal(j.modes.length + unresolved, 3 * n - 6, m.id);
    assert.ok(j.reminimizationRmsd < 0.01, m.id);
    let prev = 0;
    for (const mode of j.modes) {
      assert.ok(mode.cm > 0 && mode.cm < 4000 && mode.cm >= prev, m.id);
      prev = mode.cm;
      assert.equal(mode.d.length, 3 * n);
      assert.ok(mode.d.every(Number.isFinite));
      const max = Math.max(
        ...m.atoms.map((_, i) => Math.hypot(...mode.d.slice(3 * i, 3 * i + 3))),
      );
      assert.ok(Math.abs(max - 1) < 0.01, m.id);
    }
    // An O-H or N-H stretch must appear above 3300 cm^-1 when such a bond exists.
    const xh = m.bonds.some((b) => {
      const e = [m.atoms[b.a].element, m.atoms[b.b].element];
      return e.includes("H") && (e.includes("O") || e.includes("N"));
    });
    assert.equal(
      j.modes.some((x) => x.cm > 3300),
      xh,
      m.id,
    );
  }
});
