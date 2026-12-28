# Quinone atlas

A standalone explorer for quinones and their reduced precursors: 57 small molecules, including eight semiquinone radical anions and the dopamine oxidation and metabolism pathway, with zoomable 3D structures, 2D formulas, reaction maps, and source-qualified kinetics and reduction potentials. It is a companion to Biomolecule atlas and shares its viewer, but is an independent repository.

## Run

Requires Node.js 20 or newer. Precomputed structures are included; Python is not needed to use or build the app.

```sh
npm ci
npm run dev        # development server, port 5175
npm run build
npm start          # production preview, port 4175
```

`dist/` can be served by any static host. No API keys, backend or remote structure requests are needed at runtime. Interactive 3D needs WebGL; 2D structures and SDF downloads work without it.

## Contents

- **Molecule library:** benzoquinones, naphthoquinones, anthraquinones, biological quinones (coenzyme Q10, vitamin K forms), catechol/hydroquinone precursors, estrogen quinones, and dopamine, DOPAC and genistein-catechol quinones.
- **Reaction maps:** the hydroquinone / semiquinone / quinone triad, precursor→quinone pairs, eight semiquinone triads, the dopamine metabolism / aminochrome / DOPAL maps, and a reaction ledger covering redox cycling, thiol addition, hydration, cyclization, isomerization, adduction and NQO1 reduction.
- **Kinetics & redox workbench:** a scaffold-conserving fate sandbox anchored to a reported disappearance rate, a one-electron reduction-potential view, and a table of all curated values with CSV export.
- **Evidence & methods:** what each evidence label means, model boundaries and the source library.

## Evidence rules

Curated values live in `src/data/evidence.js`. Each has a unit, conditions, a source and a status:

| Status                  | Meaning                                                    |
| ----------------------- | ---------------------------------------------------------- |
| Measured                | Reported by a primary study for that compound              |
| Derived                 | Calculated here from a reported value, e.g. k = ln(2) / t½ |
| Review value            | Quoted from a review rather than the original measurement  |
| Approximate / Estimated | Order-of-magnitude or pH-scaling summaries                 |
| Assumed                 | Every adjustable competing rate in the sandbox             |

Values are never transferred between compounds: estrone-quinone half-lives are not applied to estradiol quinones, and benzoquinone potentials are not applied to other quinones. A missing value is shown as a data gap.

Quinone disappearance, glutathione trapping or NQO1 activity is not treated as detoxification or safety. Semiquinone radicals are formal structures on parent-quinone coordinates (one resonance form, no optimized geometry, spin density or normal modes). The kinetics sandbox does not model them, oxygen, ROS output, cofactor depletion, transport, doses or disease risk.

## Structures

PubChem isomeric SMILES identify each compound. RDKit ETKDGv3 generates conformers with a fixed seed and the lowest-energy MMFF94s conformer is exported. These are computed geometries, not experimental structures. Quinones without their own record (estrogen, dopamine, DOPAC and genistein-catechol quinones) are explicit graph oxidations of the identified precursor; their links point to the precursor.

