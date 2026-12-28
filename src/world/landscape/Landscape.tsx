import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D, type Group, type Material } from "three";
import { live } from "../../lib/atmosphere";
import type { LevelModule } from "../../lib/level/contract";
import { landOf, type Land } from "../../lib/level/landscape/land";
import type { Look } from "../../lib/level/landscape/looks";
import { landPieces, waterSheets } from "../../lib/level/landscape/mesh";
import { bordersOf } from "../../lib/level/landscape/borders";
import { fringeOf, plantsOf, roadStonesOf, standingOf, TUFT, tuftsOf, type Fringe, type Plant } from "../../lib/level/landscape/planting";
import { groundMaterial } from "./groundMaterial";
import { blow, fringeParts, nursery, toneOf, type Nursery } from "./plants";

// A level's country (../../lib/level/landscape/): its land, still water, plants and dark fringe, drawn
// over the plain boxes Elli walks on. Nothing here is solid. The land and the plants are cut along x
// into pieces, so that a long level draws only what is in view.

/** How long a stretch of x each group of trees and stones covers, and the side of the square that each group of short grass does, in metres. */
const PLANTS_PIECE = 60;
const TUFTS_PIECE = 15;
/** Tall grass is so thick that what is out of view costs more than the pieces. */
const GRASS_PIECE = 20;

const stillMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

function LandMesh({ land }: { land: Land }) {
  const material = useMemo(() => groundMaterial(), []);
  const geometries = useMemo(
    () =>
      landPieces(land).map((p) => {
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(p.positions, 3));
        g.setAttribute("normal", new BufferAttribute(p.normals, 3));
        g.setAttribute("kindsA", new BufferAttribute(p.kindsA, 4, true));
        g.setAttribute("kindsB", new BufferAttribute(p.kindsB, 4, true));
        g.setAttribute("way", new BufferAttribute(p.way, 4));
        g.setIndex(new BufferAttribute(p.indices, 1));
        return g;
      }),
    [land],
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

/** Water's own shade, as the stages' water is mixed towards (../StageScenery.tsx). */
const WATER_SHADE = new Color("#1d2b30");
/** The least light the sky on the water has. */
const NIGHT_SHEEN = 0.14;

/**
 * Still water, clear at its edge and dark where it is deep. It gives back the sky the more, the lower
 * the camera looks over it, so from above it is dark and from the side pale.
 */
function LandWater({ land }: { land: Land }) {
  const { material, uniforms } = useMemo(() => {
    const uniforms = { uSky: { value: new Color() }, uWaterTime: { value: 0 } };
    const m = new MeshStandardMaterial({ color: WATER_SHADE, roughness: 0.2, metalness: 0, transparent: true, depthWrite: false });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float depth;\nvarying float vDepthBelow;\nvarying vec2 vOver;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDepthBelow = depth;\nvOver = transformed.xz;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying float vDepthBelow;
varying vec2 vOver;
uniform vec3 uSky;
uniform float uWaterTime;
float wHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float wNoise( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( wHash( i ), wHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( wHash( i + vec2( 0.0, 1.0 ) ), wHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
float below = vDepthBelow + 0.05 * ( wNoise( vOver * 2.3 ) - 0.5 );
diffuseColor.a = smoothstep( 0.0, 0.035, below ) * mix( 0.45, 0.93, smoothstep( 0.03, 0.55, below ) );`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
vec2 ripple = vOver * vec2( 1.3, 2.6 ) + vec2( uWaterTime * 0.12, uWaterTime * 0.05 );
vec2 tip = vec2( wNoise( ripple + 0.2 ) - wNoise( ripple - 0.2 ), wNoise( ripple.yx + 5.2 ) - wNoise( ripple.yx + 4.8 ) );
vec3 over = normalize( ( viewMatrix * vec4( tip.x * 0.12, 1.0, tip.y * 0.12, 0.0 ) ).xyz );
float glance = pow( 1.0 - clamp( dot( over, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.4 );
totalEmissiveRadiance += uSky * ( 0.06 + 0.8 * glance );
diffuseColor.a = max( diffuseColor.a, glance * smoothstep( 0.0, 0.035, below ) );`,
        );
    };
    m.customProgramCacheKey = () => "land-water";
    return { material: m, uniforms };
  }, []);
  const geometries = useMemo(
    () =>
      waterSheets(land).map((w) => {
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(w.positions, 3));
        g.setAttribute("normal", new BufferAttribute(new Float32Array(w.positions.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
        g.setAttribute("depth", new BufferAttribute(w.depths, 1));
        g.setIndex(new BufferAttribute(w.indices, 1));
        return g;
      }),
    [land],
  );
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);
  useEffect(() => () => material.dispose(), [material]);
  const still = useRef(false);
  useEffect(() => void (still.current = stillMotion()), []);
  useFrame((state) => {
    // At night the water still holds more light than the ground round it, or it would look like a hole.
    // What it gives back is the sky well over its far shore, not the glow at the foot of it.
    const sky = uniforms.uSky.value.copy(live.skyHorizon).lerp(live.skyTop, 0.65);
    const light = 0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b;
    sky.multiplyScalar(Math.max(1, NIGHT_SHEEN / Math.max(light, 1e-4)));
    if (!still.current) uniforms.uWaterTime.value = state.clock.elapsedTime;
  });
  return (
    <>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={material} renderOrder={1} receiveShadow />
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

function Plants({ module, land, plants }: { module: LevelModule; land: Land; plants: Nursery }) {
  const meshes = useMemo(() => {
    const all = [...plantsOf(module, land), ...bordersOf(module, land), ...standingOf(module, land), ...roadStonesOf(land)];
    return groups(all, (p) => `${p.id}|${p.far}|${Math.floor(p.x / (p.id === "tall-grass" ? GRASS_PIECE : PLANTS_PIECE))}`).flatMap((here) =>
      plants.parts(here[0]!.id, here[0]!.far).map((part) =>
        instanced(part.geometry, part.material, here.length, part.shadow, (i, o) => {
          place(here[i]!, o);
          return part.toned ? here[i]!.tone : null;
        }),
      ),
    );
  }, [module, land, plants]);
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
  useEffect(() => () => plants.dispose(), [plants]);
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
      <Plants module={module} land={land} plants={plants} />
      <ShortGrass module={module} land={land} plants={plants} />
      {fringes.map((f) => (
        <SideFringe key={f.id} fringe={f.fringe} location={f.id} look={look} plants={plants} />
      ))}
    </>
  );
}
