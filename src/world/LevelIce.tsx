import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector2, Vector3, Vector4 } from "three";
import type { Id, LevelModule, ShapeDef } from "../lib/level/contract";
import { LAND_KINDS } from "../lib/level/landscape/contract";
import { landOf, type Land } from "../lib/level/landscape/land";
import { drawsIn, outOf } from "../lib/level/landscape/mesh";
import { MIRRORS, edgePoint, iceOf, type Ice } from "../lib/traversal/ice";
import { groundMaterial } from "./landscape/groundMaterial";
import { sourceShares, sourceSpots } from "./sourceGlow";
import { skyGivenBack } from "./water";

// Level ice, as a frozen puddle: one flat sheet with the ragged edge the rules have it end at
// (../lib/traversal/ice.ts), dark and half clear, with a pale rim, bubbles, a few cracks and snow blown over
// it, all drawn in its shader. It lies below the snow round it: a low lip of the land's own material
// runs along its edge. The light sources it names are given back as soft upright streaks, worked out in
// the same shader from where each is and how it shines now, so nothing of the scene is drawn twice.

/** Trial values, in metres. */
const LOOKS = {
  /** How far over its shape's top it is drawn, so that the land under it never shows through. */
  over: 0.003,
  /** How high the snow's lip stands over it, and how high that of other ground. */
  lip: 0.024,
  low: 0.005,
  /** The lip's rows: how far out from the edge each lies, and its share of the lip's height. The last runs into the land. */
  rows: [[-0.05, -0.3], [0.025, 0.7], [0.08, 1], [0.19, 0.5]] as const,
  ends: 0.36,
  /** How far apart the points of its edge are. */
  apart: 0.11,
  /** Half the width of a source with nothing drawn that glows with it, and the least and most of any. */
  wide: 0.1,
  widest: [0.05, 0.4] as const,
  /** The strength of a source that is given back as bright as it can be. */
  full: 6,
} as const;

const SNOW = LAND_KINDS.indexOf("snow");
const TAU = Math.PI * 2;

/** The points of its edge, one after another round it, about as far apart as `LOOKS.apart`. */
function edgeOf(ice: Ice): { x: number; z: number }[] {
  const fine = Array.from({ length: 721 }, (_, i) => edgePoint(ice, (i / 720) * TAU));
  const out = [fine[0]!];
  let gone = 0;
  for (let i = 1; i < fine.length; i++) {
    gone += Math.hypot(fine[i]!.x - fine[i - 1]!.x, fine[i]!.z - fine[i - 1]!.z);
    if (gone < LOOKS.apart || i > 716) continue;
    out.push(fine[i]!);
    gone = 0;
  }
  return out;
}

/** The sheet, with how far in from its edge each point lies. */
function sheet(ice: Ice): BufferGeometry {
  const edge = edgeOf(ice);
  const n = edge.length;
  const least = Math.min(ice.half.x, ice.half.z);
  const rings = [1, 0.93, 0.8, 0.5];
  const y = ice.top + LOOKS.over;
  const points: number[] = [];
  const rims: number[] = [];
  for (const k of rings) for (const p of edge) points.push(ice.at.x + (p.x - ice.at.x) * k, y, ice.at.z + (p.z - ice.at.z) * k), rims.push((1 - k) * least);
  points.push(ice.at.x, y, ice.at.z);
  rims.push(least);
  const faces: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)];
    faces.push(a, a + n, b, b, a + n, b + n);
  }
  for (let i = 0; i < n; i++) faces.push((rings.length - 1) * n + i, rings.length * n, (rings.length - 1) * n + ((i + 1) % n));
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(points.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("rim", new BufferAttribute(new Float32Array(rims), 1));
  g.setIndex(faces);
  return g;
}

