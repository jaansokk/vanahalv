// Hell, as the tales here have it: a farm where something is wrong. Three log buildings stand round
// a small yard, burnt black and still in use, and all of them lean in over a black spring. They have
// no windows. What light there is comes out between the logs. And the room inside, cut away.

import { Euler, IcosahedronGeometry, Quaternion, Vector3, type BufferAttribute, type BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeThing, PartPose, Reference } from "../contract";
import { ball, cut, hewn, merged, mirrored, own, put, rod, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import { beam, between, courses, frame, logWall, moved, pitched, plankDoor, roofPoles, thatchRidge, thatchSlope, toned, type Hole } from "../logs";

const rolls = (x: number, y: number, z: number) => (smooth(x + 50, y + 50, z + 50) - 0.5) * 2;
const ease = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const EVM = "Estonian Open Air Museum";
const ERM = "Eesti Rahva Muuseum";
const muis = (id: number) => `https://www.muis.ee/museaalview/${id}`;
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

const CATTLE_YARD: Reference = { title: "Vanatalo talu karjaõu (\"tahr\"), EVM N 264:18", maker: "Vahur Lindunen", year: "1979", collection: EVM, url: muis(2918968), licence: "none stated", took: "Low log buildings of round logs with crossed corners, standing round a small yard with their doors to it" };
const ROOF: Reference = { title: "Kolhoosnik Veemaa katuse detailvaade, Serga k, Setumaa, ERM Fk 1214:106", maker: "Uudu Rips", year: "1952", collection: ERM, url: muis(712660), licence: "CC BY 4.0", took: "How a straw roof wears: straw in layers over poles, ragged at the edge, with crossed poles over the ridge" };
const BURNT_HOUSE: Reference = { title: "Burnt-out log cabin, Hin Cheslea, New Forest", maker: "Jim Champion", year: "2007", collection: "Wikimedia Commons", url: commons("Burnt-out_log_cabin,_Hin_Cheslea,_New_Forest_-_geograph.org.uk_-_375100.jpg"), licence: "CC BY-SA 2.0", took: "Log walls that still stand when the fire has gone through them, black all over" };
const BURNT_LOG: Reference = { title: "Pinus radiata, fire burnt log, Polipoli, Maui", maker: "Forest and Kim Starr", year: "2007", collection: "Wikimedia Commons", url: commons("Starr-070908-9312-Pinus_radiata-fire_burnt_log-Polipoli-Maui_(24892988385).jpg"), licence: "CC BY 3.0 US", took: "Charred wood: brown black with a grey sheen, cracked across the grain into blocks" };

// ---- What leans, and what is burnt.

/** Moves every point of a piece to where `to` says, and turns its faces with it. */
function warped(g: BufferGeometry, to: (x: number, y: number, z: number) => V3): BufferGeometry {
  const [at, normal] = [g.getAttribute("position") as BufferAttribute, g.getAttribute("normal") as BufferAttribute];
  const h = 1e-3;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const p = to(x, y, z);
    const step = (q: V3): V3 => [(q[0] - p[0]) / h, (q[1] - p[1]) / h, (q[2] - p[2]) / h];
    const [a, b, c] = [step(to(x + h, y, z)), step(to(x, y + h, z)), step(to(x, y, z + h))];
    const cross = (u: V3, v: V3): V3 => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const [bc, ca, ab] = [cross(b, c), cross(c, a), cross(a, b)];
    const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const n = [0, 1, 2].map((k) => nx * bc[k]! + ny * ca[k]! + nz * ab[k]!) as [number, number, number];
    const long = Math.hypot(...n) || 1;
    at.setXYZ(i, ...p);
    normal.setXYZ(i, n[0] / long, n[1] / long, n[2] / long);
  }
  return g;
}

/** Gives logs their burnt ends. */
const burnt = (drawn: readonly Drawn[]): Drawn[] => drawn.map((d) => (d.surface === "logEnd" ? { ...d, surface: "logBurntEnd" } : d.surface === "logOld" || d.surface === "plankOld" || d.surface === "woodDark" ? { ...d, surface: "logBurnt" } : d));

/**
 * A chink along x, facing +z, its middle at the origin: a ragged slit that closes here and there, and
 * the wood it reddens round it. It lies back in the groove between two logs, which cover its edges.
 */
function chink(long: number, high: number, seed: number, part?: string): Drawn[] {
  const cells = Math.max(8, Math.round(long / 0.05));
  const slit = (glows: boolean) => sheet(cells, 1, (u, v) => {
    const x = (u - 0.5) * long * (glows ? 1 : 1.12);
    const ends = Math.min(1, (0.5 - Math.abs(u - 0.5)) * long * 5);
    const open = glows ? Math.max(0.04, 1.5 * smooth(x * 4.5 + seed, seed, 1) - 0.32) * (0.75 + 0.5 * smooth(x * 21, seed, 2)) : 1.75;
    return [x, (v === 0 ? 1 : -1) * (high / 2) * open * Math.max(0.05, ends) + 0.01 * rolls(x * 3, seed, 5), glows ? 0.004 : 0];
  });
  const more = part ? { part } : {};
  return [{ surface: "chinkEdge", geometry: slit(false), ...more }, { surface: "chinkGlow", geometry: slit(true), ...more }];
}

/** A stone the fire has split: lumpy, with flat faces where pieces have come off. */
function splitStone(r: number, scale: V3, seed: number): BufferGeometry {
  const ico = new IcosahedronGeometry(1, 2);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  const at = g.getAttribute("position") as BufferAttribute;
  const faces = Array.from({ length: 6 }, (_, i) => {
    const [a, y] = [hash3(seed, i, 41) * 6.283, hash3(seed, i, 42) * 1.7 - 0.7];
    const flat = Math.sqrt(Math.max(0.05, 1 - Math.min(1, y * y)));
    return { n: new Vector3(Math.cos(a) * flat, y, Math.sin(a) * flat).normalize(), d: 0.62 + 0.26 * hash3(seed, i, 43) };
  });
  const p = new Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    p.multiplyScalar(1 + 0.16 * rolls(p.x * 1.4 + seed, p.y * 1.4, p.z * 1.4));
    for (const f of faces) p.addScaledVector(f.n, -Math.max(0, p.dot(f.n) - f.d));
    at.setXYZ(i, p.x * r * scale[0], p.y * r * scale[1], p.z * r * scale[2]);
  }
  return own(g);
}

/** Half the thickness of a wall. */
const THICK = 0.14;

interface House {
  /** Between the middles of its corners: along the ridge, and across it. */
  wide: number;
  deep: number;
  /** The top of its walls, and how steep its roof is. */
  top: number;
  pitch: number;
  /** How far the roof reaches past the walls at the eaves and at the gables. */
  eaves: number;
  gables: number;
  /** The one door: in its front, or in its right gable, where its middle is, and how wide and high it is. */
  door: { side: "front" | "right"; at: number; wide: number; high: number; leaves: 1 | 2; part?: string };
  /** Where light comes out: which wall, which joint between its logs from the ground, where its middle is and how long it is. */
  chinks: readonly ["front" | "right" | "gable", number, number, number][];
  /** A place where the roof has burnt through: along the ridge, down the slope, and how large. */
  hole?: V3;
  /** How it leans towards +z: at its foot, as a slope, and how much more it bends over from a metre up. */
  lean: V2;
  seed: number;
}

