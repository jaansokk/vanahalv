// What the game's shaders share, in TSL, three.js's own shader language, which becomes WGSL for WebGPU and GLSL
// for WebGL 2. Everything here gives the same numbers as the GLSL it was written from, but for the noise through
// space far from its origin (../../lib/noise.ts).

import { Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RepeatWrapping, type Object3D } from "three";
import * as TSL from "three/tsl";
import { CELLS, noiseBlock } from "../../lib/noise";

/**
 * A node of a shader. The types three has for these follow every operation, and differ for each. What a node
 * is, and whether it fits, is checked when the shader is built.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type N = any;

/** Everything in three's shader language, untyped for the same reason. */
export const tsl = TSL as unknown as Record<string, N>;

const { Fn, If, abs, cross, dFdx, dFdy, dot, exp, faceDirection, floor, float, fract, length, max, min, mix, positionView, select, sign, texture3D, uniform, vec2, vec3 } = tsl;

/** A function of the shader's own, with its types given, so that it is written once however often it is called. */
export function fn(name: string, type: string, inputs: Record<string, string>, body: (...args: N[]) => N): (...args: N[]) => N {
  const made: N = Fn((args: N) => body(...args));
  made.setLayout({ name, type, inputs: Object.entries(inputs).map(([name, type]) => ({ name, type })) });
  return made;
}

/**
 * GLSL's `smoothstep`, which the game also uses falling, from a greater edge to a smaller. WGSL's own is an
 * error there, so this is its sum written out.
 */
export const ease = (a: N, b: N, x: N): N => {
  const [from, to] = [float(a), float(b)] as N[];
  const t: N = (float(x) as N).sub(from).div(to.sub(from)).clamp(0, 1).toVar();
  return t.mul(t).mul(float(3).sub(t.mul(2)));
};

let numbers: Data3DTexture | null = null;
/** The numbers the noise through space is made of, made when the first shader asks for them and shared by all. */
function block(): Data3DTexture {
  if (numbers) return numbers;
  numbers = new Data3DTexture(Uint16Array.from(noiseBlock(), DataUtils.toHalfFloat), CELLS, CELLS, CELLS);
  numbers.format = RedFormat;
  numbers.type = HalfFloatType;
  numbers.wrapS = numbers.wrapT = numbers.wrapR = RepeatWrapping;
  numbers.minFilter = numbers.magFilter = LinearFilter;
  numbers.needsUpdate = true;
  return numbers;
}

/**
 * Smooth noise through space, from 0 to 1. The chip mixes the eight numbers round a point itself as it reads
 * them, and the soft step between them is made by where it is told to read.
 */
export const sNoise = fn("sNoise", "float", { x: "vec3" }, (x) => {
  const i: N = floor(x).toVar();
  const t: N = x.sub(i).toVar();
  return texture3D(block(), i.add(t.mul(t).mul(float(3).sub(t.mul(2)))).add(0.5).div(CELLS)).level(0).r;
});

/** Five sizes of it laid over one another. */
export const sFbm = fn("sFbm", "float", { x: "vec3" }, (x) => {
  const p: N = x.toVar();
  const v: N = float(0).toVar();
  for (let i = 0, a = 0.5; i < 5; i++, a /= 2) {
    v.addAssign(sNoise(p).mul(a));
    p.assign(p.mul(2.03).add(vec3(13.1, 7.7, 3.3)));
  }
  return v;
});

/** `sFbm` for what counts only where it is over `least`. Where the sizes still to come can't bring it there they are left out, and it stays under that. */
export const sFbmOver = fn("sFbmOver", "float", { x: "vec3", least: "float" }, (x, least) => {
  const p: N = x.toVar();
  const v: N = sNoise(p).mul(0.5).toVar();
  const next = (a: number) => {
    p.assign(p.mul(2.03).add(vec3(13.1, 7.7, 3.3)));
    v.addAssign(sNoise(p).mul(a));
  };
  If(v.add(0.46875).greaterThan(least), () => {
    next(0.25);
    If(v.add(0.21875).greaterThan(least), () => {
      for (const a of [0.125, 0.0625, 0.03125]) next(a);
    });
  });
  return v;
});

