// Builds the library's animals that are made or changed in code.
//
//   npm run animals                       all of them
//   npm run animals -- hare owl           only these
//   npm run animals -- hare --out x.glb   somewhere else than the library
//
// Each is a file beside this one, whose default export gives the animal as a document (./kit/glb.mjs).

import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { write } from "./kit/glb.mjs";

const HERE = new URL("./", import.meta.url);
const LIBRARY = fileURLToPath(new URL("../../assets/library/models/characters/", HERE));
const TOOLS = new Set(["build", "check", "sheet"]);
const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
const all = readdirSync(HERE).filter((f) => f.endsWith(".mjs")).map((f) => f.replace(/\.mjs$/, "")).filter((n) => !TOOLS.has(n));
const names = positionals.length ? positionals : all;
if (values.out && names.length !== 1) throw new Error("--out takes one animal");
for (const name of names) {
  const { default: make } = await import(new URL(`${name}.mjs`, HERE).href);
  const path = values.out ?? `${LIBRARY}animal_${name}.glb`;
  console.log(`${name}: ${((await write(await make(), path)) / 1024).toFixed(0)} KB`);
}