/** A point of a leaning house. Its front goes over further the higher it is, and its ridge has sunk in the middle. */
const leaning = (h: House) => (x: number, y: number, z: number): V3 => [
  x + 0.018 * y * Math.sin(h.seed),
  y - (0.24 * Math.max(0, 1 - ((2 * x) / h.wide) ** 2) + 0.13 * z) * ease(h.top - 0.7, h.top + 1.6, y),
  z + h.lean[0] * Math.max(0, y) + h.lean[1] * Math.max(0, y - 1) ** 2,
];

/** A slope of thatch that fire has eaten into from the eaves, and through in one place. It is built flat, as `thatchSlope` is. */
function burntSlope(long: number, down: number, seed: number, hole?: V3): Drawn[] {
  const thick = 0.3;
  const out: Drawn[] = [];
  const eaten = (x: number) => 1.1 * Math.max(0, smooth(x * 1.7 + seed * 3.1, seed, 4) - 0.45) + 0.42 * Math.max(0, smooth(x * 4.3 + seed, 2, 4) - 0.3);
  // Deeper in some places than in others round its edge.
  const inside = (x: number, y: number, k = 1) => {
    if (!hole) return false;
    const [dx, dy] = [x - hole[0], y + hole[1]];
    const a = Math.atan2(dy, dx);
    return Math.hypot(dx, dy * 1.25) < hole[2] * k * edge(a);
  };
  const edge = (a: number) => 1 + 0.28 * rolls(Math.cos(a) * 1.6 + seed, 3, Math.sin(a) * 1.6) + 0.1 * rolls(Math.cos(a) * 5, seed, Math.sin(a) * 5);
  for (const d of thatchSlope({ long, down, seed, thick, surface: "thatchBurnt" })) {
    const g = d.geometry;
    const at = g.getAttribute("position") as BufferAttribute;
    toned(g, (x, y) => {
      const near = hole ? Math.hypot(x - hole[0], (y + hole[1]) * 1.25) / hole[2] : 9;
      // Black where the fire was, and grey with ash up by the ridge.
      const licked = 1.2 + 1.5 * smooth(x * 1.5 + seed, 7, seed) + 0.3 * smooth(x * 7, 7, seed);
      return (1.3 - 0.82 * ease(-down + licked, -down + 0.15, y)) * (1 - 0.5 * ease(1.9, 1.05, near)) * (0.92 + 0.12 * rolls(x * 0.9, seed, y * 0.7));
    });
    for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + eaten(at.getX(i)) * ease(-down + 0.95, -down, at.getY(i)));
    // Its under side goes too, since that is one flat piece, which can't bend with the house.
    const keep: number[] = [];
    for (let i = 0; i < at.count; i += 3) if (![0, 1, 2].every((k) => at.getZ(i + k) === 0) && ![0, 1, 2].every((k) => inside(at.getX(i + k), at.getY(i + k)))) keep.push(i, i + 1, i + 2);
    const index = g.clone();
    index.setIndex(keep);
    out.push({ ...d, geometry: own(index.toNonIndexed()) });
  }
  const under = sheet(Math.round(long / 0.3), Math.round(down / 0.3), (u, v) => [(u - 0.5) * long, -down * v + (eaten((u - 0.5) * long) + 0.1) * ease(0.6, 1, v), 0], { flip: true });
  if (hole) {
    const at = under.getAttribute("position");
    const keep: number[] = [];
    for (let i = 0; i < at.count; i += 3) if (![0, 1, 2].some((k) => inside(at.getX(i + k), at.getY(i + k), 0.95))) keep.push(i, i + 1, i + 2);
    under.setIndex(keep);
  }
  out.push({ surface: "thatchBurnt", geometry: toned(own(under.index ? under.toNonIndexed() : under), 0.5) });
  if (hole) {
    // The cut edge of the straw all round it, and the red dark under the roof.
    out.push({ surface: "thatchBurnt", geometry: toned(sheet(40, 3, (u, v) => {
      const a = u * 2 * Math.PI;
      const r = hole[2] * edge(Math.atan2(Math.sin(a), Math.cos(a))) * (1.03 - 0.12 * v);
      return [hole[0] + Math.cos(a) * r, -hole[1] + (Math.sin(a) * r) / 1.25, (thick + 0.0) * (1 - v) - 0.03];
    }, { flip: false }), 0.5) });
    // Straw that hangs in over it, burnt to points, and where it still smoulders.
    const fringe: BufferGeometry[] = [];
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * 2 * Math.PI;
      const r = hole[2] * edge(Math.atan2(Math.sin(a), Math.cos(a))) * 1.08;
      const [px, py] = [hole[0] + Math.cos(a) * r, -hole[1] + (Math.sin(a) * r) / 1.25];
      const [reach, half] = [0.12 + 0.3 * hash3(seed, i, 31) ** 1.6, 0.035 + 0.025 * hash3(seed, i, 32)];
      const z = thick - 0.05 - 0.1 * hash3(seed, i, 33);
      fringe.push(sheet(1, 2, (u, v) => {
        const s = (2 * u - 1) * half * (1 - 0.9 * v);
        return [px - Math.cos(a) * reach * v - Math.sin(a) * s, py - Math.sin(a) * reach * v + Math.cos(a) * s, z - 0.09 * v * v];
      }, { flip: true, thick: 0.02, way: [0, 0, -1] }));
    }
    out.push({ surface: "thatchBurnt", geometry: toned(merged(fringe), 0.5) });
    for (let i = 0; i < 5; i++) {
      const a = 3.5 + i * 0.75 + 0.3 * hash3(seed, i, 34);
      const r = hole[2] * edge(Math.atan2(Math.sin(a), Math.cos(a))) * 0.93;
      out.push(...moved(chink(0.3 + 0.2 * hash3(seed, i, 35), 0.05, seed + i), [hole[0] + Math.cos(a) * r, -hole[1] + (Math.sin(a) * r) / 1.25, thick * 0.55], [0, 0, a + Math.PI / 2]));
    }
    out.push({ surface: "dark", geometry: put(hewn(hole[2] * 3.4, hole[2] * 3.2, 0.02, 0.002, 0), [hole[0], -hole[1], -0.95]) });
  }
  return out;
}

