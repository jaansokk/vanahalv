// Bowls for a table where all are to eat: an old one with a chip out of its rim, clean ones that stand
// nested on a shelf, the porridge that comes up in them, and its steam. They are a little larger than
// life, since they are seen from far off.

import type { BufferAttribute, BufferGeometry } from "three";
import { hash3 } from "../../random";
import type { MadeState, MadeThing, PartPose, Swarm } from "../contract";
import { toned } from "../growing";
import { ball, bent, merged, own, put, sheet, turned, type Drawn, type V2, type V3 } from "../kit";
import { across } from "./furniture";
import { filling, flowing, inMuseum } from "./vessels";

const TURN = Math.PI * 2;

/** The rim's outer radius, how high it is, and the wood's thickness there. */
const BOWL = { r: 0.148, high: 0.118, rim: 0.016 } as const;
/** How high the porridge stands at the bowl's side, and how much higher in the middle. */
const FILLED = { y: 0.094, heap: 0.016 } as const;
/** The chip: where round the rim its middle is, in radians from +x to +z, how far it goes to either side, in metres, and how deep. */
const CHIP = { at: Math.PI / 2, wide: 0.05, deep: 0.046 } as const;

/** What is left of the rim's height at an angle: broken off in two bites, the wood split down along its grain between them. */
function chipped(a: number): number {
  const out = Math.abs(a - CHIP.at) * BOWL.r;
  if (out >= CHIP.wide) return BOWL.high;
  const s = (a - CHIP.at) * BOWL.r;
  return BOWL.high - CHIP.deep * (1 - (out / CHIP.wide) ** 2.4) * (0.86 + 0.14 * Math.cos(s * 160 + 1));
}

/** A turned bowl, dark inside from use by `dark`. With a `chip`, its rim is broken towards +z, and the wood there is pale. */
function bowl({ chip = false, tone = 1, dark = 0.66 } = {}): BufferGeometry {
  const { r, high, rim } = BOWL;
  const outline: V2[] = [[0, 0.003], [0.052, 0.003], [0.056, 0], [0.068, 0.003], [0.097, 0.022], [0.121, 0.05], [0.136, 0.078], [0.1395, 0.088], [r, 0.094], [r, 0.107], [r - 0.003, high - 0.002], [r - rim * 0.5, high], [r - rim, high - 0.004], [r - rim - 0.004, 0.088], [0.112, 0.056], [0.084, 0.032], [0.05, 0.02], [0, 0.017]];
  const g = turned(flowing(outline, chip ? 2 : 1), chip ? 60 : 30);
  const at = g.getAttribute("position") as BufferAttribute;
  const grain = g.getAttribute("grain") as BufferAttribute;
  const face = g.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const inside = face.getX(i) * x + face.getZ(i) * z < 0 && y > 0.014;
    const line = Math.abs(y - 0.0885) < 0.003;
    grain.setW(i, grain.getW(i) * tone * (inside ? dark : line ? 0.66 : 1));
  }
  if (!chip) return across(g, 1, 0.97);
  for (let i = 0; i < at.count; i++) {
    const top = chipped(Math.atan2(at.getZ(i), at.getX(i)));
    if (at.getY(i) < top - 0.001) continue;
    if (top < high) {
      // Bitten into from the outside too, so that it shows from above.
      const k = 1 - 0.15 * Math.sqrt((high - top) / CHIP.deep);
      grain.setW(i, 2.3);
      at.setX(i, at.getX(i) * k);
      at.setZ(i, at.getZ(i) * k);
    }
    at.setY(i, Math.min(at.getY(i), top + 0.004 * hash3(Math.round(at.getX(i) * 300), 1, Math.round(at.getZ(i) * 300)) * (top < high ? 1 : 0)));
  }
  g.deleteAttribute("normal");
  g.computeVertexNormals();
  return across(own(g), 1, 0.97);
}

/** A wooden spoon that stands in the porridge, leaning on the rim: its bowl is under. */
const spoon = (): BufferGeometry => merged([
  bent([[-0.03, 0.085, -0.02], [-0.062, 0.15, -0.045], [-0.1, 0.225, -0.072]], (t) => 0.0095 - 0.0015 * t, 7, 8),
  put(ball(0.0125, [1, 1.1, 1], 0.05, 1), [-0.1, 0.227, -0.072]),
]);

