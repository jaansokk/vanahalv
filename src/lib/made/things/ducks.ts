// A flock of wild ducks on the water: spread out among reeds, asleep there, or closed up side by side into
// a raft that carries two children, one standing and one on a duck that climbs up under her.

import { BufferAttribute, Euler, Quaternion, type BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing, PiecePose, Swarm } from "../contract";
import { rolls, stem, toned } from "../growing";
import { ball, merged, put, ring, type Drawn, type V3 } from "../kit";

/** How many lie behind each other and side by side in the raft, which they swim along towards -x, and how far it reaches along x and z. */
const [FILES, ROWS] = [5, 8];
const COUNT = FILES * ROWS;
export const RAFT = Object.freeze({ x: 2.4, z: 2 });
/** How far they lie about when they aren't closed up. */
const LOOSE = Object.freeze({ x: 3, z: 3.4 });
/** How high a duck's back is over the water. */
const BACK = 0.15;
/** Where a girl sits on the raft, on a duck that lies on the backs of the others, and where a boy stands: along x and z. */
const [SITS, STANDS] = [{ x: 0.1, z: -0.35, high: 0.2 }, { x: 0.5, z: 0.45 }];

/** Where a duck's neck leaves its body, from the middle of the duck at the water's surface. */
const NECK: V3 = [-0.17, 0.075, 0];

/** The body: a boat with a full breast and a flat stern that ends in a tail, `pointed` up. */
function hull(size: V3, tail: number, detail = 3): BufferGeometry {
  const g = ball(1, [1, 1, 1], 0, detail);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const back = Math.max(0, x);
    const narrow = 1 - 0.62 * back ** 2.2;
    at.setXYZ(i, (x < 0 ? x * 0.86 : x * 1.14) * size[0], (y * (1 - 0.6 * back ** 2) + tail * back ** 3) * size[1] + 0.045, z * narrow * size[2]);
  }
  g.computeVertexNormals();
  return g;
}

/** The two folded wings, which meet over the back and cross at the tail. */
function wings(): BufferGeometry {
  const one = (s: 1 | -1) => put(hull([0.185, 0.075, 0.062], 0.7, 1), [0.055, 0.022, s * 0.062], [s * 0.28, s * -0.1, 0.04]);
  return merged([one(1), one(-1)]);
}

/** Neck and head, from where the neck leaves the body. */
const head = (seed: number): BufferGeometry =>
  merged([
    stem([[0.035, -0.035, 0], [0.006, 0.04, 0], [0, 0.1, 0], [-0.02, 0.15, 0]], (t) => 0.056 - 0.022 * Math.min(1, t * 1.6), { sides: 7, steps: 5, seed }),
    put(ball(0.045, [1.28, 0.95, 0.9], 0, 1), [-0.035, 0.168, 0]),
  ]);
/** The bill, flat and broad at its end. */
const bill = (): BufferGeometry => {
  const g = ball(1, [0.042, 0.011, 0.017], 0, 1);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) if (at.getX(i) < 0) at.setZ(i, at.getZ(i) * 1.25);
  g.computeVertexNormals();
  return put(g, [-0.112, 0.156, 0], [0, 0, 0.16]);
};
const speckled = (g: BufferGeometry, amount: number) => toned(g, (x, y, z) => 1 + amount * rolls(x * 38, y * 38, z * 38));

const kinds = (): Drawn[] => [
  // The duck: brown all over, her wings darker.
  { surface: "duckBrown", geometry: merged([speckled(hull([0.24, 0.105, 0.122], 0.75), 0.35), toned(speckled(wings(), 0.3), 0.68)]) },
  { surface: "duckBrown", geometry: speckled(head(3), 0.25) },
  { surface: "duckBillBrown", geometry: bill() },
  // The drake: grey sides, a brown breast, dark wings, and a green head over a white ring.
  { surface: "duckGrey", geometry: merged([hull([0.235, 0.103, 0.12], 0.75), put(toned(ring(0.043, 0.011, 5, 9), 1.35), [-0.158, 0.108, 0], [Math.PI / 2, 0.25, 0])]) },
  { surface: "duckDark", geometry: wings() },
  { surface: "duckBreast", geometry: put(ball(0.1, [0.92, 0.95, 1.12], 0, 1), [-0.125, 0.044, 0]) },
  { surface: "duckGreen", geometry: head(5) },
  { surface: "duckBill", geometry: bill() },
];
/** Which of the kinds belong to a duck and which to a drake, and which of them go with the neck. */
const KINDS = 8;
const [HENS, WITH_NECK] = [3, new Set([1, 2, 6, 7])];

const chance = (i: number, n: number) => mulberry32(i * 131 + n * 7919 + 5)();
const turned = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));

