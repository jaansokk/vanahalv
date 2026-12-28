import { Color, DoubleSide, type MeshStandardMaterial } from "three";
import { SURFACES, type SurfaceId } from "../../lib/made/surfaces";
import { surfaceMaterial } from "../surface";
import { teachWater } from "./water";
import { glitters } from "../water";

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
  const m = surfaceMaterial({ ...grain, bump: (grain.bump ?? 0) * scale, colors: worn ? evened(grain.colors) : grain.colors, space: "piece" });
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
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= mix(0.12, 1.0, smoothstep(0.34, 0.6, mid)) * (1.0 - 0.8 * acc);",
      );
    };
    m.customProgramCacheKey = () => "surface|glow";
  }
  if (water) teachWater(m, water);
  if (open > 0) glitters(m, open);
  made.set(key, m);
  return m;
}

/** Whether a surface casts a shadow: not what gives light or lets it through. */
export const shades = (id: SurfaceId): boolean => !SURFACES[id].glow && !SURFACES[id].clear && !SURFACES[id].fades;
/** Whether shadows fall on a surface: on what fades into the ground too, or it would show in a shadow as a pale patch. */
export const shaded = (id: SurfaceId): boolean => shades(id) || SURFACES[id].fades === true;
