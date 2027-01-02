// Where each plant, stone and fallen trunk of a level's landscape stands: scattered by the level's
// seed, the same on every load. None stands where anyone walks, on a road, in water or in a building,
// nor between the camera and Elli's feet wherever she can be. Pure, so it can be tested. See
// ../README.md, Landscape.

import { body } from "../../traversal/body";
import type { Solid } from "../../traversal/terrain";
import { mulberry32 } from "../../random";
import type { Area, LevelModule } from "../contract";
import { LAND_KINDS, type PlantId } from "./contract";
import { landOf, landShapes, outside, type Land } from "./land";
import { ease, roll, smoothLine, stretch } from "./lines";
import { shotAt, shotPose } from "../turns";

/** What a plant takes up at its usual size, in metres. */
export interface PlantSize {
  tall: number;
  /** How far its crown or its blades reach from its middle. */
  spread: number;
  /** How high it still is out at its spread. */
  shoulder: number;
  /** How far it keeps from where anyone can stand. */
  room: number;
  /** How far apart two stand, by half of each one's. */
  apart: number;
}

/** The plants of a land under snow, and which of the others each stands and is put down as. */
const IN_SNOW = { "spruce-snow": "spruce", "pine-snow": "pine", "birch-snow": "birch", "bush-snow": "bush", "stone-snow": "stone", "dry-stalks": "tall-grass" } as const satisfies Partial<Record<PlantId, PlantId>>;
export type PlantInSnow = keyof typeof IN_SNOW;
export type PlantInLeaf = Exclude<PlantId, PlantInSnow>;
export const isInSnow = (id: PlantId): id is PlantInSnow => id in IN_SNOW;
/** What `id` is with no snow about, by which every rule here goes. */
export const formOf = (id: PlantId): PlantInLeaf => (isInSnow(id) ? IN_SNOW[id] : id);

const IN_LEAF: Readonly<Record<PlantInLeaf, PlantSize>> = {
  spruce: { tall: 7.3, spread: 2.1, shoulder: 1.6, room: 1.9, apart: 2.1 },
  pine: { tall: 9.6, spread: 1.9, shoulder: 8, room: 0.7, apart: 2.3 },
  birch: { tall: 6.9, spread: 1.9, shoulder: 5.6, room: 0.7, apart: 2 },
  alder: { tall: 5.4, spread: 1.9, shoulder: 4, room: 1.1, apart: 2 },
  bush: { tall: 1.1, spread: 1.1, shoulder: 0.7, room: 1.15, apart: 1.1 },
  "tall-grass": { tall: 0.75, spread: 0.3, shoulder: 0.5, room: 0.25, apart: 0.16 },
  reeds: { tall: 1.5, spread: 0.3, shoulder: 1.2, room: 0.4, apart: 0.16 },
  stone: { tall: 0.5, spread: 0.6, shoulder: 0.3, room: 0.7, apart: 0.8 },
  "fallen-wood": { tall: 0.4, spread: 1.9, shoulder: 0.4, room: 0.35, apart: 1.6 },
  "low-shrub": { tall: 0.26, spread: 0.36, shoulder: 0.16, room: 0, apart: 0.3 },
  "moss-cushion": { tall: 0.09, spread: 0.36, shoulder: 0.04, room: 0, apart: 0.5 },
  fern: { tall: 0.42, spread: 0.5, shoulder: 0.26, room: 0, apart: 0.7 },
  sedge: { tall: 0.5, spread: 0.3, shoulder: 0.3, room: 0, apart: 0.24 },
  "lily-pads": { tall: 0.03, spread: 0.6, shoulder: 0.02, room: 0, apart: 0.9 },
};
export const PLANTS: Readonly<Record<PlantId, PlantSize>> = Object.freeze({
  ...IN_LEAF,
  "spruce-snow": IN_LEAF.spruce,
  "pine-snow": IN_LEAF.pine,
  "birch-snow": IN_LEAF.birch,
  "bush-snow": IN_LEAF.bush,
  "stone-snow": IN_LEAF.stone,
  "dry-stalks": { tall: 0.9, spread: 0.36, shoulder: 0.45, room: 0.25, apart: 0.3 },
});

