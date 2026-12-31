import { CuboidCollider } from "@react-three/rapier";
import { useMemo } from "react";
import { BufferGeometry, DoubleSide, FrontSide, MeshStandardMaterial, Vector3 } from "three";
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
} from "../lib/buildings";
import { hidesFrom, quarterOf, writeOut } from "../lib/level/building";
import { hash3 } from "../lib/random";
import { NO_PIECES, type BuildingPart, type WalkIn } from "../lib/walkIn/building";
import { COVERINGS, type Covering, type Drawing } from "../lib/walkIn/coverings";
import { roofSnow, type RoofSnow } from "../lib/walkIn/roofSnow";
import { box, merged, polygons, rod } from "../lib/walkIn/shapes";
import { SURFACES, SURFACE_NAMES, type SurfaceName, type SurfaceSpec } from "../lib/walkIn/surfaces";
import { BoxesMesh } from "./BoxesMesh";
import { castTogether } from "./castTogether";
import { ChimneySmoke } from "./ChimneySmoke";
import { useDispose } from "./dispose";
import { rock } from "./geometry";
import { surfaceMaterial, surfaces } from "./surface";

// The farm buildings, built from the game's surfaces, with no image of the sources copied: the
// farmhouse, granary and sauna of src/lib/buildings.ts, whole, and those of src/lib/walkIn/ part by
// part.
// assets/heritage/CREDITS.md records the sources. Pending Kaisa's review: never on villains.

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
type Drawn = Pick<Building, "log" | "walls" | "doors" | "windows" | "plinths" | "stones" | "floors" | "boards"> & { roof?: Building["roof"]; trim?: Building["roof"]; logGable: boolean; covering?: Covering };

