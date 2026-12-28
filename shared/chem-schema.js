// Shared chemistry data contract. This file is kept byte-identical in the
// Biomolecule atlas and Quinone atlas repositories (see shared/README.md).
// Every validator returns a list of human-readable problems; empty = valid.

export const SCHEMA_VERSION = 2;

// How a number or relationship is known. Never mix these silently.
export const STATUSES = [
  "Measured", // reported by a primary study under stated conditions
  "Derived", // arithmetic on a measured/review value (e.g. k = ln2 / t½)
  "Review value", // quoted from a review or compilation
  "Approximate", // order-of-magnitude summary
  "Estimated", // source-side extrapolation
  "Computed", // output of a calculation in this repository
  "Assumed", // sandbox parameter set by the user, not evidence
  "Not found", // looked for in the cited sources; no value assigned
];

export const UNITS = ["s", "s⁻¹", "min⁻¹", "M⁻¹ s⁻¹", "nmol mg⁻¹ min⁻¹", "mV", "µM", "mM", "M", "cm⁻¹", "Hartree", "Å"];

export const REACTION_KINDS = ["enzymatic", "redox", "spontaneous", "conjugation", "heterogeneous"];
export const EVIDENCE_TYPES = ["Primary study", "Review", "Formal relationship"];

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const isText = (x) => typeof x === "string" && x.trim().length > 0;
const need = (errors, ok, message) => ok || errors.push(message);

