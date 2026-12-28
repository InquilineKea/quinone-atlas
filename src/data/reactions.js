// Reaction-level records: one object per arrow, with its own evidence.
// A reaction's evidence is separate from the identity evidence of the molecules at its ends.
import { sources } from "./evidence.js";

const NS = "Not specified in the cited source";
const PRIMARY = "Primary study", REVIEW = "Review", FORMAL = "Formal relationship";
const none = (note) => ({ status: "Not found", constants: [], note });
const cond = (temperature = NS, pH = NS, oxygen = NS) => ({ temperature, pH, oxygen });

const r = (id, from, to, kind, label, change, extra, evidence) => ({ id, from, to, kind, label, change, ...extra, evidence });

export const reactions = [
  // Enzymatic catabolism
  r("aadc", "ldopa", "dopamine", "enzymatic", "Decarboxylation", "− CO₂", { branch: "metabolism", enzyme: "Aromatic L-amino-acid decarboxylase (AADC)", cofactors: "Pyridoxal 5′-phosphate" },
    { source: "metabolism", type: REVIEW, basis: "Established biosynthetic step summarized in a mechanistic review.", conditions: cond(), rate: none("No kcat or Km is given in the cited review; none is assigned here."), limits: "Presence of the enzyme step says nothing about flux in a particular neuron or patient." }),
  r("mao", "dopamine", "dopal", "enzymatic", "Oxidative deamination", "+ O₂ + H₂O → + H₂O₂ + NH₃", { branch: "metabolism", enzyme: "Monoamine oxidase (MAO)", cofactors: "FAD; consumes O₂" },
    { source: "metabolism", type: REVIEW, basis: "Review of dopamine catabolism; MAO acts on the side-chain amine.", conditions: cond(NS, NS, "O₂ is a substrate"), rate: none("No MAO rate constant is given in the cited review."), limits: "This is not the dopamine → dopamine-quinone oxidation. H₂O₂ is a stoichiometric product, not a measured cellular ROS level." }),
  r("aldh", "dopal", "dopac", "enzymatic", "Aldehyde oxidation", "NAD⁺ + H₂O → NADH + H⁺", { branch: "metabolism", enzyme: "Aldehyde dehydrogenase (ALDH)", cofactors: "NAD⁺" },
    { source: "metabolism", type: REVIEW, basis: "Review of DOPAL clearance routes.", conditions: cond(), rate: none("No ALDH rate constant is given in the cited review."), limits: "Lower ALDH activity is a disease hypothesis in the review, not an individual risk prediction." }),
  r("ar", "dopal", "dopet", "enzymatic", "Aldehyde reduction", "+ NAD(P)H + H⁺", { branch: "metabolism", enzyme: "Aldehyde / aldose reductases", cofactors: "NAD(P)H" },
    { source: "metabolism", type: REVIEW, basis: "Review of DOPAL clearance routes; minor reductive branch.", conditions: cond(), rate: none("No reductase rate constant is given in the cited review."), limits: "Relative share versus ALDH is tissue dependent and not modeled." }),
  r("comt-da", "dopamine", "3mt", "enzymatic", "O-Methylation", "+ CH₃ (from SAM)", { branch: "metabolism", enzyme: "Catechol-O-methyltransferase (COMT)", cofactors: "S-Adenosylmethionine, Mg²⁺" },
    { source: "metabolism", type: REVIEW, basis: "Review of dopamine catabolism.", conditions: cond(), rate: none("No COMT rate constant is given in the cited review."), limits: "Methylation removes the catechol, so the product cannot form an ortho-quinone by the same route." }),
  r("comt-dopac", "dopac", "hva", "enzymatic", "O-Methylation", "+ CH₃ (from SAM)", { branch: "metabolism", enzyme: "Catechol-O-methyltransferase (COMT)", cofactors: "S-Adenosylmethionine, Mg²⁺" },
    { source: "metabolism", type: REVIEW, basis: "Review of dopamine catabolism.", conditions: cond(), rate: none("No COMT rate constant is given in the cited review."), limits: "HVA is an end metabolite used as a turnover marker; marker levels are not a flux measurement here." }),
  r("3mt-hva", "3mt", "hva", "enzymatic", "Deamination then oxidation", "two enzymatic steps", { branch: "metabolism", enzyme: "MAO, then ALDH", cofactors: "FAD / O₂, then NAD⁺" },
    { source: "metabolism", type: REVIEW, basis: "Review; proceeds via 3-methoxy-4-hydroxyphenylacetaldehyde, which is not in this library.", conditions: cond(), rate: none("No rate constant for either step is given in the cited review."), limits: "Two steps are drawn as one arrow; the intermediate aldehyde is omitted." }),

  // Dopamine oxidation and cyclization
  r("da-ox1", "dopamine", "da-sq", "redox", "One-electron oxidation", "− e⁻, − 2 H⁺", { branch: "oxidation" },
    { source: "dopalPrimary", type: PRIMARY, basis: "EPR detection of the dopamine semiquinone alongside DOPAL and DOPAC radicals.", conditions: cond(NS, "Aqueous buffer; see paper for the EPR conditions", "Oxidant supplied in the experiment"), rate: none("No rate constant for dopamine one-electron oxidation, and no SQ•⁻ + O₂ constant for this radical, was found in the cited sources."), limits: "EPR shows the radical can form under the tested conditions; it does not measure how much forms in a cell." }),
  r("da-ox2", "da-sq", "daq", "redox", "Second one-electron oxidation", "− e⁻", { branch: "oxidation" },
    { source: "dopamine2022", type: REVIEW, basis: "Review scheme (Figure 2) of dopamine oxidation.", conditions: cond(), rate: none("No constant for semiquinone → quinone oxidation or disproportionation of this radical was found."), limits: "Disproportionation of two semiquinones is an alternative route to the quinone and is not drawn separately." }),
  r("daq-cyc", "daq", "leuco", "spontaneous", "Intramolecular cyclization", "amine adds to ring (no net redox)", { branch: "oxidation" },
    { source: "dopamine", type: REVIEW, basis: "Review-reported first-order cyclization of dopamine ortho-quinone.", conditions: cond(NS, "Physiological pH", NS), rate: { status: "Review value", constants: ["daq-k", "daq-half"] }, limits: "Needs the free (unprotonated) amine, so the rate falls at lower pH; the 0.15 s⁻¹ value is not rescaled to other pH here. It is not the rate of dopamine oxidation." }),
  r("leuco-ox", "leuco", "amino", "redox", "Two-electron oxidation", "− 2 e⁻, − 2 H⁺", { branch: "oxidation" },
    { source: "dopamine2022", type: REVIEW, basis: "Review scheme (Figure 2).", conditions: cond(), rate: none("No separate constant for leucoaminochrome oxidation was found; the review treats it as fast relative to cyclization."), limits: "The oxidant can be another dopamine quinone molecule or O₂; which one dominates is not specified here." }),
  r("amino-rearr", "amino", "dhi", "spontaneous", "Rearrangement", "tautomerization (isomer)", { branch: "oxidation" },
    { source: "dopamine2022", type: REVIEW, basis: "Review scheme and Figure 2 caption value for overall aminochrome rearrangement/oxidation.", conditions: cond(NS, "Physiological-pH context", NS), rate: { status: "Review value", constants: ["amino-rearrangement"] }, limits: "0.06 min⁻¹ covers aminochrome → indolequinone overall. It is not an elementary constant for this single arrow." }),
  r("dhi-ox", "dhi", "iq", "redox", "Two-electron oxidation", "− 2 e⁻, − 2 H⁺", { branch: "oxidation" },
    { source: "dopamine2022", type: REVIEW, basis: "Review scheme (Figure 2).", conditions: cond(), rate: none("Covered only by the overall 0.06 min⁻¹ aminochrome value on the preceding arrow; no separate constant."), limits: "Indole-5,6-quinone is short-lived and drawn as one tautomer." }),
  r("iq-poly", "iq", "pigment", "heterogeneous", "Oxidative coupling", "polymerization (not balanced)", { branch: "oxidation" },
    { source: "dopamine2022", type: REVIEW, basis: "Review description of neuromelanin formation.", conditions: cond(), rate: none("No rate of pigment formation is assigned; the product is not a single molecule."), limits: "Neuromelanin also incorporates sulfur-containing units, lipids and metals; this arrow is schematic." }),

  // Competing reduction and thiol branches
  r("amino-1e", "amino", "amino-sq", "redox", "One-electron reduction", "+ e⁻", { branch: "competing", enzyme: "Flavoenzymes using NAD(P)H (one-electron donors)" },
    { source: "dopamine2022", type: REVIEW, basis: "Review Figure 3: one-electron reduction gives the leucoaminochrome o-semiquinone, which can reduce O₂.", conditions: cond(NS, NS, "Redox cycling requires O₂"), rate: none("No rate constant for the radical's reaction with O₂ was found in the cited sources."), limits: "Redox cycling is a mechanism proposed from in-vitro systems; a pathway on a map is not a measured cellular superoxide yield." }),
  r("amino-2e", "amino", "leuco", "enzymatic", "Two-electron reduction", "+ 2 e⁻, + 2 H⁺", { branch: "competing", enzyme: "NQO1 (DT-diaphorase)", cofactors: "NAD(P)H" },
    { source: "dopamine2022", type: REVIEW, basis: "Review Figure 3: two-electron reduction bypasses the free semiquinone.", conditions: cond(), rate: none("No kcat/Km for NQO1 with aminochrome is given in the cited review."), limits: "The review argues this is protective; leucoaminochrome can reoxidize, so reduction alone does not prove net detoxification." }),
  r("daq-cys", "daq", "cysda", "conjugation", "Cysteine addition", "+ L-cysteine (thiol adds at C5)", { branch: "competing" },
    { source: "dopamine2022", type: REVIEW, basis: "Review scheme (Figure 2); the 5-S regioisomer is the one drawn.", conditions: cond(), rate: none("No second-order constant for dopamine quinone + cysteine was found in the cited sources. The benzoquinone thiol value is not transferred."), limits: "Competes with cyclization; without a constant the split cannot be computed, only explored with an assumed value." }),
  r("daq-gsh", "daq", "gsda", "conjugation", "Glutathione conjugation", "+ GSH", { branch: "competing", enzyme: "Glutathione transferase M2-2 can catalyze" },
    { source: "dopamine2022", type: REVIEW, basis: "Review of GST M2-2 conjugation of dopamine quinone and aminochrome.", conditions: cond(), rate: none("No rate constant for the spontaneous or GST-catalyzed reaction is given in the cited review."), limits: "Conjugation is not automatically detoxification; the conjugate structure is not in the library." }),
  r("gsda-cys", "gsda", "cysda", "heterogeneous", "Conjugate processing", "− Glu, − Gly (schematic)", { branch: "competing" },
    { source: "dopamine2022", type: REVIEW, basis: "Review scheme; peptidase processing of the glutathione conjugate.", conditions: cond(), rate: none("No rate assigned."), limits: "Schematic; enzymes and compartments are not specified here." }),
  r("cys-pig", "cysda", "pigment", "heterogeneous", "Further oxidation", "oxidation and coupling (not balanced)", { branch: "competing" },
    { source: "dopamine2022", type: REVIEW, basis: "Review description of sulfur-containing pigment units.", conditions: cond(), rate: none("No rate assigned; product is heterogeneous."), limits: "Schematic incorporation into pigment." }),
  r("ldopa-ox", "ldopa", "dopa-q", "redox", "Catechol oxidation", "− 2 e⁻, − 2 H⁺", { branch: "competing" },
    { source: "dopamine2022", type: FORMAL, basis: "Formal two-electron oxidation of the L-DOPA catechol, shown to keep it distinct from dopamine quinone.", conditions: cond(), rate: none("No constant assigned."), limits: "Formal relationship; not evidence that this oxidation is significant in dopaminergic neurons." }),
  r("dopaq-cyc", "dopa-q", "dopachrome", "spontaneous", "Cyclization / oxidation", "amine adds to ring, then oxidation", { branch: "competing" },
    { source: "dopamine2022", type: FORMAL, basis: "Parallel branch for L-DOPA, which keeps its carboxyl group.", conditions: cond(), rate: none("No constant assigned; the dopamine-quinone value is not transferred to dopaquinone."), limits: "Downstream structures are not enumerated." }),

  // DOPAL
  r("dopal-ox1", "dopal", "dopal-sq", "redox", "One-electron oxidation", "− e⁻, − 2 H⁺", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "EPR characterization of the DOPAL semiquinone radical.", conditions: cond(NS, "Aqueous buffer; see paper for the EPR conditions", "Oxidant supplied in the experiment"), rate: none("No oxidation rate constant and no SQ•⁻ + O₂ constant for this radical was found."), limits: "Shows the radical forms under the tested in-vitro conditions only." }),
  r("dopal-ox2", "dopal-sq", "dopal-q", "redox", "Second one-electron oxidation", "− e⁻", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "NMR identification of the DOPAL ortho-quinone.", conditions: cond(NS, "Aqueous (NMR)", NS), rate: none("No constant found."), limits: "The unhydrated aldehyde drawn here is a graph convention; the observed aqueous quinone was the hydrate." }),
  r("dopal-hyd", "dopal", "dopal-h", "spontaneous", "Aldehyde hydration", "+ H₂O (reversible)", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "NMR in aqueous solution shows the hydrate (gem-diol) of the aldehyde.", conditions: cond(NS, "Aqueous (NMR)", "Not relevant"), rate: none("No hydration rate or equilibrium constant is assigned here."), limits: "The aldehyde/hydrate ratio depends on the medium; no ratio is asserted for cells." }),
  r("dopalq-hyd", "dopal-q", "dopal-qh", "spontaneous", "Aldehyde hydration", "+ H₂O", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "NMR: the quinone's aldehyde was exclusively hydrated in the tested aqueous conditions.", conditions: cond(NS, "Aqueous (NMR)", NS), rate: none("No rate constant assigned."), limits: "\"Exclusively\" refers to the tested NMR conditions." }),
  r("dopalh-ox", "dopal-h", "dopal-qh", "redox", "Catechol oxidation", "− 2 e⁻, − 2 H⁺", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "Oxidation with the hydrated aldehyde retained, consistent with the NMR-observed product.", conditions: cond(NS, "Aqueous (NMR)", NS), rate: none("No constant found."), limits: "Drawn as a net two-electron step; passes through the semiquinone." }),
  r("dopac-ox", "dopac", "dopacq", "redox", "Catechol oxidation", "− 2 e⁻, − 2 H⁺", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "DOPAC radical observed by EPR as a comparison compound; quinone is the formal product.", conditions: cond(NS, "Aqueous buffer; see paper for the EPR conditions", "Oxidant supplied in the experiment"), rate: none("No constant found."), limits: "DOPAC lacks dopamine's amine, so it cannot cyclize to an aminochrome." }),
  r("dopal-prot", "dopal", "protein", "heterogeneous", "Aldehyde-mediated modification", "reaction with protein amines (not balanced)", { branch: "dopal" },
    { source: "metabolism", type: REVIEW, basis: "Review of DOPAL protein reactivity, including lysine modification.", conditions: cond(), rate: none("No rate constant assigned; products are heterogeneous."), limits: "In-vitro and cell-model observations; no human disease risk is inferred." }),
  r("dopalq-prot", "dopal-qh", "protein", "heterogeneous", "Oxidized-catechol cross-linking", "addition of protein nucleophiles (not balanced)", { branch: "dopal" },
    { source: "dopalPrimary", type: PRIMARY, basis: "Oxidation of DOPAL increased protein cross-linking in vitro.", conditions: cond(NS, NS, "Oxidizing conditions"), rate: none("No rate constant assigned."), limits: "Cross-linking of a test protein in vitro; not a measurement in neurons." }),

  // Benzoquinone and duroquinone: the two scaffolds with oxygen-exchange constants
  r("bq-o2", "bq-sq", "bq14", "redox", "Electron transfer to O₂", "+ O₂ ⇌ + O₂•⁻ (reversible)", { branch: "oxygen" },
    { source: "song", type: REVIEW, basis: "Compiled second-order constants (Table A2, row 1) for both directions.", conditions: cond(NS, NS, "O₂ is a reactant"), rate: { status: "Review value", constants: ["bq-oxygen-forward", "bq-oxygen-reverse"] }, limits: "Reverse reaction is faster: at equal concentrations superoxide reduces benzoquinone. Not a rate for any other semiquinone." }),
  r("duro-o2", "duro-sq", "duro", "redox", "Electron transfer to O₂", "+ O₂ ⇌ + O₂•⁻ (reversible)", { branch: "oxygen" },
    { source: "song", type: REVIEW, basis: "Compiled second-order constants (Table A2, row 6) for both directions.", conditions: cond(NS, NS, "O₂ is a reactant"), rate: { status: "Review value", constants: ["duro-oxygen-forward", "duro-oxygen-reverse"] }, limits: "Forward reaction is favored for this methylated scaffold. Not a cellular superoxide yield." }),
  r("bq-gsh", "bq14", "thioether", "conjugation", "Thiol addition", "+ GSH → GS–hydroquinone", { branch: "oxygen" },
    { source: "song", type: REVIEW, basis: "Review summary of thiol-addition studies, including Butler & Hoey stopped-flow work.", conditions: cond(NS, "pH 6.0 (most measurements); pH 7 is the review's scaling estimate", NS), rate: { status: "Approximate", constants: ["bq-gsh6", "bq-gsh7"] }, limits: "Order of magnitude only. Fully substituted quinones such as duroquinone cannot add this way; products above pH 6.5 were complex." }),
];

