import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Sphere,
} from "three";
import { inRect, type Rect } from "../lib/buildings";
import type { GroundWear } from "../lib/stages";
import { mulberry32 } from "../lib/random";
import { foliageMaterial, leafCrown, leafTexture, needleTexture, spruceBranches } from "./foliage";
import { birchTrunk, bush, spruceFoliage, spruceTrunk } from "./geometry";
import { useDispose } from "./dispose";
import { Lit } from "./gpu/lit";
import { tsl, type N } from "./gpu/tsl";
import { surfaces } from "./surface";

const { positionGeometry, positionLocal, referenceAttribute, sin, uniform, vec4 } = tsl;

export const CLEARING_RADIUS = 8.5;
export const FIRE_POSITION: [number, number, number] = [1.5, 0, -1.6];
/** How far the fire's shadows go along x, y and z, in metres. */
export const FIRE_REACH = 25;

interface Placement {
  matrix: Matrix4;
  color: Color;
  x: number;
  z: number;
  scale: number;
}

/** Keep the side view's lane and the space in front of it clear of trees, and any rectangles asked for. */
function blocked(x: number, z: number, clear: readonly Rect[]): boolean {
  if (Math.hypot(x, z) < CLEARING_RADIUS) return true;
  if (Math.abs(x) < 42 && z > -2.6 && z < 15) return true;
  return clear.some((r) => inRect(r, x, z));
}

const NONE: readonly Rect[] = [];

function scatter(
  seed: number,
  count: number,
  rMin: number,
  rMax: number,
  scaleRange: [number, number],
  tint: string,
  tintJitter: number,
  accept: (x: number, z: number) => boolean,
): Placement[] {
  const rand = mulberry32(seed);
  const out: Placement[] = [];
  const o = new Object3D();
  let tries = 0;
  while (out.length < count && tries < count * 40) {
    tries++;
    const a = rand() * Math.PI * 2;
    const r = rMin + Math.sqrt(rand()) * (rMax - rMin);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!accept(x, z)) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6)) continue;
    const s = scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]);
    o.position.set(x, 0, z);
    o.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
    o.scale.setScalar(s);
    o.updateMatrix();
    const c = new Color(tint).offsetHSL((rand() - 0.5) * 0.03, (rand() - 0.5) * 0.1, (rand() - 0.5) * tintJitter);
    out.push({ matrix: o.matrix.clone(), color: c, x, z, scale: s });
  }
  return out;
}

/** `items` of `geometry` with those that stand where the fire throws shadows first, and how many they are. */
export function litFirst(items: readonly Placement[], geometry: BufferGeometry): { items: Placement[]; lit: number } {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const [fx, , fz] = FIRE_POSITION;
  const sphere = new Sphere();
  const isLit = items.map((p) => {
    const { center, radius } = sphere.copy(geometry.boundingSphere!).applyMatrix4(p.matrix);
    return Math.max(Math.abs(center.x - fx), Math.abs(center.z - fz)) - radius < FIRE_REACH;
  });
  const near = items.filter((_, i) => isLit[i]);
  return { items: [...near, ...items.filter((_, i) => !isLit[i])], lit: near.length };
}

// The fire's shadows are drawn to six sides, and each would draw the whole forest, most of which stands too far off.
// The sun's and the moon's have no perspective, and take all of it.
const litOnly: Mesh["onBeforeShadow"] = (_renderer, drawn, _camera, light) => {
  const m = drawn as Object3D as InstancedMesh;
  if ((light as Partial<PerspectiveCamera>).isPerspectiveCamera) m.count = m.userData.lit as number;
};
const everyone: Mesh["onAfterShadow"] = (_renderer, drawn) => {
  const m = drawn as Object3D as InstancedMesh;
  m.count = m.instanceMatrix.count;
};

