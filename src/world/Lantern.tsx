import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { PointLight } from "three";

/** A neutral placeholder item, left on the ground by the tent: something to look at. */
export const LANTERN_POSITION: [number, number, number] = [-2.1, 0, -1.4];

// The same one each time the camp is come back to, as the fire's is (./Fire.tsx).
const light = new PointLight();

export function Lantern() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    light.intensity = 1.6 + Math.sin(t * 7.3) * 0.12 + Math.sin(t * 13.1) * 0.08;
  });
  const metal = <meshStandardMaterial color="#1d1915" roughness={0.55} metalness={0.6} />;
  return (
    <RigidBody type="fixed" colliders={false} position={LANTERN_POSITION}>
      <CuboidCollider args={[0.1, 0.16, 0.1]} position={[0, 0.16, 0]} />
      {/* Base, cap and the four corner posts. */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.17, 0.04, 0.17]} />
        {metal}
      </mesh>
      <mesh position={[0, 0.27, 0]} castShadow>
        <coneGeometry args={[0.12, 0.08, 4, 1]} />
        {metal}
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x * 0.07, 0.14, z * 0.07]} castShadow>
            <boxGeometry args={[0.014, 0.22, 0.014]} />
            {metal}
          </mesh>
        )),
      )}
      <mesh position={[0, 0.34, 0]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[0.045, 0.006, 6, 16]} />
        {metal}
      </mesh>
      {/* The glass and its flame. */}
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[0.125, 0.2, 0.125]} />
        <meshStandardMaterial color="#ffcf8a" emissive="#ffb060" emissiveIntensity={0.9} roughness={0.2} transparent opacity={0.55} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <sphereGeometry args={[0.022, 10, 8]} />
        <meshBasicMaterial color="#ffe2a8" toneMapped={false} />
      </mesh>
      <primitive object={light} position={[0, 0.16, 0]} color="#ffb46a" intensity={1.6} distance={4} decay={2} />
    </RigidBody>
  );
}