// Conditions on a normal have to be in functions of their own: inside a material's normal they make it look for itself.
const bentBy = fn("bentBy", "vec3", { n: "vec3", x: "vec3", y: "vec3", h: "vec2", face: "float" }, (n, x, y, h, face) => {
  const [a, b] = [(cross(y, n) as N).toVar(), (cross(n, x) as N).toVar()];
  const d: N = dot(x, a).mul(face).toVar();
  const bent: N = abs(d).mul(n).sub(sign(d).mul(h.x.mul(a).add(h.y.mul(b)))).toVar();
  const long: N = length(bent).toVar();
  return select(long.greaterThan(1e-12), bent.div(long), n);
});

/**
 * The normal `n` bent by a height in metres, from how it changes between the pixels, as three's bump map does.
 * Seen exactly edge on there is nothing to work it out from, so there it stays as it is.
 */
export const bumped = (n: N, height: N): N => {
  const h: N = float(height).toVar();
  return bentBy(n, dFdx(positionView), dFdy(positionView), vec2(dFdx(h), dFdy(h)), faceDirection);
};

/** A normal of no length, from a mesh's thinnest corner, is no number at all. It faces the camera instead. */
export const soundNormal = fn("soundNormal", "vec3", { n: "vec3" }, (n) => select(dot(n, n).greaterThan(0.25), n, vec3(0, 0, 1)));

/** A number from 0 to 1 for each point of a plane. */
export const hash2 = fn("hash2", "float", { p: "vec2" }, (p) => {
  const q: N = fract(p.xyx.mul(0.1031)).toVar();
  q.addAssign(dot(q, q.yzx.add(33.33)));
  return fract(q.x.add(q.y).mul(q.z));
});
/** Smooth noise over a plane, from 0 to 1. */
export const noise2 = fn("noise2", "float", { p: "vec2" }, (p) => {
  const i: N = floor(p).toVar();
  const t: N = fract(p).toVar();
  const u: N = t.mul(t).mul(float(3).sub(t.mul(2))).toVar();
  return mix(mix(hash2(i), hash2(i.add(vec2(1, 0))), u.x), mix(hash2(i.add(vec2(0, 1))), hash2(i.add(vec2(1, 1))), u.x), u.y);
});
/** Four sizes of it laid over one another, as smoke and mist are drawn with. */
export const fbm2 = fn("fbm2", "float", { x: "vec2" }, (x) => {
  const p: N = x.toVar();
  const v: N = float(0).toVar();
  for (let i = 0, a = 0.5; i < 4; i++, a /= 2) {
    v.addAssign(noise2(p).mul(a));
    p.assign(p.mul(2.03).add(17.1));
  }
  return v;
});

/**
 * Light from none to `most`, with no number at all made none. WGSL doesn't say what `min` and `max` make of no number.
 * Tried in Chromium and in Safari's engine on a Mac, this order gives none, and the other way round gives `most`.
 */
export const soundLight = (light: N, most: number): N => min(max(light, vec3(0)), vec3(most));

/** As `softened` in ../highlights.ts: light as it is up to `knee`, and then ever nearer to `most`. */
export const softLight = fn("softLight", "vec3", { light: "vec3", knee: "float", most: "float" }, (light, knee, most) => {
  const sound: N = soundLight(light, 10000).toVar();
  const l: N = max(sound.r, max(sound.g, sound.b)).toVar();
  const room: N = most.sub(knee).toVar();
  const less = knee.add(room.mul(float(1).sub(exp(knee.sub(l).div(room))))).div(max(l, 1e-6));
  return sound.mul(select(l.lessThanEqual(knee), float(1), less));
});

/** `fbm2` read from the block of numbers, and not worked out: its lumps are as large and as strong, and lie otherwise. For what lies in many sheets over one another, each of which pays for it. */
export const sFbm2 = fn("sFbm2", "float", { x: "vec2" }, (x) => {
  const p: N = x.toVar();
  const v: N = float(0).toVar();
  for (let i = 0, a = 0.5; i < 4; i++, a /= 2) {
    // A plane of whole cells through the block.
    v.addAssign(sNoise(vec3(p, 7)).mul(a));
    p.assign(p.mul(2.03).add(17.1));
  }
  return v;
});

/**
 * A value that each thing in a material has its own of, as how far gone it is: `of` says what a thing's is now,
 * and one it has nothing for has `none`. So one material serves them all, and its shader is put together once.
 */
export const ownOf = <T>(none: T, of: (thing: Object3D) => T | undefined): N => (uniform(none) as N).onObjectUpdate(({ object }: N) => of(object) ?? none);