function Instanced({
  geometry,
  material,
  items: given,
  castShadow = true,
  colored = true,
}: {
  geometry: BufferGeometry;
  material: Material;
  items: Placement[];
  castShadow?: boolean;
  colored?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const { items, lit } = useMemo(() => litFirst(given, geometry), [given, geometry]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((p, i) => {
      m.setMatrixAt(i, p.matrix);
      if (colored) m.setColorAt(i, p.color);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items, colored]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow
      frustumCulled={false}
      userData={{ lit }}
      onBeforeShadow={litOnly}
      onAfterShadow={everyone}
    />
  );
}

interface ForestProps {
  /** Rectangles kept free of trees and bushes, such as where a stage's scenery or water stands. */
  clear?: readonly Rect[];
  /** The share of the trees and of the bushes that stand: fewer round a bog, more in the dark forest. */
  trees?: number;
  bushes?: number;
  /** Darker trunks and needles, for the dark forest. */
  dark?: boolean;
}

/** The forest round the clearing, which every stage keeps in its own measure. */
export function Forest({ clear = NONE, trees = 1, bushes: bushShare = 1, dark = false }: ForestProps) {
  const data = useMemo(() => {
    const tint = dark ? "#8a8a8a" : "#ffffff";
    const spruce = scatter(11, Math.round(150 * trees), CLEARING_RADIUS, 62, [0.85, 1.6], tint, 0.12, (x, z) => !blocked(x, z, clear));
    const birch = scatter(23, Math.round(46 * trees * (dark ? 0.4 : 1)), CLEARING_RADIUS, 45, [0.8, 1.25], tint, 0.1, (x, z) => !blocked(x, z, clear));
    const bushes = scatter(37, Math.round(90 * bushShare), 5.5, 40, [0.6, 1.4], tint, 0.15, (x, z) => {
      if (Math.hypot(x - FIRE_POSITION[0], z - FIRE_POSITION[2]) < 2.5) return false;
      if (clear.some((r) => inRect(r, x, z))) return false;
      if (Math.abs(z) < 1.4 && Math.abs(x) < 36) return false;
      // Keep the side lane and the dream camera's foreground clear.
      return Math.hypot(x, z) > 5.5 && !(z > 1.5 && z < 17 && Math.abs(x) < 13);
    });
    return { spruce, birch, bushes };
  }, [clear, trees, bushShare, dark]);

  const mats = useMemo(
    () => ({
      bark: surfaces.bark(),
      needles: surfaces.needles(),
      birchBark: surfaces.birchBark(),
      needleCards: foliageMaterial(needleTexture()),
      leafCards: foliageMaterial(leafTexture()),
      bushCards: foliageMaterial(leafTexture(), "#8c9478"),
    }),
    [],
  );
  const geo = useMemo(
    () => ({
      spruceTrunk: spruceTrunk(),
      spruceCore: spruceFoliage(0.42),
      spruceBranches: spruceBranches(),
      birchTrunk: birchTrunk(),
      birchCrown: leafCrown(41, [0, 5.0, 0], [1.8, 1.7, 1.8], 64, 1.35),
      bush: leafCrown(53, [0, 0.42, 0], [0.95, 0.5, 0.95], 16, 0.85),
    }),
    [],
  );

  // Colliders only for trees near where the player can walk.
  const near = [...data.spruce, ...data.birch].filter((p) => Math.hypot(p.x, p.z) < 34);

  return (
    <>
      <Instanced geometry={geo.spruceTrunk} material={mats.bark} items={data.spruce} colored={false} />
      <Instanced geometry={geo.spruceCore} material={mats.needles} items={data.spruce} />
      <Instanced geometry={geo.spruceBranches} material={mats.needleCards} items={data.spruce} />
      <Instanced geometry={geo.birchTrunk} material={mats.birchBark} items={data.birch} colored={false} />
      <Instanced geometry={geo.birchCrown} material={mats.leafCards} items={data.birch} />
      <Instanced geometry={geo.bush} material={mats.bushCards} items={data.bushes} castShadow={false} />
      <RigidBody type="fixed" colliders={false}>
        {near.map((p, i) => (
          <CylinderCollider key={i} args={[2, 0.25 * p.scale]} position={[p.x, 2, p.z]} />
        ))}
        {/* Edges of the playable area. */}
        <CuboidCollider args={[0.5, 4, 30]} position={[34, 4, -6]} />
        <CuboidCollider args={[0.5, 4, 30]} position={[-34, 4, -6]} />
        <CuboidCollider args={[34, 4, 0.5]} position={[0, 4, -26]} />
        <CuboidCollider args={[34, 4, 0.5]} position={[0, 4, 13]} />
      </RigidBody>
    </>
  );
}

/** Dark trunks and bushes between the side camera and the lane, as in a side-scrolling diorama. */
export function Foreground() {
  const items = useMemo(() => {
    const rand = mulberry32(91);
    const o = new Object3D();
    const trunks: Placement[] = [];
    const shrubs: Placement[] = [];
    for (let x = -40; x < 40; x += 5 + rand() * 6) {
      o.position.set(x, 0, 4.2 + rand() * 2.2);
      o.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.08);
      o.scale.set(1.2 + rand() * 0.8, 3, 1.2 + rand() * 0.8);
      o.updateMatrix();
      trunks.push({ matrix: o.matrix.clone(), color: new Color(), x, z: o.position.z, scale: 1 });
    }
    for (let x = -40; x < 40; x += 2 + rand() * 3) {
      o.position.set(x, -0.1, 3.4 + rand() * 1.5);
      o.rotation.set(0, rand() * Math.PI, 0);
      o.scale.setScalar(0.9 + rand() * 1.1);
      o.updateMatrix();
      shrubs.push({ matrix: o.matrix.clone(), color: new Color("#ffffff"), x, z: o.position.z, scale: 1 });
    }
    return { trunks, shrubs };
  }, []);
  const geo = useMemo(() => ({ trunk: spruceTrunk(), bush: bush() }), []);
  const mat = useMemo(() => new MeshStandardMaterial({ color: "#151311", roughness: 1 }), []);
  useDispose(useMemo(() => [geo.trunk, geo.bush, mat], [geo, mat]));
  return (
    <>
      <Instanced geometry={geo.trunk} material={mat} items={items.trunks} colored={false} castShadow={false} />
      <Instanced geometry={geo.bush} material={mat} items={items.shrubs} colored={false} castShadow={false} />
    </>
  );
}

interface GroundProps {
  /** The dream's camp: the ground round its fire is bare and burnt. */
  hearth?: boolean;
  /** How a stage wears the ground: its roads and a trodden yard. The camp's path runs along the side lane. */
  wear?: GroundWear;
  /** Open water, where the ground sinks under the surface. */
  water?: readonly Rect[];
}

const CAMP_WEAR: GroundWear = { road: 1.1, crossroad: 0, trodden: 0 };

/** How deep the ground lies under open water, and over how much of the shore it slopes down. */
const LAKE_BED = -0.9;
const SHORE = 1.6;

/** How far a point stands inside the nearest of `rects`, 0 outside them all. */
function depthIn(rects: readonly Rect[], x: number, z: number): number {
  let best = 0;
  for (const r of rects) {
    if (!inRect(r, x, z)) continue;
    best = Math.max(best, Math.min(x - r.minX, r.maxX - x, z - r.minZ, r.maxZ - z));
  }
  return best;
}

/** The forest floor. By this name the measuring mode knows it, as it does a level's land (./bench/without.ts). */
export const floorMaterial = (): MeshStandardMaterial => Object.assign(surfaces.ground(), { name: "land" });

export function Ground({ hearth = true, wear = CAMP_WEAR, water = NONE }: GroundProps) {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(260, 260, 160, 160).rotateX(-Math.PI / 2);
    const pos = g.attributes.position!;
    const colors: number[] = [];
    // Multipliers on the forest-floor photo: mossy, darker and trodden patches.
    const moss = new Color().setRGB(0.78, 0.86, 0.68);
    const dirt = new Color().setRGB(0.8, 0.7, 0.6);
    const dark = new Color().setRGB(0.5, 0.52, 0.46);
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      // Gentle swells beyond the playable area, flat where the player walks, and a bed under water.
      const swell = Math.max(0, r - 30) * 0.05;
      const under = Math.min(1, depthIn(water, x, z) / SHORE);
      const land = (Math.sin(x * 0.13) * Math.cos(z * 0.11) + Math.sin(x * 0.05 + z * 0.07)) * swell;
      pos.setY(i, land * (1 - under) + LAKE_BED * under);
      const n = 0.5 + 0.25 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 2) + 0.25 * Math.sin(z * 0.9 - x * 0.3);
      c.copy(moss).lerp(dark, n * 0.6);
      const fire = hearth ? Math.max(0, 1 - Math.hypot(x - FIRE_POSITION[0], z - FIRE_POSITION[2]) / 3.2) * 0.9 : 0;
      const road = (wear.road > 0 && Math.abs(z) < wear.road ? 0.35 + (wear.road > 1.2 ? 0.25 : 0) : 0) + (wear.crossroad > 0 && Math.abs(x) < wear.crossroad ? 0.5 : 0);
      const yard = wear.trodden > 0 ? Math.max(0, 1 - r / wear.trodden) * 0.35 : 0;
      c.lerp(dirt, Math.min(1, fire + road + yard));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [hearth, wear, water]);
  useDispose(useMemo(() => [geometry], [geometry]));
  const material = useMemo(floorMaterial, []);
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[130, 0.5, 130]} position={[0, -0.5, 0]} />
      <mesh geometry={geometry} material={material} receiveShadow />
    </RigidBody>
  );
}

