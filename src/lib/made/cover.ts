// What of a made asset hides Elli from the camera, for her glow (../level/occlusion.ts). An asset's
// body is what she walks into, and leaves out what she passes under: a crown, a roof, a gate's lintel.
// So what hides her is read from what is drawn, as the cells of a coarse grid that its pieces fill.
// A cell crossed by a thin pole alone isn't filled, so a rail doesn't count as a wall. A filled one
// hides no more than the part of it that the pieces reach, so a post doesn't hide what is beside it.
// Pure, so it can be tested.

import { Box3, Line3, Quaternion, Vector3, type BufferGeometry } from "three";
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
  /** For each cell, 0 where it isn't filled, or one more than its place in `reach`. */
  filled: Uint32Array;
  /** How far what is drawn reaches within each filled cell, from and to on each axis. */
  reach: Float32Array;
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
    const cellOn = (v: number, k: 0 | 1 | 2) => Math.min(size[k] - 1, Math.max(0, Math.floor((v - bounds.min.getComponent(k)) / COVER.cell)));
    const indexOf = (x: number, y: number, z: number) => x + size[0] * (y + size[1] * z);
    for (const { geometry } of layers) {
      split(geometry, (_from, _to, middle, share) => {
        area[indexOf(cellOn(middle.x, 0), cellOn(middle.y, 1), cellOn(middle.z, 2))]! += share;
      });
    }
    const least = COVER.fill * COVER.cell * COVER.cell;
    let count = 0;
    const filled = Uint32Array.from(area, (a) => (a >= least ? ++count : 0));
    const reach = new Float32Array(6 * count).map((_, i) => (i % 6 < 3 ? Infinity : -Infinity));
    for (const { geometry } of layers) {
      split(geometry, (from, to) => {
        const [x1, y1, z1] = [cellOn(to.x, 0), cellOn(to.y, 1), cellOn(to.z, 2)];
        for (let z = cellOn(from.z, 2); z <= z1; z++) for (let y = cellOn(from.y, 1); y <= y1; y++) for (let x = cellOn(from.x, 0); x <= x1; x++) {
          const at = filled[indexOf(x, y, z)]! - 1;
          if (at < 0) continue;
          for (const [k, cell] of [x, y, z].entries()) {
            const side = bounds.min.getComponent(k) + cell * COVER.cell;
            reach[6 * at + k] = Math.min(reach[6 * at + k]!, Math.max(side, from.getComponent(k)));
            reach[6 * at + 3 + k] = Math.max(reach[6 * at + 3 + k]!, Math.min(side + COVER.cell, to.getComponent(k)));
          }
        }
      });
    }
    return { part, bounds, size, filled, reach };
  });
  covers.set(thing.id, all);
  return all;
}

/** Divides each triangle of `geometry` into small ones no longer than half a cell, and gives `each` the box around it, its middle and its area. */
function split(geometry: BufferGeometry, each: (from: Vector3, to: Vector3, middle: Vector3, area: number) => void): void {
  const at = geometry.getAttribute("position").array;
  const index = geometry.index?.array;
  const count = index ? index.length : at.length / 3;
  const [a, u, v, p, q, r] = Array.from({ length: 6 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const [from, to, middle] = [new Vector3(), new Vector3(), new Vector3()];
  for (let t = 0; t < count; t += 3) {
    const [i0, i1, i2] = index ? [index[t]!, index[t + 1]!, index[t + 2]!] : [t, t + 1, t + 2];
    a.fromArray(at, i0 * 3);
    u.fromArray(at, i1 * 3).sub(a);
    v.fromArray(at, i2 * 3).sub(a);
    const n = Math.max(1, Math.ceil(Math.max(u.length(), v.length(), p.subVectors(u, v).length()) / (COVER.cell / 2)));
    const area = q.crossVectors(u, v).length() / 2 / (n * n);
    u.divideScalar(n);
    v.divideScalar(n);
    // The n² small triangles it divides into, those that point the other way too.
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) {
      const other = j % 2;
      const k = j >> 1;
      p.copy(a).addScaledVector(u, i + 1).addScaledVector(v, k);
      q.copy(a).addScaledVector(u, i).addScaledVector(v, k + 1);
      r.copy(a).addScaledVector(u, i + other).addScaledVector(v, k + other);
      from.copy(p).min(q).min(r);
      to.copy(p).max(q).max(r);
      middle.copy(p).add(q).add(r).divideScalar(3);
      each(from, to, middle, area);
    }
  }
}

/** Whether the line from `from` to `to`, in the part's own space, passes through what fills a cell. */
function crossed({ bounds: { min }, size, filled, reach }: PartCover, from: Vector3, to: Vector3): boolean {
  const { cell } = COVER;
  const start = [(from.x - min.x) / cell, (from.y - min.y) / cell, (from.z - min.z) / cell] as const;
  const way = [(to.x - from.x) / cell, (to.y - from.y) / cell, (to.z - from.z) / cell] as const;
  // The stretch of the line that is within the part's bounds.
  let enter = 0;
  let leave = 1;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(way[k]!) < 1e-9) {
      if (start[k]! < 0 || start[k]! > size[k]!) return false;
      continue;
    }
    const a = -start[k]! / way[k]!;
    const b = (size[k]! - start[k]!) / way[k]!;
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
    const hit = filled[at[0]! + size[0] * (at[1]! + size[1] * at[2]!)]!;
    if (hit > 0 && through(reach, 6 * (hit - 1), from, to)) return true;
    const k = next[0]! <= next[1]! && next[0]! <= next[2]! ? 0 : next[1]! <= next[2]! ? 1 : 2;
    if (next[k]! >= leave) return false;
    at[k]! += way[k]! > 0 ? 1 : -1;
    if (at[k]! < 0 || at[k]! >= size[k]!) return false;
    next[k]! += 1 / Math.abs(way[k]!);
  }
}

/** Whether the line from `from` to `to` passes through the box that starts at `at` in `reach`. */
function through(reach: Float32Array, at: number, from: Vector3, to: Vector3): boolean {
  let enter = 0;
  let leave = 1;
  for (let k = 0; k < 3; k++) {
    // Something flat still stops a line that runs across it.
    const low = reach[at + k]! - 0.005;
    const high = reach[at + 3 + k]! + 0.005;
    const start = from.getComponent(k);
    const way = to.getComponent(k) - start;
    if (Math.abs(way) < 1e-9) {
      if (start < low || start > high) return false;
      continue;
    }
    enter = Math.max(enter, Math.min((low - start) / way, (high - start) / way));
    leave = Math.min(leave, Math.max((low - start) / way, (high - start) / way));
  }
  return enter <= leave;
}

const UP = new Vector3(0, 1, 0);

/** Works out the covers of all that is made in `module`, one thing at a time, for what comes into the level later too. */
export const coversOf = (module: LevelModule): (() => void)[] =>
  [...new Set((module.objects ?? []).flatMap((o) => (o.asset ? [madeId(o.asset)] : [])))].map((id) => () => {
    const thing = id === null ? null : findThing(id);
    if (thing) coverOf(thing);
  });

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
