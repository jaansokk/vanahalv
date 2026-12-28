// The deep valley, and the storm-felled branches that take the five. The road stops at the brow. Elli
// slides down a wooded slope, and has to jump out of the slide to catch the long limb of a pine that
// stands on the far bank. She goes along it over the branches heaped at the slope's foot, and drops on
// the bank. The five come after her one behind the other, and none of them reaches the limb.
//
// The brow is at 0, up to EDGE. The slope runs down from TOP to FOOT, where the heap begins, and on
// under it to the valley's BED. The far bank is at BANK, at height DOWN. From there the road climbs to
// the flats at FLATS, which run on into the shore's scene. The valley opens towards -z.

import { placeMade, ramp, type HazardDef, type LevelContext, type MomentDef, type Outcome, type ShapeDef } from "@vanahalv/level";
import type { Line, Scene } from "./scene";
import { FIVE } from "./six";
import { ROAD, SEAM } from "./way";

const VALLEY = "valley";
/** The flats between the valley and the lake, and where the shore's scene takes over. */
export const FLATS = -0.9;
export const SHORE = 163;

/** Where the level brow ends, and where the ground gets too steep to stand on. */
const EDGE = 129.4;
const TOP = { at: 130.58, y: -0.3 } as const;
/** The slope's fall for each metre: 36 degrees, as what grows on it is made for. */
const FALLS = Math.tan((36 * Math.PI) / 180);
const down = (y: number) => ({ at: TOP.at + (TOP.y - y) / FALLS, y });
/** The slope's foot, where the branches begin, and the bed they lie in. */
export const FOOT = down(-4.6);
const BED = down(-5.9);
/** Beside her way the bed is deeper, for the branches to close over grown people too. */
const PIT = { at: FOOT.at + 1.45, y: -7 } as const;
/** The far bank, and its height. */
export const BANK = 141.6;
export const DOWN = -3.75;
/** Where its green edge begins, over the branches: whoever lets go over it lands on it. */
export const LIP = { at: BANK - 0.75, y: DOWN - 0.3 } as const;
/** The far end of the level bank, and of the climb up from it. */
const [CLIMB, FLAT] = [146.4, 153] as const;
/** The heap's middle, and the pine whose low limb runs along the lane. Both are made to fit these places. */
const HEAP = { x: 138.85, z: 0, y: FOOT.y } as const;
const PINE = { x: 144.35, z: -1.7, y: DOWN } as const;
/** The part of the limb Elli can hang from. */
export const BOUGH = { top: DOWN + 1.65, from: PINE.x - 6.95, to: PINE.x - 1.9 } as const;
/** The heap's stretches along the lane, each of which gives way by itself. */
const STRETCHES = ["near", "middle", "far"] as const;

/** How far to either side of the lane's middle its ground reaches, and from where back it is no way to slide: the five walk down there. */
const WIDE = [-3, 3] as const;
const BESIDE = -0.55;
const EARTH = "#4f5140";
const level = (id: string, x: readonly [number, number], top: number, deep = 1, wide: readonly [number, number] = WIDE): ShapeDef => ({
  id,
  at: [(x[0] + x[1]) / 2, top - deep / 2, (wide[0] + wide[1]) / 2],
  size: [x[1] - x[0], deep, wide[1] - wide[0]],
  colour: EARTH,
});
const slope = (id: string, foot: { at: number; y: number }, top: { at: number; y: number }, wide: readonly [number, number] = WIDE): ShapeDef => ({ id, ...ramp("x", wide, foot, top), colour: EARTH });

const heap = placeMade("storm-fall", { id: "valley-heap", name: "valley-heap", location: VALLEY, at: HEAP, state: "still", solidIn: [] });
const growth = placeMade("wooded-slope", { id: "valley-slope", name: "valley-slope", location: VALLEY, at: { x: FOOT.at, z: 0, y: FOOT.y } });
const pine = placeMade("bank-pine", { id: "valley-pine", name: "valley-pine", location: VALLEY, at: PINE });

/** Where each of the five waits on the brow, off her lane: in the order they come after her, in two rows. */
export const WAITS = [
  { x: 130.1, z: -0.95 },
  { x: 129, z: -1.6 },
  { x: 127.9, z: -0.95 },
  { x: 126.8, z: -1.6 },
  { x: 125.7, z: -0.95 },
] as const;
const waiting = () => Object.fromEntries(FIVE.map((id, i) => [id, { doing: "waiting" as const, place: { location: VALLEY, ...WAITS[i]! } }]));

