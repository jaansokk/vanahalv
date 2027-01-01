// The thickets along the walls that hold Elli in, so that what stops her is something she sees. Each
// follows the edge of the ground she can get to, thick here and thin there, with large bushes behind
// small ones and tall grass where there are none, and rounds the corners she can't get behind. None of
// it is so high that it hides her head, or a thing on her side of it. Pure, so it can be tested. See
// ../README.md, Landscape.

import { mulberry32 } from "../../random";
import type { Area, LevelModule, ObjectDef } from "../contract";
import { shotAt, shotPose } from "../turns";
import type { PlantId } from "./contract";
import { landShapes, LAND, outside, type Land } from "./land";
import { ease, roll } from "./lines";
import { formOf, isInSnow, nearby, PLANTS, sunk, type Plant } from "./planting";

/** A border's trial values, in metres. */
export const BORDER = Object.freeze({
  /** What grows right at a wall, and how large. */
  size: [0.5, 0.75],
  mix: { bush: 3, "tall-grass": 1 },
  /** Where the first of it stands, from where she can get to. */
  face: [0.22, 0.62],
  /** How far out it goes, at its thinnest and its thickest, where nobody walks behind it. */
  deep: [0.8, 3],
  /** How much larger a bush may be at its back. */
  back: 1.75,
  /** The widest gap in it: too narrow to walk into. */
  gap: 0.75,
  /** About how many plants there are to a metre of wall. */
  plants: 11,
  /** How high it may stand over the ground she is on, by its foot, and how much higher for each metre out. */
  high: 0.9,
  rise: 0.6,
  /** How far out its grass is drawn simply. */
  simple: 1.1,
} as const);

/** The ground Elli can get to from the level's checkpoints, and how far off it a place is. */
export interface Reached {
  /** About how far it is from (x, z) to where she can get, 0 there. */
  away(x: number, z: number): number;
}

const CELL = 0.25;

/** Finds where Elli can get, walls and all, on a grid. */
export function reachedOf(module: LevelModule, land: Land): Reached {
  const { play } = land;
  const [x0, z0] = [play.x[0] - 4, play.z[0] - 4];
  const [nx, nz] = [Math.ceil((play.x[1] + 4 - x0) / CELL), Math.ceil((play.z[1] + 4 - z0) / CELL)];
  const drawn = landShapes(module);
  const bounds = new Set(land.def.bounds ?? []);
  const OPEN = 1;
  const HERE = 2;
  const cells = new Uint8Array(nx * nz);
  const each = (a: Area, grow: number, set: (i: number, x: number, z: number) => void) => {
    const from = (v: number, o: number) => Math.max(0, Math.ceil((v - o) / CELL - 0.5));
    const to = (v: number, o: number, n: number) => Math.min(n - 1, Math.floor((v - o) / CELL - 0.5));
    for (let j = from(a.z[0] - grow, z0); j <= to(a.z[1] + grow, z0, nz); j++) for (let i = from(a.x[0] - grow, x0); i <= to(a.x[1] + grow, x0, nx); i++) set(j * nx + i, x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL);
  };
  const places = module.locations.map((l): Area => (l.view === "side" ? { x: l.area.x, z: [(l.lane ?? 0) - LAND.lane, (l.lane ?? 0) + LAND.lane] } : l.area));
  for (const a of [...places, ...(module.turns ?? []).map((t) => t.area)]) each(a, 0, (c, x, z) => { if (land.walked(x, z) !== null) cells[c] = OPEN; });
  for (const s of module.shapes ?? []) {
    if (s.solid === false || s.water || s.slope || (drawn.has(s.id) && !bounds.has(s.id))) continue;
    const box: Area = { x: [s.at[0] - s.size[0] / 2, s.at[0] + s.size[0] / 2], z: [s.at[2] - s.size[2] / 2, s.at[2] + s.size[2] / 2] };
    const [bottom, top] = [s.at[1] - s.size[1] / 2, s.at[1] + s.size[1] / 2];
    each(box, 0.13, (c, x, z) => {
      const y = land.walked(x, z);
      if (y !== null && bottom < y + 0.9 && top > y + 0.35) cells[c] = 0;
    });
  }
  const next: number[] = [];
  const enter = (i: number, j: number) => {
    const c = j * nx + i;
    if (i < 0 || j < 0 || i >= nx || j >= nz || cells[c] !== OPEN) return;
    cells[c] = HERE;
    next.push(c);
  };
  for (const { at } of module.checkpoints) enter(Math.floor((at.x - x0) / CELL), Math.floor((at.z - z0) / CELL));
  while (next.length) {
    const c = next.pop()!;
    const [i, j] = [c % nx, Math.floor(c / nx)];
    enter(i - 1, j);
    enter(i + 1, j);
    enter(i, j - 1);
    enter(i, j + 1);
  }
  // How far each square is from the nearest she can get to: over the grid once each way, from neighbour to neighbour.
  const far = new Float32Array(nx * nz).fill(1e3);
  for (let c = 0; c < far.length; c++) if (cells[c] === HERE) far[c] = 0;
  const pass = (from: number, to: number, by: 1 | -1) => {
    for (let c = from; c !== to; c += by) {
      const [i, j] = [c % nx, Math.floor(c / nx)];
      const [k, l] = [i - by, j - by];
      const [ok, back] = [l >= 0 && l < nz, i + by >= 0 && i + by < nx];
      if (k >= 0 && k < nx) far[c] = Math.min(far[c]!, far[j * nx + k]! + 1, ok ? far[l * nx + k]! + Math.SQRT2 : 1e3);
      if (ok) far[c] = Math.min(far[c]!, far[l * nx + i]! + 1, back ? far[l * nx + i + by]! + Math.SQRT2 : 1e3);
    }
  };
  pass(0, far.length, 1);
  pass(far.length - 1, -1, -1);
  return {
    away(x, z) {
      const [u, v] = [Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL - 0.5)), Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL - 0.5))];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const at = (a: number, b: number) => far[b * nx + a]!;
      const row = (b: number) => at(i, b) + (at(i + 1, b) - at(i, b)) * (u - i);
      return Math.max(0, (row(j) + (row(j + 1) - row(j)) * (v - j) - 0.5) * CELL);
    },
  };
}