/** One of the farm's buildings, upright: its front facing +z, its ridge along x. */
function upright(h: House): Drawn[] {
  const { wide, deep, top, pitch, door, seed } = h;
  const [X, Z] = [wide / 2, deep / 2];
  const out: Drawn[] = [];
  const lines = courses(0.05, top, 0.27, seed);
  const cross = between(lines);
  const past: V2 = [0.3, 0.3];
  const hole: Hole = { from: door.at - door.wide / 2 - 0.07, to: door.at + door.wide / 2 + 0.07, low: 0, high: door.high };
  const wall = { deep: THICK, past, surface: "logBurnt", sides: 8, foot: 0 } as const;
  const shown = { ...wall, char: 0.38 };
  const hidden = { ...wall, sides: 6, tone: 0.8 };
  out.push(...logWall({ ...shown, runs: "x", at: Z, from: -X, to: X, lines, holes: door.side === "front" ? [hole] : [], seed: seed + 1 }));
  out.push(...logWall({ ...hidden, runs: "x", at: -Z, from: -X, to: X, lines, seed: seed + 2 }));
  // A right wall's holes run along z, where the house's right is towards -z.
  out.push(...logWall({ ...shown, runs: "z", at: X, from: -Z, to: Z, lines: cross, holes: door.side === "right" ? [hole] : [], seed: seed + 3 }));
  out.push(...logWall({ ...hidden, runs: "z", at: -X, from: -Z, to: Z, lines: cross, seed: seed + 4 }));

  // The roof: thatch on poles, and gables of logs up into it.
  const ridge = top + 0.16 + (Z + 0.08) * Math.tan(pitch);
  const reach = (y: number) => Math.max(0.12, (ridge - 0.2 - y) / Math.tan(pitch));
  for (const side of [1, -1]) {
    out.push(...logWall({ ...(side > 0 ? shown : hidden), runs: "z", at: side * X, from: -Z, to: Z, past: [0, 0], lines: courses(top, ridge - 0.4, 0.27, seed + 5), ends: (y) => [-reach(y), reach(y)], seed: seed + 6 }));
  }
  const long = wide + 2 * h.gables;
  const down = (Z + h.eaves) / Math.cos(pitch);
  for (const back of [false, true]) {
    out.push(...pitched([...roofPoles({ long: long - 0.1, down: down - 0.02, seed: seed + 7, each: 0.55, rafter: 1.4, r: 0.05 }), ...burntSlope(long, down, seed + (back ? 9 : 8), back ? undefined : h.hole)], pitch, ridge, back));
  }
  out.push(...moved(thatchRidge({ long: long + 0.04, pitch, seed: seed + 10, surface: "thatchBurnt", tone: 1.28 }), [0, ridge + 0.3 / Math.cos(pitch) - 0.12, 0]));

  // Straw packed in under the ridge, between the two slopes.
  out.push({ surface: "thatchBurnt", geometry: toned(rod([-long / 2 + 0.03, ridge + 0.14, 0], [long / 2 - 0.03, ridge + 0.14, 0], 0.19, 0.19, 8), 0.6) });

  // The door, black, with the fire behind it showing at its edges and between its boards.
  const [dw, dh] = [door.wide, door.high];
  const way: Drawn[] = frame({ wide: dw, high: dh, deep: 0.36, plank: 0.16, lintel: 0.22, seed: seed + 11 });
  const gap = 0.016;
  const each = (dw - gap * (door.leaves + 1)) / door.leaves;
  for (let i = 0; i < door.leaves; i++) {
    const leaf = [
      ...plankDoor({ wide: each, high: dh - 0.06, thick: 0.05, board: 0.21, tone: 0.72, brace: door.leaves > 1, seed: seed + 12 + i }),
      ...moved(chink(dh * 0.5, 0.028, seed + 14 + i), [each * 0.44, dh * 0.62, 0.031], [0, 0, Math.PI / 2]),
      ...moved(chink(dh * 0.32, 0.022, seed + 16 + i), [each * 0.74, dh * 0.33, 0.031], [0, 0, Math.PI / 2]),
    ];
    way.push(...moved(leaf, [-dw / 2 + gap + i * (each + gap), 0.035, 0.03], [0, 0, (i ? -1 : 1) * 0.011], door.part));
  }
  const light = door.part ? "door-light" : undefined;
  way.push({ surface: "dark", geometry: put(hewn(dw + 0.04, dh, 0.01, 0.002, 0), [0, dh / 2, -0.07]), ...(light ? { part: light } : {}) });
  way.push(...moved(chink(dw * 0.98, 0.1, seed + 15), [0, 0.03, -0.03], [0, 0, 0], light), ...moved(chink(dh * 0.62, 0.08, seed + 17), [dw / 2 - 0.02, dh * 0.6, -0.03], [0, 0, Math.PI / 2], light));
  way.push(...moved(chink(dw * 0.6, 0.08, seed + 18), [dw * 0.12, dh - 0.02, -0.03], [0, 0, 0], light));
  out.push(...(door.side === "front" ? moved(way, [door.at, 0, Z]) : moved(way, [X, 0, door.at], [0, Math.PI / 2, 0])));

  // Chinks, each in the groove between two logs.
  h.chinks.forEach(([where, joint, at, size], i) => {
    const slit = chink(size, 0.055 + 0.02 * hash3(seed, i, 1), seed + 20 + i);
    const out_ = THICK * 0.8;
    if (where === "front") out.push(...moved(slit, [at, lines[joint]!, Z + out_]));
    else {
      const rows = where === "right" ? cross : courses(top, ridge - 0.4, 0.27, seed + 5);
      out.push(...moved(slit, [X + out_, rows[joint]!, at], [0, Math.PI / 2, 0]));
    }
  });

  // Field stones under its corners, black on the side of the fire.
  const stones = [[-X, Z], [X, Z], [X, -Z], [-X, -Z], [X * 0.2, Z], [X, 0]].map(([x, z], i) => put(ball(0.24 + 0.05 * hash3(seed, i, 2), [1.25, 0.6, 1.05], 0.16, 2), [x! * 1.02, 0.01, z! * 1.03], [0, i * 2, 0]));
  out.push({ surface: "fieldstoneDark", geometry: toned(merged(stones), 0.8) });
  return burnt(out);
}

/** The same as it stands: leaned, turned towards the yard and moved to its place. */
function standing(h: House, at: V3, turn: number): Drawn[] {
  const lean = leaning(h);
  return moved(upright(h).map((d) => ({ ...d, geometry: warped(d.geometry, lean) })), at, [0, turn, 0]);
}

// ---- The yard.

/** Half the ground it brings. */
const [LONG, DEEP] = [8, 6];
/** The spring: its middle, half its width and depth, and how high its water stands. */
const SPRING = { x: 0.35, z: 1.35, a: 1.45, b: 1.15, water: -0.13 };

/** The house at the back, whose door opens. */
const HOUSE: House = {
  wide: 5.2, deep: 3.4, top: 2.45, pitch: 0.88, eaves: 0.5, gables: 0.4, lean: [0.1, 0.055], seed: 31,
  door: { side: "front", at: -0.55, wide: 1.06, high: 2.02, leaves: 1, part: "door" },
  chinks: [["front", 3, -1.75, 0.8], ["front", 6, -1.95, 0.55], ["front", 2, 1.5, 0.9], ["front", 5, 0.95, 1.1], ["front", 7, 1.9, 0.6], ["right", 5, 0.3, 0.8], ["right", 7, -0.5, 0.6]],
  hole: [1.2, 1.55, 0.78],
};
const HOUSE_AT: V3 = [-0.3, 0, -3.6];
/** The barn on the left, with a wide door to the yard, and the granary on the right, with one in its gable. */
const BARN: House = {
  wide: 4.6, deep: 2.9, top: 2.15, pitch: 0.86, eaves: 0.45, gables: 0.4, lean: [0.12, 0.075], seed: 57,
  door: { side: "front", at: 0.45, wide: 1.7, high: 1.78, leaves: 2 },
  chinks: [["front", 2, -1.45, 0.8], ["front", 5, -1.3, 0.95], ["front", 4, 1.8, 0.45], ["right", 3, -0.35, 0.8], ["right", 6, 0.4, 0.7], ["gable", 2, 0.1, 0.7]],
  hole: [-1.15, 1.2, 0.62],
};
const BARN_AT: V3 = [-5.98, 0, 0.35];
const GRANARY: House = {
  wide: 3.3, deep: 2.5, top: 1.95, pitch: 0.84, eaves: 0.4, gables: 0.4, lean: [0.12, 0.08], seed: 83,
  door: { side: "right", at: 0.1, wide: 0.86, high: 1.62, leaves: 1 },
  chinks: [["right", 5, -0.85, 0.4], ["gable", 1, 0.15, 0.8], ["gable", 3, -0.1, 0.45], ["front", 4, 0.3, 0.9], ["right", 3, 0.87, 0.36]],
};
const GRANARY_AT: V3 = [6.0, 0, -2.35];

