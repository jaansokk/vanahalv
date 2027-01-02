import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { AdditiveBlending, Box3, Color, FogExp2, InstancedBufferAttribute, InstancedBufferGeometry, NormalBlending, PlaneGeometry, PointLight, type Blending, type Scene } from "three";
import { NodeMaterial } from "three/webgpu";
import { live } from "../lib/atmosphere";
import { mulberry32 } from "../lib/random";
import type { WispStart } from "../lib/walkIn/smoke";
import { useDispose } from "./dispose";
import { CLEAR } from "./faders";
import { FIRE_POSITION, FIRE_REACH } from "./Forest";
import { roundShadow } from "./gpu/roundShadow";
import { ease, sFbm2, tsl, type N } from "./gpu/tsl";

const { Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, cos, dot, exp, float, fract, length, max, mix, modelWorldMatrix, positionGeometry, select, sin, step, uniform, uv, varyingProperty, vec2, vec4 } = tsl;

/** What covers less than this of what is behind it isn't drawn. */
const FAINT = 0.002;

/** What a particle system is like, for as long as it is there. */
type Drift = Pick<ParticleProps, "life" | "rise" | "spread" | "size" | "color0" | "color1" | "wind" | "noise" | "fogAmount" | "blending">;

/**
 * The material of soft points that rise, spread and go, and what changes in it each frame. Each is a small sheet
 * that faces the camera. What is the same all over one of them is worked out at its corners, and one too faint to
 * show is nowhere: smoke lies in many sheets over one another, so each point of the picture is paid for many times.
 */
export function driftMaterial(p: Drift) {
  const number = (v: number) => uniform(v) as N;
  const u = { time: number(0), scale: number(1), amount: number(1), alpha: number(1), fogColour: uniform(new Color()) as N, fogDensity: number(0) };
  const [life, rise, spread, size0, size1] = [number(p.life), number(p.rise), number(p.spread), number(p.size[0]), number(p.size[1])];
  const [wind, noise, fogged] = [number(p.wind ?? 0), number(p.noise ?? 0), number(p.fogAmount ?? 1)];
  const [colour0, colour1] = [uniform(p.color0) as N, uniform(p.color1) as N];
  const seed: N = attribute("aSeed", "float");
  // How far it goes sideways, along x and z, before it rises. Most go straight up.
  const out: N = attribute("aOut", "vec2");
  const [vT, vSeed, vTone] = [varyingProperty("float", "driftT"), varyingProperty("float", "driftSeed"), varyingProperty("vec4", "driftTone")] as N[];
  const m = new NodeMaterial();
  m.name = "drift";
  Object.assign(m, { transparent: true, depthWrite: false, fog: false, blending: p.blending ?? AdditiveBlending });
  m.vertexNode = Fn(() => {
    const t: N = fract(u.time.div(life.mul(fract(seed.mul(5.3)).mul(0.5).add(0.75))).add(seed)).toVar();
    const a: N = seed.mul(81.7).toVar();
    const r: N = spread.mul(fract(seed.mul(7.13)).mul(0.7).add(0.3)).mul(t).toVar();
    const at: N = attribute("aFrom", "vec3").toVar();
    const sideways: N = step(0.0001, dot(out, out));
    const gone: N = out.mul(exp(t.mul(-34)).oneMinus()).toVar();
    const up: N = t.sub(sideways.mul(0.06).mul(exp(t.negate().div(0.06)).oneMinus()));
    at.x.addAssign(gone.x.add(sin(a.add(t.mul(4))).mul(r)));
    at.z.addAssign(gone.y.add(cos(a.add(t.mul(3))).mul(r)));
    at.y.addAssign(up.mul(rise).mul(fract(seed.mul(3.7)).mul(0.8).add(0.6)).mul(u.amount.mul(0.65).add(0.35)));
    // The wind blows along the world's x, however what it rises from is turned.
    const world: N = modelWorldMatrix.mul(vec4(at, 1)).toVar();
    world.x.addAssign(wind.mul(t).mul(t));
    const mv: N = cameraViewMatrix.mul(world).toVar();
    const deep: N = mv.z.negate().toVar();
    // No smaller than a point of the picture.
    const wide = max(mix(size0, size1, t).mul(u.amount.mul(0.4).add(0.6)), deep.div(u.scale));
    const clip: N = cameraProjectionMatrix.mul(mv.add(vec4(positionGeometry.xy.mul(wide), 0, 0))).toVar();
    const thick: N = u.fogDensity.mul(deep).toVar();
    const hazy = exp(thick.mul(thick).negate()).oneMinus().mul(fogged);
    const shows: N = ease(0, 0.12, t).mul(ease(0.55, 1, t).oneMinus()).mul(u.alpha).mul(u.amount).toVar();
    vT.assign(t);
    vSeed.assign(seed);
    vTone.assign(vec4(mix(mix(colour0, colour1, ease(0, 0.8, t)), u.fogColour, hazy), shows));
    return select(shows.lessThan(FAINT), vec4(2, 2, 2, 1), clip);
  })();
  m.fragmentNode = Fn(() => {
    // Down from the top, as the noise was laid on a point.
    const c: N = vec2(uv().x.sub(0.5), float(0.5).sub(uv().y)).toVar();
    const disc = ease(0.2, 1, length(c).mul(2)).oneMinus();
    const n = sFbm2(c.mul(3).add(vec2(vSeed.mul(37), vT.mul(2.5).sub(vSeed.mul(11)))));
    const a: N = disc.mul(mix(1, ease(0.25, 0.75, n), noise)).mul(vTone.a).toVar();
    a.lessThan(FAINT).discard();
    return vec4(vTone.rgb, a);
  })();
  return { m, u };
}
interface ParticleProps {
  count: number;
  life: number;
  rise: number;
  spread: number;
  base: number;
  /** Where each starts and how far it goes sideways first, instead of anywhere within `base`. */
  start?: (rand: () => number) => WispStart;
  size: [number, number];
  color0: Color;
  color1: Color;
  alpha: number;
  wind?: number;
  noise?: number;
  fogAmount?: number;
  /** Whose fog it goes into: the atmosphere's by default, or that of the scene it stands in. */
  air?: "scene";
  blending?: Blending;
  amount: () => number;
}