/** The lip of the land along its edge, with what the land's material asks of each point. */
function lip(ice: Ice, land: Land, peaty: boolean, snowy: boolean): BufferGeometry {
  const edge = edgeOf(ice);
  const n = edge.length;
  const rows = [...LOOKS.rows, [LOOKS.ends, 0] as const];
  const total = n * rows.length;
  const positions = new Float32Array(total * 3);
  const [kindsA, kindsB] = [new Uint8Array(total * 4), new Uint8Array(total * 4)];
  const [peat, snow, way] = [new Float32Array(total * 2), new Float32Array(total * 2), new Float32Array(total * 4)];
  edge.forEach((p, i) => {
    const [a, b] = [edge[(i + n - 1) % n]!, edge[(i + 1) % n]!];
    const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // Out of it: the edge runs round from +x to +z.
    const [ox, oz] = [(b.z - a.z) / long, -(b.x - a.x) / long];
    const uneven = 0.75 + 0.35 * Math.sin(i * 0.9 + ice.seed) * Math.sin(i * 0.37 + ice.seed * 2);
    rows.forEach(([out, share], r) => {
      const at = r * n + i;
      const [x, z] = [p.x + ox * out, p.z + oz * out];
      const k = land.kinds(x, z);
      const high = (LOOKS.low + (LOOKS.lip - LOOKS.low) * k[SNOW]!) * uneven;
      const y = r === rows.length - 1 ? Math.min(ice.top, land.height(x, z)) - 0.004 : ice.top + high * share;
      positions.set([x, y, z], at * 3);
      for (let j = 0; j < 4; j++) kindsA[at * 4 + j] = Math.round(k[j]! * 255);
      for (let j = 4; j < 7; j++) kindsB[at * 4 + j - 4] = Math.round(k[j]! * 255);
      peat[at * 2] = k[LAND_KINDS.indexOf("peat")]!;
      const road = land.way(x, z);
      snow.set([k[SNOW]!, outOf(road)], at * 2);
      way.set(road ? [road.side, road.half, road.ruts, road.grown] : [60, 1, 0, 0], at * 4);
    });
  });
  const faces: number[] = [];
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)];
    faces.push(a, b, a + n, b, b + n, a + n);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(positions, 3));
  g.setAttribute("kindsA", new BufferAttribute(kindsA, 4, true));
  g.setAttribute("kindsB", new BufferAttribute(kindsB, 4, true));
  if (peaty) g.setAttribute("peat", new BufferAttribute(peat, 2));
  if (snowy) g.setAttribute("snow", new BufferAttribute(snow, 2));
  g.setAttribute("way", new BufferAttribute(way, 4));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

/** Half the width of what is drawn glowing with source `id`, as a window's pane. */
function halfWidth(module: LevelModule, id: Id): number {
  const boxes = [...(module.shapes ?? []), ...(module.objects ?? []).flatMap((o) => o.boxes ?? [])].filter((b) => b.glowsWith === id);
  const wide = boxes.length === 0 ? LOOKS.wide : Math.max(...boxes.map((b) => Math.max(b.size[0], b.size[2]))) / 2;
  return Math.min(LOOKS.widest[1], Math.max(LOOKS.widest[0], wide));
}

const COMMON = /* glsl */ `
varying vec3 vIce;
varying float vRim;
uniform vec3 uIceSky;
uniform vec4 uIceSheet;
#ifdef ICE_LEAF
  uniform vec2 uIceLeaf;
#endif
#if ICE_MIRRORS > 0
  uniform vec3 uMirrorAt[ ICE_MIRRORS ];
  uniform vec4 uMirror[ ICE_MIRRORS ];
#endif
float iHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float iNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 u = fract( p );
  u = u * u * ( 3.0 - 2.0 * u );
  return mix( mix( iHash( i ), iHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( iHash( i + vec2( 0.0, 1.0 ) ), iHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
`;

