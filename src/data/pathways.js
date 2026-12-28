export const semiquinoneTriads = [
  {reduced:'hydroquinone',radical:'bq-sq',quinone:'bq14',note:'SQH• pKa ≈ 4.1 (review main text). Radical anion predominates above that pH; this value is not assigned to other scaffolds.',source:'song'},
  {reduced:'catechol',radical:'bq12-sq',quinone:'bq12',note:'Ortho isomer; do not substitute para-benzoquinone rates.',source:'song'},
  {radical:'duro-sq',quinone:'duro',note:'SQH• pKa ≈ 5.1 (Table A1). Methyl groups alter oxygen electron-transfer kinetics by orders of magnitude.',source:'song'},
  {radical:'mena-sq',quinone:'menadione',note:'Vitamin K3 scaffold, not phylloquinone or a universal vitamin-K rate.',source:'song'},
  {reduced:'dopamine',radical:'da-sq',quinone:'daq',note:'Neutral side-chain amine convention. At physiological pH the amine is largely protonated; net charge and cyclization depend on protonation.',source:'dopalPrimary'},
  {reduced:'dopac',radical:'dopac-sq',quinone:'dopacq',note:'Carboxylic-acid convention. Physiological carboxylate would change net charge; amine-driven dopamine cyclization is absent.',source:'dopalPrimary'},
  {reduced:'dopal',radical:'dopal-sq',quinone:'dopal-q',note:'Unhydrated aldehyde drawings. Aqueous hydration is separate; the NMR-observed quinone aldehyde was hydrated.',source:'dopalPrimary'},
  {reduced:'leuco',radical:'amino-sq',quinone:'amino',note:'One-electron reduction of aminochrome gives leucoaminochrome semiquinone; NQO1 two-electron reduction bypasses the free radical.',source:'dopamine2022'},
];
export const pathwayEndpoints = {
  pigment:{name:'Neuromelanin / melanin network',note:'Heterogeneous pigment, not one molecule. Oxidation, coupling and incorporation of sulfur-containing units are schematic; no single structure or rate is assigned.'},
  gsda:{name:'5-S-Glutathionyldopamine',note:'Schematic conjugate branch; structure not included. Processing can produce cysteinyl-dopamine. Conjugation is not automatically detoxification.'},
  protein:{name:'Protein adducts / cross-links',note:'Aldehyde chemistry (including lysine reactions) and oxidized-catechol chemistry are distinct contributors. No single adduct structure or human disease risk is inferred.'},
  dopachrome:{name:'Cyclodopa / dopachrome branch',note:'L-DOPA retains its carboxyl group; this is not dopamine → aminochrome. Downstream structures are not enumerated here.'},
};
export const dopamineBranches = [
 {id:'metabolism',title:'Enzymatic dopamine metabolism',source:'metabolism',description:'MAO deaminates the side chain; it is not the dopamine → dopamine-quinone oxidation step. COMT methylation and aldehyde oxidation/reduction are separate branches.',steps:[
 ['ldopa','dopamine','AADC · PLP-dependent decarboxylation; CO₂ released'],
 ['dopamine','dopal','MAO · O₂ + H₂O → H₂O₂ + NH₃ (neutral formal balance)'],
 ['dopal','dopac','ALDH · NAD⁺ + H₂O → NADH + H⁺'],
 ['dopal','dopet','Aldehyde/aldose reductases · NAD(P)H'],
 ['dopamine','3mt','COMT · SAM methyl donor'],
 ['dopac','hva','COMT · SAM methyl donor'],
 ['3mt','hva','MAO then ALDH · via methoxy-hydroxyphenylacetaldehyde'],
 ]},
 {id:'oxidation',title:'Dopamine oxidation and cyclization',source:'dopamine2022',description:'Formal redox relationships, not a mandatory single route or measured flux. Oxidants, enzymes, metals, pH and competing nucleophiles control the branching.',steps:[
 ['dopamine','da-sq','One-electron oxidation · proton-coupled'],
 ['da-sq','daq','Further one-electron oxidation'],
 ['daq','leuco','Intramolecular amine addition · reported cyclization k = 0.15 s⁻¹'],
 ['leuco','amino','Oxidation · formal loss of 2 H⁺ + 2 e⁻'],
 ['amino','dhi','Rearrangement / tautomerization · no elementary k assigned'],
 ['dhi','iq','Oxidation · formal loss of 2 H⁺ + 2 e⁻'],
 ['iq','pigment','Oxidative coupling / heterogeneous polymerization'],
 ]},
 {id:'competing',title:'Competing reduction and thiol branches',source:'dopamine2022',description:'The review-reported aminochrome rearrangement/oxidation rate is 0.06 min⁻¹ overall, not a rate for any single arrow below or for pigment accumulation.',steps:[
 ['amino','amino-sq','One-electron reduction · radical / oxygen redox cycling'],
 ['amino','leuco','NQO1 / DT-diaphorase · two-electron NAD(P)H reduction'],
 ['daq','cysda','L-cysteine addition · 5-S regioisomer shown'],
 ['daq','gsda','GSH conjugation · GST M2-2 can catalyze'],
 ['gsda','cysda','Conjugate processing · schematic'],
 ['cysda','pigment','Further oxidation / sulfur-containing pigment chemistry'],
 ['ldopa','dopa-q','Catechol oxidation · distinct from dopamine quinone'],
 ['dopa-q','dopachrome','Cyclization / oxidation · separate L-DOPA branch'],
 ]},
 {id:'dopal',title:'DOPAL: catechol oxidation AND aldehyde chemistry',source:'dopalPrimary',description:'Anderson et al. detected semiquinones by EPR and quinone/hydrate forms by NMR. Their aqueous DOPAL quinone aldehyde was exclusively hydrated; the unhydrated drawing is not the dominant observed solution form.',steps:[
 ['dopal','dopal-sq','One-electron catechol oxidation · EPR-characterized radical'],
 ['dopal-sq','dopal-q','Further oxidation · aldehyde form used as graph convention'],
 ['dopal','dopal-h','Reversible aldehyde hydration · + H₂O'],
 ['dopal-q','dopal-qh','Aldehyde hydration · aqueous NMR-observed quinone form'],
 ['dopal-h','dopal-qh','Catechol oxidation with hydrated aldehyde retained'],
 ['dopac','dopacq','Catechol oxidation; lacks dopamine’s amine nucleophile'],
 ['dopal','protein','Aldehyde-mediated protein modification'],
 ['dopal-qh','protein','Oxidized-catechol chemistry · increased cross-linking in vitro'],
 ]},
];
export const scaffoldLinks = [
 ...semiquinoneTriads.flatMap(t=>[[t.radical,t.quinone],...(t.reduced?[[t.reduced,t.radical]]:[])]),
 ...dopamineBranches.flatMap(b=>b.steps.map(([a,b])=>[a,b]).filter(pair=>!pair.some(id=>pathwayEndpoints[id]))),
];
