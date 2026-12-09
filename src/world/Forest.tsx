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
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
} from "three";
import { inRect, type Rect } from "../lib/buildings";
import { mulberry32 } from "../lib/random";
import { foliageMaterial, leafCrown, leafTexture, needleTexture, spruceBranches } from "./foliage";
import { birchTrunk, bush, spruceFoliage, spruceTrunk } from "./geometry";
import { surfaces } from "./surface";

export const CLEARING_RADIUS = 8.5;
export const FIRE_POSITION: [number, number, number] = [1.5, 0, -1.6];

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

function Instanced({
  geometry,
  material,
  items,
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
    />
  );
}

/** The forest round the clearing. `clear` keeps rectangles free of trees and bushes, such as where the heritage buildings stand. */
export function Forest({ clear = NONE }: { clear?: readonly Rect[] }) {
  const data = useMemo(() => {
    const spruce = scatter(11, 150, CLEARING_RADIUS, 62, [0.85, 1.6], "#ffffff", 0.12, (x, z) => !blocked(x, z, clear));
    const birch = scatter(23, 46, CLEARING_RADIUS, 45, [0.8, 1.25], "#ffffff", 0.1, (x, z) => !blocked(x, z, clear));
    const bushes = scatter(37, 90, 5.5, 40, [0.6, 1.4], "#ffffff", 0.15, (x, z) => {
      if (Math.hypot(x - FIRE_POSITION[0], z - FIRE_POSITION[2]) < 2.5) return false;
      if (clear.some((r) => inRect(r, x, z))) return false;
      if (Math.abs(z) < 1.4 && Math.abs(x) < 36) return false;
      // Keep the side lane and the dream camera's foreground clear.
      return Math.hypot(x, z) > 5.5 && !(z > 1.5 && z < 17 && Math.abs(x) < 13);
    });
    return { spruce, birch, bushes };
  }, [clear]);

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
  return (
    <>
      <Instanced geometry={geo.trunk} material={mat} items={items.trunks} colored={false} castShadow={false} />
      <Instanced geometry={geo.bush} material={mat} items={items.shrubs} colored={false} castShadow={false} />
    </>
  );
}

export function Ground() {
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
      // Gentle swells beyond the playable area, flat where the player walks.
      const swell = Math.max(0, r - 30) * 0.05;
      pos.setY(i, (Math.sin(x * 0.13) * Math.cos(z * 0.11) + Math.sin(x * 0.05 + z * 0.07)) * swell);
      const n = 0.5 + 0.25 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 2) + 0.25 * Math.sin(z * 0.9 - x * 0.3);
      c.copy(moss).lerp(dark, n * 0.6);
      const fire = Math.hypot(x - FIRE_POSITION[0], z - FIRE_POSITION[2]);
      const path = Math.abs(z) < 1.1 ? 0.35 : 0;
      c.lerp(dirt, Math.max(0, 1 - fire / 3.2) * 0.9 + path);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const material = useMemo(() => surfaces.ground(), []);
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[130, 0.5, 130]} position={[0, -0.5, 0]} />
      <mesh geometry={geometry} material={material} receiveShadow />
    </RigidBody>
  );
}

/** Instanced grass blades that sway in the wind. `clear` keeps rectangles bare, such as under the heritage buildings' floors. */
export function Grass({ count = 18000, clear = NONE }: { count?: number; clear?: readonly Rect[] }) {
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

    const m = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 1 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassTime;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           vec3 root = instanceMatrix[3].xyz;
           float sway = sin(uTime * 1.3 + root.x * 0.35 + root.z * 0.2) + 0.4 * sin(uTime * 2.7 + root.x);
           transformed.x += sway * 0.12 * position.y * position.y * 6.0;
           transformed.z += sway * 0.04 * position.y;`,
        );
    };

    const rand = mulberry32(5);
    const o = new Object3D();
    const list: Placement[] = [];
    const base = new Color("#5c6a33");
    while (list.length < count) {
      const x = (rand() - 0.5) * 70;
      const z = -24 + rand() * 36;
      const fire = Math.hypot(x - FIRE_POSITION[0], z - FIRE_POSITION[2]);
      if (fire < 1.8) continue;
      if (Math.abs(z) < 0.9 && rand() < 0.85) continue;
      if (clear.some((r) => inRect(r, x, z))) continue;
      o.position.set(x, 0, z);
      o.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI, (rand() - 0.5) * 0.4);
      o.scale.setScalar(0.6 + rand() * 0.9);
      o.updateMatrix();
      const c = base.clone().offsetHSL((rand() - 0.5) * 0.06, (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.12);
      list.push({ matrix: o.matrix.clone(), color: c, x, z, scale: 1 });
    }
    return { geometry: g, material: m, items: list };
  }, [count, clear]);

  useFrame((state) => {
    grassTime.value = state.clock.elapsedTime;
  });

  return <Instanced geometry={geometry} material={material} items={items} castShadow={false} />;
}

const grassTime = { value: 0 };
