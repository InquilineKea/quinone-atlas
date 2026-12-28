// The molecule library with accepted open-shell quantum results merged in.
// A radical without an accepted result keeps its parent-quinone geometry and stays mode-less.
import base from "./molecules.json";
import radicals from "./radicals.json";

import { mergeQuantum } from "./quantum.js";

export default mergeQuantum(base, radicals);
