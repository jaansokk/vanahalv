import { DoubleSide, type MeshStandardMaterial } from "three";
import { SURFACES, type SurfaceId } from "../../lib/made/surfaces";
import { surfaceMaterial } from "../surface";

// The materials of the made assets: one for each surface (../../lib/made/surfaces.ts), made when it
// is first drawn and then shared by everything of that surface.

const made = new Map<SurfaceId, MeshStandardMaterial>();

export function materialOf(id: SurfaceId): MeshStandardMaterial {
  const hit = made.get(id);
  if (hit) return hit;
  const { metal = 0, glow, clear = 0, bothSides = false, ...grain } = SURFACES[id];
  const m = surfaceMaterial({ ...grain, space: "piece" });
  m.name = id;
  m.metalness = metal;
  if (bothSides) m.side = DoubleSide;
  if (clear > 0) {
    m.transparent = true;
    m.opacity = 1 - clear;
    m.depthWrite = false;
  }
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
  made.set(id, m);
  return m;
}

/** Whether a surface casts a shadow: not what gives light or lets it through. */
export const shades = (id: SurfaceId): boolean => !SURFACES[id].glow && !SURFACES[id].clear;
