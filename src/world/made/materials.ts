import { AdditiveBlending, Color, DoubleSide, type Material, type MeshStandardMaterial } from "three";
import { NodeMaterial } from "three/webgpu";
import { SURFACES, type SurfaceId } from "../../lib/made/surfaces";
import type { Lit } from "../gpu/lit";
import { ease, tsl, type N } from "../gpu/tsl";
import { surfaceMaterial, workedOf } from "../surface";
import { runOf, teachWater } from "./water";
import { glitters } from "../water";

const { Fn, attribute, exp, float, materialEmissive, mix, positionView, uniform, vec4 } = tsl;

// The materials of the made assets: one for each surface (../../lib/made/surfaces.ts), made when it
// is first drawn and then shared by everything of that surface.

const made = new Map<string, MeshStandardMaterial>();

/** Of how much a surface's colours differ on a thing, what is left of it on a person: a shirt isn't mottled as a sack is. */
const EVEN = 0.35;
const evened = (colors: readonly [string, string, string]): [string, string, string] => {
  const base = new Color(colors[0]);
  const near = (c: string) => `#${base.clone().lerp(new Color(c), EVEN).getHexString()}`;
  return [colors[0], near(colors[1]), near(colors[2])];
};

/** A surface's material, or as a person has it on, `worn`: more even, and seen from inside too, since a hem and a sleeve are open. On a thing made `scale` times its built size the grain's bumps are as much lower. */
export function materialOf(id: SurfaceId, worn = false, scale = 1): MeshStandardMaterial {
  const key = `${id}${worn ? "|worn" : ""}${scale === 1 ? "" : `|${scale}`}`;
  const hit = made.get(key);
  if (hit) return hit;
  const { metal = 0, glow, clear = 0, bothSides = false, open = 0, water, ...grain } = SURFACES[id];
  const m = surfaceMaterial({ ...grain, bump: (grain.bump ?? 0) * scale, colors: worn ? evened(grain.colors) : grain.colors, space: "piece", ...(water ? { runs: runOf(water.runs) } : {}) });
  m.name = id;
  m.metalness = metal;
  if (bothSides || worn) m.side = DoubleSide;
  if (clear > 0 || grain.fades) {
    m.transparent = true;
    m.opacity = 1 - clear;
    m.depthWrite = false;
  }
  // It lies on something else, close enough to flicker with it from afar.
  if (grain.fades) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (glow) {
    m.emissive.set(glow.colour);
    m.emissiveIntensity = glow.strength;
    m.toneMapped = false;
    // Its glow is patchy, as an ember is dark where it has gone over to ash.
    const { mid, accent } = workedOf(m);
    (m as unknown as Lit).emissiveNode = materialEmissive.mul(mix(0.12, 1, ease(0.34, 0.6, mid))).mul(accent.mul(0.8).oneMinus());
  }
  if (water) teachWater(m, water);
  if (open > 0) glitters(m as unknown as Lit, open);
  made.set(key, m);
  return m;
}

const shines = new WeakMap<Material, { value: number }>();

/** A light's own material: it adds its colour to what is drawn behind it, by its pieces' tone, less through fog, and is lit by nothing. */
export function lightMaterial(id: SurfaceId): Material {
  const { colour, strength } = SURFACES[id].glow!;
  const by: N = uniform(1);
  const light = uniform(new Color(colour).multiplyScalar(strength));
  // Fog takes it away and lays none of its own on it.
  const through = Fn((_: N, builder: N) => {
    const { fog } = builder.scene;
    if (!fog?.isFogExp2) return float(1);
    const thick = uniform(0).onRenderUpdate(() => fog.density).mul(positionView.z);
    return exp(thick.mul(thick).negate());
  }) as N;
  const m = new NodeMaterial();
  m.name = id;
  m.fragmentNode = vec4(light.mul(by).mul(ease(0, 1, attribute("grain", "vec4").w)).mul(through()), 1);
  // It lies on something else, close enough to flicker with it from afar.
  Object.assign(m, { fog: false, transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  shines.set(m, by);
  return m;
}

/** Has a light shine this strongly, from 0 to 1. With none it isn't drawn. */
export function shine(m: Material, by: number): void {
  shines.get(m)!.value = by;
  m.visible = by > 0.002;
}

/** Whether a surface casts a shadow: not what gives light or lets it through. */
export const shades = (id: SurfaceId): boolean => !SURFACES[id].glow && !SURFACES[id].clear && !SURFACES[id].fades;
/** Whether shadows fall on a surface: on what fades into the ground too, or it would show in a shadow as a pale patch. */
export const shaded = (id: SurfaceId): boolean => shades(id) || SURFACES[id].fades === true;
