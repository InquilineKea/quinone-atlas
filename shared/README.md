# Shared chemistry data contract

`chem-schema.js` defines the record shapes both atlases use: sources, molecules,
reference constants, reaction records with per-arrow evidence, quantum results and
normal-mode sets. It is dependency-free and **byte-identical** in

- `InquilineKea/biomolecule-atlas` → `shared/chem-schema.js`
- `InquilineKea/quinone-atlas` → `shared/chem-schema.js`

Each repository stays standalone (no cross-repo package to install). A test in each
repository pins the file's SHA-256, so a change made in one repository fails CI until
the same change is copied to the other and the pinned hash is updated in both.

Adding data: put records in `src/data/`, then run `npm test`. `validateDataset`
rejects unknown units, unknown evidence statuses, reactions whose ends are not a
molecule or a declared heterogeneous endpoint, rate claims without a constant, and
"Not found" rates that carry a number.