/** Where an object is seen: its middle, and each of the pieces of one that stands about in several, as a few stumps. */
export function spotsOf(o: ObjectDef): { x: number; z: number; location: string }[] {
  const [c, s] = [Math.cos(((o.yaw ?? 0) * Math.PI) / 180), Math.sin(((o.yaw ?? 0) * Math.PI) / 180)];
  const apart = (o.boxes ?? []).filter((b) => b.at[1] + b.size[1] / 2 > 0.25 && Math.max(b.size[0], b.size[2]) < 1.2);
  return [[0, 0] as const, ...apart.map((b) => [b.at[0] * c + b.at[2] * s, b.at[2] * c - b.at[0] * s] as const)].map(([x, z]) => ({ x: o.at.x + x, z: o.at.z + z, location: o.location }));
}

/** What grows along the walls the level's `borders` name, on the side away from where anyone walks. */
export function bordersOf(module: LevelModule, land: Land): Plant[] {
  const out: Plant[] = [];
  if (!land.def.borders?.length) return out;
  const reached = reachedOf(module, land);
  const [bushes, grass] = [nearby(1.6), nearby(1)];
  const walls = [...(module.buildings ?? []).map((b) => b.area), ...(land.def.gaps ?? [])];
  const things = [...(module.actors ?? []).map((t) => ({ x: t.at.x, z: t.at.z, location: t.location })), ...(module.objects ?? []).flatMap(spotsOf)];
  // Whatever stands there already, as a boulder, stops her as plainly, and nothing grows out of it.
  const held = new Set(land.def.bounds ?? []);
  const boxOf = (s: { at: readonly number[]; size: readonly number[] }): Area => ({ x: [s.at[0]! - s.size[0]! / 2, s.at[0]! + s.size[0]! / 2], z: [s.at[2]! - s.size[2]! / 2, s.at[2]! + s.size[2]! / 2] });
  const stands = (module.shapes ?? []).filter((s) => !held.has(s.id) && s.solid !== false && !s.water && s.at[1] + s.size[1] / 2 > land.height(s.at[0], s.at[2]) + 0.3).map(boxOf);

  /** The rays from the camera to the things by a place, which nothing may cross. */
  const rays = things.map((t) => {
    const l = module.locations.find((o) => o.id === t.location);
    if (!l) return null;
    const y = land.height(t.x, t.z);
    const { position: eye } = shotPose(shotAt(module, l.id, t), { x: t.x, y: y + 0.6, z: t.z });
    return { from: t, y: y + 0.15, eye };
  });
  const covers = (x: number, y: number, z: number, spread: number, tall: number) =>
    rays.some((r) => {
      if (!r || Math.hypot(r.from.x - x, r.from.z - z) > 5) return false;
      const [dx, dz] = [r.eye.x - r.from.x, r.eye.z - r.from.z];
      const t = ((x - r.from.x) * dx + (z - r.from.z) * dz) / (dx * dx + dz * dz);
      if (t <= 0 || Math.hypot(r.from.x + dx * t - x, r.from.z + dz * t - z) > spread * 0.7 + 0.25) return false;
      return y + tall > r.y + (r.eye.y - r.y) * t;
    });

  /** Whether `id`, `grown` of its usual size, may stand at (x, z). */
  const may = (id: PlantId, x: number, z: number, grown: number, away: number): boolean => {
    const p = PLANTS[id];
    const spread = p.spread * grown;
    const road = land.way(x, z);
    if (road && Math.abs(road.side) < road.half + (formOf(id) === "bush" ? spread * 0.4 : 0.05)) return false;
    if (land.water(x, z) !== null || walls.some((a) => outside(a, x, z) < 0.1 + spread * 0.3)) return false;
    if (things.some((t) => Math.hypot(t.x - x, t.z - z) < 0.45 + spread * 0.5)) return false;
    if (stands.some((a) => outside(a, x, z) < spread * 0.6)) return false;
    // Her own ground there is level with it, or it is on a bank behind her.
    if (p.tall * grown > BORDER.high + BORDER.rise * away) return false;
    return !covers(x, land.height(x, z), z, spread, p.tall * grown);
  };

  land.def.borders.forEach(({ along, mix = BORDER.mix, size = BORDER.size }, n) => {
    const shares = Object.entries(mix) as [PlantId, number][];
    const all = shares.reduce((s, [, share]) => s + share, 0);
    if (all <= 0) return;
    const isLow = (id: PlantId) => formOf(id) === "tall-grass" || id === "reeds";
    const low = shares.find(([id]) => isLow(id))?.[0];
    const bush = shares.find(([id]) => formOf(id) === "bush")?.[0];
    // What fills a gap when the mix has nothing low: grass, and where all is under snow what stands through it.
    const filler = low ?? (shares.some(([id]) => isInSnow(id)) ? "dry-stalks" : "tall-grass");
    const [least, most] = size;
    along.forEach((name, m) => {
      const s = module.shapes?.find((o) => o.id === name);
      if (!s) return;
      const wall = boxOf(s);
      const random = mulberry32(land.seed * 6007 + n * 7907 + m * 104659);
      const put = (id: PlantId, x: number, z: number, grown: number): boolean => {
        const among = isLow(id) ? grass : bushes;
        const apart = among === grass ? 0.2 : Math.max(0.36, PLANTS[id].spread * grown * 0.95);
        const away = reached.away(x, z);
        if (!among.free(x, z, apart) || !may(id, x, z, grown, away)) return false;
        among.add(x, z, apart);
        const [wide, tall, deep] = [0.82 + 0.36 * random(), 0.9 + 0.12 * random(), 0.82 + 0.36 * random()];
        const full = isLow(id);
        out.push({ id, x, y: land.height(x, z) - sunk(id, grown), z, yaw: random() * Math.PI * 2, size: full ? [grown, grown, grown] : [grown * wide, grown * tall, grown * deep], lean: [(random() - 0.5) * 0.16, (random() - 0.5) * 0.16], tone: random() * 2 - 1, far: full && away > BORDER.simple });
        return true;
      };
      /** A few tufts by each other. */
      const clump = (id: PlantId, x: number, z: number, count: number) => {
        for (let i = 0; i < count; i++) {
          const [a, r] = [random() * Math.PI * 2, 0.36 * Math.sqrt(random())];
          const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
          if (reached.away(px, pz) > 0.08) put(id, px, pz, 0.75 + 0.6 * random());
        }
      };
      /** Whether it is a corner she goes round, which grass rounds off. */
      const tip = (x: number, z: number) => {
        let open = 0;
        for (let k = 0; k < 8; k++) if (reached.away(x + 0.95 * Math.cos((k * Math.PI) / 4), z + 0.95 * Math.sin((k * Math.PI) / 4)) === 0) open++;
        return open >= 5;
      };
      const pick = () => {
        let left = random() * all;
        return (shares.find(([, share]) => (left -= share) < 0) ?? shares[shares.length - 1]!)[0];
      };
      const deepest = BORDER.deep[1];
      const [w, d] = [wall.x[1] - wall.x[0] + 2 * deepest, wall.z[1] - wall.z[0] + 2 * deepest];
      const area = w * d;
      // What is large and at the back first, so that the small ones fill in before and between.
      for (const [part, thick] of [["back", 3.2], ["face", 9]] as const) {
        for (let i = 0; i < area * thick; i++) {
          const [x, z] = [wall.x[0] - deepest + random() * w, wall.z[0] - deepest + random() * d];
          const [kind, how, grass] = [pick(), random(), random()];
          const off = outside(wall, x, z);
          if (off > deepest) continue;
          const away = reached.away(x, z);
          // Thick here and thin there, a few metres to each.
          const deep = BORDER.deep[0] + (deepest - BORDER.deep[0]) * ease(0.3, 0.75, roll(x / 3.3 + n * 5.1, z / 3.3 + 8.4));
          if (part === "face") {
            // Only just past the edge, further out in one place than in the next.
            const line = BORDER.face[0] + 0.32 * ease(0.25, 0.75, roll(x / 1.3 + 3.3, z / 1.3));
            if (away < line - 0.12 || away > line + 0.25) continue;
            // Glades of grass in it.
            const glade = low !== undefined && (roll(x / 1.7 - 9.2, z / 1.7 + 2.2) < 0.36 || tip(x, z));
            if (glade || kind === low) clump(low ?? kind, x, z, 2);
            else put(kind, x, z, least + (most - least) * how);
          } else {
            if (away < BORDER.face[1] || away > deep || random() > 1.15 - 0.6 * ease(0, deepest, away)) continue;
            const grown = Math.min((least + (most - least) * how) * (1.1 + (BORDER.back - 1.1) * ease(0.4, 1.6, away)), (BORDER.high + BORDER.rise * away - 0.02) / PLANTS.bush.tall);
            // Grass and reeds grow among bushes here, and by themselves only where the mix has no bush.
            if (low && (grass < 0.3 || (kind === low && !bush))) clump(low, x, z, 3);
            else put(kind === low && bush ? bush : kind, x, z, grown);
          }
        }
      }
      // Wherever a gap is left that she could walk into, something small stands in it.
      const close = out.filter((p) => outside(wall, p.x, p.z) < 1.5);
      const lies = s.size[0] >= s.size[2];
      const long = lies ? s.size[0] : s.size[2];
      for (let k = 0.15; k < long; k += 0.3) {
        for (const side of [-1, 1]) {
          for (const beyond of [0.2, 0.45]) {
            const [x, z] = lies ? [wall.x[0] + k, side < 0 ? wall.z[0] - beyond : wall.z[1] + beyond] : [side < 0 ? wall.x[0] - beyond : wall.x[1] + beyond, wall.z[0] + k];
            const away = reached.away(x, z);
            if (away < 0.12 || away > 1 || close.some((p) => Math.hypot(p.x - x, p.z - z) < BORDER.gap / 2)) continue;
            const had = out.length;
            const filled = bush && random() < 0.6 && put(bush, x, z, least * (0.8 + 0.25 * random()));
            if (!filled) clump(filler, x, z, 3);
            close.push(...out.slice(had));
          }
        }
      }
    });
  });
  return out;
}
