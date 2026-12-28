# id, PubChem query, display name, abbreviation, family, subclass, feature, context
CATALOG=[
('bq14','1,4-benzoquinone','1,4-Benzoquinone','p-BQ','Benzoquinones','para-Quinone','Opposite carbonyls on a six-membered ring','Reference electrophilic quinone; reduction and nucleophile addition are competing processes.'),
('bq12','1,2-benzoquinone','1,2-Benzoquinone','o-BQ','Benzoquinones','ortho-Quinone','Adjacent ring carbonyls','Reactive catechol oxidation product. A graph identity does not imply long solution lifetime.'),
('duro','duroquinone','Duroquinone','DQ','Benzoquinones','Methylated para-quinone','Four methyl groups occupy all unsubstituted ring positions','Methyl substitution shifts reduction potential and affects steric accessibility; not a universal toxicity ranking.'),
('thymo','thymoquinone','Thymoquinone','TQ','Benzoquinones','Natural-product quinone','Methyl and isopropyl substituents on a para-quinone','Natural-product redox scaffold. Natural origin does not establish safety or clinical efficacy.'),
('chloranil','chloranil','Chloranil','Chloranil','Benzoquinones','Halogenated para-quinone','Four ring chlorines withdraw electron density','Electron-withdrawing substitution increases the quinone reduction potential; not an exposure recommendation.'),
('nq14','1,4-naphthoquinone','1,4-Naphthoquinone','1,4-NQ','Naphthoquinones','Fused para-quinone','Benzenoid ring fused to a para-quinone','Reference naphthoquinone scaffold; substituents change reduction and adduct chemistry.'),
('nq12','1,2-naphthoquinone','1,2-Naphthoquinone','1,2-NQ','Naphthoquinones','Fused ortho-quinone','Adjacent carbonyls on a fused-ring system','Regioisomer of 1,4-naphthoquinone; rates are not transferred between the two.'),
('menadione','menadione','Menadione','Vitamin K3','Naphthoquinones','Methyl naphthoquinone','2-Methyl substituent with an accessible conjugated position','Synthetic vitamin K-related quinone and redox-cycling research probe; distinct from dietary K1/K2.'),
('juglone','juglone','Juglone','Juglone','Naphthoquinones','Hydroxynaphthoquinone','5-Hydroxy-1,4-naphthoquinone','Plant quinone; hydroxyl placement changes electronic and acid-base properties.'),
('lawsone','lawsone','Lawsone','Lawsone','Naphthoquinones','Hydroxynaphthoquinone','2-Hydroxy-1,4-naphthoquinone','Henna pigment; structural isomer of juglone, not an interchangeable kinetic substrate.'),
('plumbagin','plumbagin','Plumbagin','Plumbagin','Naphthoquinones','Substituted naphthoquinone','5-Hydroxy-2-methyl-1,4-naphthoquinone','Natural-product electrophile with redox and covalent chemistry; cell effects are context-dependent.'),
('lapachol','lapachol','Lapachol','Lapachol','Naphthoquinones','Prenylated naphthoquinone','Hydroxyl and prenyl substituents','Hydrophobic substituent and ionizable phenol change partitioning and chemical behavior.'),
('aq','anthraquinone','Anthraquinone','AQ','Anthraquinones','Three-ring quinone','9,10-dione on a three-ring scaffold','Different conjugation and substitution environment from simple benzoquinones; no generic GSH rate is assigned.'),
('emodin','emodin','Emodin','Emodin','Anthraquinones','Hydroxylated anthraquinone','Three hydroxyls and a methyl substituent','Natural anthraquinone; multiple biochemical activities do not establish an in-vivo benefit.'),
('alizarin','alizarin','Alizarin','Alizarin','Anthraquinones','Dihydroxyanthraquinone','Adjacent phenols on an anthraquinone scaffold','Pigment with metal-binding and acid-base chemistry in addition to the quinone core.'),
('rhein','rhein','Rhein','Rhein','Anthraquinones','Carboxylated anthraquinone','Carboxylic acid and two phenols','Neutral acid graph is shown; ionization and exposure depend on pH and environment.'),
('coq10','ubiquinone-10','Coenzyme Q10','CoQ10','Biological quinones','Ubiquinone','Dimethoxy methyl benzoquinone with ten isoprenoid units','Membrane electron carrier. The displayed isolated conformer is not a membrane configuration or protein-bound pose.'),
('k1','phylloquinone','Phylloquinone','Vitamin K1','Biological quinones','Phylloquinone','Naphthoquinone with phytyl side chain','Vitamin K cycle uses reduction and epoxidation; not modeled by a simple aqueous half-life.'),
('mk4','menaquinone-4','Menaquinone-4','MK-4','Biological quinones','Menaquinone','Naphthoquinone with four isoprenoid units','One specific K2 vitamer; other menaquinone chain lengths are not equivalent identities.'),
('catechol','catechol','Catechol','Catechol','Reduced precursors','ortho-Diphenol','Adjacent phenolic OH groups','Two-electron oxidation gives ortho-benzoquinone. Protonation and metals affect oxidation.'),
('hydroquinone','hydroquinone','Hydroquinone','H2Q','Reduced precursors','para-Diphenol','Opposite phenolic OH groups','Reduced partner of 1,4-benzoquinone. Hydroquinone autoxidation is strongly pH-dependent.'),
('dopamine','dopamine','Dopamine','DA','Reduced precursors','Catecholamine','Catechol with an aminoethyl side chain','Neutral graph is shown; the side-chain amine is predominantly protonated near physiological pH. Quinone cyclization is distinct from the initial oxidation rate.'),
('dopac','3,4-dihydroxyphenylacetic acid','3,4-Dihydroxyphenylacetic acid','DOPAC','Reduced precursors','Catechol acid','Catechol with carboxymethyl substituent','Dopamine metabolite without the intramolecular aminoethyl nucleophile. Neutral acid shown; physiological carboxylate is not enumerated.'),
('2oh-e1','2-hydroxyestrone','2-Hydroxyestrone','2-OHE1','Reduced precursors','Estrogen catechol','C2/C3 catechol; C17 ketone','Hydroxyestrogen examined in Timblin macrophage studies.'),
('4oh-e1','4-hydroxyestrone','4-Hydroxyestrone','4-OHE1','Reduced precursors','Estrogen catechol','C3/C4 catechol; C17 ketone','Timblin mechanistic probe: electrophilic stress, mitochondrial metabolism and inflammatory tolerance.'),
('2oh-e2','2-hydroxyestradiol','2-Hydroxyestradiol','2-OHE2','Reduced precursors','Estrogen catechol','C2/C3 catechol; 17β-alcohol','Oxidation precursor of E2-2,3-quinone, distinct from the estrone analogue.'),
('4oh-e2','4-hydroxyestradiol','4-Hydroxyestradiol','4-OHE2','Reduced precursors','Estrogen catechol','C3/C4 catechol; 17β-alcohol','Oxidation precursor of E2-3,4-quinone; no E1 half-life is silently substituted.'),
('cgen','3prime-hydroxygenistein','3′-Hydroxygenistein','CGen','Reduced precursors','Flavonoid catechol','B-ring 3′/4′ catechol','Precursor of the genistein quinone studied by Zhang et al.'),
]
EXTENDED=[]
DERIVED=[
('2oh-e1','e1q23','Estrone-2,3-quinone','E1-2,3-Q','Estrogen quinones'),
('4oh-e1','e1q34','Estrone-3,4-quinone','E1-3,4-Q','Estrogen quinones'),
('2oh-e2','e2q23','Estradiol-2,3-quinone','E2-2,3-Q','Estrogen quinones'),
('4oh-e2','e2q34','Estradiol-3,4-quinone','E2-3,4-Q','Estrogen quinones'),
('cgen','cgenq','Genistein-3′,4′-quinone','CGenQ','Biogenic intermediates'),
('dopamine','daq','Dopamine ortho-quinone','DAQ','Biogenic intermediates'),
('dopac','dopacq','DOPAC ortho-quinone','DOPAC-Q','Biogenic intermediates'),
]

