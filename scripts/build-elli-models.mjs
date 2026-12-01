// Builds Elli's models from Quaternius's CC0 packs into small GLBs in assets/elli/.
//
//   npm run models -- <Universal Base Characters[Standard] dir> <Animation Library[Standard] dir>
//
// The packs are not committed. Download the free Standard versions from quaternius.com
// (or itch.io and OpenGameArt) and unzip them. Texture resizing uses macOS `sips`.

import { NodeIO } from "@gltf-transform/core";
import { dedup, prune, resample } from "@gltf-transform/functions";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const [ubcDir, ualDir] = process.argv.slice(2);
if (!ubcDir || !ualDir) {
  console.error("Usage: npm run models -- <Universal Base Characters dir> <Animation Library dir>");
  process.exit(1);
}
const OUT = fileURLToPath(new URL("../assets/elli/", import.meta.url));
const io = new NodeIO();

/** The clips Elli needs, as named in the Animation Library. */
const CLIPS = [
  "Idle_Loop",
  "Walk_Loop",
  "Jog_Fwd_Loop",
  "Jump_Start",
  "Jump_Loop",
  "Jump_Land",
];

/**
 * The Animation Library's Godot export names bones the Rigify way (DEF-hips), the base
 * characters the Unreal way (pelvis). Both rigs share bone axes, so renaming is enough.
 */
function ueName(def) {
  const fixed = {
    root: "root",
    "DEF-hips": "pelvis",
    "DEF-spine.001": "spine_01",
    "DEF-spine.002": "spine_02",
    "DEF-spine.003": "spine_03",
    "DEF-neck": "neck_01",
    "DEF-head": "Head",
  };
  if (def in fixed) return fixed[def];
  const m = /^DEF-(shoulder|upper_arm|forearm|hand|thigh|shin|foot|toe)\.(L|R)$/.exec(def);
  if (m) {
    const part = { shoulder: "clavicle", upper_arm: "upperarm", forearm: "lowerarm", hand: "hand", thigh: "thigh", shin: "calf", foot: "foot", toe: "ball" }[m[1]];
    return `${part}_${m[2].toLowerCase()}`;
  }
  const f = /^DEF-(?:f_)?(index|middle|pinky|ring|thumb)\.(\d\d)\.(L|R)$/.exec(def);
  if (f) return `${f[1]}_${f[2]}_${f[3].toLowerCase()}`;
  return null;
}

function resizeImage(texture, size, format) {
  const dir = mkdtempSync(join(tmpdir(), "elli-tex-"));
  const src = join(dir, "in.png");
  const dst = join(dir, format === "jpeg" ? "out.jpg" : "out.png");
  writeFileSync(src, texture.getImage());
  const args = ["-Z", String(size), src, "--out", dst];
  if (format === "jpeg") args.unshift("-s", "format", "jpeg", "-s", "formatOptions", "85");
  execFileSync("sips", args, { stdio: "ignore" });
  texture.setImage(readFileSync(dst)).setMimeType(format === "jpeg" ? "image/jpeg" : "image/png");
}

async function write(doc, name) {
  await doc.transform(prune({ keepLeaves: true }), dedup());
  const path = join(OUT, name);
  await io.write(path, doc);
  console.log(`${name}: ${(statSync(path).size / 1024).toFixed(0)} KB`);
}

// The body: the free kit's female base, untextured and without eyes or eyebrows, since
// figures are faceless. Elli's app gives it placeholder clothing colours in a shader.
async function body() {
  // Read the JSON without its images: one of them is missing from the kit, and none are used.
  const dir = join(ubcDir, "Base Characters/Godot - UE");
  const json = JSON.parse(readFileSync(join(dir, "Superhero_Female_FullBody.gltf"), "utf8"));
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const material of json.materials ?? []) {
    delete material.normalTexture;
    delete material.pbrMetallicRoughness?.baseColorTexture;
    delete material.pbrMetallicRoughness?.metallicRoughnessTexture;
  }
  const resources = Object.fromEntries(json.buffers.map((b) => [b.uri, readFileSync(join(dir, b.uri))]));
  const doc = await io.readJSON({ json, resources });
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (mesh && mesh.getName() !== "Superhero_Female") node.setMesh(null).setSkin(null);
  }
  await write(doc, "elli-body.glb");
}

// Hair in buns, which Jaan chose on 1 December, skinned to the Head bone of the same skeleton.
async function hair(style) {
  const doc = await io.read(join(ubcDir, `Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/${style}.gltf`));
  for (const texture of doc.getRoot().listTextures()) {
    resizeImage(texture, 512, "jpeg");
    texture.setURI("");
  }
  await write(doc, `elli-${style.toLowerCase().replace("_", "-")}.glb`);
}

// The clips: renamed onto the base character's bones, rotations only except for the
// pelvis, so the clips never stretch bones to the mannequin's lengths.
async function clips() {
  const doc = await io.read(join(ualDir, "Godot/AnimationLibrary_Godot_Standard.glb"));
  const root = doc.getRoot();
  for (const node of root.listNodes()) {
    if (node.getMesh()) node.setMesh(null).setSkin(null);
    const name = ueName(node.getName());
    if (name) node.setName(name);
  }
  for (const anim of root.listAnimations()) {
    if (!CLIPS.includes(anim.getName())) {
      for (const channel of anim.listChannels()) channel.dispose();
      for (const sampler of anim.listSamplers()) sampler.dispose();
      anim.dispose();
      continue;
    }
    for (const channel of anim.listChannels()) {
      const node = channel.getTargetNode();
      const path = channel.getTargetPath();
      const keep = path === "rotation" || (path === "translation" && node?.getName() === "pelvis");
      if (!keep) {
        channel.getSampler()?.dispose();
        channel.dispose();
      }
    }
  }
  await doc.transform(resample({ tolerance: 1e-4 }));
  for (const anim of root.listAnimations()) {
    const times = anim.listSamplers().map((s) => s.getInput()?.getMax([])[0] ?? 0);
    console.log(`  ${anim.getName()}: ${Math.max(...times).toFixed(2)} s, ${anim.listChannels().length} channels`);
  }
  await write(doc, "elli-clips.glb");
}

console.log(`Reading ${basename(ubcDir)} and ${basename(ualDir)}`);
await body();
await hair("Hair_Buns");
await clips();
