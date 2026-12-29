// The lake, over and back. Its water goes on out of sight to both sides, so nobody walks round it. A
// flock of ducks lies in the reeds a little way along. Elli goes close and calls them, they close up
// along the bank, and once both children stand on their backs they carry them over.
//
// The flock is rough: bodies that can be stood on once they have closed up, and heads that are only drawn.

import { slope, type ArrivalDef, type Id, type LevelContext, type MomentDef, type ObjectBox, type ObjectDef, type Outcome, type Scene, type ShapeDef, type Spot } from "@vanahalv/level";
import { ACROSS, RIGHT_ACROSS, SEAM } from "./way";
import { BY_THE_WATER, HOMEWARD } from "./wood";

const PLACE = "lake";
type Side = "wood" | "far";
const BED = -1.5;
export const SURFACE = -0.1;

/**
 * The two shores. The land falls away gently, so that the water's edge lies far out where the shallows are
 * wide, and near where they are narrow: how wide they are at each z, from the bank. Between these they
 * change smoothly. Right before each landing the water comes close, so that the ducks can lie against the bank.
 */
const SHALLOWS = {
  wood: [[-14, 1.2], [-9.2, 3.5], [-4.2, 1.4], [-1.6, 0.9], [1.4, 0.9], [8.2, 4.2], [11, 3.4]],
  far: [[-14, 3.6], [-8.4, 1.1], [-1.6, 0.9], [1.4, 0.9], [6, 2.9], [8.8, 1.7], [11, 2.8]],
} as const;
/** How deep the land is where the shallows end, and how far out from there the lake is as deep as it gets. */
const [SHELF, DROP] = [-0.14, 4.4];
/** How wide each strip is that the shores are laid in. They are drawn as one slope, and two next to each other differ by less than a step she and the boy can take. */
export const STRIP = 1.25;
function shallowsAt(side: Side, z: number): number {
  const line = SHALLOWS[side];
  const i = Math.max(1, line.findIndex(([at]) => at >= z));
  const [[a, from], [b, to]] = [line[i - 1]!, line[i]!];
  const u = Math.min(1, Math.max(0, (z - a) / (b - a)));
  return from + (to - from) * u * u * (3 - 2 * u);
}
/** How far from the bank the water's edge is at `z`. */
export const edgeAt = (side: Side, z: number): number => shallowsAt(side, z) * (SURFACE / SHELF);
const shores: readonly ShapeDef[] = (["wood", "far"] as const).flatMap((side) => {
  const [bank, out] = side === "wood" ? [SEAM.bank, -1] : [SEAM.farBank, 1];
  return Array.from({ length: RIGHT_ACROSS.deep / STRIP }, (_, i) => {
    const z = [ACROSS[0] + i * STRIP, ACROSS[0] + (i + 1) * STRIP] as const;
    const end = bank + out * shallowsAt(side, (z[0] + z[1]) / 2);
    return [slope(`shallows-${side}-${i}`, z, { at: end, y: SHELF }, { at: bank, y: 0 }), slope(`drop-${side}-${i}`, z, { at: end + out * DROP, y: BED }, { at: end, y: SHELF })];
  }).flat();
});

/** The flock closed up: how far it reaches along x and z, and how far from the bank its middle is, so that they lie right against it. */
const RAFT = { x: 2.4, z: 2, off: 1.18 } as const;
/** How high their backs are: level with the bank, so that whoever walks on just does. */
const BACK = 0;
/** Elli's place on it, from its middle: the seat's front edge as it swims towards -x. */
const SEAT = { x: -0.1, z: -0.35, high: 0.2 } as const;
export const LANDINGS = {
  wood: { x: SEAM.bank - RAFT.off, z: 0 },
  far: { x: SEAM.farBank + RAFT.off, z: 0 },
} as const;
/** Where they lie among the reeds, near enough to be seen from where the boy stands. */
export const REEDS = {
  wood: { x: SEAM.bank - 2.4, z: -4.5 },
  far: { x: SEAM.farBank + 2.4, z: -4.6 },
} as const;
const locationOf = { wood: "wood", far: "clearing" } as const;

