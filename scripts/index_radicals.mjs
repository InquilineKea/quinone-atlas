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
  }
writeFileSync(new URL("../src/data/radicals.json", import.meta.url), JSON.stringify(out));
console.log("accepted:", Object.keys(out).join(", ") || "none");