export function validateSource(id, s) {
  const e = [];
  for (const k of ["title", "author", "kind", "url", "detail"])
    need(e, isText(s?.[k]), `source ${id}: missing ${k}`);
  need(e, Number.isInteger(s?.year), `source ${id}: year must be an integer`);
  need(e, /^https:\/\//.test(s?.url || ""), `source ${id}: url must be https`);
  return e;
}

export function validateMolecule(m) {
  const e = [],
    id = m?.id ?? "?";
  for (const k of ["id", "name", "short", "family", "formula", "smiles"])
    need(e, isText(m?.[k]), `molecule ${id}: missing ${k}`);
  need(e, Array.isArray(m?.atoms) && m.atoms.length > 0, `molecule ${id}: no atoms`);
  for (const [i, a] of (m?.atoms || []).entries())
    need(
      e,
      isText(a.element) && Array.isArray(a.pos) && a.pos.length === 3 && a.pos.every(isNum),
      `molecule ${id}: atom ${i} needs element and 3 finite coordinates`,
    );
  for (const b of m?.bonds || [])
    need(
      e,
      [b.a, b.b].every((i) => Number.isInteger(i) && i >= 0 && i < m.atoms.length),
      `molecule ${id}: bond index out of range`,
    );
  need(e, isText(m?.provenance?.geometry), `molecule ${id}: geometry provenance required`);
  if (m?.radicalElectrons) {
    need(e, Number.isInteger(m.formalCharge), `molecule ${id}: radical needs formalCharge`);
    need(
      e,
      m.normalModesAvailable === false ? isText(m.normalModesReason) : true,
      `molecule ${id}: disabled modes need a reason`,
    );
  }
  return e;
}

export function validateConstant(c, { sources, moleculeIds }) {
  const e = [],
    id = c?.id ?? "?";
  need(e, isText(c?.id), `constant ${id}: missing id`);
  need(e, isText(c?.parameter), `constant ${id}: missing parameter`);
  need(e, isNum(c?.value), `constant ${id}: value must be a finite number`);
  need(e, UNITS.includes(c?.unit), `constant ${id}: unknown unit ${c?.unit}`);
  need(e, STATUSES.includes(c?.status), `constant ${id}: unknown status ${c?.status}`);
  need(e, c?.status !== "Assumed" && c?.status !== "Not found", `constant ${id}: assumed or missing values are not reference constants`);
  need(e, Boolean(sources[c?.source]), `constant ${id}: unknown source ${c?.source}`);
  need(e, isText(c?.conditions), `constant ${id}: conditions are part of the value`);
  need(e, isText(c?.note), `constant ${id}: interpretation note required`);
  need(e, c?.uncertainty === undefined || (isNum(c.uncertainty) && c.uncertainty >= 0), `constant ${id}: bad uncertainty`);
  for (const m of c?.molecules || [])
    need(e, moleculeIds.has(m), `constant ${id}: unknown molecule ${m}`);
  need(e, (c?.molecules || []).length > 0, `constant ${id}: no molecule`);
  return e;
}

export function validateReaction(r, { sources, moleculeIds, endpointIds, constantIds }) {
  const e = [],
    id = r?.id ?? "?";
  need(e, isText(r?.id), `reaction ${id}: missing id`);
  for (const end of ["from", "to"])
    need(
      e,
      moleculeIds.has(r?.[end]) || endpointIds.has(r?.[end]),
      `reaction ${id}: ${end} "${r?.[end]}" is neither a molecule nor a declared endpoint`,
    );
  need(e, r?.from !== r?.to, `reaction ${id}: self-loop`);
  need(e, REACTION_KINDS.includes(r?.kind), `reaction ${id}: unknown kind ${r?.kind}`);
  need(e, isText(r?.label), `reaction ${id}: missing label`);
  need(e, isText(r?.change), `reaction ${id}: formal change required`);
  const ev = r?.evidence || {};
  need(e, Boolean(sources[ev.source]), `reaction ${id}: unknown source ${ev.source}`);
  need(e, EVIDENCE_TYPES.includes(ev.type), `reaction ${id}: unknown evidence type ${ev.type}`);
  need(e, isText(ev.basis), `reaction ${id}: evidence basis required`);
  for (const k of ["temperature", "pH", "oxygen"])
    need(e, isText(ev.conditions?.[k]), `reaction ${id}: condition "${k}" must be stated, even as "Not specified"`);
  need(e, isText(ev.limits), `reaction ${id}: interpretation limits required`);
  const rate = ev.rate || {};
  need(e, STATUSES.includes(rate.status), `reaction ${id}: rate status required`);
  if (rate.status === "Not found") {
    need(e, !rate.constants?.length, `reaction ${id}: "Not found" cannot carry constants`);
    need(e, isText(rate.note), `reaction ${id}: say what was looked for`);
  } else {
    need(e, rate.constants?.length > 0, `reaction ${id}: rate status ${rate.status} needs constant ids`);
    for (const c of rate.constants || [])
      need(e, constantIds.has(c), `reaction ${id}: unknown constant ${c}`);
  }
  return e;
}

// Open-shell (or any) electronic-structure result attached to a molecule.
export function validateQuantumResult(q, molecule) {
  const e = [],
    id = q?.id ?? "?";
  need(e, isText(q?.method), `quantum ${id}: method required`);
  need(e, typeof q?.accepted === "boolean", `quantum ${id}: accepted flag required`);
  if (!q?.accepted) {
    need(e, !q?.modes && !q?.positions && !q?.spinPopulation, `quantum ${id}: rejected results must not ship data`);
    return e;
  }
  const n = molecule.atoms.length;
  need(e, q.charge === molecule.formalCharge, `quantum ${id}: charge differs from molecule record`);
  need(e, q.multiplicity === (molecule.radicalElectrons || 0) + 1, `quantum ${id}: multiplicity mismatch`);
  need(e, q.scfConverged === true, `quantum ${id}: SCF not converged`);
  need(e, q.wavefunctionStable === true, `quantum ${id}: wavefunction stability not confirmed`);
  need(e, q.imaginaryModes === 0, `quantum ${id}: imaginary modes present`);
  const s = ((q.multiplicity - 1) / 2) * ((q.multiplicity - 1) / 2 + 1);
  need(e, isNum(q.spinSquare) && Math.abs(q.spinSquare - s) < 0.05, `quantum ${id}: <S²> ${q.spinSquare} too far from ${s}`);
  need(e, q.positions?.length === n && q.positions.every((p) => p.length === 3 && p.every(isNum)), `quantum ${id}: positions must cover every atom`);
  need(e, q.spinPopulation?.length === n, `quantum ${id}: spin population per atom required`);
  need(
    e,
    Math.abs((q.spinPopulation || []).reduce((a, b) => a + b, 0) - (q.multiplicity - 1)) < 0.02,
    `quantum ${id}: spin populations must sum to the number of unpaired electrons`,
  );
  e.push(...validateModes(q, n));
  return e;
}

export function validateModes(set, atomCount) {
  const e = [],
    id = set?.id ?? "?";
  need(e, isText(set?.method), `modes ${id}: method required`);
  need(e, Array.isArray(set?.modes), `modes ${id}: modes array required`);
  const unresolved = set?.unresolved || 0;
  need(e, (set?.modes || []).length + unresolved === 3 * atomCount - 6, `modes ${id}: expected ${3 * atomCount - 6} modes`);
  let last = -Infinity;
  for (const m of set?.modes || []) {
    need(e, isNum(m.cm) && m.cm > 0, `modes ${id}: non-positive frequency ${m.cm}`);
    need(e, m.cm >= last, `modes ${id}: not sorted`);
    last = m.cm;
    need(e, m.d?.length === 3 * atomCount && m.d.every(isNum), `modes ${id}: displacement length`);
  }
  return e;
}

export function validateDataset({ molecules, sources, constants = [], reactions = [], endpoints = {} }) {
  const e = [];
  const moleculeIds = new Set(molecules.map((m) => m.id));
  need(e, moleculeIds.size === molecules.length, "duplicate molecule ids");
  for (const [id, s] of Object.entries(sources)) e.push(...validateSource(id, s));
  for (const m of molecules) {
    e.push(...validateMolecule(m));
    for (const s of m.sources || []) need(e, Boolean(sources[s]), `molecule ${m.id}: unknown source ${s}`);
  }
  const constantIds = new Set(constants.map((c) => c.id));
  need(e, constantIds.size === constants.length, "duplicate constant ids");
  const ctx = { sources, moleculeIds, endpointIds: new Set(Object.keys(endpoints)), constantIds };
  for (const c of constants) e.push(...validateConstant(c, ctx));
  const reactionIds = new Set(reactions.map((r) => r.id));
  need(e, reactionIds.size === reactions.length, "duplicate reaction ids");
  for (const r of reactions) e.push(...validateReaction(r, ctx));
  return e;
}