/** How far a point is from the spring's middle, 1 at its edge. */
const spring = (x: number, z: number) => {
  const [dx, dz] = [(x - SPRING.x) / SPRING.a, (z - SPRING.z) / SPRING.b];
  const r = Math.hypot(dx, dz);
  return r / (1 + 0.07 * rolls((dx / (r || 1)) * 1.7, 5, (dz / (r || 1)) * 1.7));
};
/** How far a point is from the nearest building. */
const wallsAway = (x: number, z: number) =>
  Math.min(...([[HOUSE_AT, HOUSE.wide, HOUSE.deep], [BARN_AT, BARN.deep, BARN.wide], [GRANARY_AT, GRANARY.deep, GRANARY.wide]] as const).map(([at, w, d]) => Math.max(Math.abs(x - at[0]) - w / 2, Math.abs(z - at[2]) - d / 2)));

/** The ground's height: it sinks a little towards the spring, and goes down into it. */
function height(x: number, z: number): number {
  const s = spring(x, z);
  const rim = ease(1, 0.94, Math.max(Math.abs(x) / LONG, Math.abs(z) / DEEP));
  return (0.02 * rolls(x * 1.1, 2, z * 1.1) + 0.01 * rolls(x * 3.4, 2, z * 3.4) - 0.05 * ease(2.6, 1.1, s)) * rim - 0.75 * ease(1.12, 0.4, s);
}

function ground(): Drawn[] {
  const random = mulberry32(666);
  const out: Drawn[] = [];
  const line = (n: number, half: number) => (u: number): V2 => {
    // A last row folded down at the rim.
    const k = Math.round(u * (n + 2)) - 1;
    return k < 0 ? [-half - 0.02, -0.05] : k > n ? [half + 0.02, -0.05] : [-half + (2 * half * k) / n, 0];
  };
  const [nx, nz] = [72, 54];
  const [ex, ez] = [line(nx, LONG), line(nz, DEEP)];
  out.push({ surface: "ashTrodden", geometry: toned(sheet(nx + 2, nz + 2, (u, v) => {
    const [[x, a], [z, b]] = [ex(u), ez(v)];
    return [x, a || b ? -0.05 : height(x, z), z];
  }), (x, _y, z) => {
    // Pale ash, trodden thin on the ways to the doors, and burnt black in tongues round the spring and along the walls.
    const a = Math.atan2(z - SPRING.z, x - SPRING.x);
    const tongue = 1.55 + 0.75 * rolls(Math.cos(a) * 3, 9, Math.sin(a) * 3) + 0.35 * rolls(Math.cos(a) * 9, 9, Math.sin(a) * 9);
    const black = ease(tongue + 0.55, tongue - 0.25, spring(x, z));
    const walls = ease(0.75, 0.1, wallsAway(x, z) + 0.25 * rolls(x * 2, 3, z * 2));
    return (1.06 - 0.62 * black) * (1 - 0.4 * walls) * (1 + 0.09 * rolls(x * 0.9, 4, z * 0.9));
  }) });

  // The burnt stones round the water, close together, some fallen in a little.
  const stones: BufferGeometry[] = [];
  for (let a = 0.1; a < 2 * Math.PI - 0.1; ) {
    // Big ones and small ones, laid flat or on edge, and gaps where one has gone in.
    const r = 0.14 + 0.2 * random() ** 1.4;
    a += (r * 1.02) / 1.42;
    const k = 1.12 + 0.12 * (random() - 0.5) + 0.1 * (r - 0.2);
    const g = put(splitStone(r * 1.12, [1.2 + 0.35 * random(), 0.6 + 0.4 * random(), 0.9 + 0.25 * random()], stones.length), [SPRING.x + Math.cos(a) * SPRING.a * k, r * 0.22 - 0.04, SPRING.z + Math.sin(a) * SPRING.b * k], [0.3 * (random() - 0.5), -a + Math.PI / 2 + 0.7 * (random() - 0.5), 0.3 * (random() - 0.5)]);
    // Grey with ash on top, and black down where the water is.
    stones.push(toned(g, (_x, h) => (0.3 + 0.8 * ease(-0.04, 0.26, h + 0.09 * rolls(_x * 4, h * 4, stones.length))) * (0.8 + 0.4 * hash3(stones.length, 3, 9))));
    a += (r * 1.02) / 1.42 + (random() < 0.16 ? 0.12 : 0);
  }
  out.push({ surface: "stoneBurnt", geometry: merged(stones) });

  // Cinders, most of them along the walls.
  const cinders: BufferGeometry[] = [];
  while (cinders.length < 110) {
    const [px, pz] = [(2 * random() - 1) * 7.7, (2 * random() - 1) * 5.7];
    if (spring(px, pz) < 1.5 || random() < 0.72 * ease(0.2, 1.2, wallsAway(px, pz)) || wallsAway(px, pz) < 0.1) continue;
    const r = 0.025 + 0.05 * random() ** 2;
    cinders.push(put(ball(r, [1.5, 0.8, 1], 0.3, 0), [px, r * 0.35, pz], [0, 6 * random(), 0.3 * random()]));
  }
  out.push({ surface: "coal", geometry: merged(cinders) });
  return out;
}

/** The spring's water: still, and as it stirs, when a dome of it comes up through the middle and rings run out from that, their crests catching what light there is. */
function water(): Drawn[] {
  const round = (rows: number, up: (c: number, s: number, k: number) => number) => sheet(56, rows, (u, v) => {
    const a = u * 2 * Math.PI;
    const k = Math.max(0.002, v) * 1.12;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [SPRING.x + c * k * SPRING.a, up(c, s, k), SPRING.z + s * k * SPRING.b];
  }, { flip: true });
  const crest = (k: number) => Math.sin((k - 0.55) * 2 * Math.PI * 5.4) * ease(0.44, 0.62, k);
  const risen = (c: number, s: number, k: number) => 0.58 * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, k / 0.66))) ** 0.72 * (1 + 0.16 * rolls(c * k * 3.4, 6, s * k * 3.4)) + 0.08 * crest(k) * ease(1.12, 0.75, k);
  const swell = round(32, risen);
  toned(swell, (x, y, z) => 1 + 5 * Math.max(0, crest(Math.hypot((x - SPRING.x) / SPRING.a, (z - SPRING.z) / SPRING.b))) ** 3 + 4.5 * ease(0.28, 0.6, y));
  // Ash that floated on it, gathered in torn bands on the crests.
  const scum = [0.596, 0.781, 0.966].flatMap((at, i) => [0, 1, 2].map((part) => sheet(22, 1, (u, v) => {
    const a = ((part + 0.06 + 0.8 * u) / 3) * 2 * Math.PI + i * 1.1;
    const half = 0.036 * Math.min(1, 6 * Math.min(u, 1 - u)) * (0.5 + 1.2 * smooth(a * 4, i, part)) + 0.001;
    const k = at + 0.008 * rolls(a * 3, i, 4) + (v - 0.5) * 2 * half;
    return [SPRING.x + Math.cos(a) * k * SPRING.a, risen(Math.cos(a), Math.sin(a), k) + 0.02, SPRING.z + Math.sin(a) * k * SPRING.b];
  }, { flip: true })));
  return [
    { surface: "ashTrodden", part: "swell", geometry: merged(scum) },
    { surface: "waterBlack", geometry: put(round(6, () => 0), [0, SPRING.water, 0]) },
    { surface: "waterBlack", part: "swell", geometry: swell },
  ];
}