interface Lie {
  x: number;
  z: number;
  up: number;
  yaw: number;
  /** Its neck is held low before it, out of the way of somebody's feet. */
  low: boolean;
}
/** Duck `d` in the raft: every other row half a duck further on, so that they fit in with each other. */
function closed(d: number): Lie {
  const cell = (d * 17) % COUNT;
  const [file, row] = [cell % FILES, Math.floor(cell / FILES)];
  const x = (file - (FILES - 1) / 2) * 0.47 + (row % 2 ? 0.11 : -0.11);
  const z = (row - (ROWS - 1) / 2) * (RAFT.z / ROWS);
  const near = (s: { x: number; z: number }, ahead: number, behind: number, side: number) => x - s.x > -ahead && x - s.x < behind && Math.abs(z - s.z) < side;
  return { x, z, up: 0, yaw: 0.12 * (chance(d, 1) - 0.5), low: near(STANDS, 0.35, 0.6, 0.3) || near(SITS, 0.75, 0.5, 0.3) };
}
/** Duck `d` in the reeds. */
function loose(d: number): Lie {
  const c = closed(d);
  return { x: (c.x / RAFT.x) * LOOSE.x + 0.2 * (chance(d, 2) - 0.5), z: (c.z / RAFT.z) * LOOSE.z + 0.16 * (chance(d, 3) - 0.5), up: 0, yaw: 2.4 * (chance(d, 4) - 0.5), low: false };
}
/** The one a girl sits on. It swims with the others until it climbs up on them. */
const SEAT = COUNT - 1;

const swarm: Swarm = {
  kinds,
  count: (COUNT / 2) * KINDS,
  shownIn: ["in-reeds", "closed", "carries", "asleep"],
  moving: { "in-reeds": Infinity, closed: Infinity, carries: Infinity, asleep: Infinity },
  at: (i, state, seconds): PiecePose => {
    const kind = i % KINDS;
    const d = Math.floor(i / KINDS) * 2 + (kind < HENS ? 0 : 1);
    const raft = state === "closed" || state === "carries";
    const lie = !raft ? loose(d) : d === SEAT ? { ...closed(d), x: SITS.x, z: SITS.z, up: state === "carries" ? SITS.high : 0.04, low: true } : closed(d);
    const own = chance(d, 5) * Math.PI * 2;
    // They ride on small waves, turn a little where they lie, and look about. Side by side they lie still.
    const [bob, turn] = raft ? [0.003, 0] : state === "asleep" ? [0.004, 0.05] : [0.007, 0.22];
    const wave = Math.sin(seconds * 1.6 + own);
    const body = turned(0.02 * wave * (bob / 0.007), lie.yaw + turn * Math.sin(seconds * 0.35 + own), 0.025 * Math.cos(seconds * 1.3 + own) * (bob / 0.007));
    const at: V3 = [lie.x, lie.up + bob * wave, lie.z];
    if (!WITH_NECK.has(kind)) return { at, turn: [body.x, body.y, body.z, body.w] };
    const looks = 0.5 * Math.sin(seconds * 0.45 + own * 3) * (state === "in-reeds" ? 1 : 0.5);
    // Asleep the head lies back on the wings, to one side.
    const neck = state === "asleep" ? turned(0, Math.PI + (d % 4 < 2 ? 0.35 : -0.35), 0.92) : lie.low ? turned(0, looks * 0.3, 1.12) : turned(0, looks, 0.06);
    const [x, y, z] = NECK;
    const foot = { x, y: y - (state === "asleep" ? 0.02 : 0), z };
    const q = body.clone().multiply(neck);
    // Where the neck leaves the body, turned with it.
    const [nx, nz] = [foot.x * Math.cos(lie.yaw + turn * Math.sin(seconds * 0.35 + own)), -foot.x * Math.sin(lie.yaw + turn * Math.sin(seconds * 0.35 + own))];
    return { at: [at[0] + nx, at[1] + foot.y, at[2] + nz], turn: [q.x, q.y, q.z, q.w] };
  },
};

const flock: MadeThing = {
  id: "flock-of-ducks",
  name: "Flock of ducks, and a raft of them",
  category: "prop",
  settings: ["water"],
  draw: () => [],
  states: {
    "in-reeds": { label: "Lying about", seconds: 2 },
    closed: { label: "Closed up side by side", seconds: 2.2 },
    carries: { label: "One up on the others, for a seat", seconds: 1 },
    asleep: { label: "Asleep", seconds: 1.5 },
  },
  swarm,
  // Only the closed flock is meant to be solid, and none of it over its backs, so that a girl can come to her seat from behind: a level says so with its `solidIn`.
  body: [
    { at: [0, BACK / 2 - 0.1, 0], size: [LOOSE.x, BACK + 0.2, LOOSE.z], in: ["in-reeds", "asleep"] },
    { at: [0, BACK / 2 - 0.1, 0], size: [RAFT.x, BACK + 0.2, RAFT.z], in: ["closed", "carries"] },
  ],
  references: [
    {
      title: "20130602 Anas platyrhynchos male 7466",
      maker: "Jakub Hałun",
      year: "2013",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:20130602_Anas_platyrhynchos_male_7466.jpg",
      licence: "CC BY-SA 3.0",
      took: "The drake's colours, how deep it floats, and the folded wing over its flank.",
    },
    {
      title: "20230415 mallard canoe meadows PD19765",
      maker: "Paul Danese",
      year: "2023",
      collection: "Wikimedia Commons",
      url: "https://commons.wikimedia.org/wiki/File:20230415_mallard_canoe_meadows_PD19765.jpg",
      licence: "CC BY-SA 4.0",
      took: "The proportions of the floating body, the neck and the tail, from the side.",
    },
  ],
  changed: "Simplified to be told from above and by many at once. The drakes wear their spring colours, which they don't have at the end of summer.",
  guessed: "That ducks close up side by side like planks, and that one of them lies on the others' backs as a seat, is of a tale and not of ducks.",
};

export default [flock];
