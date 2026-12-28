// Collects accepted open-shell results into src/data/radicals.json (geometry, spin
// populations, diagnostics). Mode vectors stay in public/radicals/ and load on demand.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
const dir = new URL("../public/radicals/", import.meta.url), out = {};
if (existsSync(dir))
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const q = JSON.parse(readFileSync(new URL(f, dir)));
    if (!q.accepted) continue;
    const { modes, ...rest } = q;
    out[q.id] = { ...rest, modeCount: modes.length };
    // SDF download with the optimized coordinates (V2000 atom block, fixed columns).
    const sdf = readFileSync(new URL(`../public/structures/${q.id}.sdf`, import.meta.url), "utf8").split("\n");
    q.positions.forEach((p, i) => (sdf[4 + i] = p.map((v) => v.toFixed(4).padStart(10)).join("") + sdf[4 + i].slice(30)));
    sdf[1] = "     PySCF          3D";
    sdf[2] = "UKS PBE0/def2-SVPD gas-phase optimized geometry of the radical anion";
    writeFileSync(new URL(`${q.id}.sdf`, dir), sdf.join("\n"));
  }
writeFileSync(new URL("../src/data/radicals.json", import.meta.url), JSON.stringify(out));
console.log("accepted:", Object.keys(out).join(", ") || "none");
