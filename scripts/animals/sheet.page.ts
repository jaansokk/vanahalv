// The page ./sheet.mjs draws a sheet with: each cell a model at a moment of a clip, seen as asked.

import {
  AgXToneMapping, AnimationMixer, Box3, CapsuleGeometry, CircleGeometry, Color, DirectionalLight, FogExp2, Group, HemisphereLight, LoopOnce, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NoToneMapping, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, Vector3, WebGLRenderer, type AnimationClip, type Object3D,
  type SkinnedMesh,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { ISO_FOG, presetFor } from "../../src/lib/atmosphere";
import { FOV, ISO_OFFSET, SIDE_OFFSET } from "../../src/lib/controls";
import type { TimeOfDay } from "../../src/lib/timeOfDay";

export interface Cell {
  label: string;
  model: number;
  /** A clip by its short name, and how far through it, 0 to 1. Without one the model stands at rest. */
  clip?: string;
  at?: number;
  /** Where it is seen from. "iso" and "side-game" are the game's two cameras at their real distance. */
  view: "side" | "front" | "back" | "top" | "quarter" | "iso" | "side-game";
  look: "own" | "muted" | "guide" | "black";
  time?: TimeOfDay;
  /** Which way it faces, degrees about the vertical, 0 as the view has it. */
  yaw?: number;
  /** Moves the ground's marks back by its clip's speed, metres a second, so a planted foot stays over its mark and the model in the picture. */
  speed?: number;
  /** A figure of Elli's height beside it. */
  elli?: boolean;
  /** Metres the ground's marks are apart. */
  marks?: number;
}
interface Spec { cells: Cell[]; models: { data: string; height: number | null }[]; size: [number, number]; columns: number; zoom: number }

const MUTED = { muted: { color: "#3f3a31", roughness: 0.95 }, guide: { color: "#b8a27e", emissive: "#3a2a14", emissiveIntensity: 0.6, roughness: 0.9 } };
const spec = (window as unknown as { SPEC: Spec }).SPEC;
const [W, H] = spec.size;
const rows = Math.ceil(spec.cells.length / spec.columns);
const canvas = document.createElement("canvas");
document.body.append(canvas);
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W * spec.columns, H * rows);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
renderer.setScissorTest(true);

const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
const loader = new GLTFLoader();
const models = await Promise.all(spec.models.map(async (m) => ({ gltf: await loader.parseAsync(bytes(m.data), ""), height: m.height })));
const short = (c: AnimationClip) => c.name.replace(/^.*\|/, "");

/** The bounds of all a clip shows, so wings that open stay in the picture and each moment is as large as the next. */
const swept = new Map<string, Box3>();
function sweep(model: Object3D, mixer: AnimationMixer, clip: AnimationClip, key: string): Box3 {
  const known = swept.get(key);
  if (known) return known;
  const all = new Box3();
  for (let i = 0; i <= 12; i++) {
    mixer.setTime((clip.duration * i) / 12);
    model.updateMatrixWorld(true);
    model.traverse((o) => void ((o as SkinnedMesh).isSkinnedMesh && (o as SkinnedMesh).computeBoundingBox()));
    all.union(new Box3().setFromObject(model));
  }
  swept.set(key, all);
  return all;
}

/** A cell's model at its moment, with its bounds and how far it has gone by then. */
function stand(cell: Cell): { group: Group; box: Box3; gone: number } {
  const { gltf, height } = models[cell.model]!;
  const model = clone(gltf.scene) as Object3D;
  model.updateMatrixWorld(true);
  const rest = new Box3().setFromObject(model);
  const scale = height ? height / (rest.max.y - rest.min.y) : 1;
  const material = cell.look === "own" ? null : cell.look === "black" ? new MeshBasicMaterial({ color: "#000" }) : new MeshStandardMaterial(MUTED[cell.look]);
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    if (material) mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = cell.look !== "black";
    mesh.frustumCulled = false;
  });
  const group = new Group();
  model.scale.setScalar(scale);
  model.position.y = -rest.min.y * scale;
  group.add(model);
  let shows: Box3 | null = null;
  let gone = 0;
  if (cell.clip) {
    const clip = gltf.animations.find((c) => short(c) === cell.clip);
    if (!clip) throw new Error(`no clip ${cell.clip}: ${gltf.animations.map(short).join(", ")}`);
    const mixer = new AnimationMixer(model);
    const action = mixer.clipAction(clip);
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    if (cell.view !== "iso" && cell.view !== "side-game") shows = sweep(model, mixer, clip, `${cell.model} ${cell.clip}`);
    // Swept to its end, the clip has stopped there.
    action.paused = false;
    mixer.setTime(clip.duration * (cell.at ?? 0));
    if (cell.speed) gone = cell.speed * clip.duration * (cell.at ?? 0);
  }
  group.rotation.y = ((cell.yaw ?? 0) * Math.PI) / 180;
  group.updateMatrixWorld(true);
  if (shows) return { group, box: shows.clone(), gone };
  const box = rest.clone();
  box.min.multiplyScalar(scale);
  box.max.multiplyScalar(scale);
  box.translate(new Vector3(0, -rest.min.y * scale, 0));
  return { group, box, gone };
}

