import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Object3D, type Group, type Material, type MeshStandardMaterial } from "three";
import type { LevelModule } from "../../lib/level/contract";
import { landOf, type Land } from "../../lib/level/landscape/land";
import type { Look } from "../../lib/level/landscape/looks";
import { landPieces, waterSheets } from "../../lib/level/landscape/mesh";
import { bordersOf } from "../../lib/level/landscape/borders";
import { fringeOf, isInSnow, isUndergrowth, plantsOf, roadStonesOf, standingOf, TUFT, tuftsOf, type Fringe, type Plant } from "../../lib/level/landscape/planting";
import { onceFor } from "../../lib/once";
import { Lit } from "../gpu/lit";
import { ease, noise2, tsl, type N } from "../gpu/tsl";
import { glance, glitters } from "../water";
import { groundMaterial } from "./groundMaterial";
import { makePatterns } from "./patterns";
import { blow, fringeParts, nursery, toneOf, type Nursery } from "./plants";
import { winterNursery, type WinterNursery } from "./winterPlants";

const { attribute, max, mix, positionWorld, vec3 } = tsl;

// A level's country (../../lib/level/landscape/): its land, still water, plants and dark fringe, drawn
// over the plain boxes Elli walks on. Nothing here is solid. The land and the plants are cut along x
// into pieces, so that a long level draws only what is in view.

/** How long a stretch of x each group of trees and stones covers, and the side of the square that each group of short grass does, in metres. */
const PLANTS_PIECE = 60;
const TUFTS_PIECE = 15;
/** Tall grass and what grows under trees are so thick that what is out of view costs more than the pieces. */
const GRASS_PIECE = 20;

// Worked out while a level's models load (../LoadModels.tsx), and kept for when its country is made.
const piecesOf = onceFor(landPieces);
const sheetsOf = onceFor(waterSheets);
const plantedIn = onceFor((module: LevelModule): readonly Plant[] => {
  const land = landOf(module)!;
  return [...plantsOf(module, land), ...bordersOf(module, land), ...standingOf(module, land), ...roadStonesOf(land)];
});
const grassIn = onceFor((module: LevelModule) => tuftsOf(module, landOf(module)!));

/** Works out all that the country of `module` is made of, one thing at a time, for what is made of it later. */
export function countryOf(module: LevelModule): (() => void)[] {
  const land = landOf(module);
  return land ? [() => piecesOf(land), () => sheetsOf(land), () => plantedIn(module), () => grassIn(module), makePatterns] : [];
}

const stillMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

function LandMesh({ land }: { land: Land }) {
  const pieces = piecesOf(land);
  const peaty = pieces.some((p) => p.peat !== null);
  const snowy = pieces.some((p) => p.snow !== null);
  const material = useMemo(() => groundMaterial(peaty, snowy), [peaty, snowy]);
  const geometries = useMemo(
    () =>
      pieces.map((p) => {
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(p.positions, 3));
        g.setAttribute("normal", new BufferAttribute(p.normals, 3));
        g.setAttribute("kindsA", new BufferAttribute(p.kindsA, 4, true));
        g.setAttribute("kindsB", new BufferAttribute(p.kindsB, 4, true));
        if (p.peat) g.setAttribute("peat", new BufferAttribute(p.peat, 2));
        if (p.snow) g.setAttribute("snow", new BufferAttribute(p.snow, 2));
        g.setAttribute("way", new BufferAttribute(p.way, 4));
        g.setIndex(new BufferAttribute(p.indices, 1));
        return g;
      }),
    [pieces],
  );
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={material} receiveShadow />
      ))}
    </>
  );
}

/**
 * Water's own shade, how much of it hides the ground at its edge and where it is deep, how deep that is in
 * metres, and how much of the sky it gives back. Clear water's shade is the one that the stages' water is
 * mixed towards (../StageScenery.tsx). A forest lake is black a step from its shore, and so green that it
 * keeps its `cast` in a red evening too, when the ground round it is red: it takes that share of the light,
 * and `glints` of the path the sun lays on it. Trial values.
 */
