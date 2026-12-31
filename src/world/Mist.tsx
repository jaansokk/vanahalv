import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import { live } from "../lib/atmosphere";
import { mulberry32 } from "../lib/random";
import { NOISE_GLSL } from "./Fire";

const vertex = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aScale;
  attribute float aSeed;
  uniform float uTime;
  uniform float uDrift;
  uniform float uFlat;
  uniform vec3 uAround;
  uniform float uFollows;
  varying vec2 vUv;
  varying float vSeed;
  varying float vDepth;
  varying float vEdge;
  varying vec3 vSeen;
  varying vec3 vHer;
  varying float vUp;
  void main() {
    vUv = uv;
    vSeed = aSeed;
    vec3 c = aOffset;
    // Drift slowly along x and wrap far away in the fog.
    c.x = mod(c.x + uDrift * uTime * (0.6 + 0.8 * aSeed) - uAround.x + 60.0, 120.0) - 60.0 + uAround.x;
    vEdge = 1.0;
    if (uFollows > 0.5) {
      // Round her in z too, clearing where it wraps, as that is nearer than the fog.
      float z = mod(c.z - uAround.z + 34.0, 40.0);
      vEdge = smoothstep(0.0, 4.0, z) * smoothstep(40.0, 36.0, z);
      c.z = z - 34.0 + uAround.z;
      c.y += uAround.y;
    }
    c.z += sin(uTime * 0.05 + aSeed * 10.0) * 1.5;
    c.y += sin(uTime * 0.11 + aSeed * 6.0) * 0.15;
    // Seen from the side, mist is a billboard facing the camera, wide and low.
    vec4 billboard = modelViewMatrix * vec4(c, 1.0);
    vec2 spread = position.xy * aScale * vec2(1.0, 0.42);
    billboard.xy += spread;
    // How high over the ground she stands on, along the world's up as the camera sees it.
    vUp = c.y - uAround.y + dot(vec3(spread, 0.0), viewMatrix[1].xyz);
    // Seen from above, it lies flat over the ground, so it doesn't fill the frame. The plane's y runs
    // to -z, so its front face turns up to the camera rather than down, where it would be culled.
    // In a level it lies over what grows low there, or each bush would cut a hole with sharp edges in it.
    vec3 ground = c + vec3(position.x * aScale, uFollows * 1.4, -position.y * aScale * 0.7);
    vec4 lying = modelViewMatrix * vec4(ground, 1.0);
    vec4 mv = mix(billboard, lying, uFlat);
    vDepth = -mv.z;
    vSeen = mv.xyz;
    vHer = (viewMatrix * vec4(uAround + vec3(0.0, 0.6, 0.0), 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  ${NOISE_GLSL}
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vSeed;
  varying float vDepth;
  varying float vEdge;
  varying vec3 vSeen;
  varying vec3 vHer;
  varying float vUp;
  uniform float uFollows;
  uniform float uFlat;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p * vec2(1.0, 1.6)) * 2.0;
    float falloff = 1.0 - smoothstep(0.15, 1.0, r);
    float n = fbm(vUv * vec2(3.0, 1.6) + vec2(uTime * 0.02 + vSeed * 13.0, vSeed * 7.0 - uTime * 0.01));
    float a = falloff * smoothstep(0.3, 0.8, n) * uOpacity * vEdge;
    // Fade out right in front of the camera, so the mist never fills the frame.
    a *= smoothstep(2.0, 9.0, vDepth);
    if (uFollows > 0.5) {
      // Thinner where it lies before her, so that a pale coat still shows in pale mist.
      float off = distance(vSeen.xy / vSeen.z, vHer.xy / vHer.z) * -vHer.z;
      a *= mix(1.0, mix(0.25, 1.0, smoothstep(0.5, 2.6, off)), smoothstep(-0.5, 1.0, vSeen.z - vHer.z));
      // A standing sheet thins out towards the ground, or it would end in a hard line where it goes into it.
      a *= mix(smoothstep(0.1, 1.3, vUp), 1.0, uFlat);
    }
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

/**
 * Drifting mist, round the middle of the world, or round the spot on the ground `follow` gives, for a
 * level longer than it reaches. While `indoors` says that she is in a room there is none: a room seen
 * from above stands open to it, and it would drift through the walls.
 */
export function Mist({ count = 70, follow, indoors }: { count?: number; follow?: () => { x: number; y: number; z: number }; indoors?: () => boolean }) {
  const { geometry, material } = useMemo(() => {
    const base = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute("position", base.attributes.position!);
    g.setAttribute("uv", base.attributes.uv!);
    const rand = mulberry32(3);
    const offsets: number[] = [];
    const scales: number[] = [];
    const seeds: number[] = [];
    for (let i = 0; i < count; i++) {
      offsets.push((rand() - 0.5) * 120, 0.5 + rand() * 1.4, -34 + rand() * 40);
      scales.push(7 + rand() * 11);
      seeds.push(rand());
    }
    g.setAttribute("aOffset", new InstancedBufferAttribute(new Float32Array(offsets), 3));
    g.setAttribute("aScale", new InstancedBufferAttribute(new Float32Array(scales), 1));
    g.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(seeds), 1));
    g.instanceCount = count;
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDrift: { value: 0.35 },
        uFlat: { value: 0 },
        uAround: { value: new Vector3() },
        uFollows: { value: 0 },
        uColor: { value: new Color() },
        uOpacity: { value: 0.3 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    return { geometry: g, material: m };
  }, [count]);

  const dir = useMemo(() => new Vector3(), []);
  const outside = useRef<number | null>(null);
  useFrame((state, dt) => {
    const u = material.uniforms;
    u.uTime!.value = state.clock.elapsedTime;
    if (follow) {
      const { x, y, z } = follow();
      const at = u.uAround!.value as Vector3;
      // Up and down with the ground, a little at a time, so that no jump lifts it.
      at.set(x, u.uFollows!.value === 0 ? y : at.y + (y - at.y) * 0.03, z);
      u.uFollows!.value = 1;
    }
    (u.uColor!.value as Color).copy(live.mistColor);
    // How steeply the camera looks down decides between billboards and flat layers.
    const down = -state.camera.getWorldDirection(dir).y;
    const flat = Math.min(1, Math.max(0, (down - 0.25) / 0.25));
    u.uFlat!.value = flat;
    const out = indoors?.() ? 0 : 1;
    outside.current = outside.current === null ? out : outside.current + (out - outside.current) * Math.min(1, dt * 2);
    u.uOpacity!.value = live.mistOpacity * (1 - 0.45 * flat) * outside.current;
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}
