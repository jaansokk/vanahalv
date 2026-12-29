// What a thing in the picture is, for the measuring mode to leave it out or draw it plainly.

import { SkinnedMesh, type Material, type Object3D } from "three";

export type Part = "ground" | "water" | "plants" | "people" | "mist" | "rest";

/** The start of the names the game gives its materials' programs, and what they draw. */
const NAMED: readonly [string, Part][] = [
  ["land-water", "water"],
  ["land-", "ground"],
  ["sway", "plants"],
  ["leaves", "plants"],
  ["fringe", "plants"],
];

export function partOf(material: Material, object: Object3D): Part {
  const uniforms = (material as Material & { uniforms?: Record<string, unknown> }).uniforms;
  // The mist's own shader (../../world/Mist.tsx).
  if (uniforms) return uniforms.uDrift && uniforms.uFlat ? "mist" : "rest";
  const key = String(material.customProgramCacheKey?.() ?? "");
  const named = NAMED.find(([start]) => key.startsWith(start));
  if (named) return named[1];
  if (key.split("|").includes("water") || key.includes("glitter")) return "water";
  return object instanceof SkinnedMesh ? "people" : "rest";
}
