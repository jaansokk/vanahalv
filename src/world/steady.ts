// What keeps the ground and the surfaces from flickering in a picture of few pixels. A pattern finer than
// the pixels gives each of them a colour by chance, and another one as soon as the camera moves. So a
// pattern stops where it is too fine to see. A trial of the measuring mode (./bench/README.md): the shaders
// have it only while `CALM` is defined, so the game itself pays nothing for it.

import type { Material, Mesh, Object3D } from "three";

/** For the shaders: how much to draw of a pattern of which a pixel covers so many cells. It starts to go at 0.4 and is gone at 1.2. */
export const seenOf = (cells: string): string => `( 1.0 - smoothstep( 0.4, 1.2, ${cells} ) )`;

/** Marks a material whose shaders know `CALM`. */
export function canBeCalm<M extends Material>(material: M): M {
  material.userData.canBeCalm = true;
  return material;
}

/** Calms the patterns of everything in `scene`, or draws them to their end again, as the game does. */
export function steady(scene: Object3D, on: boolean): void {
  scene.traverse((o) => {
    for (const m of [(o as Partial<Mesh>).material ?? []].flat()) {
      if (!m.userData.canBeCalm || ("CALM" in (m.defines ?? {})) === on) continue;
      const { CALM: _, ...others } = (m.defines ?? {}) as Record<string, unknown>;
      m.defines = on ? { ...others, CALM: "" } : others;
      m.needsUpdate = true;
    }
  });
}