CATALOG += [
('ldopa','levodopa','L-DOPA','L-DOPA','Dopamine metabolism','Amino-acid precursor','L-amino acid with a catechol ring','Aromatic L-amino-acid decarboxylase forms dopamine. Dopaquinone is a different molecule from dopamine quinone.'),
('dopal','3,4-dihydroxyphenylacetaldehyde','3,4-Dihydroxyphenylacetaldehyde','DOPAL','Dopamine metabolism','Catecholaldehyde','Catechol plus reactive aldehyde','MAO oxidative deamination of dopamine forms DOPAL. ALDH produces DOPAC; aldehyde reduction produces DOPET. The aldehyde hydrates in water.'),
('dopet','hydroxytyrosol','3,4-Dihydroxyphenylethanol','DOPET','Dopamine metabolism','Catechol alcohol','Aldehyde-reduced DOPAL metabolite','Also called hydroxytyrosol. Aldehyde/aldose reductases can divert DOPAL to DOPET; the catechol can still oxidize.'),
('3mt','3-methoxytyramine','3-Methoxytyramine','3-MT','Dopamine metabolism','O-methylated catecholamine','One catechol hydroxyl is methylated','COMT branch from dopamine. MAO and ALDH can convert 3-MT through an aldehyde to homovanillic acid.'),
('hva','homovanillic acid','Homovanillic acid','HVA','Dopamine metabolism','O-methylated acid','Major dopamine catabolic end product','COMT converts DOPAC to HVA. Neutral acid graph shown; this is not an estimate of physiological ionization or metabolic flux.'),
('leuco','leucoaminochrome','Leucoaminochrome','Leuco-AC','Dopamine metabolism','Cyclized catechol','Indoline ring formed by intramolecular amine addition','Dopamine quinone cyclizes to leucoaminochrome, which oxidizes to aminochrome. NQO1 can reduce aminochrome back to this form.'),
('amino','aminochrome','Aminochrome','AC','Dopamine metabolism','Cyclized ortho-quinone','Indoline-5,6-dione','One-electron reduction produces a semiquinone; two-electron NQO1 reduction gives leucoaminochrome. Rearrangement/oxidation contributes to melanin chemistry.'),
('dhi','5,6-dihydroxyindole','5,6-Dihydroxyindole','DHI','Dopamine metabolism','Indole catechol','Aromatic indole from aminochrome rearrangement','Oxidation gives indole-5,6-quinone. Polymerization is heterogeneous, not a single defined neuromelanin structure.'),
('iq','indole-5,6-quinone','Indole-5,6-quinone','IQ','Dopamine metabolism','Indole quinone','Oxidized indole ring system','A quinonoid precursor in heterogeneous melanin formation. Neither the isolated graph nor one rate represents the complete neuromelanin network.'),
('cysda','5-S-cysteinyldopamine','5-S-Cysteinyldopamine','5-S-Cys-DA','Dopamine metabolism','Cysteine adduct','Cysteine sulfur attached to dopamine ring position 5','Cysteine addition to dopamine quinone competes with cyclization. The catechol adduct can reoxidize; conjugation alone is not proof of detoxification.'),
]
DERIVED += [
('ldopa','dopa-q','L-Dopaquinone','DOPA-Q','Dopamine metabolism'),
('dopal','dopal-q','DOPAL ortho-quinone (aldehyde form)','DOPAL-Q','Dopamine metabolism'),
]
HYDRATES=[('dopal','dopal-h','DOPAL aldehyde hydrate','DOPAL·H₂O'),('dopal-q','dopal-qh','DOPAL quinone aldehyde hydrate','DOPAL-Q·H₂O')]
SEMIQUINONES=[
('bq14','bq-sq','1,4-Benzosemiquinone radical anion','p-BSQ•⁻'),
('bq12','bq12-sq','1,2-Benzosemiquinone radical anion','o-BSQ•⁻'),
('duro','duro-sq','Durosemiquinone radical anion','Duro-SQ•⁻'),
('menadione','mena-sq','Menadione semiquinone radical anion','K3-SQ•⁻'),
('daq','da-sq','Dopamine semiquinone (neutral side-chain amine)','DA-SQ•⁻'),
('dopacq','dopac-sq','DOPAC semiquinone (carboxylic-acid form)','DOPAC-SQ•⁻'),
('dopal-q','dopal-sq','DOPAL semiquinone (aldehyde form)','DOPAL-SQ•⁻'),
('amino','amino-sq','Leucoaminochrome semiquinone radical anion','AC-SQ•⁻'),
]
