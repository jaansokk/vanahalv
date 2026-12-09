import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useMemo, type ComponentType } from "react";
import type { HeritagePropId } from "../lib/heritage";
import { surfaceMaterial } from "./surface";

// Household props for Seto scenes (CRASH_research #38). Shapes only: plain wooden vessels with
// no ornament, taken from the sources listed in assets/heritage/CREDITS.md. Pending Kaisa's
// review: use them in houses and yards and with Elli, never on villains. src/lib/heritage.ts
// lists them with their credits, for developer mode's gallery.

/** Where the set stands in the clearing, beside the tent, while no playing scene places props. */
export const HERITAGE_POSITION: [number, number, number] = [-1.3, 0, -5.0];

// Grey, weathered wood, with the grain stretched along the staves and boards.
const wood = (colors: [string, string, string]) =>
  surfaceMaterial({ colors, scale: 6, stretch: [1, 0.12, 1], bump: 0.006, accent: 0.1, accentScale: 2, detail: 0.7 });

function useMats() {
  return useMemo(
    () => ({
      wood: wood(["#8a7a64", "#5e5242", "#a39a86"]),
      dark: wood(["#5a4a38", "#3a2f24", "#6e6250"]),
      hoop: surfaceMaterial({ colors: ["#3a3028", "#26201a", "#4a4034"], scale: 10, bump: 0.002 }),
    }),
    [],
  );
}

type Mats = ReturnType<typeof useMats>;
/** Where a prop stands, and whether it is solid: the gallery shows it without the physics world. */
type At = { position: [number, number, number]; rotation?: number; mats: Mats; solid?: boolean };

/** A wooden mortar and its pestle, as used for pounding grain. */
function Mortar({ position, rotation = 0, mats, solid = true }: At) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={mats.wood} position={[0, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.3, 0.72, 14]} />
      </mesh>
      <mesh position={[0, 0.715, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.02, 14]} />
        <meshStandardMaterial color="#1a1510" roughness={1} />
      </mesh>
      {/* The pestle leans in the mortar. */}
      <mesh material={mats.dark} position={[0.08, 0.95, 0]} rotation={[0, 0, -0.28]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, 1.1, 8]} />
      </mesh>
      {solid && <CylinderCollider args={[0.36, 0.3]} position={[0, 0.36, 0]} />}
    </group>
  );
}

/** A staved tub with two hoops. */
function Tub({ position, rotation = 0, mats, solid = true }: At) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={mats.wood} position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.36, 0.44, 18, 1, true]} />
      </mesh>
      <mesh material={mats.dark} position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.36, 0.36, 0.04, 18]} />
      </mesh>
      {[0.1, 0.36].map((y) => (
        <mesh key={y} material={mats.hoop} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.37 + y * 0.12, 0.012, 4, 24]} />
        </mesh>
      ))}
      {solid && <CylinderCollider args={[0.22, 0.42]} position={[0, 0.22, 0]} />}
    </group>
  );
}

/** A staved bucket with a wooden bail. */
function Bucket({ position, rotation = 0, mats, solid = true }: At) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={mats.wood} position={[0, 0.17, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.16, 0.34, 14, 1, true]} />
      </mesh>
      <mesh material={mats.dark} position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.03, 14]} />
      </mesh>
      <mesh material={mats.dark} position={[0, 0.34, 0]}>
        <torusGeometry args={[0.2, 0.015, 4, 16, Math.PI]} />
      </mesh>
      {solid && <CylinderCollider args={[0.17, 0.2]} position={[0, 0.17, 0]} />}
    </group>
  );
}

/** A plain board chest with a lid. */
function Chest({ position, rotation = 0, mats, solid = true }: At) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh material={mats.dark} position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.95, 0.5, 0.55]} />
      </mesh>
      <mesh material={mats.wood} position={[0, 0.53, 0]} castShadow>
        <boxGeometry args={[1.0, 0.06, 0.6]} />
      </mesh>
      {solid && <CuboidCollider args={[0.5, 0.28, 0.3]} position={[0, 0.28, 0]} />}
    </group>
  );
}

/** The household set, shown in the clearing with `?heritage`. */
export function HeritageProps() {
  const mats = useMats();
  return (
    <RigidBody type="fixed" colliders={false} position={HERITAGE_POSITION}>
      <Mortar position={[0, 0, 0]} mats={mats} />
      <Tub position={[1.0, 0, 0.35]} mats={mats} />
      <Bucket position={[0.75, 0, 1.05]} rotation={0.6} mats={mats} />
      <Chest position={[-1.1, 0, 0.2]} rotation={0.35} mats={mats} />
    </RigidBody>
  );
}

const PROPS: Record<HeritagePropId, ComponentType<At>> = {
  heritage_mortar: Mortar,
  heritage_tub: Tub,
  heritage_bucket: Bucket,
  heritage_chest: Chest,
};

/** One heritage asset on its own, at the origin and with no collider, for the gallery. */
export function HeritageProp({ id }: { id: HeritagePropId }) {
  const mats = useMats();
  const Prop = PROPS[id];
  return <Prop position={[0, 0, 0]} mats={mats} solid={false} />;
}
