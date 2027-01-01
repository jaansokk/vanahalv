import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import { ExtrudeGeometry, MeshStandardMaterial, Shape } from "three";
import { live } from "../lib/atmosphere";
import { LEDGES } from "../lib/stages";
import { mulberry32 } from "../lib/random";
import { useDispose } from "./dispose";
import { FIRE_POSITION } from "./Forest";
import { rock } from "./geometry";
import { surfaces } from "./surface";

// Shared surface materials for the props, made once.
const mats = {
  canvas: surfaces.canvas(),
  stone: surfaces.stone(),
  bark: surfaces.bark(),
};

export const TENT_POSITION: [number, number, number] = [-3.6, 0, -3.4];

function Tent() {
  const { canvas, opening } = useMemo(() => {
    const s = new Shape();
    s.moveTo(-1.15, 0);
    s.lineTo(0, 1.55);
    s.lineTo(1.15, 0);
    // A triangular prism: the two roof slopes and the end walls.
    const roof = new ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false, steps: 1 }).translate(0, 0, -1.3);
    const o = new Shape();
    o.moveTo(-0.55, 0);
    o.lineTo(0, 1.0);
    o.lineTo(0.55, 0);
    const door = new ExtrudeGeometry(o, { depth: 0.02, bevelEnabled: false }).translate(0, 0, 1.3);
    return { canvas: roof, opening: door };
  }, []);
  useDispose(useMemo(() => [canvas, opening], [canvas, opening]));
  return (
    <group position={TENT_POSITION} rotation={[0, 0.5, 0]}>
      <mesh geometry={canvas} material={mats.canvas} castShadow receiveShadow />
      <mesh geometry={opening}>
        <meshStandardMaterial color="#0d0b09" roughness={1} />
      </mesh>
      {/* Poles and a ridge line. */}
      <mesh position={[0, 0.82, 1.36]}>
        <cylinderGeometry args={[0.025, 0.025, 1.7, 6]} />
        <meshStandardMaterial color="#4a3a2a" />
      </mesh>
      <CuboidCollider args={[1.1, 0.8, 1.35]} position={[0, 0.8, 0]} />
    </group>
  );
}

function Campfire() {
  const stones = useMemo(() => {
    const rand = mulberry32(7);
    return Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 + rand() * 0.2;
      const s = 0.13 + rand() * 0.08;
      return { x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, s, r: rand() * Math.PI };
    });
  }, []);
  const stoneGeo = useMemo(() => rock(1), []);
  const ember = useMemo(
    () => new MeshStandardMaterial({ color: "#1b1410", roughness: 1, emissive: "#ff4410", emissiveIntensity: 1 }),
    [],
  );
  useDispose(useMemo(() => [stoneGeo, ember], [stoneGeo, ember]));
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // Embers glow and breathe, more visibly once the flames have died down.
    const pulse = 0.75 + 0.25 * Math.sin(t * 1.7) * Math.sin(t * 0.63 + 1.2);
    ember.emissiveIntensity = (0.8 + 1.6 * live.embers) * pulse;
  });
  const logs = [0, 1, 2, 3].map((i) => (i / 4) * Math.PI * 2 + 0.3);
  return (
    <group position={FIRE_POSITION}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[0.7, 20]} />
        <meshStandardMaterial color="#26211d" roughness={1} />
      </mesh>
      {stones.map((s, i) => (
        <mesh
          key={i}
          geometry={stoneGeo}
          material={mats.stone}
          position={[s.x, s.s * 0.5, s.z]}
          rotation={[s.r, s.r * 2, 0]}
          scale={[s.s * 1.3, s.s, s.s]}
          castShadow
          receiveShadow
        />
      ))}
      {logs.map((a, i) => (
        <mesh
          key={i}
          material={ember}
          position={[Math.cos(a) * 0.22, 0.16, Math.sin(a) * 0.22]}
          rotation={[0, -a, Math.PI / 2 - 0.55]}
          castShadow
        >
          <cylinderGeometry args={[0.055, 0.07, 0.75, 6]} />
        </mesh>
      ))}
      <CylinderCollider args={[0.2, 0.75]} position={[0, 0.2, 0]} />
    </group>
  );
}

/**
 * A rock, a higher rock behind it, a fallen log and a stump: things to jump onto, at the ends of the
 * side lane of the stages that keep them, clear of the spots (`LEDGES` in src/lib/stages.ts).
 */
export function Ledges() {
  const geo = useMemo(() => ({ big: rock(2), small: rock(2) }), []);
  useDispose(useMemo(() => [geo.big, geo.small], [geo]));
  const { rock: low, high, log, stump } = LEDGES;
  return (
    <>
      <RigidBody type="fixed" colliders="hull" position={[low.x, 0.2, low.z]}>
        <mesh geometry={geo.big} material={mats.stone} scale={[1.5, 0.8, 1.2]} castShadow receiveShadow />
      </RigidBody>
      <RigidBody type="fixed" colliders="hull" position={[high.x, 0.5, high.z]}>
        <mesh geometry={geo.small} material={mats.stone} scale={[1.3, 1.25, 1.3]} castShadow receiveShadow />
      </RigidBody>
      <RigidBody type="fixed" colliders="hull" position={[log.x, 0.34, log.z]} rotation={[Math.PI / 2, 0.25, 0]}>
        <mesh material={mats.bark} castShadow receiveShadow>
          <cylinderGeometry args={[0.34, 0.4, 4.6, 16]} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" colliders="hull" position={[stump.x, 0.25, stump.z]}>
        <mesh material={mats.bark} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.38, 0.5, 16]} />
        </mesh>
      </RigidBody>
    </>
  );
}

/** The dream's camp: the tent and the campfire. It belongs to the dream, and no scene shows it. */
export function Camp() {
  return (
    <RigidBody type="fixed" colliders={false}>
      <Tent />
      <Campfire />
    </RigidBody>
  );
}
