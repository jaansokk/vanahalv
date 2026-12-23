import { CuboidCollider } from "@react-three/rapier";
import { useMemo } from "react";
import { BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  BUILDINGS,
  buildingLogs,
  roofShape,
  solids,
  type Box,
  type Building,
  type BuildingId,
  type Panel,
  type Point,
  type Segment,
} from "../lib/buildings";
import { hash3 } from "../lib/random";
import { NO_PIECES, type BuildingPart, type SurfaceName, type WalkIn } from "../lib/walkIn";
import { useDispose } from "./dispose";
import { rock } from "./geometry";
import { surfaceMaterial, surfaces } from "./surface";

// The Seto farm buildings: a farmhouse, a granary and a sauna, laid out by src/lib/buildings.ts
// and built here from the game's surfaces, with no image of the sources copied and no ornament.
// assets/heritage/CREDITS.md records the sources. Pending Kaisa's review: never on villains.

function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  if (!g) throw new Error("Could not merge a building's geometry");
  return g;
}

/** A cylinder from `a` to `b`, without uvs, as the surface shader needs none. */
function rod(a: Vector3, b: Vector3, r: number, segments = 8): BufferGeometry {
  const dir = new Vector3().subVectors(b, a);
  const g = new CylinderGeometry(r, r, dir.length(), segments, 1);
  g.deleteAttribute("uv");
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

function box(b: Box): BufferGeometry {
  const g = new BoxGeometry(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
  g.deleteAttribute("uv");
  return g.translate((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
}

/** Flat polygons, fanned into triangles, with their own normals. */
function polygons(list: Point[][], lift = 0): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of list) {
    const a = new Vector3(...p[0]!);
    for (let i = 1; i + 1 < p.length; i++) {
      const b = new Vector3(...p[i]!);
      const c = new Vector3(...p[i + 1]!);
      const n = new Vector3().crossVectors(new Vector3().subVectors(b, a), new Vector3().subVectors(c, a)).normalize();
      for (const v of [a, b, c]) {
        pos.push(v.x + n.x * lift, v.y + n.y * lift, v.z + n.z * lift);
        nor.push(n.x, n.y, n.z);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  return g;
}

const v = (p: Point) => new Vector3(...p);

/** A panel set into a wall's opening, `depth` thick, pushed out by `out` along the way it faces. */
function panelBox(p: Panel, depth: number, out = 0): Box {
  const c = p.at + p.facing * out;
  return p.axis === "x"
    ? { min: [p.from, p.bottom, c - depth / 2], max: [p.to, p.top, c + depth / 2] }
    : { min: [c - depth / 2, p.bottom, p.from], max: [c + depth / 2, p.top, p.to] };
}

/** A window's frame on the wall's outer face, and its two shutters folded back beside it. */
function windowParts(p: Panel, face: number): { frame: Box[]; shutters: Box[] } {
  const w = 0.07;
  const along = (from: number, to: number, bottom: number, top: number, thick: number, out: number): Box =>
    panelBox({ ...p, from, to, bottom, top }, thick, face + out);
  const half = (p.to - p.from) / 2;
  return {
    frame: [
      along(p.from - w, p.from, p.bottom - w, p.top + w, 0.05, 0.02),
      along(p.to, p.to + w, p.bottom - w, p.top + w, 0.05, 0.02),
      along(p.from, p.to, p.top, p.top + w, 0.05, 0.02),
      along(p.from - 0.05, p.to + 0.05, p.bottom - w - 0.03, p.bottom, 0.09, 0.04),
      // The cross bars of the sash.
      along((p.from + p.to) / 2 - 0.02, (p.from + p.to) / 2 + 0.02, p.bottom, p.top, 0.03, -0.06),
      along(p.from, p.to, (p.bottom + p.top) / 2 - 0.02, (p.bottom + p.top) / 2 + 0.02, 0.03, -0.06),
    ],
    shutters: [along(p.from - w - half, p.from - w - 0.01, p.bottom, p.top, 0.035, 0.03), along(p.to + w + 0.01, p.to + w + half, p.bottom, p.top, 0.035, 0.03)],
  };
}

/** What is drawn of a building, or of one part of it: a geometry in each surface it uses. */
type Parts = Record<SurfaceName, BufferGeometry | null>;

/** A building's pieces, or one part's. `trim` is the roof its log gables are cut to, drawn or not. */
type Drawn = Pick<Building, "log" | "walls" | "doors" | "windows" | "plinths" | "stones" | "floors" | "boards"> & { roof?: Building["roof"]; trim?: Building["roof"]; logGable: boolean };

export function buildParts(b: Drawn): Parts {
  const r = b.log.diameter / 2;
  const logs = buildingLogs({ walls: b.walls, log: b.log, roof: b.trim }).map((l) => {
    // Each log a little thicker or thinner than the next, as hewn from different trees.
    const k = 1 + (hash3(l.at, l.y, l.from) - 0.5) * 0.12;
    const a = l.axis === "x" ? new Vector3(l.from, l.y, l.at) : new Vector3(l.at, l.y, l.from);
    const e = l.axis === "x" ? new Vector3(l.to, l.y, l.at) : new Vector3(l.at, l.y, l.to);
    return { axis: l.axis, g: rod(a, e, r * k, 10) };
  });
  const roof = b.roof ? roofParts(b.roof, b.logGable) : { thatch: [], gables: [] };
  const doorBoards = b.doors.map((d) => box(panelBox(d, 0.07)));
  const windows = b.windows.map((w) => windowParts(w, r));
  const boards = [
    ...doorBoards,
    ...b.floors.map(box),
    ...b.boards.map(box),
    ...windows.flatMap((w) => [...w.frame, ...w.shutters].map(box)),
    ...roof.gables,
  ];
  const stones = [
    ...b.plinths.map(box),
    ...b.stones.map((s) => {
      // As stoneBox in src/lib/buildings.ts has it.
      const g = rock(2).scale(s.r * 1.2, s.r * 0.7, s.r).translate(...s.at);
      g.deleteAttribute("uv");
      return g;
    }),
  ];
  const panes = b.windows.map((w) => box(panelBox(w, 0.03)));
  const some = (list: BufferGeometry[]) => (list.length ? merged(list) : null);
  return {
    logsX: some(logs.filter((l) => l.axis === "x").map((l) => l.g)),
    logsZ: some(logs.filter((l) => l.axis === "z").map((l) => l.g)),
    thatch: some(roof.thatch),
    boards: some(boards),
    stone: some(stones),
    dark: some(panes),
  };
}

/** A roof's thatch, and the boards that close its gablets. */
function roofParts(roof: Building["roof"], logGable: boolean): { thatch: BufferGeometry[]; gables: BufferGeometry[] } {
  const shape = roofShape(roof);
  const t = roof.thatch;
  const rolls = [
    ...shape.eaves.map((s) => [s, t] as const),
    ...shape.hips.map((s) => [s, t * 0.9] as const),
    ...shape.verges.map((s) => [s, t * 0.8] as const),
    [shape.ridge, t * 1.3] as const,
  ].filter(([s]) => v(s[0]).distanceTo(v(s[1])) > 0.01);
  const thatch = [
    polygons(shape.faces, t * 0.4),
    ...rolls.map(([[a, e], radius]: readonly [Segment, number]) => {
      // Run each roll a little past its ends, so the corners close.
      const d = v(e).sub(v(a)).normalize().multiplyScalar(radius * 0.6);
      return rod(v(a).sub(d), v(e).add(d), radius, 9);
    }),
  ];
  // Boards close the gablets, set back under the thatch. A log gable needs none.
  const gables = logGable
    ? []
    : shape.gables.map((tri) => {
        const inward = Math.sign(roof.cx - tri[0]![0]) * 0.08;
        return tri.map((p): Point => [p[0] + inward, p[1], p[2]]);
      });
  return { thatch, gables: gables.length ? [polygons(gables)] : [] };
}

/** One part of a building to walk into: its pieces, and what it draws itself. */
export function partGeometry(b: WalkIn, part: BuildingPart): Parts {
  const logGable = b.parts.some((p) => p.pieces?.walls?.some((w) => w.gable));
  const parts = buildParts({ ...NO_PIECES, ...part.pieces, log: b.log, trim: b.roof, logGable });
  for (const d of part.draw?.() ?? []) {
    const g = d.geometry.clone();
    // The surfaces need no uvs, and what is merged has to have the same attributes.
    g.deleteAttribute("uv");
    const was = parts[d.surface];
    parts[d.surface] = was ? merged([was, g]) : g;
  }
  return parts;
}

// Weathered grey logs, the grain running along each log, with patches of lichen.
const logs = (stretch: [number, number, number]) =>
  surfaceMaterial({ colors: ["#7f7564", "#564e42", "#8c8f78"], scale: 4.5, stretch, bump: 0.008, accent: 0.14, accentScale: 1.4, detail: 0.8 });

function useMats() {
  return useMemo(() => {
    // Old straw, grey and brown, with moss in patches, as on the thatch of the 1912 photographs.
    const thatch = surfaceMaterial({
      colors: ["#877c61", "#71674f", "#6c7350"],
      scale: 22,
      // Straw runs down the slope.
      stretch: [1, 0.14, 1],
      bump: 0.03,
      accent: 0.14,
      accentScale: 0.35,
      detail: 1,
      roughness: [0.88, 1],
    });
    thatch.side = DoubleSide;
    const boards = surfaceMaterial({ colors: ["#6c6253", "#463f35", "#7d7b68"], scale: 6, stretch: [1, 0.12, 1], bump: 0.004, accent: 0.08, accentScale: 2, detail: 0.7 });
    boards.side = DoubleSide;
    return {
      logsX: logs([0.12, 1, 1]),
      logsZ: logs([1, 1, 0.12]),
      thatch,
      boards,
      stone: surfaces.stone(),
      dark: new MeshStandardMaterial({ color: "#16130f", roughness: 0.45 }),
    };
  }, []);
}

/** Each geometry in its surface. The panes of a window cast no shadow. */
function Surfaces({ parts }: { parts: Parts }) {
  const mats = useMats();
  useDispose(useMemo(() => [...Object.values(parts), ...Object.values(mats)], [parts, mats]));
  return (
    <>
      {(Object.keys(parts) as SurfaceName[]).map((k) => {
        const lit = k !== "dark";
        return parts[k] && <mesh key={k} geometry={parts[k]!} material={mats[k]} castShadow={lit} receiveShadow={lit} />;
      })}
    </>
  );
}

/** One part of a building to walk into, in the building's own frame, without colliders: the level's shapes are its. */
export function HeritagePart({ building, part }: { building: WalkIn; part: BuildingPart }) {
  return <Surfaces parts={useMemo(() => partGeometry(building, part), [building, part])} />;
}

/** A heritage building in its own frame, at the origin. `solid` gives it colliders, in a fixed rigid body of the caller's. */
export function HeritageBuilding({ id, solid = true }: { id: BuildingId; solid?: boolean }) {
  const b = BUILDINGS[id];
  const parts = useMemo(() => buildParts({ ...b, trim: b.roof, logGable: b.walls.some((w) => w.gable) }), [b]);
  return (
    <group>
      <Surfaces parts={parts} />
      {solid &&
        solids(b).map((s, i) => (
          <CuboidCollider
            key={i}
            args={[(s.max[0] - s.min[0]) / 2, (s.max[1] - s.min[1]) / 2, (s.max[2] - s.min[2]) / 2]}
            position={[(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2]}
          />
        ))}
    </group>
  );
}
