import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferGeometry, Color, CustomBlending, Float32BufferAttribute, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Points } from "three";
import { lastsFor, type Grain } from "../lib/level/bursts";
import { NOISE_GLSL, sceneAir } from "./Fire";

// Smoke, dust and crumbs that come once (../lib/level/bursts.ts), all of a burst in one draw call, and
// in none before it and after it. What glows adds its light, and what doesn't covers what is behind it.

const vertex = /* glsl */ `
  attribute vec3 aDrifts;
  // How fast the air stops it, how hard it falls, how low, and when it comes.
  attribute vec4 aGoes;
  // How long it lasts, how wide it comes and goes, and how thick it is.
  attribute vec4 aIs;
  attribute vec4 aTone;
  uniform float uTime;
  uniform float uScale;
  varying float vU;
  varying float vThick;
  varying vec4 vTone;
  varying float vSeed;
  varying float vDepth;
  varying float vSize;
  void main() {
    float s = uTime - aGoes.w;
    vU = s / aIs.x;
    float gone = 1.0 - exp(-aGoes.x * max(s, 0.0));
    vec3 p = position + aDrifts * gone;
    p.y = max(aGoes.z, p.y - 0.5 * aGoes.y * s * s);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vSize = mix(aIs.y, aIs.z, sqrt(clamp(vU, 0.0, 1.0)));
    // Hidden only by what stands well before it, or the ground would cut off the foot of a round one.
    vec4 nearer = projectionMatrix * (mv + vec4(0.0, 0.0, 0.75 * vSize, 0.0));
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
    // One that hasn't come, or is gone, is nowhere.
    gl_PointSize = (vU < 0.0 || vU > 1.0) ? 0.0 : max(1.5, vSize * uScale / -mv.z);
    if (vU < 0.0 || vU > 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vThick = aIs.w;
    vTone = aTone;
    vSeed = fract(dot(position, vec3(3.71, 1.93, 5.17)) + aGoes.w * 7.3);
    vDepth = -mv.z;
  }
`;

const fragment = /* glsl */ `
  ${NOISE_GLSL}
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uLit;
  uniform float uFogged;
  varying float vU;
  varying float vThick;
  varying vec4 vTone;
  varying float vSeed;
  varying float vDepth;
  varying float vSize;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float disc = 1.0 - smoothstep(0.15, 1.0, length(c) * 2.0);
    // Smoke is ragged, and a crumb or a spark is a speck.
    float n = fbm(c * 3.2 + vec2(vSeed * 37.0, vU * 1.6 - vSeed * 11.0));
    float shape = disc * mix(1.0, smoothstep(0.22, 0.78, n), smoothstep(0.05, 0.2, vSize) * (1.0 - step(0.99, vTone.a)));
    float life = smoothstep(0.0, 0.08, vU) * (1.0 - smoothstep(0.4, 1.0, vU));
    float a = shape * life * vThick;
    if (a < 0.002) discard;
    // Its own light goes out over the first of its life.
    float glow = vTone.a * (vTone.a > 0.99 ? 1.0 - 0.6 * vU : 1.0 - smoothstep(0.0, 0.34, vU));
    vec3 lit = vTone.rgb * mix(uLit, 1.0, glow);
    lit = mix(lit + vec3(1.0, 0.62, 0.28) * 0.5 * glow * (1.0 - step(0.99, vTone.a)), uFogColor, uFogged * (1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth)));
    float covers = vTone.a > 0.99 ? 0.0 : 1.0;
    gl_FragColor = vec4(lit * a, a * covers);
  }
`;

/**
 * Plays `grains` once from when it is mounted, `lit` being how bright what doesn't glow is where it
 * stands, from 0 to 1, and `fogged` how much of the air's fog it goes into: little of it indoors. Its
 * own space is that of what it stands in.
 */
export function Burst({ grains, lit = 0.6, fogged = 0.2 }: { grains: readonly Grain[]; lit?: number; fogged?: number }) {
  const ref = useRef<Points>(null);
  const gone = useRef(0);
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const projection = useThree((s) => s.camera.projectionMatrix);
  const seconds = useMemo(() => lastsFor(grains), [grains]);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const c = new Color();
    const list = (of: (g: Grain) => readonly number[], size: number, name: string) => g.setAttribute(name, new Float32BufferAttribute(grains.flatMap(of), size));
    list((p) => p.from, 3, "position");
    list((p) => p.drifts, 3, "aDrifts");
    list((p) => [p.stops, p.falls, p.floor, p.born], 4, "aGoes");
    list((p) => [p.lasts, p.size[0], p.size[1], p.thick], 4, "aIs");
    list((p) => [...c.set(p.colour).toArray(), p.glows], 4, "aTone");
    return g;
  }, [grains]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uLit: { value: 1 }, uFogged: { value: 0 }, uFogColor: { value: new Color() }, uFogDensity: { value: 0 } },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((state, dt) => {
    const points = ref.current;
    if (!points?.visible) return;
    gone.current += Math.min(dt, 1 / 20);
    points.visible = gone.current < seconds;
    const u = material.uniforms;
    u.uTime!.value = gone.current;
    u.uScale!.value = height * 0.5 * projection.elements[5]!;
    u.uLit!.value = lit;
    u.uFogged!.value = fogged;
    const air = sceneAir(state.scene);
    (u.uFogColor!.value as Color).copy(air.colour);
    u.uFogDensity!.value = air.density;
  });
  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