export function buildParts(b: Drawn): Parts {
  const r = b.log.diameter / 2;
  const logs = buildingLogs({ walls: b.walls, log: b.log, roof: b.trim }).map((l) => {
    // Each log a little thicker or thinner than the next, as hewn from different trees.
    const k = 1 + (hash3(l.at, l.y, l.from) - 0.5) * 0.12;
    const a = l.axis === "x" ? new Vector3(l.from, l.y, l.at) : new Vector3(l.at, l.y, l.from);
    const e = l.axis === "x" ? new Vector3(l.to, l.y, l.at) : new Vector3(l.at, l.y, l.to);
    return { axis: l.axis, g: rod(a, e, r * k, 10) };
  });
  const gables = b.roof && !b.logGable ? [gableBoards(b.roof)].flat() : [];
  const doorBoards = b.doors.map((d) => box(panelBox(d, 0.07)));
  const windows = b.windows.map((w) => windowParts(w, r));
  const boards = [
    ...doorBoards,
    ...b.floors.map(box),
    ...b.boards.map(box),
    ...windows.flatMap((w) => [...w.frame, ...w.shutters].map(box)),
    ...gables,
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
  return gathered([
    ...logs.map((l) => ({ surface: l.axis === "x" ? ("logsX" as const) : ("logsZ" as const), geometry: l.g })),
    ...(b.roof ? COVERINGS[b.covering ?? "thatch"].roof(b.roof) : []),
    ...boards.map((geometry) => ({ surface: "boards" as const, geometry })),
    ...stones.map((geometry) => ({ surface: "stone" as const, geometry })),
    ...panes.map((geometry) => ({ surface: "dark" as const, geometry })),
  ]);
}

/** Drawings merged into one geometry for each surface. */
function gathered(drawings: readonly Drawing[]): Parts {
  return Object.fromEntries(
    SURFACE_NAMES.map((name) => {
      const list = drawings.filter((d) => d.surface === name).map((d) => d.geometry);
      return [name, list.length ? merged(list) : null];
    }),
  ) as Parts;
}

/** The boards that close a roof's gablets, set back under its covering. A log gable needs none. */
function gableBoards(roof: Building["roof"]): BufferGeometry[] {
  const gables = roofShape(roof).gables.map((tri) => {
    const inward = Math.sign(roof.cx - tri[0]![0]) * 0.08;
    return tri.map((p): Point => [p[0] + inward, p[1], p[2]]);
  });
  return gables.length ? [polygons(gables)] : [];
}

/** What of `parts` there is, each geometry with its surface. */
const drawingsOf = (parts: Parts): Drawing[] => SURFACE_NAMES.flatMap((surface) => (parts[surface] ? [{ surface, geometry: parts[surface] }] : []));

/** One part of a building to walk into: its pieces, and what it draws itself, under `covering`, the building's usual one by default. */
export function partGeometry(b: WalkIn, part: BuildingPart, covering: Covering = b.coverings?.[0] ?? "thatch"): Parts {
  const logGable = b.parts.some((p) => p.pieces?.walls?.some((w) => w.gable));
  const parts = buildParts({ ...NO_PIECES, ...part.pieces, log: b.log, trim: b.roof, logGable, covering });
  const drawn = part.draw?.(covering) ?? [];
  return drawn.length ? gathered([...drawingsOf(parts), ...drawn]) : parts;
}

/** The snow on a part, or none if it is no roof. */
export const snowOver = (parts: Parts, snow: RoofSnow): BufferGeometry | null => roofSnow(drawingsOf(parts), snow);

function materialOf(spec: SurfaceSpec): MeshStandardMaterial {
  if (spec.kind === "stone") return surfaces.stone({ vertexColors: true });
  if (spec.kind === "plain") {
    const m = new MeshStandardMaterial({ color: spec.colour, roughness: spec.roughness, metalness: spec.metalness ?? 0, vertexColors: true });
    if (spec.glow) {
      m.emissive.set(spec.colour);
      m.emissiveIntensity = spec.glow;
    }
    return m;
  }
  const { kind: _, twoSided, ...options } = spec;
  const m = surfaceMaterial({ ...options, vertexColors: true });
  m.side = twoSided ? DoubleSide : FrontSide;
  return m;
}

/** Each geometry in its surface. What is dark or glows casts no shadow, nor does snow, which lies on what does. */
function Surfaces({ parts }: { parts: Parts }) {
  // Materials of its own for each part, since a part fades by its materials.
  const shown = useMemo(() => {
    const pieces = SURFACE_NAMES.flatMap((name) => {
      const spec: SurfaceSpec = SURFACES[name];
      return parts[name] ? [{ name, geometry: parts[name], material: materialOf(spec), casts: name !== "dark" && name !== "snow" && !(spec.kind === "plain" && spec.glow) }] : [];
    });
    const casting = castTogether(pieces);
    return pieces.map((p, i) => ({ ...p, casting: casting[i]! }));
  }, [parts]);
  useDispose(useMemo(() => [...new Set(shown.flatMap((s) => [s.geometry, s.casting.geometry, s.material]))], [shown]));
  return (
    <>
      {shown.map(({ name, casts, casting, material }) => (
        <mesh key={name} {...casting} material={material} receiveShadow={casts || name === "snow"} />
      ))}
    </>
  );
}

/** Nothing on any surface. */
const NO_PARTS = Object.fromEntries(SURFACE_NAMES.map((name) => [name, null])) as Parts;

/** One part of a building to walk into, in the building's own frame, without colliders: the level's shapes are its. `snows` is every way snow ever lies on it, and `lying` the one that shows: all are there from the start, so that none is worked out during play. */
export function HeritagePart({ building, part, covering, snows, lying }: { building: WalkIn; part: BuildingPart; covering?: Covering; snows?: readonly RoofSnow[]; lying?: RoofSnow }) {
  const parts = useMemo(() => partGeometry(building, part, covering), [building, part, covering]);
  const quilts = useMemo(() => (snows ?? []).map((snow) => ({ snow, parts: { ...NO_PARTS, snow: snowOver(parts, snow) } })).filter((q) => q.parts.snow), [parts, snows]);
  return (
    <>
      <Surfaces parts={parts} />
      {quilts.map(({ snow, parts }, i) => (
        <group key={i} visible={snow === lying}>
          <Surfaces parts={parts} />
        </group>
      ))}
      {part.smoke && <ChimneySmoke outlet={part.smoke} />}
    </>
  );
}

/** Nothing written, for a building drawn by itself. */
const ALONE = { id: "shown", at: { x: 0, z: 0 }, outside: "outside" } as const;

/**
 * A building to walk into as it stands by itself, its entrance facing +z and its doors shut, for the
 * asset gallery. `inside` opens it up: without its roof, whatever else hangs over its rooms, and the
 * outer walls on the sides of +x and +z, as it shows in a level seen from above.
 */
export function WalkInBuilding({ building, inside = false, covering }: { building: WalkIn; inside?: boolean; covering?: Covering }) {
  const { parts, doors } = useMemo(() => {
    const use = Object.fromEntries(building.rooms.map((r) => [r.name, { id: r.name, name: "", view: "iso" as const }]));
    const placed = writeOut(building, { ...ALONE, rooms: use, doors: Object.fromEntries(building.doorways.filter((d) => !d.open).map((d) => [d.name, { id: d.name, name: "" }])) });
    if (!inside || !placed.locations.length) return { parts: building.parts, doors: placed.objects };
    const edge = (k: "x" | "z", i: 0 | 1) => (i ? Math.max : Math.min)(...placed.locations.map((l) => l.area[k][i]));
    const all = { area: { x: [edge("x", 0), edge("x", 1)], z: [edge("z", 0), edge("z", 1)] } as const, floor: Math.min(...building.rooms.map((r) => r.floor)) };
    const open = (boxes: readonly { at: readonly [number, number, number]; size: readonly [number, number, number] }[]) => hidesFrom(boxes.map((b) => ({ at: [...b.at], size: [...b.size] })), all, "iso");
    return {
      parts: building.parts.filter((p) => p.hiddenFrom?.length === 0 || !open(placed.shapes.filter((s) => s.of?.part === p.name))),
      doors: placed.objects.filter((o) => !open((o.boxes ?? []).map((b) => ({ at: [o.at.x, (o.at.y ?? 0) + b.at[1], o.at.z], size: o.yaw === 90 ? [b.size[2], b.size[1], b.size[0]] : b.size })))),
    };
  }, [building, inside]);
  return (
    <group>
      <group rotation={[0, (quarterOf(building.front) * Math.PI) / 2, 0]}>
        {parts.map((p) => (
          <HeritagePart key={p.name} building={building} part={p} covering={covering} />
        ))}
      </group>
      {doors.map((o) => (
        <group key={o.id} position={[o.at.x, o.at.y ?? 0, o.at.z]} rotation={[0, ((o.yaw ?? 0) * Math.PI) / 180, 0]}>
          <BoxesMesh boxes={o.boxes ?? []} />
        </group>
      ))}
    </group>
  );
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