const [ROWS, FILES] = [5, 4];
const DUCKS = Array.from({ length: ROWS * FILES }, (_, i) => {
  const [row, file] = [i % ROWS, Math.floor(i / ROWS)];
  const closed = { x: (file - (FILES - 1) / 2) * (RAFT.x / FILES), z: (row - (ROWS - 1) / 2) * (RAFT.z / ROWS) };
  // Among the reeds they lie further apart, and not in rows.
  return { closed, loose: { x: closed.x * 1.05 + ((i * 7) % 5) * 0.09 - 0.18, z: closed.z * 1.7 + ((i * 11) % 7) * 0.08 - 0.24 }, drake: i % 3 === 0, taken: file === 1 || file === 2 };
});
const body = (state: string, { x, z }: Spot, long: number, wide: number, drake: boolean, top = BACK): ObjectBox => ({ at: [x, (top + SURFACE - 0.1) / 2, z], size: [long, top - SURFACE + 0.1, wide], colour: drake ? "#8d8a80" : "#7d6448", in: [state] });
const head = (states: readonly string[], { x, z }: Spot, drake: boolean): ObjectBox[] => [
  { at: [x - 0.2, BACK + 0.1, z], size: [0.09, 0.24, 0.09], colour: drake ? "#23563c" : "#6b533a", in: states },
  { at: [x - 0.3, BACK + 0.17, z], size: [0.13, 0.05, 0.07], colour: "#c9a23c", in: states },
];

const flock: ObjectDef = {
  id: "flock",
  name: "ducks",
  location: "wood",
  at: REEDS.wood,
  state: "in-reeds",
  boxes: [
    ...DUCKS.flatMap((d) => [body("in-reeds", d.loose, 0.44, 0.26, d.drake), body("asleep", d.loose, 0.44, 0.26, d.drake), body("closed", d.closed, RAFT.x / FILES, RAFT.z / ROWS, d.drake)]),
    // What Elli sits on, a head higher than the rest.
    { at: [SEAT.x + 0.2, BACK + SEAT.high / 2, SEAT.z], size: [0.4, SEAT.high, 0.36], colour: "#94836a", in: ["closed"] },
  ],
  // They give way in the reeds, and hold once they lie side by side.
  solidIn: ["closed"],
};
const heads: ObjectDef = {
  id: "flock-heads",
  name: "ducks",
  location: "wood",
  at: REEDS.wood,
  state: "in-reeds",
  boxes: DUCKS.flatMap((d) => [...head(["in-reeds"], d.loose, d.drake), ...(d.taken ? [] : head(["closed"], d.closed, d.drake))]),
  solidIn: [],
};
/** Both parts of the flock at once. */
export const flockAt = (side: Side, spot: Spot, state: string, yaw?: number) => {
  const change = { place: { location: locationOf[side], x: spot.x, z: spot.z }, state, ...(yaw === undefined ? {} : { yaw }) };
  return { flock: change, "flock-heads": change };
};
const glide = (to: Spot, riders?: { with: readonly Id[]; elli: true }) => ({ flock: { to, ...riders }, "flock-heads": { to } });
const show = (state: string) => ({ flock: { state }, "flock-heads": { state } });

const REED_BEDS = [
  { x: [SEAM.bank - 3.4, SEAM.bank - 1], z: [-7.8, -5.6] },
  { x: [SEAM.farBank + 1, SEAM.farBank + 3.6], z: [-8.4, -5.8] },
  { x: [SEAM.bank - 4.6, SEAM.bank - 2.6], z: [5.8, 9.2] },
] as const;

/** The flock comes out of the reeds and closes up along the bank. */
const comesUp = (side: Side): MomentDef => ({
  id: `flock-closes-up-${side}`,
  beats: [
    { seconds: 0.9, elli: { face: { ...REEDS[side], y: 0.1 } }, ...(side === "wood" ? { quote: "carry-us" } : {}) },
    { seconds: 2.4, objects: show("closed"), glides: glide(LANDINGS[side]), elli: { face: { ...LANDINGS[side], y: 0.1 } } },
  ],
});

/** They go to their places on it, she sits down, and it carries them over. */
const ride = (from: Side, to: Side): MomentDef => {
  const ahead = from === "wood" ? -1 : 1;
  const [a, b] = [LANDINGS[from], LANDINGS[to]];
  // On the way back the flock is turned about.
  const seat = { x: a.x - ahead * SEAT.x, y: BACK + SEAT.high, z: -ahead * SEAT.z, yaw: ahead * 90 };
  const boy = { x: a.x - ahead * 0.5, z: -ahead * 0.45 };
  const looks = { boy: { x: b.x + ahead * 20, z: boy.z } };
  return {
    id: `over-from-${from}`,
    beats: [
      { seconds: 2.4, walk: { boy }, face: looks, elli: { sit: seat } },
      { seconds: 7.5, glides: glide(b, { with: ["boy"], elli: true }), face: looks, elli: { sit: seat } },
    ],
  };
};

