export function filterMolecules(list, query, family) {
  const q = query.trim().toLowerCase();
  return list.filter(
    (m) =>
      (family === "All molecules" || m.family === family) &&
      (!q ||
        [
          m.name,
          m.short,
          m.formula,
          m.subclass,
          m.context,
          m.smiles,
          m.provenance.cid,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)),
  );
}
