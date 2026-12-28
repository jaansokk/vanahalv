import { Stars } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  BackSide,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { ISO_FOG, live, stepLiveMixed, type Part, type Preset } from "../lib/atmosphere";
import type { Mode, View } from "../lib/controls";
import { easeStep } from "../lib/move";

/**
 * Eases the shared atmosphere towards the screen's preset, `target`, and applies fog. The dream has
 * its own night; a scene's preset follows the time of day and its weather. In a level it may be
 * several at once, by their shares, as one time of day turns into another. `above` tells how far the
 * camera has turned to look down, from 0 to 1, where it turns as Elli walks: by the view by default.
 */
export function AtmosphereDriver({ mode, view, target, settling, above }: { mode: Mode; view: View; target: Preset | (() => readonly Part[]); settling: boolean; above?: () => number }) {
  const scene = useThree((s) => s.scene);
  const viewFog = useRef(1);
  useFrame((_, dt) => {
    stepLiveMixed(live, typeof target === "function" ? target() : [[target, 1]], easeStep(dt, 1.4, settling));
    // The isometric camera sits further from the ground, so it gets thinner fog.
    const thinned = mode !== "scene" ? 1 : above ? 1 + (ISO_FOG - 1) * above() : view === "iso" ? ISO_FOG : 1;
    viewFog.current += (thinned - viewFog.current) * easeStep(dt, 2, settling);
    if (scene.fog instanceof FogExp2) {
      scene.fog.color.copy(live.fogColor);
      scene.fog.density = live.fogDensity * viewFog.current;
    }
    if (scene.background instanceof Color) scene.background.copy(live.fogColor);
  });
  return (
    <>
      <color attach="background" args={["#000"]} />
      <fogExp2 attach="fog" args={["#000", 0.03]} />
    </>
  );
}

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec3 uFog;
  uniform vec3 uSunDir;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.55, h));
    float g = max(dot(d, uSunDir), 0.0);
    col += uGlow * (pow(g, 6.0) * 0.9 + pow(g, 48.0) * 1.5) * (1.0 - smoothstep(0.0, 0.5, h));
    // Below the horizon the sky meets the fog, so the ground's far edge disappears.
    col = mix(uFog, col, smoothstep(-0.08, 0.06, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

// The moon's colour at full strength, past white so that it blooms. A veiled moon is dimmer.
const MOON = [2.4, 2.5, 2.8] as const;

/**
 * The sky, the dream's stars and the moon. In the dream the moon stands in front of the painted night
 * sky. In a scene it stands behind the painted backdrop, so the treetops cover it.
 */
export function Sky({ mode }: { mode: Mode }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new Color() },
          uHorizon: { value: new Color() },
          uGlow: { value: new Color() },
          uFog: { value: new Color() },
          uSunDir: { value: new Vector3() },
        },
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
      }),
    [],
  );
  const moon = useRef<Mesh<SphereGeometry, MeshBasicMaterial>>(null);
  const stars = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const sky = useRef<Mesh>(null);

  useFrame(() => {
    const u = material.uniforms;
    (u.uTop!.value as Color).copy(live.skyTop);
    (u.uHorizon!.value as Color).copy(live.skyHorizon);
    (u.uGlow!.value as Color).copy(live.skyGlow);
    (u.uFog!.value as Color).copy(live.fogColor);
    (u.uSunDir!.value as Vector3).copy(live.keyPosition).normalize();
    // The sky and stars follow the camera, so they stay at infinity.
    sky.current?.position.copy(camera.position);
    stars.current?.position.copy(camera.position);
    if (stars.current) stars.current.visible = live.stars > 0.5;
    const m = moon.current;
    if (m) {
      m.visible = live.moon > 0.01;
      m.material.opacity = Math.min(1, live.moon);
      m.material.color.setRGB(MOON[0] * live.moon, MOON[1] * live.moon, MOON[2] * live.moon);
      m.position.copy(live.keyPosition).normalize().multiplyScalar(160).add(camera.position);
    }
  });

  return (
    <>
      <mesh ref={sky} material={material} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[200, 32, 16]} />
      </mesh>
      <group ref={stars}>
        <Stars radius={150} depth={30} count={7000} factor={6} saturation={0} fade speed={0.4} />
      </group>
      {/* The painted backdrop doesn't write depth, so the order of drawing decides which is in front:
          after the dream's night sky, before a scene's treetops. */}
      <mesh ref={moon} renderOrder={mode === "dream" ? 1 : -0.5}>
        <sphereGeometry args={[3.2, 24, 12]} />
        <meshBasicMaterial color={[...MOON]} toneMapped={false} fog={false} transparent />
      </mesh>
    </>
  );
}

/** Half the width of the ground the key light's shadows fall on, in metres, and one point of their map. */
const SHADED = 32;
const SHADE_STEP = (2 * SHADED) / 2048;
const [across, along, middle] = [new Vector3(), new Vector3(), new Vector3()];
const UP = new Vector3(0, 1, 0);

/**
 * The key light (sun or moon) and a sky fill. Its shadows fall round the middle of the world, or
 * round the spot `follow` gives, for a level longer than they reach.
 */
export function Lights({ follow }: { follow?: () => { x: number; y: number; z: number } }) {
  const hemi = useRef<HemisphereLight>(null);
  const key = useRef<DirectionalLight>(null);
  useFrame(() => {
    if (hemi.current) {
      hemi.current.color.copy(live.hemiSky);
      hemi.current.groundColor.copy(live.hemiGround);
      hemi.current.intensity = live.hemiIntensity;
    }
    if (key.current) {
      key.current.color.copy(live.keyColor);
      key.current.intensity = live.keyIntensity;
      key.current.position.copy(live.keyPosition);
      if (follow) {
        // By whole points of the shadows' map across the light, so that no shadow's edge crawls as she walks.
        const at = follow();
        across.crossVectors(UP, live.keyPosition).normalize();
        along.crossVectors(live.keyPosition, across).normalize();
        middle.set(at.x, at.y, at.z);
        const [u, v] = [middle.dot(across), middle.dot(along)];
        middle.addScaledVector(across, Math.round(u / SHADE_STEP) * SHADE_STEP - u).addScaledVector(along, Math.round(v / SHADE_STEP) * SHADE_STEP - v);
        key.current.position.add(middle);
        key.current.target.position.copy(middle);
        key.current.target.updateMatrixWorld();
      }
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={key}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADED}
        shadow-camera-right={SHADED}
        shadow-camera-top={SHADED}
        shadow-camera-bottom={-SHADED}
        shadow-camera-near={1}
        shadow-camera-far={120}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </>
  );
}