const WATERS = {
  clear: { shade: "#1d2b30", edge: 0.45, deep: 0.93, from: 0.03, to: 0.55, sky: 1, cast: null, glints: 1 },
  dark: { shade: "#0d1a13", edge: 0.74, deep: 0.985, from: 0.01, to: 0.16, sky: 0.3, cast: [0.42, 1, 0.66], glints: 0.5 },
} as const;

export function waterMaterial(kind: keyof typeof WATERS): MeshStandardMaterial {
  const { shade, edge, deep, from, to, sky, cast, glints } = WATERS[kind];
  const m = new Lit({ color: shade, roughness: 0.2, metalness: 0, transparent: true, depthWrite: false });
  m.name = `land-water ${kind}`;
  glitters(m, sky);
  const below: N = attribute("depth", "float").add(noise2(positionWorld.xz.mul(2.3)).sub(0.5).mul(0.05));
  const wet: N = ease(0, 0.035, below);
  m.opacityNode = wet.mul(max(mix(edge, deep, ease(from, to, below)), glance()));
  if (cast) {
    const keeps = vec3(...cast);
    m.emissiveNode = (m.emissiveNode as N).mul(keeps);
    m.after.push(({ reflectedLight }) => {
      reflectedLight.directDiffuse.mulAssign(keeps);
      reflectedLight.indirectDiffuse.mulAssign(keeps);
      reflectedLight.directSpecular.mulAssign(glints);
    });
  }
  return m as unknown as MeshStandardMaterial;
}

/**
 * Still water, clear at its edge and dark where it is deep. It gives back the sky, and the sun or the
 * moon lies on it as a path of glitter (../water.ts).
 */