/** The air of a scene as it is now: its fog, or its plain background where it has none, as in the asset gallery. */
export function sceneAir(scene: Scene): { colour: Color; density: number } {
  if (scene.fog instanceof FogExp2) return { colour: scene.fog.color, density: scene.fog.density };
  return { colour: scene.background instanceof Color ? scene.background : live.fogColor, density: 0 };
}

/** A sheet for each point, with where it starts and which way it goes. */
function sheetsOf(p: Pick<ParticleProps, "count" | "life" | "base" | "start">): InstancedBufferGeometry {
  const rand = mulberry32(p.count * 31 + Math.round(p.life * 100));
  const pos: number[] = [];
  const seeds: number[] = [];
  const outs: number[] = [];
  for (let i = 0; i < p.count; i++) {
    if (p.start) {
      const { from, out } = p.start(rand);
      pos.push(from[0], rand() * 0.05, from[1]);
      outs.push(...out);
    } else {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * p.base;
      pos.push(Math.cos(a) * r, rand() * 0.05, Math.sin(a) * r);
      outs.push(0, 0);
    }
    seeds.push(rand());
  }
  const sheet = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = sheet.index;
  g.setAttribute("position", sheet.attributes.position!);
  g.setAttribute("uv", sheet.attributes.uv!);
  g.setAttribute("aFrom", new InstancedBufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(seeds), 1));
  g.setAttribute("aOut", new InstancedBufferAttribute(new Float32Array(outs), 2));
  g.instanceCount = p.count;
  // For what measures the thing it rises from: where it starts, and not the one sheet.
  g.boundingBox = new Box3().setFromArray(pos);
  return g;
}

