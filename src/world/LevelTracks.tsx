import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, CustomBlending, DoubleSide, DstColorFactor, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, OneFactor, SrcColorFactor, ZeroFactor } from "three";
import { NodeMaterial } from "three/webgpu";
import type { Id, LevelModule } from "../lib/level/contract";
import { landOf } from "../lib/level/landscape/land";
import { PRINT, TRACKS, keep, newTrail, takesPrint, tread, type Trail, type Tread } from "../lib/level/tracks";
import type { Terrain } from "../lib/traversal/terrain";
import { ease, tsl, type N } from "./gpu/tsl";
import { walks } from "./walks";

const { Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cos, dot, float, fwidth, length, max, min, mix, normalize, positionGeometry, select, sin, varyingProperty, vec2, vec3, vec4 } = tsl;

// The prints in the snow (../lib/level/tracks.ts), all in one instanced mesh of flat squares. Each shades
// what is already drawn under it: a dent, darker and bluer than the snow and whatever its light, with a
// rim a little lighter. They are drawn after the solid things and before Elli, against their depth, and
// write none themselves.

/** Each level's prints, for as long as the page is open: a playthrough that begins again finds them there. */
const trails = new WeakMap<LevelModule, Trail>();

/** How far p is out from an oval's edge, as a share of the oval, below 0 in it. */
const oval = (p: N, at: N, size: N): N => length(p.sub(at).div(size)).sub(1);

/** The prints' material: it multiplies what is under it. */
export function trackMaterial(): NodeMaterial {
  const spot: N = attribute("spot", "vec4");
  const shape: N = attribute("shape", "vec3");
  const [vAt, vSide, vDeep]: N[] = [varyingProperty("vec2", "printAt"), varyingProperty("float", "printSide"), varyingProperty("float", "printDeep")];
  const m = new NodeMaterial();
  Object.assign(m, { name: "tracks", fog: false, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  m.vertexNode = Fn(() => {
    vAt.assign(positionGeometry.xy.mul(1.35));
    vSide.assign(shape.y);
    vDeep.assign(shape.z);
    const s: N = sin(spot.w).toVar();
    const c: N = cos(spot.w).toVar();
    // Across the foot and along it, on the ground as it rises there.
    const wide: N = vAt.x.mul(select(shape.y.equal(0), 1, TRACKS.wide)).toVar();
    const on: N = vec2(wide.mul(c).add(vAt.y.mul(s)), vAt.y.mul(c).sub(wide.mul(s))).mul(shape.x).mul(0.5).toVar();
    const seen: N = cameraViewMatrix.mul(vec4(spot.x.add(on.x), spot.y.add(dot(on, attribute("rises", "vec2"))).add(0.004), spot.z.add(on.y), 1)).toVar();
    const clip: N = cameraProjectionMatrix.mul(seen).toVar();
    // Weighed against depth as if it lay a few centimetres higher, since the land between its points is not quite as high as at them.
    const eye = normalize(cameraPosition.sub(spot.xyz));
    const nearer = min(0.5, float(0.06).div(max(eye.y, 0.05)));
    const lifted: N = cameraProjectionMatrix.mul(vec4(seen.xyz.mul(nearer.div(length(seen.xyz)).oneMinus()), 1)).toVar();
    clip.z.assign(lifted.z.div(lifted.w).mul(clip.w));
    return clip;
  })();
  m.fragmentNode = Fn(() => {
    // A boot's sole and its heel, the sole's ball leaning out. A paw is one round.
    const boot = min(oval(vAt, vec2(vSide.mul(0.06), 0.32), vec2(0.88, 0.7)), oval(vAt, vec2(0, -0.54), vec2(0.7, 0.46)));
    const off: N = select(vSide.equal(0), oval(vAt, vec2(0), vec2(0.9)), boot).toVar();
    const soft: N = fwidth(off).clamp(0.12, 0.5).toVar();
    const dent: N = ease(soft.negate(), soft.mul(0.6), off).oneMinus().toVar();
    const rim = dent.oneMinus().mul(ease(0.42, 0.1, off));
    // The far wall of the dent is in shade, the near one less.
    const shade = mix(vec3(0.5, 0.56, 0.68), vec3(0.7, 0.74, 0.82), ease(-0.7, 0.8, vAt.y));
    const by = mix(vec3(1), shade, dent.mul(vDeep)).add(rim.mul(0.13).mul(vDeep));
    // The picture is multiplied by twice this.
    return vec4(by.mul(0.5), 1);
  })();
  return m;
}

/** One flat square for each print kept, read straight from the trail. */
function squares(trail: Trail) {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const data = new InstancedInterleavedBuffer(trail.data, PRINT, 1);
  data.setUsage(DynamicDrawUsage);
  g.setAttribute("spot", new InterleavedBufferAttribute(data, 4, 0));
  g.setAttribute("shape", new InterleavedBufferAttribute(data, 3, 4));
  g.setAttribute("rises", new InterleavedBufferAttribute(data, 2, 7));
  g.instanceCount = trail.count;
  return { g, data };
}

/** Leaves and draws the prints of a level that keeps them (`keepsTracks`). After everyone who walks is drawn. */
export function LevelTracks({ module, terrain }: { module: LevelModule; terrain: () => Terrain }) {
  const land = landOf(module)!;
  const trail = useMemo(() => {
    const hit = trails.get(module) ?? newTrail();
    trails.set(module, hit);
    return hit;
  }, [module]);
  const { g, data } = useMemo(() => squares(trail), [trail]);
  const shades = useMemo(trackMaterial, []);
  const treads = useRef(new Map<Id, Tread | null>());
  useEffect(() => {
    walks.asked = true;
    return () => {
      walks.asked = false;
      walks.of.clear();
      g.dispose();
      shades.dispose();
    };
  }, [g, shades]);
  useFrame((_, rawDt) => {
    if (rawDt === 0) return;
    for (const [id, now] of walks.of) {
      treads.current.set(
        id,
        tread(treads.current.get(id) ?? null, now, rawDt, (p) => {
          if (!takesPrint(module, land, terrain(), p, now.at.y)) return;
          const at = keep(trail, land, p);
          data.addUpdateRange(at * PRINT, PRINT);
          data.needsUpdate = true;
          g.instanceCount = trail.count;
        }),
      );
    }
  });
  return <mesh geometry={g} material={shades} frustumCulled={false} renderOrder={TRACKS_ORDER} />;
}

/** After the solid things of the level, and before Elli's glow and Elli (./glow.ts). */
const TRACKS_ORDER = 0.5;
