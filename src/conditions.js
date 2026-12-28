// Condition-aware redox network for one quinone scaffold.
// Concentrations in µM, time in s. O₂, GSH and SOD are held constant (buffered pools).
// Sourced constants come from the reference table; anything else is either an
// explicit user assumption or is switched off and reported as a data gap.
import { kineticConstants } from "./data/evidence.js";

const K = Object.fromEntries(kineticConstants.map((c) => [c.id, c]));
const perMicromolar = (id) => K[id].value * 1e-6; // M⁻¹ s⁻¹ → µM⁻¹ s⁻¹

export const speciesNames = ["Quinone", "Semiquinone", "Hydroquinone", "Thiol adduct", "Cyclized product", "Superoxide", "Hydrogen peroxide"];
export const QUINONE_POOLS = [0, 1, 2, 3, 4];

export const scaffolds = {
  bq14: { name: "1,4-Benzoquinone", forward: "bq-oxygen-forward", reverse: "bq-oxygen-reverse", thiol: "bq-gsh6", cyclization: null,
    gaps: ["Semiquinone disproportionation: no rate constant in the cited sources; not modeled.", "Reoxidation of the thiol adduct and further additions: not modeled."] },
  duro: { name: "Duroquinone", forward: "duro-oxygen-forward", reverse: "duro-oxygen-reverse", thiol: null, cyclization: null,
    gaps: ["Thiol addition: all four ring positions are methylated, so Michael addition is switched off (not a missing number).", "Semiquinone disproportionation: no rate constant in the cited sources; not modeled."] },
  daq: { name: "Dopamine ortho-quinone", forward: null, reverse: null, thiol: null, cyclization: "daq-k",
    gaps: ["Semiquinone + O₂ in either direction: no constant found for the dopamine semiquinone. Oxygen has no effect in this model for that reason, not because the chemistry is oxygen-independent.", "Thiol addition: no constant found for dopamine quinone + GSH or cysteine. Enter an assumed value to explore the competition; the benzoquinone value is not transferred.", "Cyclization: the 0.15 s⁻¹ review value is for physiological pH and is not rescaled when pH changes."] },
};

export const defaultConditions = {
  scaffold: "bq14",
  q0: 10, // µM
  time: 10, // s
  o2: 200, // µM, air-saturated water is roughly 200–250 µM
  pH: 7,
  gsh: 0, // mM
  sod: 0, // µM
  kRed1: 0, // s⁻¹, assumed one-electron reductase activity
  kRed2: 0, // s⁻¹, assumed two-electron (NQO1-like) activity
  kThiolAssumed: 0, // M⁻¹ s⁻¹, only used where no sourced value exists
};

// Bielski et al. 1985: observed second-order constant for superoxide/hydroperoxyl
// self-reaction, -d[O₂•⁻]tot/dt = 2 k_obs [O₂•⁻]tot².
export function dismutationK(pH) {
  const x = 10 ** (pH - 4.8);
  return (8.3e5 + 9.7e7 * x) / (1 + x) ** 2; // M⁻¹ s⁻¹
}

// Review rule: thiol addition tracks thiolate, ~10× per pH unit between pH 6 and 7.
export function thiolK(pH) {
  return K["bq-gsh6"].value * 10 ** (pH - 6);
}

export function rateSet(c, scale = {}) {
  const s = scaffolds[c.scaffold], f = (id) => scale[id] ?? 1;
  const set = {
    red1: { k: c.kRed1, status: "Assumed", label: "Q → SQ•⁻ (one-electron reductase)", unit: "s⁻¹" },
    red2: { k: c.kRed2, status: "Assumed", label: "Q → QH₂ (two-electron reductase)", unit: "s⁻¹" },
    forward: s.forward
      ? { k: K[s.forward].value * f("forward"), status: K[s.forward].status, id: s.forward, label: "SQ•⁻ + O₂ → Q + O₂•⁻", unit: "M⁻¹ s⁻¹" }
      : { k: 0, status: "Not found", label: "SQ•⁻ + O₂ → Q + O₂•⁻", unit: "M⁻¹ s⁻¹" },
    reverse: s.reverse
      ? { k: K[s.reverse].value * f("reverse"), status: K[s.reverse].status, id: s.reverse, label: "Q + O₂•⁻ → SQ•⁻ + O₂", unit: "M⁻¹ s⁻¹" }
      : { k: 0, status: "Not found", label: "Q + O₂•⁻ → SQ•⁻ + O₂", unit: "M⁻¹ s⁻¹" },
    thiol: s.thiol
      ? { k: thiolK(c.pH) * f("thiol"), status: c.pH === 6 ? "Approximate" : "Estimated", id: s.thiol, label: "Q + GSH → adduct", unit: "M⁻¹ s⁻¹",
          note: c.pH < 6 || c.pH > 7 ? "Outside pH 6–7 the 10×-per-pH-unit rule is an extrapolation." : "Order of magnitude; scaled from pH 6 by the review's thiolate rule." }
      : c.scaffold === "duro"
        ? { k: 0, status: "Not applicable", label: "Q + GSH → adduct", unit: "M⁻¹ s⁻¹" }
        : { k: c.kThiolAssumed, status: c.kThiolAssumed > 0 ? "Assumed" : "Not found", label: "Q + GSH → adduct", unit: "M⁻¹ s⁻¹" },
    cyclization: s.cyclization
      ? { k: K[s.cyclization].value * f("cyclization"), status: K[s.cyclization].status, id: s.cyclization, label: "Q → cyclized product", unit: "s⁻¹" }
      : { k: 0, status: "Not applicable", label: "Q → cyclized product", unit: "s⁻¹" },
    dismutation: { k: dismutationK(c.pH) * f("dismutation"), status: "Derived", label: "2 O₂•⁻ + 2 H⁺ → H₂O₂ + O₂ (uncatalyzed)", unit: "M⁻¹ s⁻¹", note: "pH-dependent expression from Bielski et al. 1985." },
    sod: { k: K["sod-superoxide"].value * f("sod"), status: K["sod-superoxide"].status, id: "sod-superoxide", label: "O₂•⁻ + SOD", unit: "M⁻¹ s⁻¹" },
  };
  return set;
}

