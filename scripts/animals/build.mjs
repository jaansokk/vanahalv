// Builds the library's animals that are made or changed in code.
//
//   npm run animals                       all of them
//   npm run animals -- hare owl           only these
//   npm run animals -- hare --out x.glb   somewhere else than the library
//
// Each is a file beside this one, whose default export gives the animal as a document (./kit/glb.mjs).

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ANIMALS } from "./kit/animals.mjs";
import { write } from "./kit/glb.mjs";

const HERE = new URL("./", import.meta.url);
const LIBRARY = fileURLToPath(new URL("../../assets/library/models/characters/", HERE));
const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
const names = positionals.length ? positionals : ANIMALS;
if (values.out && names.length !== 1) throw new Error("--out takes one animal");
if (names.length > 1) {
  // Each in a process of its own: what thins the meshes keeps something from one to the next, and would make the next a little different.
  for (const name of names) execFileSync(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: "inherit" });
} else {
  const [name] = names;
  const { default: make } = await import(new URL(`${name}.mjs`, HERE).href);
  const path = values.out ?? `${LIBRARY}animal_${name}.glb`;
  console.log(`${name}: ${((await write(await make(), path)) / 1024).toFixed(0)} KB`);
}