/** What makes it a farm: a pole fence that leaves the front open, two gateposts, split wood stacked by the barn, a chopping block. */
function farm(): Drawn[] {
  const out: Drawn[] = [];
  const poles: BufferGeometry[] = [];
  const random = mulberry32(41);
  for (const [from, to] of FENCES) {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(dx, dz);
    const n = Math.round(long / 1.15);
    for (let i = 0; i <= n; i++) {
      const [x, z] = [from[0] + (dx * i) / n, from[1] + (dz * i) / n];
      // Its posts lean in too.
      const [ox, oz] = [-0.09 * Math.sign(x) * random(), -0.13 * random()];
      poles.push(rod([x, -0.02, z], [x + ox, 0.82 + 0.25 * random(), z + oz], 0.06, 0.04, 7, 0.01));
    }
    for (const y of [0.32, 0.66]) {
      const [a, b] = [y + 0.1 * (random() - 0.5), y + 0.16 * (random() - 0.5)];
      poles.push(rod([from[0] - (dx / long) * 0.2, a, from[1] - (dz / long) * 0.2 + 0.03], [to[0] + (dx / long) * 0.22, b, to[1] + (dz / long) * 0.22 + 0.03], 0.045, 0.034, 7, 0.012));
    }
  }
  out.push({ surface: "logBurnt", geometry: toned(merged(poles), 1.1) });
  for (const [i, [x, lean]] of ([[GATE[0], 0.13], [GATE[1], -0.12]] as const).entries()) out.push(...burnt(beam([x, -0.02, 5.45], [x + lean, 1.62 - 0.16 * i, 5.36], 0.13, { seed: 300 + i, taper: 0.12, char: 0.3, surface: "logBurnt" })));

  // Billets, split in quarters, their ends to the yard.
  const billets: BufferGeometry[] = [];
  for (let row = 0; row < 5; row++) for (let i = 0; i < 8 - (row > 3 ? 2 : 0); i++) {
    const g = hewn(0.5 + 0.06 * random(), 0.135, 0.15, 0.035, 0.01);
    billets.push(toned(put(g, [WOOD.x + 0.04 * (random() - 0.5), 0.07 + row * 0.13, WOOD.z + (i - 3.5) * 0.155 + (row % 2) * 0.05], [0.8 * random(), 0.06 * (random() - 0.5), 0]), 0.75 + 0.5 * random()));
  }
  out.push({ surface: "logBurnt", geometry: merged(billets) });
  out.push(...burnt(beam([BLOCK.x, -0.02, BLOCK.z], [BLOCK.x + 0.02, 0.46, BLOCK.z], 0.24, { seed: 320, sides: 14, char: 0.3, surface: "logBurnt" })));
  return out;
}
const FENCES: readonly [V2, V2][] = [[[-7.5, 5.45], [-2.9, 5.45]], [[2.9, 5.45], [7.5, 5.45]], [[7.5, 5.2], [7.5, 0.2]], [[-7.5, 5.2], [-7.5, 3.6]]];
const GATE: V2 = [-2.5, 2.5];
const WOOD = { x: -3.95, z: 2.35 };
const BLOCK = { x: -3.0, z: 3.7 };

/** Behind the open door: a floor of ash, black walls, and far back the mouth of the fire. */
function within(): Drawn[] {
  const [x, z] = [HOUSE.door.at, HOUSE.deep / 2 - THICK];
  const box = (w: number, h: number, d: number, at: V3) => put(hewn(w, h, d, 0.004, 0), at);
  const lean = leaning(HOUSE);
  // The oven's mouth, as wide and as high as this, dark red with a low bed of fire in it.
  const arch = (wide: number, high: number, by: number) => sheet(24, 1, (u, v) => {
    const a = Math.PI * (1 - u);
    return [x - 0.1 + Math.cos(a) * wide * v, 0.44 + Math.sin(a) * high * v * (1 + 0.5 * rolls(u * 9, by * 99, 2) * (high < 0.3 ? 1 : 0)), z - 1.62 + by];
  }, { flip: true });
  const out: Drawn[] = [
    { surface: "ashTrodden", geometry: toned(box(2.2, 0.05, 2.4, [x, -0.005, z - 1.2]), 0.45) },
    { surface: "redDark", geometry: merged([box(2.3, 2.4, 0.04, [x, 1.2, z - 2.3]), box(0.04, 2.4, 2.4, [x - 1.1, 1.2, z - 1.2]), box(0.04, 2.4, 2.4, [x + 1.1, 1.2, z - 1.2])]) },
    { surface: "soot", geometry: merged([box(2.3, 0.04, 2.4, [x, 2.4, z - 1.2]), put(hewn(1.7, 2.05, 0.7, 0.12, 0.02), [x - 0.1, 1.0, z - 2.0])]) },
    { surface: "chinkEdge", geometry: arch(0.5, 0.66, 0) },
    { surface: "chinkGlow", geometry: arch(0.43, 0.14, 0.006) },
  ];
  return moved(out.map((d) => ({ ...d, geometry: warped(d.geometry, lean) })), HOUSE_AT);
}

/** The house's door open: turned about its own hinge, which leans as the house does. */
function doorOpen(angle: number): PartPose {
  const lean = leaning(HOUSE);
  const at = (y: number) => new Vector3(...lean(HOUSE.door.at - HOUSE.door.wide / 2 + 0.03, y, HOUSE.deep / 2 + 0.03)).add(new Vector3(...HOUSE_AT));
  const [low, high] = [at(0), at(HOUSE.door.high)];
  const turn = new Euler().setFromQuaternion(new Quaternion().setFromAxisAngle(high.sub(low).normalize(), angle));
  return { about: [low.x, low.y, low.z], turn: [turn.x, turn.y, turn.z] };
}