const labels = document.createElement("div");
document.body.append(labels);
spec.cells.forEach((cell, i) => {
  const [x, y] = [(i % spec.columns) * W, Math.floor(i / spec.columns) * H];
  const scene = new Scene();
  const { group, box, gone } = stand(cell);
  scene.add(group);
  const size = box.getSize(new Vector3());
  const middle = box.getCenter(new Vector3());
  const radius = size.length() / 2;
  const game = cell.view === "iso" || cell.view === "side-game";
  const preset = presetFor({ time: cell.time ?? "sunset", weather: "fog" });
  const lit = game || cell.time !== undefined;
  const flat = cell.look === "black";
  scene.background = new Color(flat ? "#e9e7e2" : lit ? preset.fogColor : "#83868c");
  if (lit && !flat) scene.fog = new FogExp2(preset.fogColor, preset.fogDensity * (cell.view === "iso" ? ISO_FOG : 1));
  scene.add(lit ? new HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity) : new HemisphereLight("#ffffff", "#6c6a65", 1.6));
  const key = new DirectionalLight(lit ? preset.keyColor : "#ffffff", lit ? preset.keyIntensity : 2.2);
  key.position.copy(lit ? new Vector3(...preset.keyPosition) : new Vector3(1.4, 2.2, 1.2)).normalize().multiplyScalar(radius * 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const e = radius * 2.2;
  Object.assign(key.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: radius * 0.5, far: radius * 14 });
  key.shadow.normalBias = radius * 0.01;
  scene.add(key);
  if (!flat) {
    const ground = new Mesh(new CircleGeometry(game ? 40 : radius * 30, 48), new MeshStandardMaterial({ color: lit ? "#4f5140" : "#9a9c9f", roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
  }
  if (cell.marks) {
    // Marks across the way it goes, so a foot that slides can be seen to.
    const under = Math.round(gone / cell.marks);
    for (let k = under - 18; k <= under + 18; k++) {
      const mark = new Mesh(new PlaneGeometry(size.x * 3, cell.marks * 0.06), new MeshBasicMaterial({ color: k % 5 ? "#5b5d62" : "#b3452e" }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(0, radius * 0.002, k * cell.marks - gone);
      const turned = new Group();
      turned.rotation.y = group.rotation.y;
      turned.add(mark);
      scene.add(turned);
    }
  }
  if (cell.elli) {
    // About Elli's size: 1.15 m high.
    const skin = flat ? new MeshBasicMaterial({ color: "#777" }) : new MeshStandardMaterial({ color: "#8c7f73", roughness: 0.9 });
    const trunk = new Mesh(new CapsuleGeometry(0.15, 0.6, 4, 10), skin);
    trunk.position.y = 0.45;
    const head = new Mesh(new SphereGeometry(0.13, 12, 10), skin);
    head.position.y = 1.02;
    const figure = new Group();
    figure.add(trunk, head);
    figure.position.set(game ? (cell.view === "iso" ? -1 : -(size.z / 2 + 0.6)) : 0, 0, 0);
    if (!game) figure.position.set(cell.view === "side" || cell.view === "quarter" ? 0 : size.x / 2 + 0.4, 0, cell.view === "side" || cell.view === "quarter" ? -(size.z / 2 + 0.4) : 0);
    figure.traverse((o) => (o.castShadow = true));
    scene.add(figure);
  }
  const camera = new PerspectiveCamera(30, W / H, radius / 50, 200);
  if (game) {
    const o = cell.view === "iso" ? ISO_OFFSET : SIDE_OFFSET;
    camera.fov = FOV[cell.view === "iso" ? "iso" : "side"];
    camera.aspect = 1920 / 1080;
    camera.position.set(o.x, o.y, o.z);
    camera.lookAt(0, cell.view === "iso" ? 0.4 : 0.8, 0);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    // The cell is cut from a 1080p screen at its own pixels, or `zoom` times closer.
    const [cw, ch] = [W / spec.zoom, H / spec.zoom];
    const seen = middle.clone().project(camera);
    camera.setViewOffset(1920, 1080, (seen.x * 0.5 + 0.5) * 1920 - cw / 2, (-seen.y * 0.5 + 0.5) * 1080 - ch / 2, cw, ch);
  } else {
    const VIEWS: Record<string, [number, number, number]> = { side: [1, 0.06, 0], front: [0, 0.08, 1], back: [0, 0.08, -1], top: [0, 1, 0.001], quarter: [0.75, 0.45, 0.8] };
    const from = VIEWS[cell.view] ?? VIEWS.side!;
    const far = (radius / Math.sin((15 * Math.PI) / 180)) * 0.86 * (cell.elli ? 1.35 : 1) / spec.zoom;
    const aim = cell.elli ? new Vector3(middle.x, Math.max(middle.y, 0.5), middle.z) : middle;
    camera.position.copy(aim).add(new Vector3(...from).normalize().multiplyScalar(far));
    camera.lookAt(aim);
  }
  camera.updateProjectionMatrix();
  renderer.toneMapping = lit && !flat ? AgXToneMapping : NoToneMapping;
  const bottom = H * rows - y - H;
  renderer.setViewport(x, bottom, W, H);
  renderer.setScissor(x, bottom, W, H);
  renderer.render(scene, camera);
  const label = document.createElement("span");
  label.textContent = cell.label;
  label.style.cssText = `position:absolute;left:${x + 6}px;top:${y + 4}px;font:12px/1.2 system-ui;color:${flat ? "#333" : "#fff"};text-shadow:${flat ? "none" : "0 0 3px #000"}`;
  labels.append(label);
});
document.title = "drawn";
