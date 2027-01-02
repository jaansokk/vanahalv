// Draws the picture without one of its parts, to weigh it (../../lib/bench/weigh.ts). Each change gives back
// what undoes it.

import type { RootState } from "@react-three/fiber";
import { SkinnedMesh, type DirectionalLight, type Material, type Mesh, type Object3D } from "three";
import type { Tried } from "../../lib/bench/weigh";
import { BENCH } from "./mode";

/** A layer that no camera sees, and no light's either. */
const UNSEEN = 30;

/** What a thing in the picture counts as, by the names the game gives its materials. */
export function kindOf(o: Mesh): Tried | null {
  const m = [o.material].flat()[0] as Material & { isNodeMaterial?: boolean; isMeshStandardMaterial?: boolean };
  if (m.name === "land") return "ground";
  if (m.name.startsWith("land-water")) return "air";
  if (m.name === "sway") return "grass";
  if (m.name === "leaves" || m.name === "fringe") return "leaves";
  // Mist, sky, the picture behind and Elli's glow have materials that take no light.
  if (!m.isMeshStandardMaterial) return "air";
  return o instanceof SkinnedMesh ? "people" : "things";
}

function hidden(scene: Object3D, kind: Tried): () => void {
  const undo: (() => void)[] = [];
  scene.traverse((o) => {
    if (!(o as Mesh).isMesh || kindOf(o as Mesh) !== kind) return;
    const { mask } = o.layers;
    o.layers.set(UNSEEN);
    undo.push(() => void (o.layers.mask = mask));
  });
  return () => undo.forEach((u) => u());
}

function sharpened(state: RootState, ratio: number): () => void {
  const was = { asked: BENCH!.ratio.now, drawn: state.viewport.dpr };
  BENCH!.ratio.now = ratio;
  state.setDpr(ratio);
  return () => {
    BENCH!.ratio.now = was.asked;
    state.setDpr(was.drawn);
  };
}

/** The shadows stay as they last were: only the drawing of their map is left out. */
function still(scene: Object3D): () => void {
  const lights: DirectionalLight[] = [];
  scene.traverse((o) => void ((o as DirectionalLight).isLight && (o as DirectionalLight).shadow && lights.push(o as DirectionalLight)));
  const was = lights.map((l) => l.shadow.autoUpdate);
  for (const l of lights) l.shadow.autoUpdate = false;
  return () => lights.forEach((l, i) => (l.shadow.autoUpdate = was[i]!));
}

export function without(state: RootState, what: Tried): () => void {
  if (what === "sharp-1.5") return sharpened(state, 1.5);
  if (what === "sharp-1") return sharpened(state, 1);
  if (what === "shadows") return still(state.scene);
  return hidden(state.scene, what);
}