/** Soft points that rise, spread and go. Under a part that fades (./faders.ts) they go with it. */
export function Particles(p: ParticleProps) {
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const projection = useThree((s) => s.camera.projectionMatrix);
  // `start` is a constant of each particle system, as the material's props are.
  const geometry = useMemo(() => sheetsOf(p), [p.count, p.life, p.base]);
  // Built once: the props are constants for each particle system.
  const { m: material, u } = useMemo(() => driftMaterial(p), []);
  useDispose(useMemo(() => [geometry, material], [geometry, material]));

  useFrame((state) => {
    u.time.value = state.clock.elapsedTime;
    // Pixels per world unit at distance 1.
    u.scale.value = height * 0.5 * projection.elements[5]!;
    u.amount.value = p.amount();
    u.alpha.value = p.alpha * material.opacity;
    const air = p.air === "scene" ? sceneAir(state.scene) : { colour: live.fogColor, density: live.fogDensity };
    (u.fogColour.value as Color).copy(air.colour);
    u.fogDensity.value = air.density;
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} userData={CLEAR} />;
}

const hdr = (hex: string, k: number) => new Color(hex).multiplyScalar(k);

/**
 * The same one each time the camp is come back to. Three knows a light by its number, and for a new one it writes
 * the shader of every lit thing with the light's values in another place, so the chip would have to make it again.
 */
const light = new PointLight();

export function Fire() {
  // Its shadows are the most of what the camp holds on the chip, and are drawn anew when it is back. Only once it
  // has left the world: in development React tries this out while it burns, and what stands still isn't told of a new map.
  useEffect(
    () => () => {
      if (!light.parent) light.shadow.map?.dispose();
    },
    [],
  );
  const colors = useMemo(
    () => ({
      flame0: hdr("#ffcf7a", 2.6),
      flame1: hdr("#ff3b0a", 1.2),
      ember0: hdr("#ffb347", 6),
      ember1: hdr("#ff4a12", 3),
      smoke0: new Color("#3a2c26"),
      smoke1: new Color("#6d6c72"),
    }),
    [],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker =
      0.82 + 0.1 * Math.sin(t * 11.0) + 0.06 * Math.sin(t * 23.0 + 1.3) + 0.05 * Math.sin(t * 5.3 + 0.4);
    // Only the intensity flickers. A light that moves makes shadow edges crawl
    // across the stones, which read as faces popping in and out.
    light.intensity = live.fireIntensity * flicker;
    light.color.copy(live.fireColor);
  });

  return (
    <>
      <primitive
        object={light}
        position={[FIRE_POSITION[0], 0.6, FIRE_POSITION[2]]}
        castShadow
        decay={2}
        distance={0}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.002}
        shadow-normalBias={0.05}
        shadow-radius={3}
        shadow-filterNode={roundShadow}
        shadow-camera-near={0.2}
        shadow-camera-far={FIRE_REACH}
      />
      <group position={[FIRE_POSITION[0], 0.12, FIRE_POSITION[2]]}>
        <Particles
          count={140}
          life={0.85}
          rise={1.2}
          spread={0.14}
          base={0.24}
          size={[0.34, 0.08]}
          color0={colors.flame0}
          color1={colors.flame1}
          alpha={0.42}
          noise={0.6}
          fogAmount={0.2}
          amount={() => live.flame}
        />
        <Particles
          count={70}
          life={2.6}
          rise={3.6}
          spread={0.9}
          base={0.3}
          size={[0.06, 0.03]}
          color0={colors.ember0}
          color1={colors.ember1}
          alpha={0.9}
          wind={0.5}
          fogAmount={0.3}
          amount={() => live.embers}
        />
        <Particles
          count={60}
          life={7}
          rise={5.5}
          spread={1.1}
          base={0.25}
          size={[0.5, 3.2]}
          color0={colors.smoke0}
          color1={colors.smoke1}
          alpha={0.22}
          wind={1.4}
          noise={1}
          blending={NormalBlending}
          amount={() => live.smoke}
        />
      </group>
    </>
  );
}
