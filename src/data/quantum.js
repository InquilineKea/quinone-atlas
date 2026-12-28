// Merges accepted open-shell results into molecule records.
export const mergeQuantum = (list, results) =>
  list.map((m) => {
    const q = results[m.id];
    if (!q || !q.accepted || !m.radicalElectrons) return m;
    return {
      ...m,
      atoms: m.atoms.map((a, i) => ({ ...a, pos: q.positions[i] })),
      quantum: q,
      context: m.context.replace("Coordinates are borrowed from the parent, not a radical geometry optimization.", "Geometry is a gas-phase open-shell DFT optimization of the isolated anion."),
      normalModesAvailable: true,
      normalModesReason: undefined,
      modesPath: "radicals",
    };
  });

