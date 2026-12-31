// What of a made asset hides Elli from the camera, for her glow (../level/occlusion.ts). An asset's
// body is what she walks into, and leaves out what she passes under: a crown, a roof, a gate's lintel.
// So what hides her is read from what is drawn, as the cells of a coarse grid that its pieces fill.
// A cell crossed by a thin pole alone isn't filled, so a rail doesn't count as a wall. Pure, so it can
// be tested.

import { Box3, Line3, Quaternion, Vector3 } from "three";
import type { LevelModule, WorldState } from "../level/contract";
import type { Sight } from "../level/occlusion";
import type { Vec3 } from "../traversal/body";
import { findThing, layersOf, madeId, poseOf, shownState } from "./catalogue";
import type { MadeThing } from "./contract";
import { placing } from "./moving";
import { SURFACES } from "./surfaces";

/** Trial values, in metres. */
export const COVER = Object.freeze({
  /** The side of a cell. */
  cell: 0.2,
  /** How much of what is drawn a cell must hold to hide what is behind it, as a share of one of its faces. */
  fill: 0.5,
  /** How far from her the line to the camera must be before a cell counts, so what she stands on or leans against doesn't hide her. */
  clear: 0.15,
});

/** The filled cells of one part, in the part's own space, as it was built. */
interface PartCover {
  part: string;
  bounds: Box3;
  size: readonly [number, number, number];
  /** How far it goes, in cells: less than `size`, whose last cells reach past it. */
  goes: readonly [number, number, number];
  filled: Uint8Array;
}

const covers = new Map<string, readonly PartCover[]>();

/** Each part's filled cells. Worked out once for an asset. What gives light or lets it through hides nothing. */
export function coverOf(thing: MadeThing): readonly PartCover[] {
  const hit = covers.get(thing.id);
  if (hit) return hit;
  const byPart = new Map<string, ReturnType<typeof layersOf>[number][]>();
  for (const l of layersOf(thing)) if (!SURFACES[l.surface].glow && !SURFACES[l.surface].clear) byPart.set(l.part, [...(byPart.get(l.part) ?? []), l]);
  const all = [...byPart].map(([part, layers]) => {
    const bounds = new Box3();
    for (const { geometry } of layers) {
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!);
    }
    const across = bounds.getSize(new Vector3());
    const size = [across.x, across.y, across.z].map((d) => Math.max(1, Math.ceil(d / COVER.cell))) as [number, number, number];
    const area = new Float32Array(size[0] * size[1] * size[2]);
    for (const { geometry } of layers) spread(geometry.getAttribute("position").array as Float32Array, geometry.index?.array ?? null, bounds, size, area);
    const least = COVER.fill * COVER.cell * COVER.cell;
    const goes = [across.x / COVER.cell, across.y / COVER.cell, across.z / COVER.cell] as const;
    return { part, bounds, size, goes, filled: Uint8Array.from(area, (a) => (a >= least ? 1 : 0)) };
  });
  covers.set(thing.id, all);
  return all;
}

/** Adds each triangle's area to the cells it lies in, by points across it no further apart than half a cell. */
function spread(at: ArrayLike<number>, index: ArrayLike<number> | null, { min }: Box3, [w, h, d]: readonly [number, number, number], area: Float32Array): void {
  const { cell } = COVER;
  const count = index ? index.length : at.length / 3;
  for (let t = 0; t < count; t += 3) {
    const a = (index ? index[t]! : t) * 3;
    const b = (index ? index[t + 1]! : t + 1) * 3;
    const c = (index ? index[t + 2]! : t + 2) * 3;
    const ax = at[a]!, ay = at[a + 1]!, az = at[a + 2]!;
    const ux = at[b]! - ax, uy = at[b + 1]! - ay, uz = at[b + 2]! - az;
    const vx = at[c]! - ax, vy = at[c + 1]! - ay, vz = at[c + 2]! - az;
    const whole = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    const n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / (cell / 2)));
    // The middles of the n² small triangles it divides into, those that point the other way too.
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) {
      const over = j % 2 ? 2 / 3 : 1 / 3;
      const p = (i + over) / n;
      const q = ((j >> 1) + over) / n;
      const x = Math.min(w - 1, Math.max(0, Math.floor((ax + ux * p + vx * q - min.x) / cell)));
      const y = Math.min(h - 1, Math.max(0, Math.floor((ay + uy * p + vy * q - min.y) / cell)));
      const z = Math.min(d - 1, Math.max(0, Math.floor((az + uz * p + vz * q - min.z) / cell)));
      area[x + w * (y + h * z)]! += whole / (n * n);
    }
  }
}