// d/dt of [Q, SQ, QH2, ADD, CYC, O2m, H2O2]
function derivative(y, c, r) {
  const [Q, SQ, , , , O] = y;
  const r1 = r.red1.k * Q,
    r2 = r.forward.k * 1e-6 * c.o2 * SQ,
    r3 = r.reverse.k * 1e-6 * Q * O,
    r4 = r.red2.k * Q,
    r5 = r.thiol.k * 1e-6 * (c.gsh * 1e3) * Q,
    r6 = r.cyclization.k * Q,
    r7 = r.dismutation.k * 1e-6 * O * O, // H₂O₂ formed; superoxide lost at 2·r7
    r8 = r.sod.k * 1e-6 * c.sod * O; // superoxide lost; H₂O₂ formed at r8 / 2
  return [-r1 + r2 - r3 - r4 - r5 - r6, r1 - r2 + r3, r4, r5, r6, r2 - r3 - 2 * r7 - r8, r7 + r8 / 2];
}

function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let j = i + 1; j < n; j++) {
      const f = A[j][i] / A[i][i];
      if (!f) continue;
      for (let k = i; k < n; k++) A[j][k] -= f * A[i][k];
      b[j] -= f * b[i];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let k = i + 1; k < n; k++) s -= A[i][k] * x[k];
    x[i] = s / A[i][i];
  }
  return x;
}

// Backward Euler with Newton iteration: stable for the stiff radical steps and
// exactly conserves the quinone-derived total (a linear invariant).
function step(y, dt, c, r) {
  let z = y.slice();
  for (let it = 0; it < 30; it++) {
    const f = derivative(z, c, r), g = z.map((v, i) => v - y[i] - dt * f[i]);
    const J = z.map(() => Array(z.length).fill(0));
    for (let j = 0; j < z.length; j++) {
      const h = Math.max(1e-9, Math.abs(z[j]) * 1e-6), w = z.slice();
      w[j] += h;
      const fj = derivative(w, c, r);
      for (let i = 0; i < z.length; i++) J[i][j] = (i === j ? 1 : 0) - (dt * (fj[i] - f[i])) / h;
    }
    const d = solve(J, g.map((v) => -v));
    z = z.map((v, i) => v + d[i]);
    if (Math.max(...d.map(Math.abs)) < 1e-12 * (1 + Math.max(...z.map(Math.abs)))) break;
  }
  return z.map((v) => (v < 0 && v > -1e-9 ? 0 : v));
}

export function simulateConditions(c, scale = {}, points = 160) {
  const r = rateSet(c, scale);
  let y = [c.q0, 0, 0, 0, 0, 0, 0], t = 0;
  const t0 = Math.min(1e-6, c.time / 1e4), rows = [{ time: 0, values: y }];
  for (let i = 0; i <= points; i++) {
    const target = t0 * (c.time / t0) ** (i / points);
    const sub = 4, dt = (target - t) / sub;
    for (let k = 0; k < sub; k++) y = step(y, dt, c, r);
    t = target;
    rows.push({ time: t, values: y });
  }
  const end = rows.at(-1).values;
  return {
    rows,
    rates: r,
    end,
    quinoneTotal: QUINONE_POOLS.reduce((a, i) => a + end[i], 0),
    peakSuperoxide: Math.max(...rows.map((x) => x.values[5])),
    // Pseudo-first-order sinks for superoxide at t = 0 (s⁻¹), as compared in Song & Buettner.
    superoxideSinks: { quinone: r.reverse.k * 1e-6 * c.q0, sod: r.sod.k * 1e-6 * c.sod },
  };
}

// Envelope over each sourced constant scaled up and down by `factor`.
// A sensitivity range, not a confidence interval: the sources report no uncertainties.
export function sensitivity(c, factor) {
  const keys = [...["forward", "reverse", "thiol", "cyclization", "sod"].filter((k) => rateSet(c)[k].id), "dismutation"];
  const runs = keys.flatMap((k) => [factor, 1 / factor].map((f) => simulateConditions(c, { [k]: f }).rows));
  if (!runs.length) return null;
  const n = runs[0].length, m = speciesNames.length;
  const lo = [], hi = [];
  for (let i = 0; i < n; i++) {
    lo.push({ time: runs[0][i].time, values: Array.from({ length: m }, (_, j) => Math.min(...runs.map((r) => r[i].values[j]))) });
    hi.push({ time: runs[0][i].time, values: Array.from({ length: m }, (_, j) => Math.max(...runs.map((r) => r[i].values[j]))) });
  }
  return { lo, hi, keys };
}