export const reactionEndpoints = {
  thioether: { name: "Glutathionyl-hydroquinone", note: "First thiol-addition product; can be reoxidized and add again. Structure not in the library." },
};

// Canvas layout in abstract grid units (x → right, y → down).
export const layout = {
  ldopa: [0, 2], dopamine: [1, 2], "3mt": [1, 0], hva: [3, 0], dopal: [2, 1], dopac: [3, 1], dopet: [3, 2],
  "dopa-q": [0, 4], dopachrome: [0, 5.2],
  "da-sq": [1.5, 3.3], daq: [2.5, 3.3], leuco: [3.5, 3.3], amino: [4.5, 3.3], dhi: [5.5, 3.3], iq: [6.5, 3.3], pigment: [7.5, 4.3],
  "amino-sq": [4.5, 2.1], gsda: [2.5, 5.5], cysda: [4, 5.5],
  "dopal-sq": [4.3, 1], "dopal-q": [5.6, 1], "dopal-h": [4.3, 0], "dopal-qh": [5.6, 0], dopacq: [4.3, -1], protein: [7, 0.5],
  "bq-sq": [0, 7.2], bq14: [1.5, 7.2], thioether: [3, 7.2], "duro-sq": [4.5, 7.2], duro: [6, 7.2],
};

export const branchInfo = {
  metabolism: { title: "Enzymatic catabolism", color: "green" },
  oxidation: { title: "Oxidation and cyclization", color: "accent" },
  competing: { title: "Reduction and thiol branches", color: "amber" },
  dopal: { title: "DOPAL chemistry", color: "violet" },
  oxygen: { title: "Reference scaffolds with oxygen and thiol constants", color: "muted" },
};

export const evidenceType = (reaction) => reaction.evidence.type;
export const sourceOf = (reaction) => sources[reaction.evidence.source];