function yardBody(): BodyBox[] {
  const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, ...states: string[]): BodyBox => ({
    at: [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2],
    size: [xb - xa, yb - ya, zb - za],
    ...(states.length ? { in: states } : {}),
  });
  const out: BodyBox[] = [];
  const { x, z, a, b } = SPRING;
  // The ground round the spring.
  out.push(box(-LONG, x - a, -0.9, 0, -DEEP, DEEP), box(x + a, LONG, -0.9, 0, -DEEP, DEEP), box(x - a, x + a, -0.9, 0, -DEEP, z - b), box(x - a, x + a, -0.9, 0, z + b, DEEP), box(x - a, x + a, -0.9, -0.7, z - b, z + b));
  // Nobody steps over its stones: it holds her off, higher than she jumps.
  out.push(box(x - a * 0.72, x + a * 0.72, -0.7, 1.3, z - b * 1.24, z + b * 1.24), box(x - a * 1.24, x + a * 1.24, -0.7, 1.3, z - b * 0.62, z + b * 0.62));
  // The house: its walls as far as they lean where she can touch them, solid behind the first steps within.
  const [hx, , hz] = HOUSE_AT;
  const [w, d] = [HOUSE.wide / 2 + THICK, HOUSE.deep / 2 + THICK];
  const [dl, dr] = [hx + HOUSE.door.at - HOUSE.door.wide / 2, hx + HOUSE.door.at + HOUSE.door.wide / 2];
  const front = hz + d + 0.08;
  const inner = hz + d - 1.45;
  out.push(box(hx - w, dl, 0, 3.6, hz - d, front), box(dr, hx + w, 0, 3.6, hz - d, front), box(dl, dr, 0, 3.6, hz - d, inner));
  out.push(box(dl, dr, 0, 2, front - 0.3, front, "shut", "stirring"));
  // The barn and the granary.
  const side = (h: House, at: V3, into: 1 | -1) => {
    const [deep, wide] = [h.deep / 2 + THICK, h.wide / 2 + THICK];
    return into > 0 ? box(at[0] - deep, at[0] + deep + 0.08, 0, 3.4, at[2] - wide, at[2] + wide) : box(at[0] - deep - 0.08, at[0] + deep, 0, 3.4, at[2] - wide, at[2] + wide);
  };
  out.push(side(BARN, BARN_AT, 1), side(GRANARY, GRANARY_AT, -1));
  for (const [from, to] of FENCES) out.push(box(Math.min(from[0], to[0]) - 0.08, Math.max(from[0], to[0]) + 0.08, 0, 0.95, Math.min(from[1], to[1]) - 0.1, Math.max(from[1], to[1]) + 0.1));
  for (const p of GATE) out.push(box(p - 0.15, p + 0.15, 0, 1.6, 5.3, 5.6));
  out.push(box(WOOD.x - 0.3, WOOD.x + 0.3, 0, 0.66, WOOD.z - 0.65, WOOD.z + 0.68), box(BLOCK.x - 0.22, BLOCK.x + 0.22, 0, 0.46, BLOCK.z - 0.22, BLOCK.z + 0.22));
  return out;
}

/** What will rise, pressed flat under the water. */
const STILL: PartPose = { at: [0, SPRING.water - 0.03, 0], scale: [1, 0.004, 1] };

// ---- The room inside.

/** Half the room, inside its walls, and how high they are. */
const ROOM = { x: 2.5, z: 2.25, top: 2.62 };
/** What is left of the walls that are cut away. */
const LOW = 0.3;
/** The way in, in the right wall, by its middle. */
const WAY = { z: 0.75, wide: 1.0, high: 2.0 };
/** The oven, against the back wall and the left one. */
const OVEN = { x: -1.42, z: -1.07, wide: 2.1, deep: 1.78, high: 2.12 };

/** The walls come in over the room, all four of them alike, so that its corners stay shut. */
const closing = (x: number, y: number, z: number): V3 => {
  const k = 1 - 0.028 * Math.max(0, y) - 0.02 * Math.max(0, y) ** 2;
  return [x * k, y, z * k];
};

/** A thick block of burnt clay with stepped shoulders, and a wide mouth full of fire. */
function hellOven(): Drawn[] {
  const { wide, deep, high: h } = OVEN;
  const w = wide / 2;
  const outline: V2[] = [[-w, 0], [w, 0], [w + 0.04, 0.7], [w - 0.02, 1.3], [w - 0.15, 1.36], [w - 0.18, 1.62], [w - 0.36, 1.68], [w - 0.4, 1.92], [w - 0.62, 1.97], [w - 0.68, h], [-w + 0.6, h - 0.03], [-w + 0.55, 1.94], [-w + 0.33, 1.9], [-w + 0.3, 1.66], [-w + 0.14, 1.6], [-w + 0.1, 1.34], [-w, 1.28], [-w - 0.02, 0.6]];
  // Its mouth is low and wide, and sags a little on one side.
  const arch = (a: number, foot: number, top: number): V2[] => [[-a, foot], ...Array.from({ length: 15 }, (_, i): V2 => {
    const t = Math.PI * (1 - i / 14);
    return [Math.cos(t) * a, foot + 0.2 + Math.sin(t) ** 0.8 * (top - foot - 0.2) * (1 - 0.07 * Math.cos(t))];
  }), [a, foot]];
  const front = deep / 2;
  // The front, drawn out from the edge of the mouth to its own edge, with soot where the flames come out.
  const mouth = arch(0.66, 0.46, 1.32);
  const rim = [...mouth, ...Array.from({ length: 10 }, (_, i): V2 => [0.66 - (1.32 * (i + 1)) / 10, 0.46])];
  const middle: V2 = [0, 0.86];
  const reach = (p: V2): V2 => {
    const [dx, dy] = [p[0] - middle[0], p[1] - middle[1]];
    let far = 0;
    outline.forEach((q, i) => {
      const r = outline[(i + 1) % outline.length]!;
      const [ex, ey] = [r[0] - q[0], r[1] - q[1]];
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9) return;
      const [qx, qy] = [q[0] - middle[0], q[1] - middle[1]];
      const [t, k] = [(qx * ey - qy * ex) / det, (qx * dy - qy * dx) / det];
      if (t > 0 && k >= -1e-6 && k <= 1 + 1e-6) far = Math.max(far, t);
    });
    return [middle[0] + dx * far, middle[1] + dy * far];
  };
  const steps = rim.flatMap((q, i): V2[] => {
    const r = rim[(i + 1) % rim.length]!;
    return [0, 1, 2, 3].map((k): V2 => [q[0] + ((r[0] - q[0]) * k) / 4, q[1] + ((r[1] - q[1]) * k) / 4]);
  });
  const face = sheet(steps.length, 9, (u, v) => {
    const q = steps[Math.round(u * steps.length) % steps.length]!;
    const far = reach(q);
    const [x, y] = [q[0] + (far[0] - q[0]) * (1 - v), q[1] + (far[1] - q[1]) * (1 - v)];
    return [x, y, front + 0.03 * ease(0, 0.25, 1 - v) * ease(1, 0.8, 1 - v) * (1 + 0.8 * rolls(x * 2.4, y * 2.4, 3))];
  });
  const sooted = (x: number, y: number) => 1 - 0.72 * ease(1.0, 0.35, Math.hypot(x * 0.95 + 0.08 * rolls(x * 4, y * 4, 2), (y - 1.1) * (y > 1.1 ? 0.72 : 1.25)));
  const block = cut(outline, deep - 0.01, [mouth]);
  toned(block, (_x, y) => 0.72 + 0.28 * ease(0, 0.8, y));
  toned(face, (x, y) => sooted(x, y) * (0.72 + 0.28 * ease(0, 0.8, y)));
  const out: Drawn[] = [{ surface: "clayBurnt", geometry: block }, { surface: "clayBurnt", geometry: face }];
  out.push({ surface: "soot", geometry: put(cut(arch(0.67, 0.45, 1.33).reverse(), deep - 0.05, [arch(0.6, 0.52, 1.25)]), [0, 0, 0.01]) });
  // The fire far back in it, the red it throws up, and the coals on its floor out to the lip.
  out.push({ surface: "redDark", geometry: put(hewn(1.36, 0.95, 0.04, 0.004, 0), [0, 0.88, -front + 0.5]) });
  out.push({ surface: "chinkEdge", geometry: put(sheet(24, 1, (u, v) => {
    const a = Math.PI * (1 - u);
    return [Math.cos(a) * 0.62 * v, 0.5 + Math.sin(a) * 0.56 * v * (1 + 0.24 * rolls(u * 7, 3, 1)), 0];
  }, { flip: true }), [0, 0, -front + 0.54]) });
  out.push({ surface: "chinkGlow", geometry: put(sheet(30, 1, (u, v) => [(u - 0.5) * 1.22, 0.5 + (1 - v) * (0.14 + 0.24 * smooth(u * 8, 2, 7)) * Math.min(1, 7 * Math.min(u, 1 - u)), 0]), [0, 0, -front + 0.58]) });
  const random = mulberry32(99);
  const coals: Partial<Record<"ember" | "emberCrust" | "emberLow" | "coal", BufferGeometry[]>> = {};
  for (let i = 0; i < 96; i++) {
    const z = -front + 0.62 + (deep - 0.68) * (i / 95);
    const r = 0.05 + 0.05 * random();
    const far = (z + front) / deep;
    const kind = random() < 0.25 * (1 - far) ? "ember" : random() < 1.02 - far ? "emberCrust" : random() < 0.6 ? "emberLow" : "coal";
    (coals[kind] ??= []).push(put(ball(r, [1.25, 0.85, 1], 0.3, 1), [(2 * random() - 1) * 0.54, 0.53 + r * 0.4 + 0.1 * (1 - far) * random(), z], [0, 6 * random(), random()]));
  }
  for (const [surface, parts] of Object.entries(coals)) out.push({ surface: surface as "ember", geometry: merged(parts) });
  out.push({ surface: "soot", geometry: put(hewn(1.2, 0.05, deep - 0.6, 0.01, 0.008), [0, 0.53, 0.25]) });
  // Where the clay has cracked, the fire shows.
  for (const [i, [x, y, long, turn]] of ([[0.8, 0.62, 0.62, 1.35], [0.3, 1.66, 0.7, 0.9], [0.62, 1.52, 0.3, -0.35]] as const).entries()) out.push(...moved(chink(long, 0.022, 420 + i), [x, y, front + 0.045], [0, 0, turn]));
  for (const [i, [z, y, long, turn]] of ([[0.3, 0.75, 0.6, 1.3], [-0.45, 1.05, 0.4, 2.1]] as const).entries()) out.push(...moved(chink(long, 0.03, 430 + i), [w + 0.05, y, z], [0, Math.PI / 2, turn]));
  // Flat stones before it, black.
  for (const [x, r] of [[-0.72, 0.36], [0.02, 0.42], [0.74, 0.34]] as const) out.push({ surface: "stoneBurnt", geometry: toned(put(splitStone(r, [1, 0.16, 0.8], Math.round(x * 50) + 60), [x, 0.02, front + 0.27], [0, x * 4, 0]), 0.62) });
  return out;
}

