import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Mesh } from "three";
import { NodeMaterial } from "three/webgpu";
import { lastsFor, type Grain } from "../lib/level/bursts";
import { sceneAir } from "./Fire";
import { ease, fbm2, tsl, type N } from "./gpu/tsl";

const { Fn, attribute, cameraProjectionMatrix, dot, exp, fract, length, max, mix, modelViewMatrix, positionGeometry, select, sqrt, step, uniform, uv, varyingProperty, vec2, vec3, vec4 } = tsl;

// Smoke, dust and crumbs that come once (../lib/level/bursts.ts), all of a burst in one draw call, and
// in none before it and after it. What glows adds its light, and what doesn't covers what is behind it.

/** What changes in a burst each frame, and is its own: how long ago it came, how many points of the picture a metre takes a metre away, and how it is lit and fogged. */
class Blown {
  time = 0;
  scale = 1;
  lit = 1;
  fogged = 0;
  fogColour = new Color();
  fogDensity = 0;
}

/** The dust's material, the same for every burst: made for each, its shader was put together anew as the burst came. Each grain is a small sheet that faces the camera. */
export function grainMaterial(): NodeMaterial {
  const none = new Blown();
  const of = (name: keyof Blown): N => (uniform(none[name]) as N).onObjectUpdate(({ object }: { object: Mesh }) => ((object.userData.blown as Blown | undefined) ?? none)[name]);
  const u = { time: of("time"), scale: of("scale"), lit: of("lit"), fogged: of("fogged"), fogColour: of("fogColour"), fogDensity: of("fogDensity") };
  const starts: N = attribute("aFrom", "vec3");
  // How fast the air stops it, how hard it falls, how low, and when it comes.
  const goes: N = attribute("aGoes", "vec4");
  // How long it lasts, how wide it comes and goes, and how thick it is.
  const is: N = attribute("aIs", "vec4");
  const out = (type: string, name: string): N => varyingProperty(type, name);
  const [vU, vSeed, vDepth, vSize, vThick, vTone] = [out("float", "grainU"), out("float", "grainSeed"), out("float", "grainDepth"), out("float", "grainSize"), out("float", "grainThick"), out("vec4", "grainTone")];
  const m = new NodeMaterial();
  Object.assign(m, { transparent: true, depthWrite: false, fog: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  m.vertexNode = Fn(() => {
    const s: N = u.time.sub(goes.w).toVar();
    vU.assign(s.div(is.x));
    const gone = exp(goes.x.negate().mul(max(s, 0))).oneMinus();
    const at: N = starts.add(attribute("aDrifts", "vec3").mul(gone)).toVar();
    at.y.assign(max(goes.z, at.y.sub(goes.y.mul(0.5).mul(s).mul(s))));
    const mv: N = modelViewMatrix.mul(vec4(at, 1)).toVar();
    vSize.assign(mix(is.y, is.z, sqrt(vU.clamp(0, 1))));
    vDepth.assign(mv.z.negate());
    vThick.assign(is.w);
    vTone.assign(attribute("aTone", "vec4"));
    vSeed.assign(fract(dot(starts, vec3(3.71, 1.93, 5.17)).add(goes.w.mul(7.3))));
    // No smaller than a point and a half of the picture.
    const wide = max(vSize, vDepth.mul(1.5).div(u.scale));
    const clip: N = cameraProjectionMatrix.mul(mv.add(vec4(positionGeometry.xy.mul(wide), 0, 0))).toVar();
    // Hidden only by what stands well before it, or the ground would cut off the foot of a round one.
    const nearer: N = cameraProjectionMatrix.mul(mv.add(vec4(0, 0, vSize.mul(0.75), 0))).toVar();
    clip.z.assign(nearer.z.div(nearer.w).mul(clip.w));
    // One that hasn't come, or is gone, is nowhere.
    return select(vU.lessThan(0).or(vU.greaterThan(1)), vec4(2, 2, 2, 1), clip);
  })();
  m.fragmentNode = Fn(() => {
    const c: N = uv().sub(0.5).toVar();
    const spark: N = step(0.99, vTone.a).toVar();
    const disc = ease(0.15, 1, length(c).mul(2)).oneMinus();
    // Smoke is ragged, and a crumb or a spark is a speck.
    const n = fbm2(c.mul(3.2).add(vec2(vSeed.mul(37), vU.mul(1.6).sub(vSeed.mul(11)))));
    const shape = disc.mul(mix(1, ease(0.22, 0.78, n), ease(0.05, 0.2, vSize).mul(spark.oneMinus())));
    const life = ease(0, 0.08, vU).mul(ease(0.4, 1, vU).oneMinus());
    const a: N = shape.mul(life).mul(vThick).toVar();
    a.lessThan(0.002).discard();
    // Its own light goes out over the first of its life.
    const glow: N = vTone.a.mul(mix(ease(0, 0.34, vU).oneMinus(), vU.mul(0.6).oneMinus(), spark)).toVar();
    const lit: N = vTone.rgb.mul(mix(u.lit, 1, glow)).add(vec3(1, 0.62, 0.28).mul(0.5).mul(glow).mul(spark.oneMinus()));
    const thick: N = u.fogDensity.mul(vDepth).toVar();
    const seen = mix(lit, u.fogColour, u.fogged.mul(exp(thick.mul(thick).negate()).oneMinus()));
    return vec4(seen.mul(a), a.mul(spark.oneMinus()));
  })();
  return m;
}

let grain: NodeMaterial | null = null;
const grainOnce = (): NodeMaterial => (grain ??= grainMaterial());

/** A sheet for each of `grains`, with what its material is to know of it. */
function sheetsOf(grains: readonly Grain[]): InstancedBufferGeometry {
  const sheet = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position!);
  g.setAttribute("uv", sheet.attributes.uv!);
  g.instanceCount = grains.length;
  const c = new Color();
  const list = (of: (g: Grain) => readonly number[], size: number, name: string) => g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(grains.flatMap(of)), size));
  list((p) => p.from, 3, "aFrom");
  list((p) => p.drifts, 3, "aDrifts");
  list((p) => [p.stops, p.falls, p.floor, p.born], 4, "aGoes");
  list((p) => [p.lasts, p.size[0], p.size[1], p.thick], 4, "aIs");
  list((p) => [...c.set(p.colour).toArray(), p.glows], 4, "aTone");
  return g;
}

