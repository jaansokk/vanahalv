// The animals made here: one for each file beside the tools in this folder's parent.

import { readdirSync } from "node:fs";

const TOOLS = new Set(["build", "check", "sheet"]);
export const ANIMALS = readdirSync(new URL("../", import.meta.url))
  .filter((f) => /^[a-z_]+\.mjs$/.test(f))
  .map((f) => f.replace(/\.mjs$/, ""))
  .filter((n) => !TOOLS.has(n));