const sideOf = (ctx: Pick<LevelContext, "solved">): Side => (ctx.solved("over-the-lake") ? "far" : "wood");
/** Whether he is on the ducks, or right behind her: then he steps on as they set off. */
const byTheFlock = (side: Side, at: Spot | null) => at !== null && Math.hypot(at.x - LANDINGS[side].x, at.z) < 2.8;
const raftArea = (side: Side) => ({ x: [LANDINGS[side].x - 1.1, LANDINGS[side].x + 0.9], z: [-0.9, 0.9] }) as const;

/** Further out than the flock: only swimming takes her there. */
const OUT_ON_THE_LAKE = LANDINGS.wood.x - 1.6;
/** He can't swim. As she swims off he stays at the water, or he would come in again beside her on the other bank. */
const staysAshore: readonly ArrivalDef[] = [
  {
    id: "he-stays-ashore",
    area: { x: [SEAM.farBank - 1, OUT_ON_THE_LAKE], z: ACROSS },
    active: (ctx) => !ctx.solved("over-the-lake") && ctx.world.companions?.boy?.doing === "following",
    act: () => ({ companions: { boy: { doing: "waiting", place: { location: "wood", ...BY_THE_WATER } } } }),
  },
  {
    id: "he-comes-along-again",
    area: { x: [OUT_ON_THE_LAKE + 0.1, SEAM.bank + 8], z: ACROSS },
    active: (ctx) => ctx.solved("ducks-called") && !ctx.solved("over-the-lake") && ctx.world.companions?.boy?.doing === "waiting",
    act: () => ({ companions: { boy: { doing: "following" } } }),
  },
];

/** Holds them on the side they have come to: once over, there is nothing left to swim back for. */
const hold: ObjectDef = {
  id: "lake-hold",
  name: "lake",
  location: "wood",
  at: { x: SEAM.middle + 0.5, z: RIGHT_ACROSS.z },
  state: "open",
  undrawn: true,
  boxes: [
    { at: [-3.4, 1, 0], size: [0.2, 6, RIGHT_ACROSS.deep], in: ["far"] },
    { at: [2.4, 1, 0], size: [0.2, 6, RIGHT_ACROSS.deep], in: ["home"] },
  ],
  solidIn: ["far", "home"],
};

/** A stretch of a shore, as wide as `width`, along the water's edge from z to z. */
const alongTheEdge = (side: Side, from: number, to: number, width: number) => {
  const steps = Math.max(2, Math.round((to - from) / 1.5));
  return { line: Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps).map((z) => ({ x: side === "wood" ? SEAM.bank - edgeAt(side, z) : SEAM.farBank + edgeAt(side, z), z })), width };
};
const SEDGE = [alongTheEdge("wood", -13.5, -6.4, 1.3), alongTheEdge("wood", 2.6, 5.8, 1), alongTheEdge("wood", 7.4, 10.8, 1.5), alongTheEdge("far", -13.5, -10.4, 1.4), alongTheEdge("far", -8.6, -6.6, 1), alongTheEdge("far", 2.4, 7.6, 1.3), alongTheEdge("far", 9, 10.8, 1)];
/** Out of the ducks' way. */
const LILIES = [{ at: { x: 20.6, z: 7.2 }, radius: 2 }, { at: { x: 21.2, z: -10.2 }, radius: 1.9 }, { at: { x: 16.6, z: -7.4 }, radius: 1.6 }, { at: { x: 16.4, z: 9.6 }, radius: 1.7 }, { at: { x: 18.6, z: -17 }, radius: 2.6 }];

