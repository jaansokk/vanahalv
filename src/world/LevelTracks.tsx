import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CustomBlending, DstColorFactor, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, DynamicDrawUsage, ShaderMaterial, SrcColorFactor, OneFactor, ZeroFactor } from "three";
import type { Id, LevelModule } from "../lib/level/contract";
import { landOf } from "../lib/level/landscape/land";
import { PRINT, TRACKS, keep, newTrail, takesPrint, tread, type Trail, type Tread } from "../lib/level/tracks";
import type { Terrain } from "../lib/traversal/terrain";
import { walks } from "./walks";

// The prints in the snow (../lib/level/tracks.ts), all in one instanced mesh of flat squares. Each shades
// what is already drawn under it: a dent, darker and bluer than the snow and whatever its light, with a
// rim a little lighter. They are drawn after the solid things and before Elli, against their depth, and
// write none themselves.

/** Each level's prints, for as long as the page is open: a playthrough that begins again finds them there. */
const trails = new WeakMap<LevelModule, Trail>();

const VERTEX = /* glsl */ `
attribute vec4 spot;
attribute vec3 shape;
attribute vec2 rises;
varying vec2 vAt;
varying float vSide;
varying float vDeep;
void main() {
  vAt = position.xy * 1.35;
  vSide = shape.y;
  vDeep = shape.z;
  float s = sin( spot.w );
  float c = cos( spot.w );
  // Across the foot and along it, on the ground as it rises there.
  float wide = shape.y == 0.0 ? 1.0 : ${TRACKS.wide.toFixed(2)};
  vec2 on = vec2( vAt.x * wide * c + vAt.y * s, - vAt.x * wide * s + vAt.y * c ) * shape.x * 0.5;
  vec4 seen = viewMatrix * vec4( spot.x + on.x, spot.y + dot( on, rises ) + 0.004, spot.z + on.y, 1.0 );
  gl_Position = projectionMatrix * seen;
  // Weighed against depth as if it lay a few centimetres higher, since the land between its points is not quite as high as at them.
  vec3 eye = normalize( cameraPosition - spot.xyz );
  float nearer = min( 0.5, 0.06 / max( eye.y, 0.05 ) );
  vec4 lifted = projectionMatrix * vec4( seen.xyz * ( 1.0 - nearer / length( seen.xyz ) ), 1.0 );
  gl_Position.z = lifted.z / lifted.w * gl_Position.w;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying float vSide;
varying float vDeep;
/** How far p is out from an oval's edge, as a share of the oval, below 0 in it. */
float oval( vec2 p, vec2 at, vec2 size ) { return length( ( p - at ) / size ) - 1.0; }
void main() {
  // A boot's sole and its heel, the sole's ball leaning out. A paw is one round.
  float out_ = vSide == 0.0 ? oval( vAt, vec2( 0.0 ), vec2( 0.9 ) ) : min( oval( vAt, vec2( 0.06 * vSide, 0.32 ), vec2( 0.88, 0.7 ) ), oval( vAt, vec2( 0.0, - 0.54 ), vec2( 0.7, 0.46 ) ) );
  float soft = clamp( fwidth( out_ ), 0.12, 0.5 );
  float dent = 1.0 - smoothstep( - soft, soft * 0.6, out_ );
  float rim = ( 1.0 - dent ) * smoothstep( 0.42, 0.1, out_ );
  // The far wall of the dent is in shade, the near one less.
  vec3 shade = mix( vec3( 0.5, 0.56, 0.68 ), vec3( 0.7, 0.74, 0.82 ), smoothstep( - 0.7, 0.8, vAt.y ) );
  vec3 by = mix( vec3( 1.0 ), shade, dent * vDeep ) + 0.13 * rim * vDeep;
  // The picture is multiplied by twice this.
  gl_FragColor = vec4( by * 0.5, 1.0 );
}
`;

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

const material = () =>
  new ShaderMaterial({ name: "tracks", vertexShader: VERTEX, fragmentShader: FRAGMENT, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });

/** Leaves and draws the prints of a level that keeps them (`keepsTracks`). After everyone who walks is drawn. */
export function LevelTracks({ module, terrain }: { module: LevelModule; terrain: () => Terrain }) {
  const land = landOf(module)!;
  const trail = useMemo(() => {
    const hit = trails.get(module) ?? newTrail();
    trails.set(module, hit);
    return hit;
  }, [module]);
  const { g, data } = useMemo(() => squares(trail), [trail]);
  const shades = useMemo(material, []);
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