const COLOUR = /* glsl */ `
#include <color_fragment>
vec2 iP = vIce.xz;
vec3 iEye = normalize( cameraPosition - vIce );
// What lies in the ice and under it is seen through it, a little further along.
vec2 iInto = - iEye.xz / max( iEye.y, 0.25 );
vec2 iDeep = iP + iInto * 0.05;
float iBroken = iNoise( iP * 3.1 + 4.0 ) * 0.6 + iNoise( iP * 9.0 ) * 0.4;
float iCloud = iNoise( iDeep * 1.35 + 9.0 ) * 0.65 + iNoise( iDeep * 4.3 + 2.0 ) * 0.35;
vec3 ice = mix( vec3( 0.018, 0.028, 0.041 ), vec3( 0.075, 0.105, 0.135 ), smoothstep( 0.25, 0.8, iCloud ) );
// Paler where it is thin, along its edge.
float iThin = smoothstep( 0.34, 0.02, vRim + 0.24 * ( iBroken - 0.5 ) );
ice = mix( ice, vec3( 0.2, 0.25, 0.3 ), 0.8 * iThin );
// Bubbles held in it, in there where it is thin.
{
  vec2 b = iDeep * 11.0;
  vec2 cell = floor( b );
  vec2 off = b - cell - 0.5 - 0.5 * ( vec2( iHash( cell + 3.1 ), iHash( cell + 17.9 ) ) - 0.5 );
  float size = 0.1 + 0.24 * iHash( cell + 41.0 );
  float here = step( 0.62, iHash( cell + 71.0 ) ) * smoothstep( 0.46, 0.2, vRim ) * smoothstep( 0.02, 0.07, vRim );
  float r = length( off );
  ice += here * vec3( 0.15, 0.18, 0.2 ) * smoothstep( size, size * 0.6, r ) * ( 0.45 + 0.55 * smoothstep( size * 0.35, size * 0.85, r ) );
}
// A few cracks right across it, each broken off here and there.
float iCracked = 0.0;
for ( int k = 0; k < 4; k ++ ) {
  float n = float( k );
  float turn = uIceSheet.w * 1.7 + n * 1.13 + 0.5 * iHash( vec2( n, uIceSheet.w ) );
  vec2 way = vec2( cos( turn ), sin( turn ) );
  vec2 from = iP - uIceSheet.xy - way.yx * vec2( - 1.0, 1.0 ) * ( iHash( vec2( n + 5.0, uIceSheet.w ) ) - 0.5 ) * uIceSheet.z * 1.5;
  float runs = dot( from, way );
  float off = dot( from, vec2( - way.y, way.x ) ) + 0.34 * ( iNoise( vec2( runs * 1.1, n * 7.0 ) ) - 0.5 ) + 0.07 * ( iNoise( vec2( runs * 6.0, n * 3.0 ) ) - 0.5 );
  float there = smoothstep( 0.36, 0.52, iNoise( vec2( runs * 0.8 + 20.0, n * 11.0 ) ) );
  float half_ = 0.008 + 0.35 * fwidth( off );
  iCracked = max( iCracked, there * smoothstep( half_ * 1.6, half_ * 0.5, abs( off ) ) * ( 0.012 / max( half_, 0.012 ) ) );
  // The face of the break, going down into it.
  iCracked = max( iCracked, 0.2 * there * smoothstep( 0.05, 0.0, abs( off - 0.02 ) ) );
}
ice = mix( ice, vec3( 0.42, 0.48, 0.54 ), 0.8 * iCracked );
// Snow blown over it in low tongues, all one way, and lying in along its edge.
vec2 iWind = vec2( iP.x * 0.94 + iP.y * 0.34, iP.y * 0.94 - iP.x * 0.34 );
float iBlown = iNoise( iWind * vec2( 0.62, 2.3 ) + uIceSheet.w * 3.0 ) * 0.72 + iNoise( iWind * vec2( 2.2, 7.0 ) ) * 0.28;
float iSnow = max( smoothstep( 0.56, 0.8, iBlown ) * 0.8, smoothstep( 0.1, 0.0, vRim + 0.1 * ( iBroken - 0.5 ) ) );
vec3 iBare = ice;
ice = mix( ice, vec3( 0.6, 0.68, 0.76 ), iSnow );
#ifdef ICE_LEAF
{
  // A leaf frozen in: a pointed oval with its stalk, a little larger than life. No snow stays over it.
  vec2 l = iP + iInto * 0.03 - uIceLeaf;
  l = vec2( l.x * 0.83 + l.y * 0.56, l.y * 0.83 - l.x * 0.56 ) / 0.18;
  float wide = 0.62 * ( 1.0 - l.x * l.x ) * ( 1.0 - 0.28 * l.x ) + 0.05 * sin( l.x * 19.0 );
  float leaf = smoothstep( 0.1, -0.06, abs( l.y ) - wide ) * step( abs( l.x ), 1.0 );
  float stalk = smoothstep( 0.09, 0.03, abs( l.y + 0.12 * ( l.x + 1.0 ) ) ) * step( - 1.6, l.x ) * step( l.x, 0.8 );
  iSnow *= smoothstep( 0.9, 1.9, length( l ) );
  ice = mix( iBare, vec3( 0.6, 0.68, 0.76 ), iSnow );
  vec3 brown = mix( vec3( 0.23, 0.11, 0.035 ), vec3( 0.32, 0.17, 0.06 ), iNoise( l * 3.0 ) );
  ice = mix( ice, brown, 0.92 * leaf );
  ice = mix( ice, vec3( 0.1, 0.05, 0.02 ), 0.85 * stalk );
}
#endif
diffuseColor.rgb = ice;
`;