export const lakeScene: Scene = {
  text: {
    lake: ["Lake", "Järv"],
    ducks: ["the ducks", "pardid"],
    "call-ducks": ["Call the ducks", "Hüüa parte"],
  },
  locations: [{ id: PLACE, name: "lake", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.middle - 4.4, SEAM.middle + 4.4], z: [-2, 2] } }],
  shapes: [
    ...shores,
    { id: "lake-bed", at: [SEAM.middle, BED - 0.25, RIGHT_ACROSS.z], size: [SEAM.bank - SEAM.farBank, 0.5, RIGHT_ACROSS.deep], colour: "#2f3a35" },
    { id: "lake-water", at: [SEAM.middle, (BED + SURFACE) / 2, RIGHT_ACROSS.z], size: [SEAM.bank - SEAM.farBank, SURFACE - BED, RIGHT_ACROSS.deep], colour: "#27404a", water: true },
  ],
  objects: [flock, heads, hold],
  interactions: [
    {
      id: "call-the-ducks",
      target: { object: "flock" },
      prompt: "call-ducks",
      // From the bank beside the reeds, a step back from the water too, and once the boy is there.
      reach: 4.2,
      offered: (ctx) => {
        const [side, boy] = [sideOf(ctx), ctx.companion("boy")];
        if (boy === null || ctx.world.objects.flock?.state === "closed") return false;
        return side === "wood" ? !ctx.solved("ducks-called") && boy.x < SEAM.bank + 6 : ctx.solved("out-of-the-house") && Math.hypot(boy.x - SEAM.farBank, boy.z) < 9;
      },
      act: (ctx): Outcome => {
        const side = sideOf(ctx);
        return {
          stage: `flock-closes-up-${side}`,
          objects: flockAt(side, LANDINGS[side], "closed"),
          companions: { boy: { doing: "following" } },
          solve: side === "wood" ? "ducks-called" : "ducks-called-again",
          checkpoint: side === "wood" ? "by-the-lake" : "by-the-lake-at-night",
        };
      },
    },
  ],
  arrivals: [
    ...staysAshore,
    {
      id: "both-on-the-ducks",
      area: raftArea("wood"),
      active: (ctx) => ctx.solved("ducks-called") && !ctx.solved("over-the-lake") && byTheFlock("wood", ctx.companion("boy")),
      act: () => ({ stage: "over-from-wood", objects: { ...flockAt("far", LANDINGS.far, "closed"), "lake-hold": { state: "far" } }, solve: "over-the-lake", checkpoint: "on-the-far-bank" }),
    },
    {
      id: "both-on-the-ducks-again",
      area: raftArea("far"),
      active: (ctx) => ctx.solved("ducks-called-again") && !ctx.solved("home-over-the-lake") && byTheFlock("far", ctx.companion("boy")),
      act: () => ({
        stage: "over-from-far",
        objects: { ...flockAt("wood", LANDINGS.wood, "closed"), "lake-hold": { state: "home" }, "short-of-home": { state: "open" } },
        companions: { boy: { doing: "waiting", place: { location: "wood", ...HOMEWARD[0] } } },
        solve: "home-over-the-lake",
        checkpoint: "back-in-the-wood",
      }),
    },
  ],
  moments: [comesUp("wood"), comesUp("far"), ride("wood", "far"), ride("far", "wood")],
  encounters: [
    { id: "ducks-called", area: { x: [SEAM.bank, 34], z: ACROSS } },
    { id: "over-the-lake", area: { x: [SEAM.bank, 34], z: ACROSS } },
  ],
  checkpoints: [
    { id: "by-the-lake", location: "wood", at: { x: 27.4, z: -2.2 } },
    { id: "on-the-far-bank", location: "clearing", at: { x: SEAM.farBank - 1.4, z: 0 } },
    { id: "by-the-lake-at-night", location: "clearing", at: { x: SEAM.farBank - 1.4, z: -2.2 } },
    { id: "back-in-the-wood", location: "wood", at: { x: SEAM.bank + 1.4, z: 0 } },
  ],
  land: {
    water: [
      { shape: "lake-water", shore: "mud" },
      // On out of sight to both sides, now wider and now narrower.
      ...([[11.8, 26.2, -25, ACROSS[0]], [6, 23.5, -42, -23], [9, 31, -80, -39], [11.8, 26.2, ACROSS[1], 18], [7, 25, 16, 34]] as const).map(([x0, x1, z0, z1]) => ({ in: { x: [x0, x1], z: [z0, z1] }, y: SURFACE, shore: "mud" }) as const),
    ],
    ground: [{ shapes: ["lake-bed"], of: "mud" }, { shapes: shores.map((s) => s.id), of: "mud", smooth: true }],
    planting: [
      { in: REED_BEDS, density: 260, mix: { reeds: 1 } },
      // Sedge along the water's edge, thick here and gone there, but for where the ducks land.
      { in: SEDGE, density: 420, mix: { sedge: 1 }, size: [0.7, 1.3] },
      { in: LILIES, density: 70, mix: { "lily-pads": 1 }, size: [0.8, 1.4] },
    ],
    places: { [PLACE]: { backdrop: "lake", open: true, light: 2 } },
  },
};
