// The sun or the moon on open water: a path of glitter that runs towards whoever looks, broken by
// the ripples, wide and faint on the near water and closing in below the light. three's own highlight
// on a flat surface is one smooth round glare instead, so the path takes its place. It is as bright as
// what shines: hardly more than a sheen under a grey sky. Every kind of open water has it: a
// landscape's (./landscape/Landscape.tsx), a level's plain boxes of it (./LevelWorld.tsx) and the
// regular game's stages' (./StageScenery.tsx).

import type { Material, WebGLProgramParametersWithUniforms } from "three";
import { live } from "../lib/atmosphere";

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

/** For the fragment shader, after `lights_fragment_end`: the path, in place of three's own highlight. */
export const GLITTER_LIGHT = /* glsl */ `
reflectedLight.directSpecular = vec3( 0.0 );
#if NUM_DIR_LIGHTS > 0
{
  vec3 toLight = inverseTransformDirection( directionalLights[ 0 ].direction, viewMatrix );
  vec3 half_ = toLight + normalize( cameraPosition - vGlitter );
  vec3 up = inverseTransformDirection( normal, viewMatrix );
  vec2 slopes = gSlope( vGlitter.xz );
  // Only on the water's face, not on the sides of a box of it, and only of a light that is up.
  if ( up.y > 0.9 && toLight.y > 0.0 && half_.y > 0.0 ) {
    // The slope the water must have here to mirror the light into the eye.
    vec2 needs = - half_.xz / half_.y;
    float slope = ${f(GLITTER.slope)};
    float path = exp( - dot( needs, needs ) / ( 2.0 * slope * slope ) );
    vec2 off = needs - slopes * slope * 2.4;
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

let still: boolean | null = null;

/** Takes the ripples on to `seconds` and the path with the light, each frame that water is drawn. They stand still where the player asks for reduced motion. */
export function ripple(seconds: number): void {
  glitterClear.value = clearness(live.keyIntensity, live.hemiIntensity);
  still ??= window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  if (!still) glitterTime.value = seconds;
}

/** Puts the glitter into a lit material's shaders. */
export function glitterShaders(vertexShader: string, fragmentShader: string): { vertexShader: string; fragmentShader: string } {
  return {
    vertexShader: vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGlitter;").replace("#include <project_vertex>", `#include <project_vertex>\n${GLITTER_VERTEX}`),
    fragmentShader: fragmentShader.replace("#include <common>", `#include <common>\n${GLITTER_COMMON}`).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${GLITTER_LIGHT}`),
  };
}

/** Teaches a lit material of open water the glitter, keeping what it was already taught. */
export function glitters<M extends Material>(m: M): M {
  const before = m.onBeforeCompile;
  const key = `${m.customProgramCacheKey()}|glitter`;
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.uGlitterTime = glitterTime;
    shader.uniforms.uGlitterClear = glitterClear;
    Object.assign(shader, glitterShaders(shader.vertexShader, shader.fragmentShader));
  };
  m.customProgramCacheKey = () => key;
  return m;
}
