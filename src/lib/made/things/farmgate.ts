// The gate of a closed farmyard: two wide leaves of planks for a cart, a small door beside them for
// people, and a length of log wall on either side, all under one ridge roof of boards on heavy posts.

import type { BodyBox, MadeThing, PartPose } from "../contract";
import { hewn, mirrored, put, rod, type Drawn, type V3 } from "../kit";
import { beam, boardSlope, courses, logWall, moved, pitched, plankDoor, ridgeBoards, roofPoles, toned } from "../logs";

/** The posts' middles, from the left: a wall's end, the small door between two, the leaves between two, and the other wall's end. */
const POSTS = [-4.35, -2.55, -1.27, 2.03, 4.35] as const;
const POST = 0.28;
/** The openings between those posts. */
const DOOR = { from: POSTS[1] + POST / 2, to: POSTS[2] - POST / 2, high: 1.98 };
const CART = { from: POSTS[2] + POST / 2, to: POSTS[3] - POST / 2 };
/** The beam along the posts' tops: its underside and its top. */
const BEAM = [2.36, 2.62] as const;
/** The roof: how far it reaches to either side, how steep it is, and the height its boards lie at over the middle. */
const ROOF = { out: 1.12, pitch: 0.62, y: 3.42, long: 9.3 };
/** How far behind the posts' faces the leaves hang. */
const HANG = 0.06;
const LEAF = (CART.to - CART.from) / 2;

