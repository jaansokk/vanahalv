// The sun or the moon on open water: a path of glitter that runs towards whoever looks, broken by
// the ripples, wide and faint on the near water and closing in below the light. three's own highlight
// on a flat surface is one smooth round glare instead, so the path takes its place. It is as bright as
// what shines: hardly more than a sheen under a grey sky. Every kind of open water has it: a
// landscape's (./landscape/Landscape.tsx), a level's plain boxes of it (./LevelWorld.tsx), the regular
// game's stages' (./StageScenery.tsx) and that of a thing built in code (./made/materials.ts).

import { Color, type Material, type WebGLProgramParametersWithUniforms } from "three";
import { live, type Preset } from "../lib/atmosphere";

/** Trial values. */
export const GLITTER = Object.freeze({
  /** How steep the ripples are, as a slope: the path is as wide as this has it. */
  slope: 0.09,
  /** How much of that each point of light takes: the smaller, the finer they are. */
  facet: 0.42,
  /** How bright a point of light is and how bright the path is between them, for a light of `full` strength or more, in the scene's light, where white is about 1. */
  point: 1.5,
  between: 0.3,
  full: 1.8,
  /** Where the sun or the moon is this much stronger than the sky, or less, it is behind cloud, and there is only a trace of a path. From the greater on it is whole. */
  veiled: [0.45, 1],
  trace: 0.12,
});

/** The sky that still water gives back, the more the lower it is looked over: from above it is dark, from the side pale. Trial values. */
export const SKY = Object.freeze({
  /** How steep its ripples are there, as a slope. */
  slope: 0.13,
  /** How much of the sky it gives back seen from straight above, and how much more seen along it. */
  above: 0.06,
  along: 0.8,
  /** The least light the sky on it has, at night: water holds more light than the ground round it, or it would look like a hole. */
  least: 0.1,
});

/** How much of a path there is under a sun or a moon of strength `key` in a sky of strength `sky`, from 0 to 1. */
export function clearness(key: number, sky: number): number {
  const [from, to] = GLITTER.veiled;
  const t = Math.min(1, Math.max(0, (key / Math.max(sky, 1e-3) - from!) / (to! - from!)));
  return GLITTER.trace + (1 - GLITTER.trace) * t * t * (3 - 2 * t);
}

const f = (n: number) => n.toFixed(4);

/** For the vertex shader, after `project_vertex`: where on the water a point is, in the world. */
export const GLITTER_VERTEX = /* glsl */ `
vGlitter = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
`;

/** For the fragment shader's head. */
export const GLITTER_COMMON = /* glsl */ `
varying vec3 vGlitter;
uniform float uGlitterTime;
uniform float uGlitterClear;
// How steep the water is here, worked out once for all that is drawn with it.
vec2 gHere;
float gHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float gNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 u = fract( p );
  u = u * u * ( 3.0 - 2.0 * u );
  return mix( mix( gHash( i ), gHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( gHash( i + vec2( 0.0, 1.0 ) ), gHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
// How steep the water is at p, along x and z, about 1 at most: ripples of two sizes that cross each other.
vec2 gRipple( vec2 p ) {
  float t = uGlitterTime;
  vec2 a = p * vec2( 1.7, 3.4 ) + vec2( t * 0.31, t * 0.19 );
  vec2 b = vec2( p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8 ) * vec2( 4.1, 7.9 ) - vec2( t * 0.23, t * 0.47 );
  vec2 s = 0.55 * vec2( gNoise( a ) - gNoise( a + vec2( 0.0, 17.3 ) ), gNoise( a + 41.7 ) - gNoise( a + vec2( 23.9, 5.1 ) ) );
  return s + 0.75 * vec2( gNoise( b ) - gNoise( b + vec2( 9.2, 31.4 ) ), gNoise( b + 13.7 ) - gNoise( b + vec2( 57.1, 3.3 ) ) );
}
// As it is drawn: the farther off, the longer the ripples that are looked at, so that none is finer
// than a few points of the picture and the water never crawls.
vec2 gSlope( vec2 p ) {
  vec2 wide = fwidth( p ) * vec2( 4.1, 7.9 );
  float size = max( 0.0, log2( max( max( wide.x, wide.y ) * 2.6, 1e-3 ) ) );
  float whole = floor( size );
  return mix( gRipple( p * exp2( - whole ) ), gRipple( p * exp2( - whole - 1.0 ) ), size - whole );
}
`;

const HERE = /* glsl */ `
gHere = gSlope( vGlitter.xz );
`;

/** How far along the water the eye looks here, from 0, from above, to 1, over ripples; for a material that gives back the sky. */
const SKY_COMMON = /* glsl */ `
uniform vec3 uGlitterSky;
float gGlance( vec3 toEye ) {
  vec2 tip = gHere * ${f(SKY.slope)};
  vec3 over = normalize( ( viewMatrix * vec4( - tip.x, 1.0, - tip.y, 0.0 ) ).xyz );
  return pow( 1.0 - clamp( dot( over, normalize( toEye ) ), 0.0, 1.0 ), 2.4 );
}
`;