/**
 * They come down in file at a walk, and each jumps as it gets to the roots: a metre and a bit apart,
 * they get there one second after another. How far and how high, and all of them under the limb.
 */
const FROM = 133.9;
const FILE_S = 1.02;
const JUMPS = [
  { x: 4.7, height: 1.15 },
  { x: 4.4, height: 1.4 },
  { x: 5, height: 1 },
  { x: 4.5, height: 1.3 },
  { x: 4.7, height: 1.1 },
] as const;
const onSlope = (x: number) => Math.min(0, TOP.y - (x - TOP.at) * FALLS);
const loss: MomentDef = {
  id: "valley-they-follow",
  beats: [
    {
      seconds: (FROM - WAITS[0].x) / 1.08,
      walk: Object.fromEntries(FIVE.map((id, i) => [id, { x: FROM + 1, z: WAITS[i]!.z, y: onSlope(FROM + 1) }])),
      camera: { x: 131, z: 0 },
      elli: { face: { x: TOP.at, z: 0, y: 1 } },
    },
    ...FIVE.map((id, i) => ({
      seconds: FILE_S,
      // Down into the pit, where the branches hide it, and it is gone.
      leap: { [id]: { x: JUMPS[i]!.x, z: 0, height: JUMPS[i]!.height, fall: onSlope(FROM) - PIT.y } },
      camera: { x: 131, z: 0 },
      // It gives way under each as the next one jumps.
      objects: { "valley-heap": { state: i % 2 ? "middle-gives" : "near-gives" } },
    })),
    { seconds: 1.3, camera: { x: 131, z: 0 }, objects: { "valley-heap": { state: "still" } }, elli: { face: { ...HEAP, y: HEAP.y + 0.3 } } },
  ],
};

/**
 * The branches give way under her, close over her, and it goes dark. Where she fell in is where they
 * give. They still do once she is over: walking back off the bank would leave her down there for good.
 */
const falls = STRETCHES.map((s, i): { moment: MomentDef; hazard: HazardDef } => {
  const third = (BANK - FOOT.at) / 3;
  const x = [FOOT.at + third * i, FOOT.at + third * (i + 1)] as const;
  return {
    moment: { id: `valley-gives-${s}`, beats: [{ seconds: 1.1, objects: { "valley-heap": { state: `${s}-gives` } } }, { seconds: 1.4, objects: { "valley-heap": { state: "still" } } }] },
    hazard: { id: `valley-branches-${s}`, area: { x, z: [-3, 3] }, below: FOOT.y - 0.05, stage: `valley-gives-${s}`, fail: true },
  };
});

const text: Record<string, Line> = {
  valley: ["Valley", "Org"],
  "valley-heap": ["storm-felled branches", "tormimurd"],
  "valley-slope": ["a wooded slope", "metsane nõlv"],
  "valley-pine": ["an old pine", "vana mänd"],
};

