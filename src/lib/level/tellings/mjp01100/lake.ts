// The lake, over and back. Its water goes on out of sight to both sides, so nobody walks round it. A
// flock of ducks lies in the reeds a little way along. Elli goes close and calls them, they close up
// along the bank, and once both children stand on their backs they swim over with them. With the basket on
// her arm Elli can't swim over herself.

import { placeMade, slope, type LevelContext, type MomentDef, type ObjectDef, type Outcome, type Scene, type ShapeDef, type Spot } from "@vanahalv/level";
import { ACROSS, AIR, RIGHT_ACROSS, SEAM } from "./way";
import { HOMEWARD } from "./wood";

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

/** How high the water comes on the ducks: they lie a little deep, with their backs level with the bank. */
const AFLOAT = BACK - 0.15;
const flock: ObjectDef = placeMade("flock-of-ducks", {
  id: "flock",
  name: "ducks",
  location: "wood",
  at: { ...REEDS.wood, y: AFLOAT },
  state: "in-reeds",
  // They give way in the reeds, and hold once they lie side by side.
  solidIn: ["closed", "swims"],
}).object;
export const flockAt = (side: Side, spot: Spot, state: string, yaw?: number) => ({
  flock: { place: { location: locationOf[side], x: spot.x, y: AFLOAT, z: spot.z }, state, ...(yaw === undefined ? {} : { yaw }) },
});

const REED_BEDS = [
  { x: [SEAM.bank - 3.4, SEAM.bank - 1], z: [-7.8, -5.6] },
  { x: [SEAM.farBank + 1, SEAM.farBank + 3.6], z: [-8.4, -5.8] },
  { x: [SEAM.bank - 4.6, SEAM.bank - 2.6], z: [5.8, 9.2] },
] as const;

/** The flock comes out of the reeds and closes up along the bank. */
const comesUp = (side: Side): MomentDef => ({
  id: `flock-closes-up-${side}`,
  beats: [
    { seconds: 0.7, elli: { face: { ...REEDS[side], y: 0.1 } }, ...(side === "wood" ? { quote: "carry-us" } : {}) },
    // Each wakes if it slept, turns, and swims there by itself.
    { seconds: 1.4, objects: { flock: { state: "closed", at: { ...LANDINGS[side], y: AFLOAT } } }, elli: { face: { ...REEDS[side], y: 0.1 } } },
    { seconds: 3.6, elli: { face: { ...LANDINGS[side], y: 0.1 } } },
  ],
});

/** The boy goes to his place on it, ahead of her, and it carries them over as they stand. */
const ride = (from: Side, to: Side): MomentDef => {
  const ahead = from === "wood" ? -1 : 1;
  const [a, b] = [LANDINGS[from], LANDINGS[to]];
  // Beyond her as the lake is seen from the side, so that he never hides her.
  const boy = { x: a.x + ahead * 0.45, z: -0.55 };
  const over = { x: b.x + ahead * 20, z: 0 };
  const looks = { face: { boy: { ...over, z: boy.z } }, elli: { face: { ...over, y: 1 } } };
  return {
    id: `over-from-${from}`,
    beats: [
      // If she only touches it, or stands where he goes, she gets up onto her side of it.
      { seconds: 1.2, waits: 2, walk: { boy }, face: looks.face, elli: { ...looks.elli, onto: hers(from) } },
      { seconds: 7.5, objects: { flock: { state: "swims" } }, glides: { flock: { to: { ...b, y: AFLOAT }, with: ["boy"], elli: true } }, ...looks },
      // They close up against the other bank.
      { seconds: 0.7, objects: { flock: { state: "closed" } }, ...looks },
    ],
  };
};

const sideOf = (ctx: Pick<LevelContext, "solved">): Side => (ctx.solved("over-the-lake") ? "far" : "wood");
/** Whether he is on the ducks, or right behind her: then he steps on as they set off. */
const byTheFlock = (side: Side, at: Spot | null) => at !== null && Math.hypot(at.x - LANDINGS[side].x, at.z) < 2.8;
/** Where she is on it or touches it, from the water too, but for the bank it lies against: how far beyond its sides, by her own breadth. */
const TOUCHES = 0.27;
const raftArea = (side: Side) => {
  const [x, out] = [LANDINGS[side].x, side === "wood" ? -1 : 1];
  const [near, far] = [x - out * (RAFT.x / 2 - 0.05), x + out * (RAFT.x / 2 + TOUCHES)];
  return { x: [Math.min(near, far), Math.max(near, far)], z: [-RAFT.z / 2 - TOUCHES, RAFT.z / 2 + TOUCHES] } as const;
};
/** The side of it that is hers: the boy stands on the other. */
const hers = (side: Side) => ({ area: { x: [LANDINGS[side].x - RAFT.x / 2, LANDINGS[side].x + RAFT.x / 2], z: [-0.2, RAFT.z / 2] }, y: BACK }) as const;

