import type { Material, Mesh, MeshStandardMaterial, Object3D } from "three";
import { opacityAt } from "../lib/level/fading";
import { willWear } from "./gpu/standIns";

/**
 * The layer of what has faded away. The picture's camera doesn't look at it, and the sun's and the moon's do
 * (./Atmosphere.tsx), so a roof that is gone still shades the room under it. It was drawn at no strength once,
 * and cost as much as when it shows: every point of a smithy's roof and wall, with its wood and its lamps.
 */
export const AWAY = 1;
/** What the sun and the moon look at for their shadows: all that the picture's camera does, and what has faded away. */
export const SHADED_BY = (1 << 0) | (1 << AWAY);

/** For the `userData` of what is never solid, as smoke, which goes by its own material's `opacity`. */
export const CLEAR = { clear: true } as const;

/** A mesh that fades. It has a second material for when it is part gone, as one that changes from solid to see-through has its shader put together anew, for which play stands still. */
interface FadingMesh {
  mesh: Mesh;
  solid: MeshStandardMaterial;
  through: MeshStandardMaterial;
}

/**
 * What fades (../lib/level/fading.ts): a shape hidden from some locations, as a room's roof and the
 * walls that face the camera, or a room's door. A hidden shape is still drawn into the shadows
 * and still blocks, so a hidden roof keeps shading the room under it. A door takes its shadow with
 * it. Nothing else fades: not for standing between the camera and Elli, which a glow of her answers
 * instead (./glow.ts).
 */
export interface Fader {
  meshes: FadingMesh[];
  /** What is never solid (`CLEAR`), which stays clear all the while. */
  clear: (Mesh & { material: Material })[];
  /** What it fades with, by `wallsKey` or `doorKey`. */
  key: string;
  /** The meshes whose shadows go with it. */
  shadows: Mesh[];
  /** How far gone it is now, from 0 to 1. */
  gone: number;
}

export const faders = new Set<Fader>();

/** All under `object` as what fades with `key`, whole as yet. */
export function faderOf(object: Object3D, key: string, withShadows: boolean): Fader {
  const fader: Fader = { meshes: [], clear: [], key, shadows: [], gone: 0 };
  const throughs = new Map<Material, MeshStandardMaterial>();
  object.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.clear) {
      const clear = mesh as Fader["clear"][number];
      clear.material.opacity = 1;
      fader.clear.push(clear);
      return;
    }
    if (withShadows && mesh.castShadow) fader.shadows.push(mesh);
    if (Array.isArray(mesh.material)) return;
    const solid = mesh.material as MeshStandardMaterial;
    // All of it is solid while it is whole.
    if (solid.opacity < 1) Object.assign(solid, { opacity: 1, transparent: false, depthWrite: true, needsUpdate: true });
    let through = throughs.get(solid);
    if (!through) {
      through = solid.clone();
      Object.assign(through, { transparent: true, depthWrite: false });
      throughs.set(solid, through);
    }
    fader.meshes.push({ mesh, solid, through });
    // Both, as it may have faded away by the time the level opens, where play goes on inside a room.
    willWear(mesh, () => through, () => solid);
  });
  return fader;
}

/** Shows what fades as it is `gone` of the way. */
export function fadeTo(f: Fader, gone: number): void {
  if (gone === f.gone) return;
  f.gone = gone;
  const opacity = opacityAt(gone);
  const layer = gone < 1 ? 0 : AWAY;
  for (const mesh of f.shadows) mesh.castShadow = gone < 0.5;
  for (const mesh of f.clear) {
    mesh.material.opacity = 1 - gone;
    mesh.layers.set(layer);
  }
  for (const { mesh, solid, through } of f.meshes) {
    through.opacity = opacity;
    mesh.material = opacity < 1 ? through : solid;
    mesh.layers.set(layer);
  }
}

/** Puts everything back as it was before it could fade. */
export function unfade(f: Fader): void {
  fadeTo(f, 0);
  for (const { through } of f.meshes) through.dispose();
}