/** One burst that nobody sees, to have its shader made before the first comes (./gpu/standIns.ts). */
export const sampleBurst = (): Mesh => new Mesh(sheetsOf([]), grainOnce());

/**
 * Plays `grains` once from when it is mounted, `lit` being how bright what doesn't glow is where it
 * stands, from 0 to 1, and `fogged` how much of the air's fog it goes into: little of it indoors. Its
 * own space is that of what it stands in.
 */
export function Burst({ grains, lit = 0.6, fogged = 0.2 }: { grains: readonly Grain[]; lit?: number; fogged?: number }) {
  const ref = useRef<Mesh>(null);
  const gone = useRef(0);
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const projection = useThree((s) => s.camera.projectionMatrix);
  const seconds = useMemo(() => lastsFor(grains), [grains]);
  const geometry = useMemo(() => sheetsOf(grains), [grains]);
  const blown = useMemo(() => new Blown(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((state, dt) => {
    const points = ref.current;
    if (!points?.visible) return;
    gone.current += Math.min(dt, 1 / 20);
    points.visible = gone.current < seconds;
    blown.time = gone.current;
    blown.scale = height * 0.5 * projection.elements[5]!;
    blown.lit = lit;
    blown.fogged = fogged;
    const air = sceneAir(state.scene);
    blown.fogColour.copy(air.colour);
    blown.fogDensity = air.density;
  });
  return <mesh ref={ref} geometry={geometry} material={grainOnce()} userData={{ blown }} frustumCulled={false} renderOrder={3} />;
}
