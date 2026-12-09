import { CuboidCollider } from "@react-three/rapier";
import { useMemo } from "react";
import { DoubleSide, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { patternUrl } from "../lib/assets";
import { patternFor, type HeritagePattern, type HeritagePatternId } from "../lib/heritage";
import { useDispose } from "./dispose";
import { surfaceMaterial } from "./surface";

// The Seto belt and shirt patterns, cropped from photographs and used as they are
// (assets/heritage/CREDITS.md). Until Kaisa Langer has reviewed them they go on no figure, and never
// on a villain: they show on a swatch in the asset gallery, and on a textile rail with ?heritage.

const loader = new TextureLoader();
const cache = new Map<string, Texture>();

function patternTexture(p: HeritagePattern): Texture {
  const url = patternUrl(p.file);
  const hit = cache.get(url);
  if (hit) return hit;
  // A failed download leaves the cache, so that the next swatch or rail to show it tries again.
  const t = loader.load(url, undefined, undefined, () => {
    console.warn(`Pattern image failed to load: ${url}`);
    if (cache.get(url) === t) cache.delete(url);
  });
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  cache.set(url, t);
  return t;
}

function usePattern(id: HeritagePatternId) {
  return useMemo(() => {
    const p = patternFor(id);
    // Woven wool and linen: matte, in their own colours.
    const material = new MeshStandardMaterial({ map: patternTexture(p), roughness: 0.95, side: DoubleSide });
    return { p, material };
  }, [id]);
}

/** A strip of a pattern `length` metres long along its band, its texture repeating at its true size, lying along x. */
function strip(p: HeritagePattern, length: number): PlaneGeometry {
  const g = new PlaneGeometry(length, p.tile.across);
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (length / p.tile.along));
  return g;
}

/** How long a swatch in the gallery runs: a little over 11 cm of each band. */
const SWATCH: Record<HeritagePatternId, number> = { heritage_belt_pattern: 1, heritage_shirt_pattern: 3 };

/** A pattern on a swatch, at its true size, standing upright: for the asset gallery. */
export function PatternSwatch({ id }: { id: HeritagePatternId }) {
  const { p, material } = usePattern(id);
  const length = SWATCH[id] * p.tile.along;
  const geometry = useMemo(() => strip(p, length), [p, length]);
  const backing = useMemo(() => surfaceMaterial({ colors: ["#3a332b", "#2a241e", "#4a4236"], scale: 20, bump: 0.001 }), []);
  useDispose(useMemo(() => [material, geometry, backing], [material, geometry, backing]));
  return (
    <group position={[0, p.tile.across / 2 + 0.01, 0]}>
      <mesh geometry={geometry} material={material} position={[0, 0, 0.003]} castShadow receiveShadow />
      <mesh material={backing} castShadow receiveShadow>
        <boxGeometry args={[length + 0.02, p.tile.across + 0.02, 0.004]} />
      </mesh>
    </group>
  );
}

const RAIL_HEIGHT = 1.3;
const RAIL_HALF = 0.8;

/**
 * A rail of two posts and a pole, with the belt hanging over the pole and a length of the sleeve
 * band pinned along it: the patterns at their true size, under the scene's light, for ?heritage.
 */
export function TextileRail({ solid = true }: { solid?: boolean }) {
  const belt = usePattern("heritage_belt_pattern");
  const band = usePattern("heritage_shirt_pattern");
  const geo = useMemo(() => {
    // The belt hangs a metre down each side of the pole, its pattern running down it.
    const drop = 1.0;
    const hang = strip(belt.p, drop).rotateZ(Math.PI / 2);
    return { hang, drop, band: strip(band.p, 0.7) };
  }, [belt.p, band.p]);
  const wood = useMemo(() => surfaceMaterial({ colors: ["#7a705f", "#544c40", "#8a8a74"], scale: 6, stretch: [1, 0.15, 1], bump: 0.004, detail: 0.7 }), []);
  useDispose(useMemo(() => [belt.material, band.material, geo.hang, geo.band, wood], [belt.material, band.material, geo, wood]));
  const top = RAIL_HEIGHT;
  return (
    <group>
      {[-RAIL_HALF, RAIL_HALF].map((x) => (
        <mesh key={x} material={wood} position={[x, top / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.08, top + 0.04, 0.08]} />
        </mesh>
      ))}
      <mesh material={wood} position={[0, top, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.03, 0.03, 2 * RAIL_HALF + 0.2, 10]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={geo.hang}
          material={belt.material}
          position={[-0.4, top - geo.drop / 2, side * 0.034]}
          rotation={[side * 0.03, 0, 0]}
          castShadow
          receiveShadow
        />
      ))}
      <mesh geometry={geo.band} material={band.material} position={[0.35, top - 0.035 - band.p.tile.across / 2, 0.034]} castShadow receiveShadow />
      {solid && (
        <>
          <CuboidCollider args={[0.05, top / 2, 0.05]} position={[-RAIL_HALF, top / 2, 0]} />
          <CuboidCollider args={[0.05, top / 2, 0.05]} position={[RAIL_HALF, top / 2, 0]} />
        </>
      )}
    </group>
  );
}