/** A stretch of a shore, as wide as `width`, along the water's edge from z to z. */
const alongTheEdge = (side: Side, from: number, to: number, width: number) => {
  const steps = Math.max(2, Math.round((to - from) / 1.5));
  return { line: Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps).map((z) => ({ x: side === "wood" ? SEAM.bank - edgeAt(side, z) : SEAM.farBank + edgeAt(side, z), z })), width };
};
const SEDGE = [alongTheEdge("wood", -13.5, -6.4, 1.3), alongTheEdge("wood", 2.6, 5.8, 1), alongTheEdge("wood", 7.4, 10.8, 1.5), alongTheEdge("far", -13.5, -10.4, 1.4), alongTheEdge("far", -8.6, -6.6, 1), alongTheEdge("far", 2.4, 7.6, 1.3), alongTheEdge("far", 9, 10.8, 1)];
/** More of it up the bare shore, on both sides of where they land. */
const TUFTS = (["wood", "far"] as const).flatMap((side) =>
  [[ACROSS[0], -2.2], [2.2, ACROSS[1]]].map(([from, to]) => {
    const { line } = alongTheEdge(side, from!, to!, 1);
    const bank = side === "wood" ? SEAM.bank : SEAM.farBank;
    return { line: line.map(({ x, z }) => ({ x: bank + (x - bank) * 0.45, z })), width: 1.9 };
  }),
);
/** Where the bare shore reaches in over the top of a bank, so that no line runs along it: from z to z, how far in from the bank at either end, and how wide. */
const BARE = {
  wood: [[-12, 0.1, -9.6, -0.1, 1.4], [-7.2, 0.5, -5.6, 0, 1.2], [3.2, 0, 5, 0.4, 1.3], [7, 0.2, 9, 0.6, 1.4]],
  far: [[-11.2, 0.1, -8.6, -0.2, 1.2], [-4.4, 0, -2.7, -0.2, 0.9], [2.7, -0.2, 5, 0, 1], [8.6, 0, 10.8, -0.1, 1.3]],
} as const;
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
  objects: [flock],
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
    {
      id: "both-on-the-ducks",
      area: raftArea("wood"),
      active: (ctx) => ctx.solved("ducks-called") && !ctx.solved("over-the-lake") && byTheFlock("wood", ctx.companion("boy")),
      act: () => ({ stage: "over-from-wood", objects: flockAt("far", LANDINGS.far, "closed"), solve: "over-the-lake", checkpoint: "on-the-far-bank" }),
    },
    {
      id: "both-on-the-ducks-again",
      area: raftArea("far"),
      active: (ctx) => ctx.solved("ducks-called-again") && !ctx.solved("home-over-the-lake") && byTheFlock("far", ctx.companion("boy")),
      act: () => ({
        stage: "over-from-far",
        objects: { ...flockAt("wood", LANDINGS.wood, "closed"), "short-of-home": { state: "open" } },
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
    { id: "by-the-lake", location: "wood", at: { x: 27.4, z: -2.2 }, yaw: 270 },
    { id: "on-the-far-bank", location: "clearing", at: { x: SEAM.farBank - 1.4, z: 0 }, yaw: 270 },
    { id: "by-the-lake-at-night", location: "clearing", at: { x: SEAM.farBank - 1.4, z: -2.2 } },
    { id: "back-in-the-wood", location: "wood", at: { x: SEAM.bank + 1.4, z: 0 } },
  ],
  land: {
    water: [
      { shape: "lake-water", shore: "peat", dark: true },
      // On out of sight to both sides, now wider and now narrower. They reach in under the level's own water, or a bar of land would lie across where they begin.
      ...([[11.8, 26.2, -25, ACROSS[0] + 4], [6, 23.5, -42, -23], [9, 31, -80, -39], [11.8, 26.2, ACROSS[1] - 4, 18], [7, 25, 16, 34]] as const).map(([x0, x1, z0, z1]) => ({ in: { x: [x0, x1], z: [z0, z1] }, y: SURFACE, shore: "peat", dark: true }) as const),
    ],
    // Grass comes down over the shores to the water in tongues, and between them they are bare.
    ground: [{ shapes: ["lake-bed"], of: "peat" }, ...(["wood", "far"] as const).map((side) => ({ shapes: shores.map((s) => s.id).filter((id) => id.includes(`-${side}-`)), of: side === "wood" ? "moss" : "meadow", smooth: true }) as const)],
    patches: [
      // Trodden bare where the ducks lie up and they step on and off.
      ...([[SEAM.bank, -1], [SEAM.farBank, 1]] as const).map(([bank, out]) => ({ of: "peat", in: { line: [{ x: bank + out * 1.4, z: -0.9 }, { x: bank + out * 0.6, z: 0 }, { x: bank + out * 1.4, z: 0.9 }], width: 1.9 } }) as const),
      ...([["wood", SEAM.bank, 1], ["far", SEAM.farBank, -1]] as const).flatMap(([side, bank, inland]) =>
        BARE[side].map(([z0, in0, z1, in1, width]) => ({ of: "peat", in: { line: [{ x: bank + inland * in0, z: z0 }, { x: bank + inland * in1, z: z1 }], width } }) as const),
      ),
    ],
    planting: [
      { in: REED_BEDS, density: 260, mix: { reeds: 1 } },
      // Sedge along the water's edge, thick here and gone there, but for where the ducks land.
      { in: [...SEDGE, ...TUFTS], density: 520, mix: { sedge: 1 }, size: [0.35, 1.25] },
      { in: LILIES, density: 70, mix: { "lily-pads": 1 }, size: [0.8, 1.4] },
    ],
    places: { [PLACE]: { backdrop: "lake", open: true, ...AIR, light: 2 } },
  },
};