/** What is low and soft enough to grow where anyone walks. */
const UNDERGROWTH: ReadonlySet<PlantId> = new Set(["low-shrub", "moss-cushion", "fern", "sedge", "lily-pads"]);
export const isUndergrowth = (id: PlantId): boolean => UNDERGROWTH.has(id);
const LOW: ReadonlySet<PlantId> = new Set(["tall-grass", "reeds", "dry-stalks", ...UNDERGROWTH]);
const TREES: ReadonlySet<PlantId> = new Set(["spruce", "pine", "birch", "alder"]);
export const isTree = (id: PlantId): boolean => TREES.has(formOf(id));

/** One plant. */
export interface Plant {
  id: PlantId;
  x: number;
  y: number;
  z: number;
  /** Its turn about the vertical, in radians. */
  yaw: number;
  /** Its size as a share of its usual one: along its own x, up, and along its own z. */
  size: readonly [number, number, number];
  /** How far it leans, in radians, about its own x and z. */
  lean: readonly [number, number];
  /** How its colour differs from the others', from -1 to 1. */
  tone: number;
  /** Whether it stands so far off that a simpler shape of it does, which casts no shadow. */
  far: boolean;
  /** Whether moss has grown over it: a stone or a trunk that lies on mossy ground. */
  mossy?: boolean;
}

/** From how far beyond where anyone walks a plant is drawn simply, in metres: a tree, and what is as low as grass. */
export const FAR = 17;
export const FAR_LOW = 2;

/** How many plants a level can ask for: about what a scene can draw. */
export const MOST_PLANTS = 12000;

/** Puts things into squares, to find what is near. */
export function nearby(cell: number) {
  const cells = new Map<string, { x: number; z: number; apart: number }[]>();
  return {
    free(x: number, z: number, apart: number): boolean {
      const [i, j] = [Math.floor(x / cell), Math.floor(z / cell)];
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++) for (const o of cells.get(`${a},${b}`) ?? []) if (Math.hypot(o.x - x, o.z - z) < (o.apart + apart) / 2) return false;
      return true;
    },
    add(x: number, z: number, apart: number) {
      const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
      const at = cells.get(key);
      if (at) at.push({ x, z, apart });
      else cells.set(key, [{ x, z, apart }]);
    },
  };
}