const HIDDEN: PartPose = { hidden: true };
/** The porridge sunk to the bottom, where it comes up from. */
const SUNK: PartPose = { hidden: true, at: [0, -0.052, 0], scale: [0.62, 1, 0.62] };
/** Scraped out but for what sticks to the bottom. */
const SCRAPED: PartPose = { at: [0, -0.059, 0], scale: [0.6, 0.9, 0.6] };

const STATES: Readonly<Record<string, MadeState>> = {
  empty: { label: "Empty", parts: { porridge: SUNK, spoon: HIDDEN } },
  steaming: { label: "Filling, among the coals", seconds: 1.6, parts: { spoon: HIDDEN } },
  full: { label: "Full, a spoon in it", seconds: 0.3 },
  warm: { label: "Full, its steam rising", seconds: 0.3 },
  /** The spoon is in the hand of whoever eats. */
  eating: { label: "Full, somebody eating from it", seconds: 0.3, parts: { spoon: HIDDEN } },
  held: { label: "Empty, in somebody's hands", seconds: 0.3, parts: { porridge: SUNK, spoon: HIDDEN } },
  brought: { label: "Full, in somebody's hands", seconds: 0.3 },
  eaten: { label: "Eaten", seconds: 0.8, parts: { porridge: SCRAPED, spoon: { turn: [0.5, 0.4, 0.62], about: [-0.03, 0.085, -0.02], at: [-0.03, -0.018, 0] } } },
};

/** Turned upside down on its rim. */
const OVER: MadeState = { label: "Turned over", seconds: 0.5, parts: { bowl: { turn: [Math.PI, 0, 0], about: [0, BOWL.high / 2, 0], arc: [0, 0.16, 0] }, porridge: SUNK, spoon: HIDDEN } };

/** How many wisps of steam there are, how long each lasts, in seconds, and how far it goes up. */
const STEAM = { count: 7, lasts: 3.6, up: 0.34 } as const;

/** Thin steam that rises slowly over a place `y` metres up, in `states`: each wisp swells, thins and is gone. */
const steam = (y: number, states: readonly string[]): Swarm => ({
  kinds: () => [{
    surface: "steam",
    geometry: merged([0, 1].map((k) => sheet(3, 7, (u, v) => {
      const w = 0.032 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.02)) ** 0.7;
      const s = (u - 0.5) * 2 * w;
      const sway = 0.02 * Math.sin(v * 5 + k * 2);
      return k === 0 ? [s + sway, (v - 0.5) * 0.2, 0.01 * Math.sin(v * 7)] : [0.01 * Math.sin(v * 6), (v - 0.5) * 0.17, s + sway];
    }))),
  }],
  count: STEAM.count,
  shownIn: states,
  moving: Object.fromEntries(states.map((s) => [s, Infinity])),
  comes: () => 1,
  at: (i, state, seconds) => {
    const round = seconds / STEAM.lasts + i / STEAM.count;
    const [n, t] = [Math.floor(round), round % 1];
    const c = (k: number) => hash3(i + 0.4, n, k + 0.2);
    const a = c(1) * TURN;
    const far = 0.075 * Math.sqrt(c(2));
    // None as it begins and as it ends, and wider as it thins.
    const there = states.includes(state) ? Math.sin(Math.PI * t) ** 0.8 * Math.min(1, seconds * 1.5) : 0;
    const turn = a + t * 1.4;
    return { at: [Math.cos(a) * far + 0.03 * Math.sin(t * 4 + i), y + 0.06 + STEAM.up * t, Math.sin(a) * far], turn: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)], size: [there * (0.6 + 0.9 * t), 0.55 + 0.75 * t, there * (0.6 + 0.9 * t)] };
  },
});

const REFERENCES = [
  inMuseum("puukauss, ERM 5878", 552349, "undated, collected in 1912", "The shape: deep and round on a small foot, a thick rim that stands out over a turned line, and an inside gone dark"),
  inMuseum("puukauss, ERM A 73:13", 543813, "undated, collected in 1920", "Its pale scrubbed wood, and how a dried bowl splits at the rim"),
];
const porridge = (): Drawn[] => [
  { surface: "porridge", part: "porridge", geometry: toned(across(filling(0.131, FILLED.y, FILLED.heap, 0.006, 7, 28), 1, 0.97), 1.2) },
  { surface: "woodPale", part: "spoon", geometry: spoon() },
];
const BODY = { at: [0, 0.06, 0] as V3, size: [0.296, 0.12, 0.29] as V3 };

