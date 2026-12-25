import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  FogExp2,
  NormalBlending,
  PointLight,
  ShaderMaterial,
  type Blending,
  type Scene,
} from "three";
import { live } from "../lib/atmosphere";
import { mulberry32 } from "../lib/random";
import type { WispStart } from "../lib/walkIn/smoke";
import { FIRE_POSITION } from "./Forest";

export const NOISE_GLSL = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x),
               mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
  }
`;

const vertex = /* glsl */ `
  attribute float aSeed;
  // How far it goes sideways, along x and z, before it rises. Most go straight up.
  attribute vec2 aOut;
  uniform float uTime;
  uniform float uLife;
  uniform float uRise;
  uniform float uSpread;
  uniform float uSize0;
  uniform float uSize1;
  uniform float uScale;
  uniform float uWind;
  uniform float uAmount;
  varying float vT;
  varying float vSeed;
  varying float vDepth;
  void main() {
    float t = fract(uTime / (uLife * (0.75 + 0.5 * fract(aSeed * 5.3))) + aSeed);
    vT = t;
    vSeed = aSeed;
    float a = aSeed * 81.7;
    float r = uSpread * (0.3 + 0.7 * fract(aSeed * 7.13));
    vec3 p = position;
    float sideways = step(0.0001, dot(aOut, aOut));
    p.xz += aOut * (1.0 - exp(-t * 34.0));
    float up = t - sideways * 0.06 * (1.0 - exp(-t / 0.06));
    p.x += sin(a + t * 4.0) * r * t;
    p.z += cos(a + t * 3.0) * r * t;
    p.y += up * uRise * (0.6 + 0.8 * fract(aSeed * 3.7)) * (0.35 + 0.65 * uAmount);
    // The wind blows along the world's x, however what it rises from is turned.
    vec4 w = modelMatrix * vec4(p, 1.0);
    w.x += uWind * t * t;
    vec4 mv = viewMatrix * w;
    gl_Position = projectionMatrix * mv;
    float size = mix(uSize0, uSize1, t) * (0.6 + 0.4 * uAmount);
    gl_PointSize = size * uScale / -mv.z;
    vDepth = -mv.z;
  }
`;

const fragment = /* glsl */ `
  ${NOISE_GLSL}
  uniform vec3 uColor0;
  uniform vec3 uColor1;
  uniform float uAlpha;
  uniform float uAmount;
  uniform float uNoise;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uFogAmount;
  varying float vT;
  varying float vSeed;
  varying float vDepth;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    float disc = 1.0 - smoothstep(0.2, 1.0, d);
    float n = fbm(c * 3.0 + vec2(vSeed * 37.0, vT * 2.5 - vSeed * 11.0));
    float shape = disc * mix(1.0, smoothstep(0.25, 0.75, n), uNoise);
    float life = smoothstep(0.0, 0.12, vT) * (1.0 - smoothstep(0.55, 1.0, vT));
    vec3 col = mix(uColor0, uColor1, smoothstep(0.0, 0.8, vT));
    float f = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
    col = mix(col, uFogColor, f * uFogAmount);
    float alpha = shape * life * uAlpha * uAmount;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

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

/** Soft points that rise, spread and go. Under a part that fades (./LevelWorld.tsx) they go with it. */
export function Particles(p: ParticleProps) {
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const projection = useThree((s) => s.camera.projectionMatrix);
  const geometry = useMemo(() => {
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
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new Float32BufferAttribute(seeds, 1));
    g.setAttribute("aOut", new Float32BufferAttribute(outs, 2));
    return g;
    // `start` is a constant of each particle system, as the material's props are.
  }, [p.count, p.life, p.base]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: p.blending ?? AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uLife: { value: p.life },
          uRise: { value: p.rise },
          uSpread: { value: p.spread },
          uSize0: { value: p.size[0] },
          uSize1: { value: p.size[1] },
          uScale: { value: 1 },
          uWind: { value: p.wind ?? 0 },
          uAmount: { value: 1 },
          uColor0: { value: p.color0 },
          uColor1: { value: p.color1 },
          uAlpha: { value: p.alpha },
          uNoise: { value: p.noise ?? 0 },
          uFogColor: { value: new Color() },
          uFogDensity: { value: 0 },
          uFogAmount: { value: p.fogAmount ?? 1 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    // Built once: the props are constants for each particle system.
    [],
  );

  useFrame((state) => {
    const u = material.uniforms;
    u.uTime!.value = state.clock.elapsedTime;
    // Pixels per world unit at distance 1.
    u.uScale!.value = height * 0.5 * projection.elements[5]!;
    u.uAmount!.value = p.amount();
    u.uAlpha!.value = p.alpha * material.opacity;
    const air = p.air === "scene" ? sceneAir(state.scene) : { colour: live.fogColor, density: live.fogDensity };
    (u.uFogColor!.value as Color).copy(air.colour);
    u.uFogDensity!.value = air.density;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

const hdr = (hex: string, k: number) => new Color(hex).multiplyScalar(k);

export function Fire() {
  const light = useRef<PointLight>(null);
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
    if (!light.current) return;
    const flicker =
      0.82 + 0.1 * Math.sin(t * 11.0) + 0.06 * Math.sin(t * 23.0 + 1.3) + 0.05 * Math.sin(t * 5.3 + 0.4);
    // Only the intensity flickers. A light that moves makes shadow edges crawl
    // across the stones, which read as faces popping in and out.
    light.current.intensity = live.fireIntensity * flicker;
    light.current.color.copy(live.fireColor);
  });

  return (
    <>
      <pointLight
        ref={light}
        position={[FIRE_POSITION[0], 0.6, FIRE_POSITION[2]]}
        castShadow
        decay={2}
        distance={0}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.002}
        shadow-normalBias={0.05}
        shadow-radius={3}
        shadow-camera-near={0.2}
        shadow-camera-far={25}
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
