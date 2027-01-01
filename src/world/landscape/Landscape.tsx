import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D, type Group, type Material } from "three";
import type { LevelModule } from "../../lib/level/contract";
import { landOf, type Land } from "../../lib/level/landscape/land";
import type { Look } from "../../lib/level/landscape/looks";
import { landPieces, waterSheets } from "../../lib/level/landscape/mesh";
import { bordersOf } from "../../lib/level/landscape/borders";
import { fringeOf, isInSnow, isUndergrowth, plantsOf, roadStonesOf, standingOf, TUFT, tuftsOf, type Fringe, type Plant } from "../../lib/level/landscape/planting";
import { glitters } from "../water";
import { groundMaterial } from "./groundMaterial";
import { blow, fringeParts, nursery, toneOf, type Nursery } from "./plants";
import { winterNursery, type WinterNursery } from "./winterPlants";

// A level's country (../../lib/level/landscape/): its land, still water, plants and dark fringe, drawn
// over the plain boxes Elli walks on. Nothing here is solid. The land and the plants are cut along x
// into pieces, so that a long level draws only what is in view.

/** How long a stretch of x each group of trees and stones covers, and the side of the square that each group of short grass does, in metres. */
const PLANTS_PIECE = 60;
const TUFTS_PIECE = 15;
/** Tall grass and what grows under trees are so thick that what is out of view costs more than the pieces. */
const GRASS_PIECE = 20;

const stillMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

function LandMesh({ land }: { land: Land }) {
  const pieces = useMemo(() => landPieces(land), [land]);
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

function waterMaterial(kind: keyof typeof WATERS): MeshStandardMaterial {
  const { shade, edge, deep, from, to, sky, cast, glints } = WATERS[kind];
  const m = new MeshStandardMaterial({ color: shade, roughness: 0.2, metalness: 0, transparent: true, depthWrite: false });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float depth;\nvarying float vDepthBelow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDepthBelow = depth;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vDepthBelow;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float below = vDepthBelow + 0.05 * ( gNoise( vGlitter.xz * 2.3 ) - 0.5 );
diffuseColor.a = smoothstep( 0.0, 0.035, below ) * mix( ${edge}, ${deep}, smoothstep( ${from}, ${to}, below ) );`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
diffuseColor.a = max( diffuseColor.a, gGlance( vViewPosition ) * smoothstep( 0.0, 0.035, below ) );`,
      );
    if (!cast) return;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `outgoingLight = ( outgoingLight - reflectedLight.directSpecular ) * vec3( ${cast.join(", ")} ) + reflectedLight.directSpecular * ${glints};
#include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `land-water ${kind}`;
  return glitters(m, sky);
}

/**
 * Still water, clear at its edge and dark where it is deep. It gives back the sky, and the sun or the
 * moon lies on it as a path of glitter (../water.ts).
 */
function LandWater({ land }: { land: Land }) {
  const materials = useMemo(() => ({ clear: waterMaterial("clear"), dark: waterMaterial("dark") }), []);
  const geometries = useMemo(
    () =>
      waterSheets(land).map((w) => {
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

function Plants({ module, land, plants, winter }: { module: LevelModule; land: Land; plants: Nursery; winter: WinterNursery }) {
  const meshes = useMemo(() => {
    const all = [...plantsOf(module, land), ...bordersOf(module, land), ...standingOf(module, land), ...roadStonesOf(land)];
    return groups(all, (p) => `${p.id}|${p.far}|${p.mossy}|${Math.floor(p.x / (p.id === "tall-grass" || p.id === "dry-stalks" || isUndergrowth(p.id) ? GRASS_PIECE : PLANTS_PIECE))}`).flatMap((here) => {
      const { id, far, mossy } = here[0]!;
      return (isInSnow(id) ? winter.parts(id, far) : plants.parts(id, far, mossy)).map((part) =>
        instanced(part.geometry, part.material, here.length, part.shadow, (i, o) => {
          place(here[i]!, o);
          return part.toned ? here[i]!.tone : null;
        }),
      );
    });
  }, [module, land, plants, winter]);
  return <Meshes meshes={meshes} />;
}

function ShortGrass({ module, land, plants }: { module: LevelModule; land: Land; plants: Nursery }) {
  const meshes = useMemo(() => {
    const { data, count } = tuftsOf(module, land);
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
  }, [module, land, plants]);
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
export function Landscape({ module, look }: { module: LevelModule; look: () => Look }) {
  const land = useMemo(() => landOf(module), [module]);
  return land && <Country module={module} land={land} look={look} />;
}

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
      <Plants module={module} land={land} plants={plants} winter={winter} />
      <ShortGrass module={module} land={land} plants={plants} />
      {fringes.map((f) => (
        <SideFringe key={f.id} fringe={f.fringe} location={f.id} look={look} plants={plants} />
      ))}
    </>
  );
}
