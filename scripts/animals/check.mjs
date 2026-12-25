// Says what an animal's file holds and what is wrong with it.
//
//   node scripts/animals/check.mjs hare            an animal of the library, by its name
//   node scripts/animals/check.mjs path/to/any.glb
//
// For each clip: `speed` is how fast it must go for its feet to stay put, in heights of the animal a second,
// and `slide` how much they still slide at that speed. Under 5% can't be seen.

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { load, measureClip } from "./kit/measure.mjs";

const LIBRARY = fileURLToPath(new URL("../../assets/library/models/characters/", import.meta.url));
for (const name of process.argv.slice(2)) {
  const path = existsSync(name) ? name : `${LIBRARY}animal_${name}.glb`;
  const m = await load(path);
  const size = m.box.max.clone().sub(m.box.min);
  console.log(`\n${path.split("/").pop()}: ${m.triangles} triangles, ${m.joints} bones, ${m.meshes.length} meshes, ${(m.bytes / 1024).toFixed(0)} KB`);
  console.log(`  at rest: ${size.x.toFixed(3)} wide, ${size.y.toFixed(3)} high, ${size.z.toFixed(3)} long, lowest point at ${m.box.min.y.toFixed(3)}`);
  if (m.triangles > 4500) console.log("  ! more than about 4,000 triangles");
  if (m.bytes > 720 * 1024) console.log("  ! more than about 700 KB");
  for (const c of m.clips) {
    const r = measureClip(m, c);
    const notes = [
      r.low < -0.03 && `! goes ${(-r.low * 100).toFixed(0)}% of its height under the ground`,
      r.seam > 0.01 && `ends ${(r.seam * 100).toFixed(0)}% of its height from where it starts, so it doesn't loop`,
      r.slide > 0.05 && `! feet slide ${(r.slide * 100).toFixed(0)}%`,
    ].filter(Boolean);
    console.log(`  ${r.name.padEnd(18)} ${r.seconds.toFixed(2)} s  from ${r.low.toFixed(2)} to ${r.high.toFixed(2)} high  speed ${r.speed.toFixed(2)}  slide ${(r.slide * 100).toFixed(1)}%  ${notes.join("; ")}`);
  }
}