const grassTime: N = uniform(0);

/** Blades that sway in the wind, their tips the most. */
export function grassMaterial(): MeshStandardMaterial {
  const m = new Lit({ vertexColors: true, side: DoubleSide, roughness: 1 });
  m.name = "sway";
  const placed: N = referenceAttribute("instanceMatrix", "mat4");
  const root: N = placed.element(3).xyz;
  const sway: N = sin(grassTime.mul(1.3).add(root.x.mul(0.35)).add(root.z.mul(0.2))).add(sin(grassTime.mul(2.7).add(root.x)).mul(0.4)).toVar();
  const up: N = positionGeometry.y;
  // In the blade's own space, and so turned with it.
  m.positionNode = positionLocal.add(placed.mul(vec4(sway.mul(0.12).mul(up).mul(up).mul(6), 0, sway.mul(0.04).mul(up), 0)).xyz);
  return m as unknown as MeshStandardMaterial;
}

/** Instanced grass blades that sway in the wind. `clear` keeps rectangles bare, such as under the heritage buildings' floors or water. */
export function Grass({ count = 18000, clear = NONE, hearth = true }: { count?: number; clear?: readonly Rect[]; hearth?: boolean }) {
  const { geometry, material, items } = useMemo(() => {
    const g = new PlaneGeometry(0.045, 0.34, 1, 3).translate(0, 0.17, 0);
    const pos = g.attributes.position!;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      // Taper to a point and darken towards the root.
      pos.setX(i, pos.getX(i) * (1 - y / 0.34));
      const t = y / 0.34;
      colors.push(0.35 + 0.65 * t, 0.35 + 0.65 * t, 0.35 + 0.65 * t);
    }
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();

    const rand = mulberry32(5);
    const o = new Object3D();
    const list: Placement[] = [];
    const base = new Color("#5c6a33");
    while (list.length < count) {
      const x = (rand() - 0.5) * 70;
      const z = -24 + rand() * 36;
      if (hearth && Math.hypot(x - FIRE_POSITION[0], z - FIRE_POSITION[2]) < 1.8) continue;
      if (Math.abs(z) < 0.9 && rand() < 0.85) continue;
      if (clear.some((r) => inRect(r, x, z))) continue;
      o.position.set(x, 0, z);
      o.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI, (rand() - 0.5) * 0.4);
      o.scale.setScalar(0.6 + rand() * 0.9);
      o.updateMatrix();
      const c = base.clone().offsetHSL((rand() - 0.5) * 0.06, (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.12);
      list.push({ matrix: o.matrix.clone(), color: c, x, z, scale: 1 });
    }
    return { geometry: g, material: grassMaterial(), items: list };
  }, [count, clear, hearth]);
  useDispose(useMemo(() => [geometry, material], [geometry, material]));

  useFrame((state) => {
    grassTime.value = state.clock.elapsedTime;
  });

  return <Instanced geometry={geometry} material={material} items={items} castShadow={false} />;
}
