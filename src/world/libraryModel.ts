import { AnimationMixer, Box3, MeshStandardMaterial, Sphere, type AnimationClip, type Material, type Mesh, type Object3D, type SkinnedMesh } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { MutedTone } from "../lib/casting";
import { relaxArms, repairSkinWeights } from "../lib/pose";

// A model of the asset library as the game shows it, shared by the cast, the items and the hiding
// place in a scene and developer mode's gallery, so the gallery shows a model as a scene does.

/**
 * Muted and faceless, so models from mixed packs read as one cast under the scene's light and
 * fog, as the asset library's README intends. Elli alone keeps her own detail. The items are a
 * warmer, lighter wood-brown, with a faint glow, so that something to go up to reads in the dusk,
 * as the boxes did; the props, such as the hiding place, a dark moss-grey, like the clearing's
 * silhouettes. *Claude's choice, to revisit.*
 */
export const MUTED: Record<MutedTone, MeshStandardMaterial> = {
  human: new MeshStandardMaterial({ color: "#3b3934", roughness: 0.92 }),
  animal: new MeshStandardMaterial({ color: "#3f3a31", roughness: 0.95 }),
  supernatural: new MeshStandardMaterial({ color: "#33363f", roughness: 0.9 }),
  item: new MeshStandardMaterial({ color: "#8f7351", emissive: "#5a3510", emissiveIntensity: 0.55, roughness: 0.8 }),
  prop: new MeshStandardMaterial({ color: "#363a30", roughness: 0.95 }),
};

const CAST_KINDS = new Set(["human", "animal", "supernatural"]);

/** The muted material for a cast member of `kind`, the human figures' for a kind without one. */
export function mutedFor(kind: string): MeshStandardMaterial {
  return CAST_KINDS.has(kind) ? MUTED[kind as MutedTone] : MUTED.human;
}

/** The clip a figure idles with: a plain idle, never a weapon's. A fish, or a bird that is never seen to stand, swims or flies on the spot. */
export function idleClip(clips: readonly AnimationClip[]): AnimationClip | undefined {
  const plain = clips.filter((c) => /idle/i.test(c.name) && !/sword|gun|attack/i.test(c.name));
  return plain.find((c) => /\|idle$/i.test(c.name) || /^idle$/i.test(c.name)) ?? plain[0] ?? clips.find((c) => /(\||_)(swim|flying)$/i.test(c.name));
}

/** How much room a model is given round its standing size for what its clips do, before it counts as out of view. */
const ROOM = 2;

/** Leaves every mesh of a model out of the picture only when all of it is well out of view: a skinned mesh's own bounds stay where it was modelled. */
export function boundWhole(model: Object3D, box: Box3): void {
  const whole = box.getBoundingSphere(new Sphere());
  whole.radius *= ROOM;
  model.traverse((o) => {
    const mesh = o as Mesh & { boundingSphere?: Sphere };
    if (mesh.isMesh) mesh.boundingSphere = whole.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
  });
}

/**
 * Lets go of what a copy that is taken away holds on the chip: its bones, and what three keeps of each piece to
 * draw it with. React Three Fiber does it for what it makes itself, and never for a `<primitive>`. The copy's
 * shapes and surfaces are the loaded model's, which the next copy wears too.
 */
export function discardCopy(model: Object3D): void {
  model.traverse((o) => {
    (o as Partial<SkinnedMesh>).skeleton?.dispose();
    o.dispose();
  });
}

export interface PreparedModel {
  model: Object3D;
  /** Plays the figure's idle clip, if it has one. */
  mixer: AnimationMixer;
  /** The model's bounds as it stands, before any scaling. */
  box: Box3;
}

/**
 * A copy of a loaded model, standing as the game shows it: in `material` on every mesh, or in its
 * own materials when that is null, playing its idle clip, or with its arms lowered from the
 * T-pose when it has none.
 */
export function prepareModel(scene: Object3D, animations: readonly AnimationClip[], material: Material | null): PreparedModel {
  const model = clone(scene);
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh) {
      const weights = mesh.geometry.getAttribute("skinWeight");
      if (weights && "setXYZW" in weights) repairSkinWeights(weights);
      if (material) mesh.material = material;
      mesh.castShadow = true;
    }
  });
  const clip = idleClip(animations);
  if (!clip) relaxArms(model);
  // A skinned mesh measures through its bones, so their world matrices must be current first,
  // or a fresh clone measures as if lying down.
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model);
  boundWhole(model, box);
  const mixer = new AnimationMixer(model);
  if (clip) mixer.clipAction(clip).play();
  return { model, mixer, box };
}

/** Gives every mesh of `model` copies of its own materials, each once, and returns them. */
export function ownCopies(model: Object3D): MeshStandardMaterial[] {
  const copies = new Map<Material, Material>();
  const copyOf = (m: Material) => copies.get(m) ?? copies.set(m, m.clone()).get(m)!;
  model.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copyOf) : copyOf(mesh.material);
  });
  return [...copies.values()] as MeshStandardMaterial[];
}