/** Whether a plant of `size` times its usual size may stand at (x, z), lying along `yaw` if it is a trunk. */
function keepsClear(module: LevelModule, land: Land): (id: PlantId, x: number, y: number, z: number, size: number, yaw: number) => boolean {
  const clear = (land.def.keepClear ?? []).map(stretch);
  const drawn = landShapes(module);
  const blocks: Area[] = [
    ...(module.shapes ?? []).filter((s) => !drawn.has(s.id) && !s.water && s.at[1] - s.size[1] / 2 < 3).map((s) => ({ x: [s.at[0] - s.size[0] / 2, s.at[0] + s.size[0] / 2], z: [s.at[2] - s.size[2] / 2, s.at[2] + s.size[2] / 2] }) as Area),
    ...(module.shapes ?? []).filter((s) => land.def.standing?.some((d) => d.shapes.includes(s.id))).map((s) => ({ x: [s.at[0] - s.size[0] / 2, s.at[0] + s.size[0] / 2], z: [s.at[2] - s.size[2] / 2, s.at[2] + s.size[2] / 2] }) as Area),
    ...(module.buildings ?? []).map((b) => b.area),
    ...(land.def.gaps ?? []),
  ];
  const things = [...(module.actors ?? []), ...(module.objects ?? [])].map((t) => t.at);
  return (id, x, y, z, size, yaw) => {
    const p = PLANTS[id];
    const { extent } = land;
    if (x < extent.x[0] + 1 || x > extent.x[1] - 1 || z < extent.z[0] + 1 || z > extent.z[1] - 1) return false;
    const spread = p.spread * size;
    const under = UNDERGROWTH.has(id);
    // A fallen trunk by its two ends and its middle, and everything else round its foot.
    const feet = id === "fallen-wood" ? [-1, 0, 1].map((k) => [x + Math.cos(yaw) * spread * k, z - Math.sin(yaw) * spread * k] as const) : [[x, z] as const];
    for (const [fx, fz] of feet) {
      if (!under && land.loose(fx, fz) < p.room * (id === "fallen-wood" ? 1 : size)) return false;
      const road = land.way(fx, fz);
      if (road && Math.abs(road.side) < road.half + (LOW.has(id) ? 0.1 + 0.4 * roll(fx, fz) : 0.4 + p.room * 0.4)) return false;
      if (blocks.some((a) => outside(a, fx, fz) < (under ? 0.05 : LOW.has(id) ? 0.15 : 0.3 + p.room * 0.5))) return false;
      if (things.some((t) => Math.hypot(t.x - fx, t.z - fz) < (under ? 0.4 + spread * 0.5 : 1 + p.room))) return false;
      if (clear.some((c) => c.inside(fx, fz) > (isTree(id) ? -spread * 0.6 : 0))) return false;
    }
    if (id === "reeds") {
      // In the shallows, and a step up the shore.
      if (!land.waters.some((v) => outside(v.area, x, z) < 1.5 && v.y - y > -0.2 && v.y - y < 0.5)) return false;
    } else if (id === "lily-pads") {
      const surface = land.water(x, z);
      if (surface === null || surface - y < 0.35) return false;
    } else if (id === "sedge") {
      if (y < (land.water(x, z) ?? y) - 0.16) return false;
    } else if (land.water(x, z) !== null) return false;
    // Hers to wade through: it comes up to her shins, or a fern to her knees.
    if (under && land.loose(x, z) <= 0) return true;
    // Under every line from the camera to her feet, its top in its middle and its shoulder round it.
    if (y + p.tall * size > land.line(x, z)) return false;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      if (y + p.shoulder * size > land.line(x + Math.cos(a) * spread, z + Math.sin(a) * spread)) return false;
    }
    if (isTree(id)) {
      const steep = Math.hypot(land.height(x + 0.4, z) - land.height(x - 0.4, z), land.height(x, z + 0.4) - land.height(x, z - 0.4)) / 0.8;
      if (steep > 1) return false;
    }
    return true;
  };
}

const MOSS = LAND_KINDS.indexOf("moss");
const SNOW = LAND_KINDS.indexOf("snow");
/** That a stone or a trunk is `mossy`, where the ground it lies on is. */
const overgrown = (land: Land, id: PlantId, x: number, z: number): Pick<Plant, "mossy"> => ((id === "stone" || id === "fallen-wood") && land.kinds(x, z)[MOSS]! > 0.4 ? { mossy: true } : {});

/** Everything the level's `planting` scatters. */
export function plantsOf(module: LevelModule, land: Land): Plant[] {
  const out: Plant[] = [];
  const may = keepsClear(module, land);
  const big = nearby(3);
  const small = nearby(1);
  (land.def.planting ?? []).forEach((entry, n) => {
    const mix = Object.entries(entry.mix) as [PlantId, number][];
    const all = mix.reduce((s, [, share]) => s + share, 0);
    if (all <= 0) return;
    const [least, most] = entry.size ?? [0.8, 1.25];
    const regions = "length" in entry.in ? entry.in : [entry.in];
    regions.forEach((region, m) => {
      const random = mulberry32(land.seed * 7919 + n * 104729 + m * 1299709);
      const at = stretch(region);
      const count = Math.round((at.size * entry.density) / 100);
      for (let i = 0; i < count; i++) {
        let left = random() * all;
        const id = (mix.find(([, share]) => (left -= share) < 0) ?? mix[mix.length - 1]!)[0];
        const p = PLANTS[id];
        const size = least + random() * (most - least);
        const yaw = random() * Math.PI * 2;
        const [tone, lx, lz] = [random() * 2 - 1, random() - 0.5, random() - 0.5];
        // A few places tried, so that a crowded corner isn't left bare for the want of luck.
        for (let tries = 0; tries < 4; tries++) {
          const { x, z } = at.pick(random(), random());
          // In clumps with glades between, and thinning out towards the stretch's edge.
          if (random() > (0.25 + 1.5 * ease(0.25, 0.7, roll(x / 6 + n * 3.7, z / 6))) * ease(-0.2, 1.6, at.inside(x, z))) continue;
          const foot = land.height(x, z);
          if (!may(id, x, foot, z, size, yaw)) continue;
          const y = id === "lily-pads" ? land.water(x, z)! : foot;
          const among = LOW.has(id) ? small : big;
          if (!among.free(x, z, p.apart * size)) continue;
          among.add(x, z, p.apart * size);
          const lean = id === "lily-pads" ? 0 : isTree(id) ? 0.07 : id === "stone" ? 0.5 : 0.1;
          out.push({ id, x, y: y - sunk(id, size), z, yaw, size: [size, size, size], lean: [lx * lean, lz * lean], tone, far: land.loose(x, z) > (LOW.has(id) ? FAR_LOW : FAR), ...overgrown(land, id, x, z) });
          break;
        }
      }
    });
  });
  return out;
}