function gate(): Drawn[] {
  const out: Drawn[] = [];
  // Posts, each on a stone, and squared by axe.
  POSTS.forEach((x, i) => {
    const edge = i === 0 || i === POSTS.length - 1;
    const g = put(hewn(POST - (edge ? 0.02 : 0), BEAM[0] + 0.03, POST + 0.02, 0.026, 0.009), [x, (BEAM[0] + 0.03) / 2 - 0.02, 0], [0, 0.03 * (i % 2 ? 1 : -1), 0]);
    out.push({ surface: "plankOld", geometry: toned(g, (_x, y) => 0.78 + 0.2 * Math.min(1, Math.max(0, y) / 0.8)) });
  });
  // The beam they carry, and the short ones across it that hold the eaves up, each with two braces.
  out.push({ surface: "plankOld", geometry: put(hewn(POSTS[4] - POSTS[0] + 0.62, BEAM[1] - BEAM[0], 0.25, 0.03, 0.011), [0, (BEAM[0] + BEAM[1]) / 2, 0]) });
  const eave = ROOF.out - 0.24;
  const under = (z: number) => ROOF.y - z * Math.tan(ROOF.pitch);
  POSTS.forEach((x, i) => {
    out.push({ surface: "plankOld", geometry: put(hewn(0.17, 0.16, 2 * eave + 0.22, 0.02, 0.008), [x, BEAM[1] + 0.05, 0]) });
    for (const side of [1, -1]) {
      const [a, b]: [V3, V3] = [[x, 1.98, side * (POST / 2 - 0.02)], [x, BEAM[1] + 0.02, side * (eave - 0.16)]];
      const [dy, dz] = [b[1] - a[1], b[2] - a[2]];
      out.push({ surface: "plankOld", geometry: put(hewn(0.1, Math.hypot(dy, dz) + 0.08, 0.1, 0.014, 0.006), [x, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [Math.atan2(dz, dy), 0, 0]) });
    }
    // A short post up to the ridge.
    out.push({ surface: "plankOld", geometry: put(hewn(0.14, ROOF.y - BEAM[1] - 0.2, 0.14, 0.016, 0.006), [x + 0.01 * i, (ROOF.y + BEAM[1] - 0.06) / 2, 0]) });
  });
  const L = ROOF.long / 2 - 0.16;
  for (const side of [1, -1]) out.push(...beam([-L, under(eave) - 0.27, side * eave], [L, under(eave) - 0.26, side * eave], 0.085, { seed: 5 + side, taper: 0.12 }));
  out.push(...beam([-L, ROOF.y - 0.24, 0], [L, ROOF.y - 0.23, 0], 0.08, { seed: 9 }));

  // The roof: poles, rafters, boards in two layers, and two boards over the ridge.
  const down = ROOF.out / Math.cos(ROOF.pitch);
  for (const back of [false, true]) {
    const seed = back ? 23 : 21;
    out.push(...pitched([...roofPoles({ long: ROOF.long, down, seed, each: 0.45, rafter: 1.45, r: 0.035 }), ...boardSlope({ long: ROOF.long, down, seed })], ROOF.pitch, ROOF.y, back));
  }
  out.push(...moved(ridgeBoards({ long: ROOF.long + 0.12, pitch: ROOF.pitch, seed: 4 }), [0, ROOF.y + 0.085, 0]));

  // The walls: round logs let into the posts, and short ones over the small door.
  const lines = courses(0.02, BEAM[0] + 0.02, 0.235, 3);
  out.push(...logWall({ runs: "x", at: 0, from: POSTS[0], to: POSTS[1], lines, deep: 0.115, seed: 3 }));
  out.push(...logWall({ runs: "x", at: 0, from: POSTS[3], to: POSTS[4], lines, deep: 0.115, seed: 4 }));
  out.push(...logWall({ runs: "x", at: 0, from: POSTS[1], to: POSTS[2], lines: [DOOR.high + 0.12, BEAM[0] + 0.02], deep: 0.1, seed: 6, tone: 1.1 }));
  out.push({ surface: "plankOld", geometry: put(hewn(DOOR.to - DOOR.from + 0.04, 0.15, 0.24, 0.014, 0.005), [(DOOR.from + DOOR.to) / 2, DOOR.high + 0.075, 0]) });

  // The small door, hung on its left post. It and the leaves reach a finger into posts and beams, so that no light shows round them.
  const door = plankDoor({ wide: DOOR.to - DOOR.from + 0.024, high: DOOR.high + 0.01, pull: [0.13, 1.02], seed: 12, board: 0.21 });
  out.push(...moved(door, [DOOR.from - 0.012, 0.02, HANG], [0, 0, 0], "door"));

  // The two leaves, each with its brace. The right one is made as the left one's mirror.
  const leaf = (seed: number) => plankDoor({ wide: LEAF + 0.01, high: BEAM[0], thick: 0.05, board: 0.23, brace: true, seed });
  out.push(...moved(leaf(31), [CART.from - 0.012, 0.03, HANG], [0, 0, 0], "gate-l"));
  out.push(...moved(leaf(32).map((d) => ({ ...d, geometry: mirrored(d.geometry, "x") })), [CART.to + 0.012, 0.03, HANG], [0, 0, 0], "gate-r"));
  // A ring to draw each leaf shut by.
  for (const side of [-1, 1] as const) {
    const x = CART.from + LEAF + side * 0.14;
    out.push({ surface: "iron", geometry: rod([x, 1.12, HANG + 0.02], [x, 1.12, HANG + 0.06], 0.014, 0.014, 6), part: side < 0 ? "gate-l" : "gate-r" });
    out.push({ surface: "iron", geometry: rod([x, 1.11, HANG + 0.05], [x + side * 0.004, 0.96, HANG + 0.05], 0.013, 0.013, 6), part: side < 0 ? "gate-l" : "gate-r" });
  }

  // Behind the leaves the bar that shuts them lies in wooden hooks on the posts.
  for (const x of [POSTS[2], POSTS[3]]) {
    out.push({ surface: "woodDark", geometry: put(hewn(0.09, 0.07, 0.2, 0.01, 0.004), [x, BAR.y - 0.09, -POST / 2 - 0.08]) });
    out.push({ surface: "woodDark", geometry: put(hewn(0.09, 0.2, 0.055, 0.01, 0.004), [x, BAR.y - 0.02, -POST / 2 - 0.17]) });
  }
  out.push({ surface: "plankOld", geometry: put(hewn(BAR.long, 0.1, 0.075, 0.012, 0.005), [BAR.x, BAR.y, BAR.z]), part: "bar" });
  return out;
}

const BAR = { long: 3.7, x: (POSTS[2] + POSTS[3]) / 2, y: 1.14, z: -POST / 2 - 0.09 };

/** Door and leaves open inwards, into the yard behind. They go no further than square, where their bodies are. */
const swung = (x: number, turn: number): PartPose => ({ turn: [0, turn, 0], about: [x, 0, HANG - 0.03] });

/** Upright boxes from the ground, along the gate from `x0` to `x1`. */
const upright = (x0: number, x1: number, z0: number, z1: number, high: number, states?: readonly string[]): BodyBox => ({
  at: [(x0 + x1) / 2, high / 2, (z0 + z1) / 2],
  size: [x1 - x0, high, z1 - z0],
  ...(states ? { in: states } : {}),
});
const along = (x0: number, x1: number, states?: readonly string[]) => upright(x0, x1, -0.15, 0.15, 2.7, states);
/** An open leaf: from its hinge back into the yard. */
const aside = (x: number, side: 1 | -1, wide: number, state: string) => upright(Math.min(x, x + side * 0.09), Math.max(x, x + side * 0.09), -wide + 0.02, 0.05, 2.3, [state]);

const farmGate: MadeThing = {
  id: "farm-gate",
  name: "Farmyard gate with a small door",
  category: "building",
  settings: ["village", "road"],
  draw: gate,
  states: {
    shut: { label: "Shut" },
    ajar: { label: "Small door open", seconds: 0.9, parts: { door: swung(DOOR.from, 1.5) } },
    open: { label: "Both leaves open", seconds: 1.6, parts: { "gate-l": swung(CART.from, 1.53), "gate-r": swung(CART.to, -1.48), bar: { hidden: true } } },
  },
  body: [
    along(POSTS[0] - 0.14, DOOR.from),
    along(DOOR.to, CART.from),
    along(CART.to, POSTS[4] + 0.14),
    along(DOOR.from, DOOR.to, ["shut", "open"]),
    along(CART.from, CART.to, ["shut", "ajar"]),
    aside(DOOR.from, 1, DOOR.to - DOOR.from, "ajar"),
    aside(CART.from, 1, LEAF, "open"),
    aside(CART.to, -1, LEAF, "open"),
  ],
  references: [
    { title: "Setu talu", maker: "maker not stated", year: "undated", collection: "Estonian Open Air Museum", url: "https://evm.ee/ekspositsioon/louna-eesti/setu-talu", licence: "none stated", took: "The measured drawing of the street front: a small door, two wide leaves and a stretch of wall between heavy posts, short boards over the small door, their heights and widths, and one low ridge roof over them all" },
    { title: "Vanatalo talu puhasõue (\"muro\") väravasein, vaade külatänavalt, EVM N 264:6", maker: "Vahur Lindunen", year: "1979", collection: "Estonian Open Air Museum", url: "https://www.muis.ee/museaalview/2918832", licence: "none stated", took: "How it looks when old: broad upright boards in the leaves, squared posts broader than the wall is thick, the beam under the eaves, and an uneven edge to the roof" },
    { title: "SUK127 117", maker: "Armas Otto Väisänen", year: "1912–1914", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:SUK127_117.jpg", licence: "CC BY-SA 4.0", took: "A gate that stands on its own posts between buildings, with a brace from corner to corner" },
    { title: "Trossi talu aida õlgkatuse konstruktsioon, ERM EJ 214:20", maker: "Hugo Kajara", year: "1960", collection: "Eesti Rahva Muuseum", url: "https://www.muis.ee/museaalview/680917", licence: "CC BY-NC 4.0", took: "The door's planks on two long hinges" },
  ],
  changed: "A gate by itself, with a wall on both sides instead of one, so that a fence can be joined to either end. The walls are round logs instead of planks. The roof is of long boards in two layers instead of shingles. The small door is a little higher and the cart's opening a little lower than drawn.",
  guessed: "The back: the bar and its hooks, the braces, and how the roof stands on its posts. That the leaves open inwards. The rings and the wooden pull.",
};

export default [farmGate];
