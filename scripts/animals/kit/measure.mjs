// Measures an animal's .glb as the game would play it: its size, its clips, and how fast it must go for
// its feet to stay put.

import { readFileSync, statSync } from "node:fs";
import { AnimationMixer, Box3, LoopOnce, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function load(path) {
  const data = readFileSync(path);
  const gltf = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");
  const meshes = [];
  gltf.scene.traverse((o) => o.isMesh && meshes.push(o));
  gltf.scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(gltf.scene);
  const triangles = meshes.reduce((n, m) => n + (m.geometry.index ?? m.geometry.attributes.position).count / 3, 0);
  const joints = new Set(meshes.flatMap((m) => (m.skeleton ? m.skeleton.bones.map((b) => b.name) : []))).size;
  return { scene: gltf.scene, clips: gltf.animations, meshes, box, height: box.max.y - box.min.y, triangles, joints, bytes: statSync(path).size };
}

export const shortName = (clip) => clip.name.replace(/^.*\|/, "");

/** Every point of the animal, at `steps` moments through a clip: `frames[i][k]` is point k as [x, y, z]. */
export function trace(model, clip, steps) {
  const mixer = new AnimationMixer(model.scene);
  const action = mixer.clipAction(clip);
  action.setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const p = new Vector3();
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    mixer.setTime((clip.duration * i) / steps);
    model.scene.updateMatrixWorld(true);
    const points = [];
    for (const m of model.meshes) {
      const count = m.geometry.attributes.position.count;
      for (let k = 0; k < count; k++) {
        m.getVertexPosition(k, p).applyMatrix4(m.matrixWorld);
        points.push([p.x, p.y, p.z]);
      }
    }
    frames.push(points);
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(model.scene);
  return frames;
}

/**
 * What a clip does, in heights of the animal: how low and how high it goes, how far its last moment is
 * from its first, and, where its feet push back along the ground, the speed they go at (`speed`, heights a
 * second) and how much they slide at that speed: `slide`, the share of the ground covered while a foot is down.
 */
export function measureClip(model, clip, steps = Math.max(24, Math.round(clip.duration * 60))) {
  const frames = trace(model, clip, steps);
  const h = model.height;
  const ground = model.box.min.y;
  const dt = clip.duration / steps;
  let [low, high, seam] = [Infinity, -Infinity, 0];
  for (const f of frames) for (const p of f) [low, high] = [Math.min(low, p[1]), Math.max(high, p[1])];
  frames[0].forEach((p, k) => (seam = Math.max(seam, Math.hypot(...p.map((v, a) => v - frames[steps][k][a])))));
  // A point is on the ground while it stays within 1.2% of the animal's height of it.
  const near = ground + h * 0.012;
  const speeds = [];
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < frames[i].length; k++) {
      const [a, b] = [frames[i][k], frames[i + 1][k]];
      if (a[1] > near || b[1] > near) continue;
      speeds.push([(a[2] - b[2]) / dt / h, (b[0] - a[0]) / dt / h]);
    }
  const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
  const speed = middle(speeds.map(([z]) => z));
  const off = speeds.map(([z, x]) => Math.hypot(z - speed, x));
  const slide = speed > 0.05 ? off.reduce((s, v) => s + v, 0) / off.length / speed : 0;
  return { name: shortName(clip), seconds: clip.duration, low: (low - ground) / h, high: (high - ground) / h, seam: seam / h, speed, slide, held: speeds.length };
}