/** How far a plant's foot goes into the ground, so that none floats where the ground falls away. */
export const sunk = (id: PlantId, size: number): number => (formOf(id) === "stone" ? 0.12 : id === "fallen-wood" ? 0.07 : isTree(id) ? 0.12 : id === "lily-pads" ? -0.012 : 0.03) * size;

/** The size a stone, a bush and a fallen trunk have as they are drawn at size 1: what a shape's box is measured against. */
export const FITS = Object.freeze({ stone: [1.2, 0.8, 1.2], bush: [1.7, 1, 1.7], "fallen-wood": [3.8, 0.4, 0.4] } as const);

/** What the level's `standing` shapes are drawn as, each in its box's place. */
export function standingOf(module: LevelModule, land: Land): Plant[] {
  const out: Plant[] = [];
  const random = mulberry32(land.seed * 31 + 977);
  for (const { shapes, of, size = 1 } of land.def.standing ?? []) {
    for (const id of shapes) {
      const s = module.shapes?.find((o) => o.id === id);
      if (!s) continue;
      const [x, , z] = s.at;
      const bottom = s.at[1] - s.size[1] / 2;
      const tone = random() * 2 - 1;
      const turn = random();
      const form = formOf(of);
      if (form === "stone" || form === "bush" || form === "fallen-wood") {
        const [w, h, d] = FITS[form];
        // A trunk lies along its box's longer side.
        const across = of === "fallen-wood" && s.size[2] > s.size[0];
        const [long, wide] = across ? [s.size[2], s.size[0]] : [s.size[0], s.size[2]];
        out.push({ id: of, x, y: bottom, z, yaw: across ? Math.PI / 2 : of !== "fallen-wood" && turn < 0.5 ? Math.PI : 0, size: [long / w, s.size[1] / h, wide / d], lean: [0, 0], tone, far: false, ...overgrown(land, of, x, z) });
      } else out.push({ id: of, x, y: Math.min(bottom, land.height(x, z)) - 0.05, z, yaw: turn * Math.PI * 2, size: [size, size, size], lean: [0, 0], tone, far: false });
    }
  }
  return out;
}

/** The thick of each tree's crown at size 1, as boxes one over another: from how high, up to how high, and how far out. */
const CROWNS: Readonly<Partial<Record<PlantId, readonly (readonly [number, number, number])[]>>> = {
  spruce: [[0.7, 2.8, 1.4], [2.8, 4.8, 0.9], [4.8, 6.6, 0.45]],
  // The snow weighs its lowest branches down to the ground. She can walk in under them, and a box doesn't hide what it holds, so there is a narrower one within the first.
  "spruce-snow": [[0, 2.8, 0.75], [0.7, 2.8, 1.4], [2.8, 4.8, 0.9], [4.8, 6.6, 0.45]],
  pine: [[6.6, 9, 1.2]],
  birch: [[3.9, 6.5, 1.3]],
  alder: [[1.9, 5, 1.2]],
};