function LandWater({ land }: { land: Land }) {
  const materials = useMemo(() => ({ clear: waterMaterial("clear"), dark: waterMaterial("dark") }), []);
  const geometries = useMemo(
    () =>
      sheetsOf(land).map((w) => {
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(w.positions, 3));
        g.setAttribute("normal", new BufferAttribute(new Float32Array(w.positions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
        g.setAttribute("depth", new BufferAttribute(w.depths, 1));
        g.setIndex(new BufferAttribute(w.indices, 1));
        return { g, kind: w.dark ? ("dark" as const) : ("clear" as const) };
      }),
    [land],
  );
  useEffect(() => () => geometries.forEach(({ g }) => g.dispose()), [geometries]);
  useEffect(() => () => [materials.clear, materials.dark].forEach((m) => m.dispose()), [materials]);
  return (
    <>
      {geometries.map(({ g, kind }, i) => (
        <mesh key={i} geometry={g} material={materials[kind]} renderOrder={1} receiveShadow />
      ))}
    </>
  );
}

const spot = new Object3D();
const colour = new Color();

/** One mesh for every place `at` puts its geometry, culled as one by where they all are. */
function instanced(geometry: BufferGeometry, material: Material, count: number, shadow: boolean, at: (i: number, o: Object3D) => number | null): InstancedMesh {
  const m = new InstancedMesh(geometry, material, count);
  for (let i = 0; i < count; i++) {
    const tone = at(i, spot);
    spot.updateMatrix();
    m.setMatrixAt(i, spot.matrix);
    if (tone !== null) m.setColorAt(i, toneOf(tone, colour));
  }
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.computeBoundingSphere();
  return m;
}

/** Hands `make`'s meshes to the scene, and lets their instances go with them. */
function Meshes({ meshes }: { meshes: readonly InstancedMesh[] }) {
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}

/** `items` in groups of the same `key`: what it is, and the piece of x it lies in. */
function groups<T>(items: readonly T[], key: (item: T) => string | number): T[][] {
  const by = new Map<string | number, T[]>();
  for (const item of items) {
    const k = key(item);
    const at = by.get(k);
    if (at) at.push(item);
    else by.set(k, [item]);
  }
  return [...by.values()];
}

function place(p: Plant, o: Object3D): void {
  o.position.set(p.x, p.y, p.z);
  o.rotation.set(p.lean[0], p.yaw, p.lean[1]);
  o.scale.set(...p.size);
}

function Plants({ module, plants, winter }: { module: LevelModule; plants: Nursery; winter: WinterNursery }) {
  const meshes = useMemo(() => {
    return groups(plantedIn(module), (p) => `${p.id}|${p.far}|${p.mossy}|${Math.floor(p.x / (p.id === "tall-grass" || p.id === "dry-stalks" || isUndergrowth(p.id) ? GRASS_PIECE : PLANTS_PIECE))}`).flatMap((here) => {
      const { id, far, mossy } = here[0]!;
      return (isInSnow(id) ? winter.parts(id, far) : plants.parts(id, far, mossy)).map((part) =>
        instanced(part.geometry, part.material, here.length, part.shadow, (i, o) => {
          place(here[i]!, o);
          return part.toned ? here[i]!.tone : null;
        }),
      );
    });
  }, [module, plants, winter]);
  return <Meshes meshes={meshes} />;
}

function ShortGrass({ module, plants }: { module: LevelModule; plants: Nursery }) {
  const meshes = useMemo(() => {
    const { data, count } = grassIn(module);
    const { geometry, material } = plants.tuft;
    const at = Array.from({ length: count }, (_, i) => i * TUFT);
    return groups(at, (i) => `${Math.floor(data[i]! / TUFTS_PIECE)}|${Math.floor(data[i + 2]! / TUFTS_PIECE)}`).map((here) =>
      instanced(geometry, material, here.length, false, (n, o) => {
        const i = here[n]!;
        o.position.set(data[i]!, data[i + 1]!, data[i + 2]!);
        o.rotation.set(0, data[i + 4]!, 0);
        o.scale.setScalar(data[i + 3]!);
        return data[i + 5]!;
      }),
    );
  }, [module, plants]);
  return <Meshes meshes={meshes} />;
}

/** One side view's dark fringe, there as much as its location's camera is. */
function SideFringe({ fringe, location, look, plants }: { fringe: readonly Fringe[]; location: string; look: () => Look; plants: Nursery }) {
  const group = useRef<Group>(null);
  const parts = useMemo(() => fringeParts(plants.pictures), [plants]);
  const meshes = useMemo(
    () =>
      (Object.keys(parts.shapes) as Fringe["id"][]).flatMap((id) => {
        const here = fringe.filter((p) => p.id === id);
        const { geometry, material } = parts.shapes[id];
        if (here.length === 0) return [];
        return [
          instanced(geometry, material, here.length, false, (i, o) => {
            const p = here[i]!;
            o.position.set(p.x, p.y, p.z);
            o.rotation.set(0, p.yaw, 0);
            o.scale.setScalar(p.size);
            return null;
          }),
        ];
      }),
    [fringe, parts],
  );
  useEffect(() => () => parts.dispose(), [parts]);
  useFrame(() => {
    // Gone before the camera has turned far enough to see it from behind or above.
    const share = look().fringes[location] ?? 0;
    parts.show.value = Math.max(0, (share - 0.55) / 0.45);
    if (group.current) group.current.visible = parts.show.value > 0.01;
  });
  return (
    <group ref={group}>
      <Meshes meshes={meshes} />
    </group>
  );
}

/** The level's country, or nothing for a level that has none. `look` is what the camera's place looks like now. */
export const Landscape = memo(function Landscape({ module, look }: { module: LevelModule; look: () => Look }) {
  const land = useMemo(() => landOf(module), [module]);
  return land && <Country module={module} land={land} look={look} />;
});

function Country({ module, land, look }: { module: LevelModule; land: Land; look: () => Look }) {
  const plants = useMemo(() => nursery(), []);
  const winter = useMemo(() => winterNursery(), []);
  useEffect(() => () => [plants, winter].forEach((n) => n.dispose()), [plants, winter]);
  const fringes = useMemo(() => module.locations.flatMap((l) => {
    const fringe = fringeOf(module, land, l.id);
    return fringe ? [{ id: l.id, fringe }] : [];
  }), [module, land]);
  const still = useRef(false);
  useEffect(() => void (still.current = stillMotion()), []);
  useFrame((state) => blow(state.clock.elapsedTime, still.current));
  return (
    <>
      <LandMesh land={land} />
      <LandWater land={land} />
      <Plants module={module} plants={plants} winter={winter} />
      <ShortGrass module={module} plants={plants} />
      {fringes.map((f) => (
        <SideFringe key={f.id} fringe={f.fringe} location={f.id} look={look} plants={plants} />
      ))}
    </>
  );
}