/** Whether the line from `from` to `to`, in the part's own space, passes through a filled cell. */
function crossed({ bounds: { min }, size, goes, filled }: PartCover, from: Vector3, to: Vector3): boolean {
  const { cell } = COVER;
  const start = [(from.x - min.x) / cell, (from.y - min.y) / cell, (from.z - min.z) / cell] as const;
  const way = [(to.x - from.x) / cell, (to.y - from.y) / cell, (to.z - from.z) / cell] as const;
  // The stretch of the line that is within the part's bounds.
  let enter = 0;
  let leave = 1;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(way[k]!) < 1e-9) {
      if (start[k]! < 0 || start[k]! > goes[k]!) return false;
      continue;
    }
    const a = -start[k]! / way[k]!;
    const b = (goes[k]! - start[k]!) / way[k]!;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  if (enter >= leave) return false;
  // From cell to cell along it, always over the nearest face.
  const at = [0, 0, 0];
  const next = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    at[k] = Math.min(size[k]! - 1, Math.max(0, Math.floor(start[k]! + way[k]! * (enter + 1e-9))));
    next[k] = Math.abs(way[k]!) < 1e-9 ? Infinity : (at[k]! + (way[k]! > 0 ? 1 : 0) - start[k]!) / way[k]!;
  }
  for (;;) {
    if (filled[at[0]! + size[0] * (at[1]! + size[1] * at[2]!)]) return true;
    const k = next[0]! <= next[1]! && next[0]! <= next[2]! ? 0 : next[1]! <= next[2]! ? 1 : 2;
    if (next[k]! >= leave) return false;
    at[k]! += way[k]! > 0 ? 1 : -1;
    if (at[k]! < 0 || at[k]! >= size[k]!) return false;
    next[k]! += 1 / Math.abs(way[k]!);
  }
}

const UP = new Vector3(0, 1, 0);

/** What the made things of `module` hide in `world`, each where it stands, as its state has it. Not what she carries, nor what is gone or hidden, nor what goes with a wall, which hides her itself while both are there. */
export function madeCover(module: LevelModule, world: WorldState): Sight {
  const parts = (module.objects ?? []).flatMap((o) => {
    const s = world.objects[o.id];
    const id = o.asset ? madeId(o.asset) : null;
    const thing = id === null ? null : findThing(id);
    if (!thing || !s || typeof s.place !== "object" || o.hiddenIn?.includes(s.state) || o.hiddenFrom?.length) return [];
    const turn = new Quaternion().setFromAxisAngle(UP, (s.yaw * Math.PI) / 180);
    const stands = new Vector3(s.place.x, s.place.y ?? 0, s.place.z);
    return coverOf(thing).flatMap((cover) => {
      const { at, turn: own, scale, shown } = placing(poseOf(thing, shownState(thing, s.state), cover.part));
      if (!shown) return [];
      const place = at.applyQuaternion(turn).add(stands);
      const facing = turn.clone().multiply(own);
      const back = facing.clone().invert();
      // A ball round it, so a line that passes well clear of it costs next to nothing.
      const middle = cover.bounds.getCenter(new Vector3()).multiply(scale).applyQuaternion(facing).add(place);
      const radius = (cover.bounds.getSize(new Vector3()).length() / 2) * Math.max(scale.x, scale.y, scale.z);
      return [{ cover, middle, radius, inside: (p: Vector3) => p.sub(place).applyQuaternion(back).divide(scale) }];
    });
  });
  const line = new Line3();
  const near = new Vector3();
  const from = new Vector3();
  const to = new Vector3();
  return (eye: Vec3, p: Vec3) => {
    const far = Math.hypot(eye.x - p.x, eye.y - p.y, eye.z - p.z);
    if (far <= COVER.clear) return false;
    const u = COVER.clear / far;
    line.start.set(p.x + (eye.x - p.x) * u, p.y + (eye.y - p.y) * u, p.z + (eye.z - p.z) * u);
    line.end.set(eye.x, eye.y, eye.z);
    return parts.some(({ cover, middle, radius, inside }) => {
      if (line.closestPointToPoint(middle, true, near).distanceToSquared(middle) > radius * radius) return false;
      return crossed(cover, inside(from.copy(line.start)), inside(to.copy(line.end)));
    });
  };
}