/** The crowns of the trees the level's `standing` shapes are drawn as, which hide Elli as their trunks' boxes do (../occlusion.ts). */
export function crownsOf(module: LevelModule): Solid[] {
  const land = landOf(module);
  if (!land) return [];
  return standingOf(module, land).flatMap((p) =>
    (CROWNS[p.id] ?? CROWNS[formOf(p.id)] ?? []).map(([from, to, out]) => ({
      id: `${p.id}@${p.x},${p.z}`,
      center: { x: p.x, y: p.y + ((from + to) / 2) * p.size[1], z: p.z },
      half: { x: out * p.size[0], y: ((to - from) / 2) * p.size[1], z: out * p.size[2] },
      rx: 0,
      rz: 0,
    })),
  );
}

/** One tuft of short grass: where it stands, its size, its turn and its tone. */
export interface Tufts {
  /** x, y, z, size, yaw and tone of each, one after another. */
  data: Float32Array;
  count: number;
}
export const TUFT = 6;

/** How thickly short grass grows on each kind of land, in the order of `LAND_KINDS`. */
const GROWS = LAND_KINDS.map((k) => ({ meadow: 1, forest: 0.12, road: 0, mud: 0.04, "stream-bed": 0.03, sand: 0.05, cinders: 0.01, moss: 0.1, peat: 0, snow: 0 })[k]);
/** The side of the square each tuft has, on Elli's ground, in metres. */
const TUFT_CELL = 0.38;

/** How many tufts stand to a metre of a road: between its ruts, and along each of its edges. Those between them thin out where it is worn. */
const BY_ROADS = { between: 13, edge: 7 };

/** A place by a road: `side` from its middle, below 0 on its left, as `Way` has it. */
interface ByRoad {
  x: number;
  z: number;
  side: number;
  half: number;
  ruts: boolean;
}

/** Places along the land's roads, `count` to a metre of each, as far to the side as `side` says. */
function* alongRoads(land: Land, random: () => number, count: number, side: (half: number, ruts: boolean) => number): Generator<ByRoad> {
  for (const r of land.def.roads ?? []) {
    const [half, ruts] = [r.width / 2, r.ruts ?? r.width >= 1.8];
    const points = smoothLine(r.line);
    let due = 0;
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      for (due += long * count; due >= 1; due--) {
        const [t, off] = [random(), side(half, ruts)];
        yield { x: a.x + (b.x - a.x) * t - ((b.z - a.z) / (long || 1)) * off, z: a.z + (b.z - a.z) * t + ((b.x - a.x) / (long || 1)) * off, side: off, half, ruts };
      }
    }
  }
}

/** The few small stones along a road's edges and here and there between its ruts, where wheels have thrown them, half sunk. */
export function roadStonesOf(land: Land): Plant[] {
  const random = mulberry32(land.seed * 911 + 13);
  const out: Plant[] = [];
  const by = (half: number, ruts: boolean) => (ruts && random() < 0.2 ? 0.7 * (random() - 0.5) * half : (random() < 0.5 ? -1 : 1) * half * (0.78 + 0.5 * random()));
  for (const { x, z, half } of alongRoads(land, random, 1.1, by)) {
    const [size, yaw, tone, lx, lz] = [0.035 + 0.075 * random() ** 2.2, random() * 6.28, random() * 2 - 1, random() - 0.5, random() - 0.5];
    // Further off they are too small to see. By a footpath there are fewer.
    if (land.loose(x, z) > 9 || random() > half * 1.4 || roll(x / 1.7 + 3, z / 1.7) < 0.45) continue;
    if (land.gap(x, z) || land.water(x, z) !== null || land.def.gaps?.some((g) => outside(g, x, z) < 0.2)) continue;
    // Under snow they don't show.
    if (land.kinds(x, z)[SNOW]! > 0.3) continue;
    out.push({ id: "stone", x, y: land.height(x, z) - 0.3 * size, z, yaw, size: [size, size * 0.75, size * (0.8 + 0.4 * random())], lean: [lx * 0.5, lz * 0.5], tone, far: true });
  }
  return out;
}