/** After `emissivemap_fragment`: the sky, on the water's face and not on what falls or stands on edge. */
const skyLight = (share: number) => /* glsl */ `
if ( inverseTransformDirection( normal, viewMatrix ).y > 0.9 ) totalEmissiveRadiance += ${f(share)} * uGlitterSky * ( ${f(SKY.above)} + ${f(SKY.along)} * gGlance( vViewPosition ) );
`;

/** For the fragment shader, after `lights_fragment_end`: the path, in place of three's own highlight. */
export const GLITTER_LIGHT = /* glsl */ `
reflectedLight.directSpecular = vec3( 0.0 );
#if NUM_DIR_LIGHTS > 0
{
  vec3 toLight = inverseTransformDirection( directionalLights[ 0 ].direction, viewMatrix );
  vec3 half_ = toLight + normalize( cameraPosition - vGlitter );
  vec3 up = inverseTransformDirection( normal, viewMatrix );
  // Only on the water's face, not on the sides of a box of it, and only of a light that is up.
  if ( up.y > 0.9 && toLight.y > 0.0 && half_.y > 0.0 ) {
    // The slope the water must have here to mirror the light into the eye.
    vec2 needs = - half_.xz / half_.y;
    float slope = ${f(GLITTER.slope)};
    float path = exp( - dot( needs, needs ) / ( 2.0 * slope * slope ) );
    vec2 off = needs - gHere * slope * 2.4;
    float facet = slope * ${f(GLITTER.facet)};
    float points = exp( - dot( off, off ) / ( 2.0 * facet * facet ) ) * smoothstep( 0.02, 0.35, path );
    vec3 shines = directionalLights[ 0 ].color;
    float strength = max( shines.r, max( shines.g, shines.b ) );
    // What stands between the water and the light shades the path as it does the water.
    float lit = saturate( up.y * toLight.y ) * strength * RECIPROCAL_PI;
    vec3 fell = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 1e-3 ) );
    float open = saturate( max( fell.r, max( fell.g, fell.b ) ) / max( lit, 1e-4 ) );
    vec3 light = shines / max( strength, 1e-4 ) * min( 1.0, strength / ${f(GLITTER.full)} ) * open * uGlitterClear;
    reflectedLight.directSpecular = light * ( ${f(GLITTER.between)} * path + ${f(GLITTER.point)} * points );
  }
}
#endif
`;

/** Shared by all open water, so that it ripples together. */
const glitterTime = { value: 0 };
const glitterClear = { value: 1 };
const glitterSky = { value: new Color() };
/** The sky that anything smooth gives back, as still water does: a uniform. */
export const skyGivenBack: { readonly value: Color } = glitterSky;

let still: boolean | null = null;

const top = new Color();

/** Takes the ripples on to `seconds`, and the path and the sky on the water with the light of `air`, each frame. They stand still where the player asks for reduced motion. */
export function ripple(seconds: number, air: Pick<Preset, "keyIntensity" | "hemiIntensity"> & { skyHorizon: string | Color; skyTop: string | Color } = live): void {
  glitterClear.value = clearness(air.keyIntensity, air.hemiIntensity);
  // The sky well over its far shore, not the glow at the foot of it.
  const sky = glitterSky.value.set(air.skyHorizon).lerp(top.set(air.skyTop), 0.65);
  const light = 0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b;
  sky.multiplyScalar(Math.max(1, SKY.least / Math.max(light, 1e-4)));
  still ??= window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  if (!still) glitterTime.value = seconds;
}

/** Puts the glitter into a lit material's shaders, and `sky` of the sky it gives back, from 0, none, to 1. */
export function glitterShaders(vertexShader: string, fragmentShader: string, sky = 0): { vertexShader: string; fragmentShader: string } {
  const gives = sky > 0 ? fragmentShader.replace("#include <common>", `#include <common>\n${SKY_COMMON}`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${skyLight(sky)}`) : fragmentShader;
  return {
    vertexShader: vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGlitter;").replace("#include <project_vertex>", `#include <project_vertex>\n${GLITTER_VERTEX}`),
    fragmentShader: gives.replace("#include <common>", `#include <common>\n${GLITTER_COMMON}`).replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${HERE}`).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${GLITTER_LIGHT}`),
  };
}

/** Teaches a lit material of open water the glitter, and to give back `sky` of the sky, from 0, none, to 1, keeping what it was already taught. */
export function glitters<M extends Material>(m: M, sky = 0): M {
  const before = m.onBeforeCompile;
  const key = `${m.customProgramCacheKey()}|glitter${sky > 0 ? `|sky ${sky}` : ""}`;
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.uGlitterTime = glitterTime;
    shader.uniforms.uGlitterClear = glitterClear;
    if (sky > 0) shader.uniforms.uGlitterSky = glitterSky;
    Object.assign(shader, glitterShaders(shader.vertexShader, shader.fragmentShader, sky));
  };
  m.customProgramCacheKey = () => key;
  return m;
}