/** The right wall's doorway and its leaf, upright, as the wall is before it closes in. */
function wayIn(): Drawn[] {
  const { wide, high } = WAY;
  const leaf = [
    ...plankDoor({ wide: wide - 0.04, high: high - 0.05, thick: 0.05, board: 0.21, pull: [0.13, 0.98], tone: 0.85, seed: 440 }),
    ...moved(chink(1.0, 0.03, 441), [0.42, 1.2, 0.031], [0, 0, Math.PI / 2]),
    ...moved(chink(0.6, 0.026, 442), [0.68, 0.62, 0.031], [0, 0, Math.PI / 2]),
  ].map((d) => ({ ...d, geometry: put(mirrored(d.geometry, "x"), [wide / 2 - 0.02, 0.03, 0.09]), part: "door" }));
  return moved([...frame({ wide, high, deep: 0.34, plank: 0.16, lintel: 0.22, seed: 445 }), ...leaf], [ROOM.x + THICK, 0, WAY.z], [0, Math.PI / 2, 0]);
}

function room(): Drawn[] {
  const out: Drawn[] = [];
  const [X, Z] = [ROOM.x + THICK, ROOM.z + THICK];
  const lines = courses(0.02, ROOM.top, 0.27, 17);
  const cross = between(lines);
  const low = (rows: readonly number[]) => rows.filter((y) => y < LOW + 0.12);
  const wall = { deep: THICK, past: [0.28, 0.28] as V2, surface: "logBurnt" as const, char: 0.36, sides: 10, foot: -0.25, tone: 1.06 };
  out.push(...logWall({ ...wall, runs: "x", at: -Z, from: -X, to: X, lines, seed: 402 }), ...logWall({ ...wall, runs: "z", at: -X, from: -Z, to: Z, lines: cross, seed: 403 }));
  out.push(...logWall({ ...wall, runs: "x", at: Z, from: -X, to: X, lines: low(lines), seed: 404 }));
  out.push(...logWall({ ...wall, runs: "z", at: X, from: -Z, to: Z, lines: low(cross), holes: [{ from: WAY.z - WAY.wide / 2 - 0.07, to: WAY.z + WAY.wide / 2 + 0.07, low: 0, high: 2 }], seed: 405 }));
  out.push(...wayIn());

  // Chinks between the logs, and what is left of the beams that held up a ceiling.
  for (const [i, [joint, x, long]] of ([[7, -1.7, 0.9], [8, 0.4, 0.6], [6, 1.25, 1.1], [4, 0.75, 0.8], [3, 1.9, 0.6], [8, 1.95, 0.5]] as const).entries()) out.push(...moved(chink(long, 0.06, 450 + i), [x, lines[joint]!, -Z + THICK * 0.8]));
  for (const [i, [joint, z, long]] of ([[7, 1.35, 1.0], [5, 0.75, 0.7], [4, 1.75, 0.6], [8, 0.35, 0.5]] as const).entries()) out.push(...moved(chink(long, 0.06, 460 + i), [-X + THICK * 0.8, cross[joint]!, z], [0, Math.PI / 2, 0]));
  for (const [i, [x, long]] of ([[-1.9, 0.55], [-0.62, 0.95], [0.72, 0.7], [1.95, 1.05]] as const).entries()) {
    out.push(...beam([x, ROOM.top - 0.14, -Z - 0.24], [x + 0.03, ROOM.top - 0.17, -Z + long], 0.12, { seed: 470 + i, sides: 9, char: 0.2, taper: 0.45, tone: 0.85, surface: "logBurnt" }));
  }
  // A bench along the back wall, from the oven to the corner.
  const from = OVEN.x + OVEN.wide / 2 + 0.1;
  out.push({ surface: "logBurnt", geometry: put(hewn(ROOM.x - from + 0.02, 0.08, 0.42, 0.018, 0.012), [(from + ROOM.x) / 2, 0.42, -ROOM.z + 0.2]) });
  for (const x of [from + 0.22, 1.15, ROOM.x - 0.3]) out.push(...beam([x, 0, -ROOM.z + 0.22], [x, 0.39, -ROOM.z + 0.22], 0.13, { seed: Math.round(480 + x * 3), char: 0.25, surface: "logBurnt" }));
  const built = burnt(out).map((d) => ({ ...d, geometry: warped(d.geometry, closing) }));

  // The floor: ash, trodden hard from the door to the oven, deeper and darker along the walls.
  const [nx, nz] = [50, 45];
  built.push({ surface: "ashTrodden", geometry: toned(sheet(nx, nz, (u, v) => {
    const [x, z] = [(2 * u - 1) * (ROOM.x + 0.12), (2 * v - 1) * (ROOM.z + 0.12)];
    const near = Math.min(ROOM.x - Math.abs(x), ROOM.z - Math.abs(z));
    return [x, 0.012 + 0.01 * rolls(x * 1.7, 4, z * 1.7) + 0.006 * rolls(x * 5, 4, z * 5) + 0.05 * ease(0.28, -0.05, near) * (0.6 + 0.8 * smooth(x * 2, 5, z * 2)), z];
  }), (x, _y, z) => {
    const near = Math.min(ROOM.x - Math.abs(x), ROOM.z - Math.abs(z));
    const trod = Math.abs(z - (0.75 - 0.18 * (1.8 - x))) + 0.25 * rolls(x * 1.5, 6, z * 1.5);
    const hearth = Math.hypot((x - OVEN.x) / 1.3, (z - (OVEN.z + OVEN.deep / 2)) / 0.75);
    return (0.62 + 0.38 * ease(-0.05, 0.7, near)) * (1 - 0.2 * ease(0.55, 0.1, trod)) * (1 - 0.5 * ease(1.25, 0.5, hearth + 0.25 * rolls(x * 3, 7, z * 3)));
  }) });
  const random = mulberry32(490);
  const cinders: BufferGeometry[] = [];
  while (cinders.length < 34) {
    const [a, r] = [random() * Math.PI, 0.35 + 1.3 * random()];
    const [x, z] = [OVEN.x + Math.cos(a) * r * 1.2, OVEN.z + OVEN.deep / 2 + 0.25 + Math.sin(a) * r];
    if (Math.abs(x) > ROOM.x - 0.1 || z > ROOM.z - 0.15) continue;
    const size = 0.02 + 0.035 * random() ** 2;
    cinders.push(put(ball(size, [1.5, 0.8, 1], 0.3, 1), [x, 0.012 + size * 0.4, z], [0, 6 * random(), 0]));
  }
  built.push({ surface: "coal", geometry: merged(cinders) }, ...moved(hellOven(), [OVEN.x, 0, OVEN.z]));
  return built;
}

