import { useGLTF } from "@react-three/drei";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { Suspense, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, MeshStandardMaterial } from "three";
import { libraryUrl } from "../lib/assets";
import { live } from "../lib/atmosphere";
import type { Rect } from "../lib/buildings";
import { ASSETS } from "../lib/casting";
import { TEXTILE_RAIL, buildingPlacement, sceneryOf, waterOf, type Piece, type StageDef, type Variant } from "../lib/stages";
import { HeritageBuilding } from "./HeritageBuildings";
import { TextileRail } from "./HeritagePatterns";
import { HeritageProps } from "./HeritageProps";
import { prepareModel } from "./libraryModel";
import { ModelBoundary } from "./ModelBoundary";
import { Ledges } from "./Props";
import { glitters, ripple } from "./water";

// A stage's scenery, as src/lib/stages.ts places it: models of the asset library's setting kits, the
// heritage buildings and household props in the farmyard, the clearing's ledges and open water. The
// kit models stand in muted materials of their own, stone, wood, foliage or straw, so models from
// mixed packs read as one place under the scene's light and fog, as the cast does. *Claude's
// choice, to revisit.* The heritage pieces keep their own surfaces.

const TONES = {
  stone: new MeshStandardMaterial({ color: "#5b5b55", roughness: 0.95 }),
  wood: new MeshStandardMaterial({ color: "#4b4237", roughness: 0.92 }),
  foliage: new MeshStandardMaterial({ color: "#2f3a2a", roughness: 0.95 }),
  straw: new MeshStandardMaterial({ color: "#6f6446", roughness: 0.95 }),
};

/** The muted material a kit model stands in: stone for a castle or a rock, foliage for plants, straw for hay and grain, else wood. */
export function toneOf(id: string): keyof typeof TONES {
  if (/hay|wheat/.test(id)) return "straw";
  if (id.startsWith("castle_") || /rock|boulder|stone/.test(id)) return "stone";
  if (ASSETS.find((a) => a.id === id)?.category === "foliage") return "foliage";
  return "wood";
}

function KitModel({ id, size }: { id: string; size: number }) {
  const asset = ASSETS.find((a) => a.id === id)!;
  const gltf = useGLTF(libraryUrl(asset.path));
  const model = useMemo(() => {
    const { model, box } = prepareModel(gltf.scene, gltf.animations, TONES[toneOf(id)]);
    const largest = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) || 1;
    const scale = size / largest;
    model.scale.setScalar(scale);
    model.position.set(-((box.min.x + box.max.x) / 2) * scale, -box.min.y * scale, -((box.min.z + box.max.z) / 2) * scale);
    model.traverse((o) => {
      o.receiveShadow = true;
    });
    return model;
  }, [gltf, id, size]);
  return <primitive object={model} />;
}

function ModelPiece({ piece }: { piece: Extract<Piece, { kind: "model" }> }) {
  const { id, x, z, size, radius, rotation = 0 } = piece;
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      {/* A model that can't be loaded leaves its spot empty, and the console says why. */}
      <ModelBoundary key={id} id={id} fallback={null}>
        <Suspense fallback={null}>
          <KitModel id={id} size={size} />
        </Suspense>
      </ModelBoundary>
      {radius > 0 && (
        <RigidBody type="fixed" colliders={false}>
          <CylinderCollider args={[Math.min(size, 4) / 2, radius]} position={[0, Math.min(size, 4) / 2, 0]} />
        </RigidBody>
      )}
    </group>
  );
}

// How far open water reaches: beyond the edges of the world, so its far shore never shows.
const WATER_REACH = 140;
// Where Elli can walk at most, for the colliders that keep her out of the water.
const WORLD_EDGE = 36;

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

// Still water mirrors the sky low down: its colour follows the horizon's, darkened, and glows with a
// little of it, so it reads in the dusk and the fog. *Claude's choice, to revisit.*
const waterMaterial = glitters(new MeshStandardMaterial({ color: "#2a3640", roughness: 0.25, metalness: 0, transparent: true, opacity: 0.95 }));
const WATER_SHADE = new Color("#16202a");

/** Open water: a still surface a little below the ground, which Elli can't walk into. */
function Water({ rect }: { rect: Rect }) {
  useFrame((state) => {
    ripple(state.clock.elapsedTime);
    waterMaterial.color.copy(live.skyHorizon).lerp(WATER_SHADE, 0.55);
    waterMaterial.emissive.copy(live.skyHorizon).multiplyScalar(0.18);
  });
  const minX = clamp(rect.minX, WATER_REACH);
  const maxX = clamp(rect.maxX, WATER_REACH);
  const minZ = clamp(rect.minZ, WATER_REACH);
  const maxZ = clamp(rect.maxZ, WATER_REACH);
  const solid = { minX: clamp(minX, WORLD_EDGE), maxX: clamp(maxX, WORLD_EDGE), minZ: clamp(minZ, WORLD_EDGE), maxZ: clamp(maxZ, WORLD_EDGE) };
  return (
    <>
      <mesh position={[(minX + maxX) / 2, -0.12, (minZ + maxZ) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={waterMaterial} receiveShadow>
        <planeGeometry args={[maxX - minX, maxZ - minZ]} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[(solid.maxX - solid.minX) / 2, 1.5, (solid.maxZ - solid.minZ) / 2]}
          position={[(solid.minX + solid.maxX) / 2, 1.5, (solid.minZ + solid.maxZ) / 2]}
        />
      </RigidBody>
    </>
  );
}

/** The scenery of a stage's variant. `heritage` stands the farmyard's textile rail, pending review. */
export function StageScenery({ stage, variant, heritage }: { stage: StageDef; variant: Variant; heritage: boolean }) {
  const pieces = sceneryOf(stage, variant);
  return (
    <>
      {pieces.map((p, i) => {
        const key = `${stage.id}/${variant.id}/${i}`;
        if (p.kind === "model") return <ModelPiece key={key} piece={p} />;
        if (p.kind === "household") return <HeritageProps key={key} x={p.x} z={p.z} rotation={p.rotation} />;
        const at = buildingPlacement(p);
        return (
          <RigidBody key={key} type="fixed" colliders={false} position={[at.x, 0, at.z]} rotation={[0, at.rotation, 0]}>
            <HeritageBuilding id={p.id} />
          </RigidBody>
        );
      })}
      {stage.ledges && <Ledges />}
      {waterOf(stage, variant).map((w, i) => (
        <Water key={`${stage.id}/${variant.id}/water${i}`} rect={w} />
      ))}
      {heritage && stage.id === "farmyard" && (
        <RigidBody type="fixed" colliders={false} position={[TEXTILE_RAIL.x, 0, TEXTILE_RAIL.z]} rotation={[0, TEXTILE_RAIL.rotation, 0]}>
          <TextileRail />
        </RigidBody>
      )}
    </>
  );
}
