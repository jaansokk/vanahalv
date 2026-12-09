import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  Color,
  FogExp2,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import { live } from "../lib/atmosphere";
import { mulberry32 } from "../lib/random";
import { playerState } from "./input";

// Rain: thin streaks falling through a box of air round Elli, as much as the live atmosphere's
// `rain` asks for, so it eases in and out with the light. Each drop is a quad stretched along its
// fall and turned to face the camera, so it reads from the side view and from above. The box
// follows Elli, and drops wrap round inside it, so none jumps as she walks.

const SPAN = 40; // metres across, in x and z
const HEIGHT = 14; // metres, from the ground up
const SPEED = 9; // metres a second
const WIND = 1.2; // metres a second along x, so the rain slants a little
const WHITE = new Color(1, 1, 1);

const vertex = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aSeed;
  uniform float uTime;
  uniform vec3 uCenter;
  uniform vec3 uCamera;
  uniform float uSpan;
  uniform float uHeight;
  uniform float uSpeed;
  uniform float uWind;
  uniform float uAmount;
  varying float vAlpha;
  varying float vAlong;
  varying float vAcross;
  varying float vDepth;
  void main() {
    // Only a share of the drops falls, so the rain can thin out.
    float on = step(aSeed, uAmount);
    float speed = uSpeed * (0.85 + 0.3 * fract(aSeed * 7.31));
    float fall = aOffset.y * uHeight + uTime * speed;
    float y = uHeight - mod(fall, uHeight);
    vec2 base = aOffset.xz * uSpan + vec2(uWind * uTime, 0.0);
    vec2 xz = uCenter.xz + mod(base - uCenter.xz, uSpan) - 0.5 * uSpan;
    vec3 head = vec3(xz.x, y, xz.y);
    vec3 dir = normalize(vec3(uWind, -speed, 0.0));
    float len = 0.35 + 0.3 * fract(aSeed * 3.17);
    // Across the streak, square to its fall and to the line of sight.
    vec3 side = normalize(cross(dir, head - uCamera));
    vec3 p = head - dir * len * (position.y + 0.5) + side * position.x * 0.024;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vDepth = -mv.z;
    vAlong = position.y + 0.5;
    vAcross = position.x * 2.0;
    // Drops fade in at the top of the box and out as they reach the ground.
    vAlpha = on * smoothstep(0.0, 1.5, uHeight - y) * smoothstep(0.0, 0.3, y);
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uFog;
  uniform float uFogDensity;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vAlong;
  varying float vAcross;
  varying float vDepth;
  void main() {
    float a = vAlpha * uOpacity * (1.0 - abs(vAcross)) * mix(1.0, 0.35, vAlong);
    // Fade out right in front of the camera, so no drop fills the frame, and into the fog far away.
    a *= smoothstep(2.5, 8.0, vDepth);
    float f = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth);
    a *= 1.0 - f * 0.85;
    if (a < 0.002) discard;
    gl_FragColor = vec4(mix(uColor, uFog, f), a);
  }
`;

export function Rain({ count = 6000 }: { count?: number }) {
  const scene = useThree((s) => s.scene);
  const mesh = useRef<Mesh>(null);
  const { geometry, material } = useMemo(() => {
    const quad = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position!);
    const rand = mulberry32(11);
    const offsets = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      offsets.set([rand(), rand(), rand()], i * 3);
      seeds[i] = rand();
    }
    g.setAttribute("aOffset", new InstancedBufferAttribute(offsets, 3));
    g.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    g.instanceCount = count;
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCenter: { value: new Vector3() },
        uCamera: { value: new Vector3() },
        uSpan: { value: SPAN },
        uHeight: { value: HEIGHT },
        uSpeed: { value: SPEED },
        uWind: { value: WIND },
        uAmount: { value: 0 },
        uColor: { value: new Color() },
        uFog: { value: new Color() },
        uFogDensity: { value: 0 },
        uOpacity: { value: 0.45 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    return { geometry: g, material: m };
  }, [count]);

  useFrame((state) => {
    const amount = live.rain;
    if (mesh.current) mesh.current.visible = amount > 0.01;
    if (amount <= 0.01) return;
    const u = material.uniforms;
    u.uTime!.value = state.clock.elapsedTime;
    u.uAmount!.value = amount;
    (u.uCenter!.value as Vector3).copy(playerState.position);
    (u.uCamera!.value as Vector3).copy(state.camera.position);
    // Lit by the sky: lighter than the mist it falls through.
    (u.uColor!.value as Color).copy(live.mistColor).lerp(WHITE, 0.35);
    (u.uFog!.value as Color).copy(live.fogColor);
    u.uFogDensity!.value = scene.fog instanceof FogExp2 ? scene.fog.density : live.fogDensity;
  });

  // Each frame decides whether it shows: with no rain, none of its drops is drawn.
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