To regenerate (optional, needs Python 3.11+ and network access to PubChem):

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/build_structures.py --extended
npm run validate:structures
```

## Normal modes

Each molecule page has a **Normal modes** panel: all 3N−6 vibrations with wavenumber (cm⁻¹), frequency (THz) and period (fs), a clickable stick spectrum, and an animation of the selected mode.

The modes come from `scripts/build_modes.py`: a finite-difference Hessian of the MMFF94s force field at the shipped conformer, mass-weighted, with translations and rotations projected out. They are classical harmonic estimates for an isolated molecule. They are not measured IR or Raman bands, not quantum-chemical frequencies, and carry no intensities; expect errors of tens to hundreds of cm⁻¹. The animation is slowed about 10¹³-fold with exaggerated amplitude.

Very soft torsions whose curvature falls below the finite-difference resolution (under 20 cm⁻¹ and not positive) are omitted and counted as unresolved in the mode file; this affects only long flexible chains.

**Sound.** The panel can play the selected mode as a tone, step through all modes in sequence, or play every mode together as one chord. Each wavenumber is multiplied by the same factor (1 cm⁻¹ → 0.5 Hz, about 36 octaves down), so the pitch intervals are the molecule's computed frequency ratios. Loudness is uniform and does not represent IR or Raman intensity; modes below about 60 cm⁻¹ fall under the audible range.

Regenerate with `.venv/bin/python scripts/build_modes.py` after rebuilding structures.

## Validation

```sh
npm test
npm run validate:structures
npm run build
```

Tests cover half-life recovery, analytic branching, mass conservation, input rejection, evidence-label rules, precursor/quinone formula pairing, asset presence and server-side rendering of every section and molecule. They are not a browser end-to-end suite.

## Principal sources

- Segura-Aguilar et al. (2022), dopamine oxidation, aminochrome, NQO1 and GST M2-2. https://pmc.ncbi.nlm.nih.gov/articles/PMC8868244/
- Masato et al. (2019), dopamine metabolism and DOPAL. https://pmc.ncbi.nlm.nih.gov/articles/PMC6728988/
- Anderson et al. (2011), DOPAL semiquinone and hydrated ortho-quinone. https://pmc.ncbi.nlm.nih.gov/articles/PMC3143656/
- Song & Buettner (2010), semiquinone thermodynamics and kinetics. https://pmc.ncbi.nlm.nih.gov/articles/PMC2936108/
- Butler & Hoey (1992), glutathione and benzoquinones. https://doi.org/10.1016/0891-5849(92)90082-R
- Iverson et al. (1996), estrone quinone half-lives. https://doi.org/10.1021/tx950178c
- Zhang et al. (2009), genistein and estrone quinones. https://doi.org/10.1021/ja806478b
- Segura-Aguilar et al. (2014), dopamine quinone chemistry. https://doi.org/10.1111/jnc.12686
- Bolton & Thatcher (2008), estrogen quinone mechanisms. https://doi.org/10.1021/tx700191p
- Gaikwad et al. (2007) and Chandrasena et al. (2008), NQO1 and its limits.
- Timblin et al. (2021), hydroxyestrogen mitohormesis case study. https://doi.org/10.1038/s42255-021-00392-w

Research and education only; not medical advice.

## GitHub hosting

`Checks` runs tests, structure validation and the build on pushes and pull requests. To publish on GitHub Pages, set **Settings → Pages → Source → GitHub Actions** and run the **Deploy GitHub Pages** workflow manually. To redeploy automatically on every push to `main`, also add the repository variable `PAGES_ENABLED` = `true` (Settings → Secrets and variables → Actions → Variables); without it, pushes skip the deployment.

## Shared data contract

`shared/chem-schema.js` is kept byte-identical in Biomolecule atlas and Quinone atlas and pinned by SHA-256 in `shared/chem-schema.sha256`; `npm test` validates every molecule, source, reference constant and reaction record against it. See `shared/README.md`.


## Workbench features

- **Pathway canvas** (`src/PathwayCanvas.jsx`, `src/data/reactions.js`): pan/zoom map; every arrow has its own evidence record (source, type, temperature, pH, oxygen, rate or an explicit "Not found").
- **Condition explorer** (`src/conditions.js`, `src/ConditionLab.jsx`): oxygen, pH, glutathione, SOD and assumed reductase activity acting on sourced constants. Steps without a sourced constant are switched off and listed; rates are never transferred between compounds. The shaded band is a what-if scaling of sourced constants, not a confidence interval.
- **Open-shell radicals** (`scripts/build_radicals.py`, `public/radicals/`, `scripts/index_radicals.mjs`): UKS PBE0/def2-SVPD gas-phase optimization, stability check and Hessian with PySCF + geomeTRIC. A result is used only if SCF converged, the wavefunction is stable, ⟨S²⟩ is within 0.05 of 0.75 and there are no imaginary modes. Radicals without an accepted result keep the parent-quinone geometry with modes disabled. After adding results run `node scripts/index_radicals.mjs` and `python scripts/build_comparisons.py`.
- **Linked comparison** (`src/Compare.jsx`, `scripts/build_comparisons.py`): curated pairs are atom-mapped by maximum common substructure and rigidly superimposed; cameras are linked; spectra are overlaid only when both mode sets come from the same method.
