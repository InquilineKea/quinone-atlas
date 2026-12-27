import test from "node:test";
import assert from "node:assert/strict";
import { simulate, defaultParams, transition, rates } from "../src/kinetics.js";
import { decayRows } from "../src/data/evidence.js";
const near = (a, b, tol = 1e-10) =>
  assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
for (const d of decayRows)
  test(d.id + " reproduces its half-life and exponential decay", () => {
    const r = simulate(
      { ...defaultParams, halfLife: d.halfLife, time: d.halfLife * 3 },
      300,
    );
    for (const row of r.rows)
      near(row.values[0], Math.exp((-Math.LN2 * row.time) / d.halfLife));
    near(r.rows[100].values[0], 0.5);
    near(r.rows.at(-1).values[5], 0.875);
    assert.ok(r.massError < 1e-10);
  });
test("time zero and zero input have defined results", () => {
  const r = simulate({ ...defaultParams, initial: 0, time: 0, halfLife: 42 });
  assert.equal(r.massError, 0);
  assert.ok(r.rows.every((x) => x.values.every((v) => v === 0)));
  near(transition({ ...defaultParams, halfLife: 42 }, 0)[0][0], 1);
});
test("bimolecular inputs are converted to molar pseudo-first-order rates", () => {
  const r = rates({
    ...defaultParams,
    halfLife: 42,
    kGSH: 100,
    gsh: 1,
    kAdduct: 200,
    nucleophile: 10,
  });
  near(r.gsh, 0.1);
  near(r.adduct, 0.002);
});
test("irreversible branching matches the analytic ratio", () => {
  const p = {
    ...defaultParams,
    halfLife: 42,
    kGSH: 100,
    gsh: 1,
    kAdduct: 200,
    nucleophile: 10,
    time: 7200,
  };
  const r = simulate(p),
    k = r.rates,
    total = k.loss + k.gsh + k.adduct,
    end = r.rows.at(-1).values;
  near(end[3], k.gsh / total, 1e-9);
  near(end[4], k.adduct / total, 1e-9);
  near(end[5], k.loss / total, 1e-9);
});
test("pools stay nonnegative and conserve scaffold at extreme supported inputs", () => {
  for (const halfLife of [0.01, 4, 732, 1e6]) {
    const r = simulate({
      initial: 100,
      time: 7200,
      kOx: 1,
      kRed: 1,
      kBlock: 1,
      kGSH: 10000,
      gsh: 10,
      kAdduct: 10000,
      nucleophile: 1000,
      halfLife,
    });
    assert.ok(r.massError < 1e-9, String(r.massError));
    assert.ok(r.rows.every((x) => x.values.every((v) => v >= -1e-12)));
  }
});
test("result is independent of sampling interval", () => {
  const p = {
    ...defaultParams,
    halfLife: 42,
    kRed: 0.01,
    kOx: 0.005,
    kBlock: 0.003,
    time: 600,
  };
  const a = simulate(p, 10).rows.at(-1).values,
    b = simulate(p, 3000).rows.at(-1).values;
  a.forEach((v, i) => near(v, b[i], 1e-10));
});
test("invalid or out-of-range inputs are rejected", () => {
  assert.throws(() => simulate({ ...defaultParams, halfLife: 0 }));
  assert.throws(() => simulate({ ...defaultParams, halfLife: 42, kRed: -1 }));
  assert.throws(() => simulate({ ...defaultParams, halfLife: 42, time: 1e9 }));
  assert.throws(() => simulate({ ...defaultParams, halfLife: 42 }, 0));
});