const chippedBowl: MadeThing = {
  id: "chipped-bowl",
  name: "Old bowl with a chip out of its rim",
  category: "prop",
  settings: ["house", "yard"],
  carry: true,
  draw: () => [{ surface: "woodVessel", part: "bowl", geometry: bowl({ chip: true, tone: 0.86, dark: 0.6 }) }, ...porridge()],
  states: { ...STATES, over: OVER },
  swarm: steam(FILLED.y, ["steaming", "warm"]),
  body: [BODY],
  references: REFERENCES,
  changed: "Larger, 30 cm across, and with a piece as long as a finger broken out of its rim.",
  guessed: "The chip, and the spoon.",
};

const cleanBowl: MadeThing = {
  id: "clean-bowl",
  name: "Clean bowl",
  category: "prop",
  settings: ["house", "yard"],
  carry: true,
  draw: () => [{ surface: "woodScrubbed", geometry: bowl({ tone: 1.2, dark: 0.84 }) }, ...porridge()],
  states: STATES,
  swarm: steam(FILLED.y, ["steaming", "warm"]),
  body: [BODY],
  references: REFERENCES,
  changed: "Larger, 30 cm across, and paler, as if new.",
  guessed: "The spoon.",
};

/** How much higher each bowl of a pile stands than the one it is in. */
const NEST = 0.034;
/** Where the uppermost of `n` nested bowls stands, for whoever takes it off: how high its foot is over the pile's. */
export const topOf = (n: number): number => (n - 1) * NEST;
/** So many of them, straight in one another, and porridge in the uppermost if it is `hot`. */
const straight = (n: number, hot = false): Readonly<Record<string, PartPose>> => ({
  ...Object.fromEntries([2, 3, 4].flatMap((k) => (k > n ? [[`bowl-${k}`, HIDDEN]] : []))),
  porridge: hot ? { at: [0, topOf(n), 0] } : { ...SUNK, at: [0, topOf(n) - 0.052, 0] },
});
const COUNTS = [["four", 4], ["three", 3], ["two", 2], ["one", 1]] as const;

const bowlStack: MadeThing = {
  id: "bowl-stack",
  name: "Clean bowls, one inside the next",
  category: "prop",
  settings: ["house"],
  carry: true,
  draw: () => [...[1, 2, 3, 4].map((k) => ({ surface: "woodScrubbed" as const, part: `bowl-${k}`, geometry: put(bowl({ tone: 1.14 + 0.1 * (k % 2), dark: 0.84 }), [0, (k - 1) * NEST, 0], [0, k * 1.3, 0]) })), porridge()[0]!],
  states: {
    // The top one lies askew, for a hand to take, and the others lean a little with it.
    four: { label: "Four, the top one askew", parts: { ...straight(4), "bowl-4": { turn: [0.05, 0, -0.2], about: [0, 3 * NEST, 0], at: [0.012, 0.016, 0.004] }, "bowl-3": { turn: [0, 0, 0.03], about: [0, 2 * NEST, 0] } } },
    three: { label: "Three, settled", seconds: 0.35, parts: straight(3) },
    two: { label: "Two", seconds: 0.35, parts: straight(2) },
    one: { label: "One", seconds: 0.35, parts: straight(1) },
    "hot-three": { label: "Three, filling among the coals", seconds: 1.6, parts: straight(3, true) },
    ...Object.fromEntries(COUNTS.slice(1).map(([name, n]) => [`brought-${name}`, { label: `${name[0]!.toUpperCase()}${name.slice(1)}, in somebody's hands`, seconds: 0.2, parts: straight(n, true) }])),
  },
  swarm: steam(FILLED.y + topOf(3), ["hot-three"]),
  body: COUNTS.map(([name, n]) => ({ at: [0, (BOWL.high + topOf(n)) / 2, 0] as V3, size: [0.296, BOWL.high + topOf(n), 0.29] as V3, in: [name, ...(n < 4 ? [`brought-${name}`] : []), ...(n === 3 ? ["hot-three"] : [])] })),
  references: REFERENCES,
  changed: "Four alike, one inside the next.",
  guessed: "How they stand.",
};

const porridgeSteam: MadeThing = {
  id: "porridge-steam",
  name: "Steam from hot food",
  category: "prop",
  settings: ["house"],
  draw: () => [],
  states: { rising: { label: "Rising" }, gone: { label: "Gone", seconds: 0.4 } },
  swarm: steam(0, ["rising"]),
  body: [{ at: [0, 0.2, 0], size: [0.1, 0.4, 0.1] }],
  references: [],
  changed: "",
  guessed: "All of it: a few thin wisps that rise slowly.",
};

export default [chippedBowl, cleanBowl, bowlStack, porridgeSteam];
