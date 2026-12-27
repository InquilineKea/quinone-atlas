// Six material pools conserve quinone/catechol scaffold equivalents, not GSH or ROS.
export const poolNames = [
  "Quinone",
  "Reduced form",
  "Removed reduced form",
  "GSH adduct",
  "Other adduct",
  "Other products",
];
export const defaultParams = {
  initial: 1,
  time: 1800,
  kOx: 0,
  kRed: 0,
  kBlock: 0,
  kGSH: 0,
  gsh: 1,
  kAdduct: 0,
  nucleophile: 10,
};
export function validateParams(p) {
  for (const key of Object.keys(defaultParams))
    if (!Number.isFinite(p[key]) || p[key] < 0)
      throw new Error("Invalid parameter: " + key);
  if (!(p.halfLife > 0) || !Number.isFinite(p.halfLife))
    throw new Error("Invalid half-life");
  if (
    p.initial > 100 ||
    p.time > 7200 ||
    p.kOx > 1 ||
    p.kRed > 1 ||
    p.kBlock > 1 ||
    p.kGSH > 10000 ||
    p.gsh > 10 ||
    p.kAdduct > 10000 ||
    p.nucleophile > 1000
  )
    throw new Error("Parameter exceeds sandbox bounds");
}
const eye = (n) =>
  Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );
const multiply = (a, b) =>
  a.map((row) =>
    b[0].map((_, j) => row.reduce((s, x, k) => s + x * b[k][j], 0)),
  );
export function rates(p) {
  return {
    loss: Math.LN2 / p.halfLife,
    red: p.kRed,
    ox: p.kOx,
    block: p.kBlock,
    gsh: p.kGSH * p.gsh * 1e-3,
    adduct: p.kAdduct * p.nucleophile * 1e-6,
  };
}
export function transition(p, dt) {
  const r = rates(p),
    n = 6,
    q = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [from, to, k] of [
    [0, 5, r.loss],
    [0, 1, r.red],
    [1, 0, r.ox],
    [1, 2, r.block],
    [0, 3, r.gsh],
    [0, 4, r.adduct],
  ]) {
    q[to][from] += k;
    q[from][from] -= k;
  }
  const lambda = Math.max(...q.map((row, i) => -row[i]));
  if (lambda === 0 || dt === 0) return eye(n);
  const scale = Math.max(0, Math.ceil(Math.log2((lambda * dt) / 0.5))),
    mu = (lambda * dt) / 2 ** scale;
  const a = eye(n).map((row, i) => row.map((v, j) => v + q[i][j] / lambda));
  let power = eye(n),
    weight = Math.exp(-mu),
    t = power.map((row) => row.map((v) => v * weight));
  for (let k = 1; k < 100; k++) {
    power = multiply(power, a);
    weight *= mu / k;
    t = t.map((row, i) => row.map((v, j) => v + weight * power[i][j]));
    if (weight < 1e-17) break;
  }
  for (let i = 0; i < scale; i++) t = multiply(t, t);
  return t;
}
export function simulate(p, steps = 300) {
  validateParams(p);
  if (!Number.isInteger(steps) || steps < 1 || steps > 10000)
    throw new Error("Invalid sampling count");
  const t = transition(p, p.time / steps);
  let y = [p.initial, 0, 0, 0, 0, 0];
  const rows = [{ time: 0, values: [...y] }];
  for (let i = 1; i <= steps; i++) {
    y = t.map((row) => row.reduce((s, x, j) => s + x * y[j], 0));
    rows.push({ time: (i * p.time) / steps, values: [...y] });
  }
  const massError = Math.max(
    ...rows.map((row) =>
      Math.abs(row.values.reduce((a, b) => a + b, 0) - p.initial),
    ),
  );
  return { rows, massError, rates: rates(p) };
}
export function comtRate(substrate, km, vmax, enzymeMgL = 1) {
  if (
    ![substrate, km, vmax, enzymeMgL].every(Number.isFinite) ||
    substrate < 0 ||
    km <= 0 ||
    vmax < 0 ||
    enzymeMgL < 0
  )
    throw new Error("Invalid COMT parameters");
  return {
    specific: (vmax * substrate) / (km + substrate),
    volumetric: (((vmax * substrate) / (km + substrate)) * enzymeMgL) / 1000,
  };
}
