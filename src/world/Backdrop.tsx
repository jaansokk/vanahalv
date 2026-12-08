import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  BackSide,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MirroredRepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { backdropUrl } from "../lib/assets";
import { live } from "../lib/atmosphere";
import { DREAM_PLATE, PLATES } from "../lib/backdrops";
import type { Mode } from "../lib/controls";
import { easeStep } from "../lib/move";

// Painted backdrops: curved bands far behind the trees, facing the side view and the dream.
// They drift with the camera more slowly than the trees, for parallax, and are hazed into the
// fog colour so they sit in the same air. The plates are in assets/backdrops/.
//
// - A scene gets a low band of its plate, repeated (mirrored) across its width, that fades
//   out at the top so the live sky shows above it.
// - The dream gets a tall band of night sky that reaches above the moon.
// Bands crossfade as the screen or the scene's plate changes, except under the veil of a move
// between scenes, where they switch at once.

const RADIUS = 95;
const ARC = 1.9; // radians, about 109°
const ASPECT = 1.5; // width / height of the images

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRepeat;
  uniform float uTopFade;
  uniform float uOpacity;
  uniform vec3 uTint;
  uniform vec3 uFog;
  uniform float uHaze;
  varying vec2 vUv;
  void main() {
    // Seen from inside the band, u runs right to left, so flip it.
    vec2 uv = vec2((1.0 - vUv.x) * uRepeat, vUv.y);
    vec3 c = texture2D(uMap, uv).rgb * uTint;
    // More haze low down, where the backdrop meets the fogged ground.
    float haze = uHaze * mix(1.0, 0.45, smoothstep(0.05, 0.6, vUv.y));
    c = mix(c, uFog, haze);
    float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    float top = mix(1.0, 1.0 - smoothstep(0.45, 0.95, vUv.y), uTopFade);
    float a = edge * top * uOpacity;
    if (a < 0.002) discard;
    gl_FragColor = vec4(c, a);
  }
`;

interface BandProps {
  plate: string;
  /** Height of the band in metres, and the height of its bottom edge. */
  height: number;
  bottom: number;
  /** Fade the top of the image into the sky. */
  topFade: boolean;
  /** Whether the band is showing. It fades in and out. */
  show: boolean;
  /** A move between scenes is settling under the veil, so the band shows or hides at once. */
  settling: boolean;
}

function Band({ plate, height, bottom, topFade, show, settling }: BandProps) {
  const mesh = useRef<Mesh>(null);
  const { geometry, material } = useMemo(() => {
    const g = new CylinderGeometry(RADIUS, RADIUS, height, 64, 1, true, Math.PI - ARC / 2, ARC);
    g.translate(0, bottom + height / 2, 0);
    const map = new TextureLoader().load(backdropUrl(plate));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    map.wrapS = MirroredRepeatWrapping;
    // Repeat the image across the arc so it keeps its aspect at this height.
    const repeat = Math.max(1, Math.round((RADIUS * ARC) / (height * ASPECT)));
    const m = new ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uRepeat: { value: repeat },
        uTopFade: { value: topFade ? 1 : 0 },
        uOpacity: { value: show ? 1 : 0 },
        uTint: { value: new Color() },
        uFog: { value: new Color() },
        uHaze: { value: 0.4 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    return { geometry: g, material: m };
    // Built once per band. The opacity starts at the opening screen and eases from there.
  }, [plate, height, bottom, topFade]);

  useFrame((_, dt) => {
    const u = material.uniforms;
    const target = show ? 1 : 0;
    u.uOpacity!.value += (target - u.uOpacity!.value) * easeStep(dt, 1.4, settling);
    (u.uTint!.value as Color).copy(live.backdropTint);
    (u.uFog!.value as Color).copy(live.fogColor);
    u.uHaze!.value = live.backdropHaze;
    // Every scene plate is loaded; only those showing or fading are drawn.
    if (mesh.current) mesh.current.visible = u.uOpacity!.value > 0.002;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={0} frustumCulled={false} />;
}

export function Backdrop({ mode, plate, settling }: { mode: Mode; plate: string; settling: boolean }) {
  const group = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    // Slower than the camera, so the backdrop reads as far away.
    group.current?.position.set(camera.position.x * 0.85, 0, camera.position.z * 0.85);
  });
  return (
    <group ref={group}>
      {PLATES.map((p) => (
        <Band key={p.id} plate={p.id} height={42} bottom={-6} topFade show={mode === "scene" && p.id === plate} settling={settling} />
      ))}
      <Band plate={DREAM_PLATE} height={(RADIUS * ARC) / ASPECT} bottom={-10} topFade={false} show={mode === "dream"} settling={settling} />
    </group>
  );
}