/** The leaf swung out of the way, back along the outside of the wall. */
function leafOut(angle: number): PartPose {
  const at = (y: number) => new Vector3(...closing(ROOM.x + THICK + 0.12, y, WAY.z - WAY.wide / 2 + 0.02));
  const [low, high] = [at(0), at(WAY.high)];
  const turn = new Euler().setFromQuaternion(new Quaternion().setFromAxisAngle(high.sub(low).normalize(), angle));
  return { about: [low.x, low.y, low.z], turn: [turn.x, turn.y, turn.z] };
}

function roomBody(): BodyBox[] {
  const box = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number, ...states: string[]): BodyBox => ({
    at: [(xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2],
    size: [xb - xa, yb - ya, zb - za],
    ...(states.length ? { in: states } : {}),
  });
  const { x: X, z: Z, top } = ROOM;
  const T = 2 * THICK;
  const [a, b] = [WAY.z - WAY.wide / 2, WAY.z + WAY.wide / 2];
  return [
    // The walls, thicker inwards by as much as they lean at her height. Those cut away still hold her.
    box(-X - T, X + T, 0, top, -Z - T, -Z + 0.08),
    box(-X - T, -X + 0.08, 0, top, -Z, Z),
    box(-X - T, X + T, 0, top, Z, Z + T),
    box(X, X + T, 0, top, -Z, a),
    box(X, X + T, 0, top, b, Z),
    box(X, X + T, 0, top, a, b, "rest"),
    box(X + T, X + T + 0.62, 0, WAY.high, a - 0.86, a - 0.02, "open"),
    box(OVEN.x - OVEN.wide / 2, OVEN.x + OVEN.wide / 2, 0, OVEN.high, OVEN.z - OVEN.deep / 2, OVEN.z + OVEN.deep / 2),
    box(OVEN.x + OVEN.wide / 2, X, 0, 0.46, -Z, -Z + 0.42),
  ];
}

const hellRoom: MadeThing = {
  id: "hell-room",
  name: "Room in hell",
  category: "building",
  settings: ["house"],
  draw: room,
  states: {
    rest: { label: "Shut" },
    open: { label: "The door open", parts: { door: leafOut(2.55) }, seconds: 1.2 },
  },
  body: roomBody(),
  references: [
    { title: "Tigase talu ahi, ERM EJ 14:10", maker: "Richard Indreko", year: "1924", collection: ERM, url: muis(624930), licence: "CC BY-NC 4.0", took: "The oven: a block of clay with stepped shoulders, a wide arched mouth, stones at its foot and no chimney" },
    { title: "Setu ahi, ERM EJ 50:11", maker: "Viktor Reier", year: "1903", collection: ERM, url: muis(607319), licence: "CC BY-NC 4.0", took: "An oven that fills the corner of a room, as large as the people who use it" },
    BURNT_HOUSE,
    BURNT_LOG,
  ],
  changed: "The oven is taller and wider than its drawings, and its mouth is as large as a child. The walls in front and on the right are cut down to one log, and there is no ceiling.",
  guessed: "The walls that lean in, the light between their logs and in the cracks of the oven, the floor of ash, the broken ends of beams, and the measures.",
  status: "Pending Kaisa Langer's review. Jaan gave a preliminary yes to following farm buildings, without carved ornament.",
};

const hellYard: MadeThing = {
  id: "hell-yard",
  name: "Hell: a burnt farmyard",
  category: "terrain",
  settings: ["yard"],
  draw: () => [...ground(), ...water(), ...standing(HOUSE, HOUSE_AT, 0), ...within(), ...standing(BARN, BARN_AT, Math.PI / 2), ...standing(GRANARY, GRANARY_AT, -Math.PI / 2), ...farm()],
  states: {
    shut: { label: "Shut", parts: { swell: STILL } },
    open: { label: "The house open", parts: { swell: STILL, door: doorOpen(1.72), "door-light": { hidden: true } }, seconds: 1.4 },
    stirring: { label: "The spring stirring", parts: { swell: { at: [0, SPRING.water, 0] } }, seconds: 2.2 },
  },
  body: yardBody(),
  references: [
    CATTLE_YARD,
    { title: "Vanatalo talu kolmerealine suletud õu: laut, sõiduvärav ja tare, EVM N 261:11", maker: "Leon-Hannes Paiken", year: "1979", collection: EVM, url: muis(2910584), licence: "none stated", took: "Log buildings with their gables and long sides close together round a shut yard, one of them with its thatch gone and the poles bare" },
    { title: "SUK127 117", maker: "Armas Otto Väisänen", year: "1912–1914", collection: "Wikimedia Commons", url: commons("SUK127_117.jpg"), licence: "CC BY-SA 4.0", took: "The way into a yard between two thatched log buildings, with a fence of poles" },
    ROOF,
    BURNT_HOUSE,
    BURNT_LOG,
  ],
  changed: "The buildings are smaller and stand farther apart than round a real yard, so that the camera sees the spring and the door at the back. The front has only a low fence with a wide way in. They lean towards the spring by about seven degrees at the front and bend over more above. The burnt logs still carry whole roofs, which no fire leaves.",
  guessed: "That hell is this farm, and all that is wrong with it: the lean, the light between the logs, the ash, the black spring with its split stones, the holes in the roofs, and how the water stirs. No reference shows it.",
  status: "Pending Kaisa Langer's review. Jaan gave a preliminary yes to following farm buildings, without carved ornament.",
};

export default [hellYard, hellRoom];