/** The short grass of the land's meadows and along its roads, thinning out away from Elli's ground, and none of it so high that it hides her feet. */
export function tuftsOf(module: LevelModule, land: Land): Tufts {
  const by = land.def.grass ?? 1;
  const data: number[] = [];
  if (by <= 0) return { data: new Float32Array(), count: 0 };
  const drawn = landShapes(module);
  const blocks = (module.shapes ?? []).filter((s) => !drawn.has(s.id) && !s.water && s.at[1] - s.size[1] / 2 < 0.3);
  const floors = [...(module.buildings ?? []).map((b) => b.area), ...(land.def.gaps ?? [])];
  const cell = TUFT_CELL / Math.sqrt(by);
  const random = mulberry32(land.seed * 131 + 71);
  const { play } = land;
  // Twice as thick close to a side view's camera, where each tuft is seen large.
  const close = module.locations.filter((l) => l.view === "side").map((l) => ({ x: l.area.x, z: l.lane ?? 0 }));
  const before = (x: number, z: number) => close.some((l) => x > l.x[0] - 9 && x < l.x[1] + 9 && z > l.z + 3 && z < l.z + 10.5);
  const [x0, x1, z0, z1] = [play.x[0] - 24, play.x[1] + 24, play.z[0] - 30, play.z[1] + 9];
  /** Stands one there, unless something else does or it would hide her feet. */
  const stand = (x: number, z: number, off: number, want: number, yaw: number, tone: number) => {
    if (land.gap(x, z) || land.water(x, z) !== null) return;
    if (floors.some((f) => outside(f, x, z) === 0)) return;
    if (blocks.some((s) => Math.abs(x - s.at[0]) < s.size[0] / 2 + 0.03 && Math.abs(z - s.at[2]) < s.size[2] / 2 + 0.03)) return;
    const y = land.height(x, z);
    const size = Math.min(off > 0 ? 1.5 : 0.8, (land.line(x, z) - y + 0.12) / 0.24, want);
    if (size >= 0.25) data.push(x, y - 0.01, z, size, yaw, tone);
  };
  for (let z = z0; z < z1; z += cell) {
    for (let n = 0, x = x0; x < x1; before(x, z) && n === 0 ? n++ : ((n = 0), (x += cell))) {
      const [a, b, c, d, e] = [random(), random(), random(), random(), random()];
      const [px, pz] = [x + a * cell, z + b * cell];
      const off = land.loose(px, pz);
      // Fewer and larger further off.
      const share = ease(27, 3, off);
      if (c > share) continue;
      // Not where none would stand on a meadow either, before it is asked what grows there.
      const thick = 0.45 + 0.9 * roll(px / 2.3, pz / 2.3);
      if (d > thick * (1 + 1e-5)) continue;
      const kinds = land.kinds(px, pz);
      if (kinds[SNOW]! > 0.95) continue;
      let grows = 0;
      for (let k = 0; k < kinds.length; k++) grows += kinds[k]! * GROWS[k]!;
      if (d > grows * thick) continue;
      const road = land.way(px, pz);
      stand(px, pz, off, (0.6 + 0.9 * e) * (1 + 0.5 * (1 - share)) * (road && Math.abs(road.side) < road.half ? 0.6 : 1), a * 40, b * 2 - 1);
    }
  }
  const dice = mulberry32(land.seed * 389 + 29);
  // Between a road's ruts: in clumps of every height, and none where it is worn away.
  for (const p of alongRoads(land, dice, BY_ROADS.between * by, (half) => (dice() + dice() - 1) * half * 0.42)) {
    const [a, b, c] = [dice(), dice(), dice()];
    const off = land.loose(p.x, p.z);
    if (!p.ruts || off > 14) continue;
    const grown = land.way(p.x, p.z)?.grown ?? 0;
    if (a > grown * (0.35 + 0.9 * roll(p.x / 0.55, p.z / 0.55))) continue;
    stand(p.x, p.z, off, (0.28 + 0.6 * grown * roll(p.x / 1.3 + 5, p.z / 1.3)) * (0.65 + 0.8 * b), c * 40, c * 2 - 1);
  }
  // And along its edges, coming in over them here and there.
  for (const p of alongRoads(land, dice, 2 * BY_ROADS.edge * by, (half) => (dice() < 0.5 ? -1 : 1) * (half + (dice() - 0.36) * Math.min(1, half) * 0.95))) {
    const [a, b, c] = [dice(), dice(), dice()];
    const off = land.loose(p.x, p.z);
    if (off > 14) continue;
    const way = land.way(p.x, p.z);
    const out = way ? Math.abs(way.side) - way.half : 0;
    if (a > ease(-0.4, 0.15, out + 0.5 * (roll(p.x / 1.5 + 21, p.z / 1.5) - 0.5)) * (0.15 + 1.1 * roll(p.x / 1.9, p.z / 1.9 + 13))) continue;
    // Stones, sand, mud and snow don't turn green because a road runs by.
    const kinds = land.kinds(p.x, p.z);
    if (b < kinds[LAND_KINDS.indexOf("stream-bed")]! + kinds[LAND_KINDS.indexOf("mud")]! + kinds[LAND_KINDS.indexOf("cinders")]! + kinds[SNOW]! * 1.1) continue;
    stand(p.x, p.z, off, (0.45 + 0.75 * b) * (out < 0 ? 0.75 : 1), c * 40, c * 2 - 1);
  }
  return { data: new Float32Array(data), count: data.length / TUFT };
}