export const forestScene: Scene = {
  text,
  locations: [{ id: VALLEY, name: "valley", kind: "exterior", view: "side", lane: 0, area: { x: [SEAM.brow, SHORE], z: [-6, WIDE[1]] }, distance: 1.25 }],
  turns: [{ id: "valley-turn", from: "clearing", to: VALLEY, area: { x: [118, 126], z: [-3, 3] }, begins: { x: 118.5, z: 0 }, settles: { x: 125.5, z: 0 } }],
  shapes: [
    level("valley-brow", [SEAM.brow, EDGE], 0),
    slope("valley-edge", TOP, { at: EDGE, y: 0 }),
    // In two lengths: how much room there is to hang beside a slope is read from the box round it.
    { ...slope("valley-side", FOOT, TOP, [BESIDE, WIDE[1]]), slippery: true },
    { ...slope("valley-under", BED, FOOT, [BESIDE, WIDE[1]]), slippery: true },
    slope("valley-side-back", FOOT, TOP, [WIDE[0], BESIDE]),
    { ...slope("valley-under-back", PIT, FOOT, [WIDE[0], BESIDE]), slippery: true },
    level("valley-bed", [BED.at, BANK - 1.95], BED.y, 1, [BESIDE, WIDE[1]]),
    level("valley-pit", [PIT.at, BANK - 1.95], PIT.y, 1, [WIDE[0], BESIDE]),
    { ...slope("valley-bank-side", { at: BANK - 1.95, y: BED.y }, LIP), slippery: true },
    slope("valley-lip", LIP, { at: BANK, y: DOWN }),
    // Down past the bed, so that it stops whoever is in the branches.
    level("valley-far-bank", [BANK, CLIMB], DOWN, 4.2),
    slope("valley-climb", { at: CLIMB, y: DOWN }, { at: FLAT, y: FLATS }),
    level("valley-flats", [FLAT, SHORE], FLATS),
    { id: "valley-bough", at: [(BOUGH.from + BOUGH.to) / 2, BOUGH.top - 0.1, 0], size: [BOUGH.to - BOUGH.from, 0.2, 0.3], colour: EARTH, grip: "branch", undrawn: true },
    // It is for hanging from: its needles over it keep her from climbing up on it.
    { id: "valley-over-the-bough", at: [(BOUGH.from + BOUGH.to) / 2, BOUGH.top + 0.6, 0], size: [BOUGH.to - BOUGH.from, 1, 0.5], undrawn: true },
    ...growth.shapes,
    ...pine.shapes,
  ],
  objects: [
    heap.object,
    growth.object,
    pine.object,
    {
      id: "valley-behind-her",
      name: "valley-heap",
      location: VALLEY,
      at: { x: LIP.at - 0.1, z: 0, y: DOWN },
      boxes: [{ at: [0, 1.6, 0], size: [0.2, 4.4, 6], colour: EARTH }],
      state: "open",
      solidIn: ["shut"],
      undrawn: true,
    },
  ],
  // Where the wood opens, the last of the sun comes through to the limb, and to whoever jumps for it, until night.
  sources: [{ id: "valley-last-sun", at: { x: 137.6, z: 1.4, y: -0.4 }, colour: "#ffb27a", strength: 9, reach: 6.5, active: (ctx) => ctx.world.facts.alone !== true }],
  arrivals: [
    // They stay at the edge and look after her, whether she stops there or goes straight over it.
    { id: "valley-over-the-brow", area: { x: [126.4, FOOT.at], z: [-3, 3] }, active: (ctx: LevelContext) => ctx.world.companions?.[FIVE[0]]?.doing === "following", act: () => ({ companions: waiting() }) },
    {
      id: "valley-landed",
      area: { x: [LIP.at + 0.15, FLAT], z: [-3, 3] },
      landed: true,
      act: (): Outcome => ({
        stage: loss.id,
        companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "away" as const }])),
        solve: "forest-crossed",
        // There is no way back into the branches: nothing is left there for her.
        objects: { "valley-behind-her": { state: "shut" } },
        checkpoint: "valley-far-side",
      }),
    },
    // The sun is still there as they jump. It goes down once she goes on alone.
    { id: "valley-on-alone", area: { x: [BANK + 2.6, SHORE], z: [-3, 3] }, active: (ctx) => ctx.solved("forest-crossed"), act: () => ({ facts: { alone: true } }) },
  ],
  moments: [loss, ...falls.map((f) => f.moment)],
  hazards: falls.map((f) => f.hazard),
  encounters: [{ id: "forest-crossed", area: { x: [TOP.at, BANK + 0.2], z: [-3, 3] } }],
  checkpoints: [
    { id: "valley-on-the-brow", location: VALLEY, at: { x: 128, z: 0 }, reach: { x: [126.5, 129], z: [-3, 3] } },
    { id: "valley-far-side", location: VALLEY, at: { x: BANK + 1.4, z: 0, y: DOWN } },
  ],
  land: {
    ground: [
      { shapes: ["valley-brow", "valley-edge"], of: "forest" },
      { shapes: ["valley-side", "valley-side-back", "valley-under", "valley-under-back", "valley-bed", "valley-pit"], of: "forest" },
      { shapes: ["valley-bank-side", "valley-lip", "valley-far-bank", "valley-climb", "valley-flats"], of: "meadow" },
    ],
    patches: [
      { of: "forest", in: { x: [112, 140.2], z: [-34, 12] } },
      { of: "forest", in: { x: [141, 156], z: [-34, -5] } },
      // Bare earth down the way she slides, and a narrower strip beside it.
      { of: "sand", in: { line: [{ x: 130.7, z: 0.05 }, { x: 131.6, z: -0.1 }, { x: 132.9, z: 0.05 }], width: 0.7 } },
      { of: "sand", in: { line: [{ x: 133.7, z: 0.15 }, { x: 134.8, z: 0 }, { x: 136, z: 0.1 }], width: 0.6 } },
    ],
    roads: [
      { line: [{ x: SEAM.brow, z: 0 }, { x: 127, z: 0.1 }, { x: 129.8, z: 0 }], width: ROAD },
      { line: [{ x: BANK + 1.6, z: 0 }, { x: 148, z: 0.2 }, { x: 155, z: -0.2 }, { x: SHORE, z: 0.1 }], width: ROAD },
    ],
    rises: [
      // The wide valley, far below the brow.
      { line: [{ x: 112, z: -84, y: -24 }, { x: 202, z: -84, y: -24 }], spread: 40 },
      { line: [{ x: 112, z: -64, y: -17 }, { x: 202, z: -64, y: -17 }], spread: 20 },
      { line: [{ x: 112, z: -48, y: -11 }, { x: 150, z: -44, y: -12 }, { x: 202, z: -56, y: -9 }], spread: 34 },
      // The brow's own shoulder, and the side it falls away along.
      { line: [{ x: 112, z: -17, y: 0.6 }, { x: 122, z: -13, y: 0.4 }, { x: 128, z: -8, y: 0 }], spread: 8 },
      { line: [{ x: 129.5, z: -7, y: -0.1 }, { x: FOOT.at, z: -7.5, y: FOOT.y - 0.3 }], spread: 4 },
      { line: [{ x: 129, z: -14, y: -2 }, { x: 134, z: -15, y: -6 }], spread: 6 },
      // The bed, down into the wide valley and out under the lane.
      { line: [{ x: 139.6, z: -3, y: BED.y + 0.6 }, { x: 139, z: -10, y: BED.y - 0.6 }, { x: 136, z: -26, y: -11 }], spread: 5 },
      { line: [{ x: 139.8, z: 3, y: BED.y + 0.3 }, { x: 140, z: 14, y: BED.y - 0.8 }], spread: 5 },
      // The far side, which the wood stands on, and which hides the lake until she is up on the flats.
      { line: [{ x: 143.5, z: -6, y: DOWN + 0.3 }, { x: 146, z: -10, y: DOWN + 0.6 }, { x: 152, z: -9, y: -1 }, { x: 166, z: -13, y: -0.1 }], spread: 6 },
    ],
    planting: [
      // Back from the brow, so that whoever stands at its edge stands before the sky.
      { in: { x: [112, 124.5], z: [-13, -4.5] }, density: 9, mix: { pine: 5, spruce: 2, birch: 1 } },
      { in: { x: [143, 153], z: [-13, -4.2] }, density: 14, mix: { pine: 4, spruce: 5 }, size: [0.95, 1.25] },
      { in: { x: [153, 168], z: [-13, -6] }, density: 7, mix: { spruce: 3, birch: 2, pine: 1 } },
      { in: [{ x: [112, 136], z: [-9, -1.6] }, { x: [142, 163], z: [-7, -1.4] }, { x: [120, 135.5], z: [1.6, 7] }, { x: [142, 163], z: [2, 8] }], density: 40, mix: { "tall-grass": 1 } },
      { in: [{ x: [143, 163], z: [-12, -2.4] }, { x: [114, 126], z: [-10, -3] }, { x: [131, 137], z: [-9, -4] }], density: 7, mix: { bush: 1 }, size: [0.6, 1] },
      { in: [{ x: [134, 143], z: [-12, -5] }], density: 14, mix: { "fallen-wood": 1 }, size: [0.8, 1.3] },
      // The ravine behind the heap: wet ground, close grown.
      { in: { x: [141, 148], z: [-24, -5.6] }, density: 14, mix: { alder: 3, bush: 6, spruce: 2 }, size: [0.55, 0.95] },
      { in: { x: [134, 142], z: [-16, -5.6] }, density: 14, mix: { bush: 1 }, size: [0.5, 0.9] },
      { in: { x: [135, 147], z: [-16, -5] }, density: 60, mix: { "tall-grass": 1 }, size: [0.9, 1.4] },
      { in: [{ x: [130, 146], z: [-10, -3] }], density: 6, mix: { stone: 1 }, size: [0.4, 1] },
    ],
    places: { [VALLEY]: { backdrop: "river-valley", open: true, fog: 0.5, mist: 0.4, light: 1.9 } },
  },
};