const GIVES_BACK = /* glsl */ `
#include <emissivemap_fragment>
{
  float glance = pow( 1.0 - clamp( iEye.y, 0.0, 1.0 ), 3.0 );
  float bare = 1.0 - iSnow;
  totalEmissiveRadiance += uIceSky * bare * ( 0.05 + 0.5 * glance );
#if ICE_MIRRORS > 0
  vec2 q = vIce.xz - cameraPosition.xz;
  float up = cameraPosition.y - vIce.y;
  // The ice is never quite even, so a streak wavers and is broken across.
  float wavers = 0.07 * ( iNoise( iP * vec2( 5.0, 5.0 ) + 31.0 ) - 0.5 ) + 0.03 * ( iNoise( iP * 17.0 ) - 0.5 );
  for ( int k = 0; k < ICE_MIRRORS; k ++ ) {
    if ( uMirror[ k ].w <= 0.0 ) continue;
    vec2 toIt = uMirrorAt[ k ].xz - cameraPosition.xz;
    float far = length( toIt );
    vec2 along = toIt / far;
    float a = dot( q, along );
    if ( a <= 0.1 || a >= far - 0.05 ) continue;
    float side = q.x * along.y - q.y * along.x + wavers;
    // As a lit thing's mirror image does, it narrows towards whoever looks.
    float half_ = uMirror[ k ].w * a / far + 0.03;
    // How far the ice would have to tip here to give it back into the eye: none where a mirror would show it.
    float tips = 0.5 * ( up / a - max( uMirrorAt[ k ].y - vIce.y, 0.05 ) / ( far - a ) );
    float long_ = exp( - tips * tips / ( tips > 0.0 ? 0.034 : 0.012 ) );
    float t = side / half_;
    float streak = exp( - t * t ) + 0.22 * exp( - t * t * 0.12 );
    float bands = 0.72 + 0.56 * iNoise( vec2( a * 7.0, float( k ) * 5.0 + side * 2.0 ) );
    totalEmissiveRadiance += uMirror[ k ].rgb * streak * long_ * bands * bare * ( 0.62 + 0.38 * glance ) * ( 1.0 - 0.5 * iThin );
  }
#endif
}
`;

/** One sheet's own material: all sheets share its program, but for how many sources each gives back and whether a leaf lies in it. */
function iceMaterial(ice: Ice, mirrors: number, leaf: { x: number; z: number } | undefined) {
  const m = new MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  m.name = "ice";
  m.defines = { ...m.defines, ICE_MIRRORS: mirrors, ...(leaf ? { ICE_LEAF: "" } : {}) };
  const uniforms = {
    uIceSky: skyGivenBack,
    uIceSheet: { value: new Vector4(ice.at.x, ice.at.z, Math.min(ice.half.x, ice.half.z), ice.seed) },
    uIceLeaf: { value: new Vector2(leaf?.x, leaf?.z) },
    uMirrorAt: { value: Array.from({ length: mirrors }, () => new Vector3()) },
    uMirror: { value: Array.from({ length: mirrors }, () => new Vector4()) },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float rim;\nvarying vec3 vIce;\nvarying float vRim;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvIce = transformed;\nvRim = rim;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COMMON}`)
      .replace("#include <color_fragment>", COLOUR)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( roughness, 1.0, iSnow );")
      .replace("#include <emissivemap_fragment>", GIVES_BACK);
  };
  m.customProgramCacheKey = () => "level-ice-1";
  return { m, uniforms };
}

const colour = new Color();

function Sheet({ module, shape }: { module: LevelModule; shape: ShapeDef }) {
  const ice = useMemo(() => iceOf(shape.id, shape.at, shape.size), [shape]);
  const def = shape.ice === true ? undefined : shape.ice;
  const mirrors = useMemo(
    () =>
      (def?.mirrors ?? []).slice(0, MIRRORS).flatMap((id) => {
        const source = module.sources?.find((s) => s.id === id);
        return source ? [{ source, wide: halfWidth(module, id) }] : [];
      }),
    [module, def],
  );
  const land = landOf(module);
  const { surface, own, edge, ground } = useMemo(() => {
    const { peaty, snowy } = land ? drawsIn(land) : { peaty: false, snowy: false };
    return { surface: sheet(ice), own: iceMaterial(ice, mirrors.length, def?.leaf), edge: land && lip(ice, land, peaty, snowy), ground: land && groundMaterial(peaty, snowy) };
  }, [ice, land, mirrors, def]);
  useEffect(
    () => () => {
      surface.dispose();
      own.m.dispose();
      edge?.dispose();
      ground?.dispose();
    },
    [surface, own, edge, ground],
  );
  useFrame(() => {
    mirrors.forEach(({ source, wide }, i) => {
      const at = sourceSpots.get(source.id);
      const share = at ? (sourceShares.get(source.id) ?? 0) : 0;
      const by = Math.min(1.5, (Math.max(0, source.strength) * share) / LOOKS.full);
      colour.set(source.colour).multiplyScalar(by);
      if (at) own.uniforms.uMirrorAt.value[i]!.set(...at);
      own.uniforms.uMirror.value[i]!.set(colour.r, colour.g, colour.b, by > 0.002 ? wide : 0);
    });
  });
  return (
    <>
      <mesh geometry={surface} material={own.m} receiveShadow />
      {edge && ground && <mesh geometry={edge} material={ground} receiveShadow />}
    </>
  );
}

/** Every sheet of level ice in the level. Its boxes are the level's solid shapes, as any ground is. */
export function LevelIce({ module }: { module: LevelModule }) {
  return (
    <>
      {(module.shapes ?? []).filter((s) => s.ice).map((s) => (
        <Sheet key={s.id} module={module} shape={s} />
      ))}
    </>
  );
}