/** What stands dark and close before a side view's camera. */
export interface Fringe {
  id: "tall-grass" | "spruce" | "bush" | "stone";
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
}
/** What grows there: grass the most, and young spruces, bushes and stones among it. */
const FRINGE = ["tall-grass", "tall-grass", "tall-grass", "tall-grass", "spruce", "bush", "bush", "stone"] as const;

/** The dark fringe of side view `location`, all of it under the camera's line to Elli's feet, or null where its look asks for none. */
export function fringeOf(module: LevelModule, land: Land, location: string): Fringe[] | null {
  const l = module.locations.find((o) => o.id === location);
  if (!l || l.view !== "side" || !land.def.places?.[location]?.foreground) return null;
  const lane = l.lane ?? 0;
  const random = mulberry32(land.seed * 53 + module.locations.indexOf(l) * 17 + 5);
  const out: Fringe[] = [];
  /** The bottom of the picture at `z`, with Elli before it at `x`. */
  const foot = (x: number, z: number) => {
    const { position: eye, target, fov } = shotPose(shotAt(module, location, { x, z: lane }), { x, y: land.height(x, lane) + body.center, z: lane });
    const down = Math.atan2(eye.y - target.y, eye.z - target.z) + (fov * Math.PI) / 360;
    return eye.y - (eye.z - z) * Math.tan(down);
  };
  const far = 11.5 * (l.distance ?? 1);
  const [from, to] = l.area.x;
  for (let x = from - 9; x < to + 9; x += 0.3 + random() * 1.2) {
    const z = lane + far * (0.42 + 0.42 * random());
    const y = land.height(x, z);
    const id = FRINGE[Math.floor(random() * FRINGE.length)]!;
    const [yaw, share] = [random() * 6.28, 0.6 + 0.4 * random()];
    const p = PLANTS[id];
    // Its shoulder is under the lines beside it too.
    let room = Infinity;
    for (const d of [-1.2, -0.6, 0, 0.6, 1.2]) room = Math.min(room, land.line(x + d, z) - y);
    if (room > 500) room = 0.9;
    // All but grass has its foot below the picture: further in, something so dark looks like a hole in the ground.
    if (id !== "tall-grass" && y > foot(x, z) - 0.05) continue;
    const size = Math.min(id === "stone" ? 0.75 : id === "bush" ? 1.1 : 1.5, (room * 0.9) / p.tall) * share;
    if (size * p.tall < 0.18 || land.water(x, z) !== null) continue;
    out.push({ id, x, y: y - (id === "stone" ? 0.14 : 0.05), z, yaw, size });
  }
  return out;
}
