// The sun or the moon on open water: a path of glitter that runs towards whoever looks, broken by
// the ripples, wide and faint on the near water and closing in below the light. three's own highlight
// on a flat surface is one smooth round glare instead, so the path takes its place. It is as bright as
// what shines: hardly more than a sheen under a grey sky. Every kind of open water has it: a
// landscape's (./landscape/Landscape.tsx), a level's plain boxes of it (./LevelWorld.tsx), the regular
// game's stages' (./StageScenery.tsx) and that of a thing built in code (./made/materials.ts).

import { Color } from "three";
import { live, type Preset } from "../lib/atmosphere";
import { Lit, type Fallen } from "./gpu/lit";
import { ease, fn, noise2, tsl, type N } from "./gpu/tsl";

const {
  Fn, If, cameraPosition, cameraViewMatrix, dot, exp, exp2, floor, fwidth, log2, materialColor, materialEmissive, max, min, mix, normalWorld, normalize, positionViewDirection,
  positionWorld, pow, property, step, uniform, vec2, vec3, vec4,
} = tsl;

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

/** How steep the water is at `p` after `t` seconds, along x and z, about 1 at most: ripples of two sizes that cross each other. */
const gRipple = fn("gRipple", "vec2", { p: "vec2", t: "float" }, (p, t) => {
  const a: N = p.mul(vec2(1.7, 3.4)).add(vec2(t.mul(0.31), t.mul(0.19))).toVar();
  const b: N = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))).mul(vec2(4.1, 7.9)).sub(vec2(t.mul(0.23), t.mul(0.47))).toVar();
  const large = vec2(noise2(a).sub(noise2(a.add(vec2(0, 17.3)))), noise2(a.add(41.7)).sub(noise2(a.add(vec2(23.9, 5.1)))));
  const small = vec2(noise2(b).sub(noise2(b.add(vec2(9.2, 31.4)))), noise2(b.add(13.7)).sub(noise2(b.add(vec2(57.1, 3.3)))));
  return large.mul(0.55).add(small.mul(0.75));
});

/** Shared by all open water, so that it ripples together. */
const glitterTime: N = uniform(0);
const glitterClear: N = uniform(1);
const glitterSky: N = uniform(new Color());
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

/** How steep the water is here, worked out once for all that is drawn with it. */
const here = property("vec2", "glitterHere") as N;
/**
 * As it is drawn: the farther off, the longer the ripples that are looked at, so that none is finer
 * than a few points of the picture and the water never crawls.
 */
const lookedAt = Fn(() => {
  const p: N = positionWorld.xz;
  const wide: N = fwidth(p).mul(vec2(4.1, 7.9)).toVar();
  const size: N = max(0, log2(max(max(wide.x, wide.y).mul(2.6), 1e-3))).toVar();
  const whole: N = floor(size).toVar();
  const ripple = (by: N) => gRipple(p.mul(exp2(by.negate())), glitterTime);
  return mix(ripple(whole), ripple(whole.add(1)), size.sub(whole));
}) as N;

/** How far along the water the eye looks here, from 0, from above, to 1, over ripples; for a material that gives back the sky. */
export const glance = Fn(() => {
  const tip: N = here.mul(SKY.slope).toVar();
  const over = normalize(cameraViewMatrix.mul(vec4(tip.x.negate(), 1, tip.y.negate(), 0)).xyz);
  return pow(dot(over, positionViewDirection).clamp(0, 1).oneMinus(), 2.4);
}) as N;

/** The path the sun or the moon lays, in place of three's own highlight. */
function path({ reflectedLight, sun }: Fallen): void {
  reflectedLight.directSpecular.assign(vec3(0));
  if (!sun) return;
  const toLight: N = sun.way.transformNormalByInverseViewMatrix(cameraViewMatrix).toVar();
  const between: N = toLight.add(normalize(cameraPosition.sub(positionWorld))).toVar();
  // Only on the water's face, not on the sides of a box of it, and only of a light that is up.
  If(normalWorld.y.greaterThan(0.9).and(toLight.y.greaterThan(0)).and(between.y.greaterThan(0)), () => {
    // The slope the water must have here to mirror the light into the eye.
    const needs: N = between.xz.negate().div(between.y).toVar();
    const { slope } = GLITTER;
    const way: N = exp(dot(needs, needs).negate().div(2 * slope * slope)).toVar();
    const off: N = needs.sub(here.mul(slope * 2.4)).toVar();
    const facet = slope * GLITTER.facet;
    const points = exp(dot(off, off).negate().div(2 * facet * facet)).mul(ease(0.02, 0.35, way));
    const strength: N = max(sun.colour.r, max(sun.colour.g, sun.colour.b)).toVar();
    // What stands between the water and the light shades the path as it does the water.
    const light = sun.falls.div(max(strength, 1e-4)).mul(min(1, strength.div(GLITTER.full))).mul(glitterClear);
    reflectedLight.directSpecular.assign(light.mul(way.mul(GLITTER.between).add(points.mul(GLITTER.point))));
  });
}

/** Teaches open water the glitter, and to give back `sky` of the sky, from 0, none, to 1, keeping what it was already taught. Only a `Lit` can learn it: what three's own lit material is told is lost, without a word. */
export function glitters(m: Lit, sky = 0): Lit {
  const colour: N = m.colorNode ?? materialColor;
  m.colorNode = Fn(() => {
    here.assign(lookedAt());
    return vec4(colour);
  })();
  m.after.push(path);
  // The sky, on the water's face and not on what falls or stands on edge.
  if (sky > 0) m.emissiveNode = vec3(m.emissiveNode ?? materialEmissive).add(glitterSky.mul(glance().mul(SKY.along).add(SKY.above)).mul(sky).mul(step(0.9, normalWorld.y)));
  return m;
}

// By the start of their names the measuring mode knows them (./bench/without.ts).

/** What a level's plain box of water is drawn in. */
export const boxWater = (colour = "#3f5a66"): Lit => glitters(new Lit({ name: "land-water box", color: colour, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false }));

/** What the open water of the regular game's stages is drawn in. Its colour and its glow follow the sky. */
export const stageWater = (): Lit => glitters(new Lit({ name: "land-water stage", color: "#2a3640", roughness: 0.25, metalness: 0, transparent: true, opacity: 0.95 }));
