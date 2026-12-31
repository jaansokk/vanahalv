// Bowls for a table where all are to eat: an old one with a chip out of its rim, clean ones that stand
// nested on a shelf, the porridge in them and its steam, and the sparks that they go in and come out of.
// They are a little larger than life, since they are seen from far off.

import type { BufferAttribute, BufferGeometry } from "three";
import { hash3 } from "../../random";
import type { MadeState, MadeThing, PartPose, PiecePose, Swarm } from "../contract";
import { toned } from "../growing";
import { ball, bent, hewn, merged, own, put, sheet, turned, type Drawn, type V2, type V3 } from "../kit";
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

/** Hardly there, in the middle of the sparks: it goes to this and comes from it. */
const IN_SPARKS: PartPose = { hidden: true, at: [0, 0.055, 0], scale: [0.06, 0.06, 0.06] };
/** How long the sparks rise round it before it goes in them, how fast it goes, and until they have gathered over it, in seconds. */
export const GOES = { stands: 0.45, takes: 0.3, seconds: 1.1 } as const;
/** `parts` as they go in the sparks, and with nothing there yet but these. */
const sparked = (...parts: string[]): Readonly<Record<string, MadeState>> => ({
  going: { label: "Going in sparks", seconds: GOES.takes, waits: Object.fromEntries(parts.map((p) => [p, GOES.stands])), parts: { ...Object.fromEntries(parts.map((p) => [p, IN_SPARKS])), porridge: SUNK, spoon: HIDDEN } },
  coming: { label: "Sparks where it will be", seconds: 0, parts: { ...Object.fromEntries(parts.map((p) => [p, IN_SPARKS])), porridge: IN_SPARKS, spoon: IN_SPARKS } },
});

const STATES: Readonly<Record<string, MadeState>> = {
  empty: { label: "Empty", parts: { porridge: SUNK, spoon: HIDDEN } },
  ...sparked("bowl"),
  full: { label: "Full, a spoon in it", seconds: 0.3 },
  landed: { label: "Full, the sparks it came in flying apart", seconds: 0.3 },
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

const wisps = (): Drawn => ({
  surface: "steam",
  geometry: merged([0, 1].map((k) => sheet(3, 7, (u, v) => {
    const w = 0.032 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.02)) ** 0.7;
    const s = (u - 0.5) * 2 * w;
    const sway = 0.02 * Math.sin(v * 5 + k * 2);
    return k === 0 ? [s + sway, (v - 0.5) * 0.2, 0.01 * Math.sin(v * 7)] : [0.01 * Math.sin(v * 6), (v - 0.5) * 0.17, s + sway];
  }))),
});
/** Wisp `i` of the steam over a place `y` metres up: it rises slowly, swells, thins and is gone. */
const wisp = (i: number, y: number, seconds: number, rises: boolean): PiecePose => {
  const round = seconds / STEAM.lasts + i / STEAM.count;
  const [n, t] = [Math.floor(round), round % 1];
  const c = (k: number) => hash3(i + 0.4, n, k + 0.2);
  const a = c(1) * TURN;
  const far = 0.075 * Math.sqrt(c(2));
  // None as it begins and as it ends, and wider as it thins.
  const there = rises ? Math.sin(Math.PI * t) ** 0.8 * Math.min(1, seconds * 1.5) : 0;
  const turn = a + t * 1.4;
  return { at: [Math.cos(a) * far + 0.03 * Math.sin(t * 4 + i), y + 0.06 + STEAM.up * t, Math.sin(a) * far], turn: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)], size: [there * (0.6 + 0.9 * t), 0.55 + 0.75 * t, there * (0.6 + 0.9 * t)] };
};
const steam = (y: number, states: readonly string[]): Swarm => ({
  kinds: () => [wisps()],
  count: STEAM.count,
  shownIn: states,
  moving: Object.fromEntries(states.map((s) => [s, Infinity])),
  comes: () => 1,
  at: (i, state, seconds) => wisp(i, y, seconds, states.includes(state)),
});

/** How many sparks there are, and how high over a thing's foot they gather when it is gone, or come from. */
const SPARKS = { count: 40, over: 0.36 } as const;
export const SPARKS_OVER = SPARKS.over;
const spark = (): Drawn => ({ surface: "flame", geometry: hewn(0.034, 0.034, 0.034, 0.011, 0.002) });
const GONE = 0.001;
/** Spark `i` in the cloud that they are together, about its middle. */
const inCloud = (i: number, seconds: number): V3 => {
  const c = (k: number) => hash3(i + 0.7, k, 9.1);
  const [a, r, up] = [c(1) * TURN + seconds * (3 + 3 * c(2)), 0.03 + 0.09 * c(3), 0.075 * Math.sin(c(4) * TURN + seconds * 4)];
  return [Math.cos(a) * r, up, Math.sin(a) * r];
};
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const tumbling = (i: number, seconds: number): PiecePose["turn"] => {
  const [half, about] = [i * 0.85 + seconds * 2.5, i * 2.3];
  return [Math.cos(about) * Math.sin(half), 0, Math.sin(about) * Math.sin(half), Math.cos(half)];
};

/** Spark `i` about a thing on its foot: up and round it as it goes, down round where it comes, and off to all sides once it is there. */
const sparkAt = (i: number, state: string, seconds: number): PiecePose => {
  const c = (k: number) => hash3(i + 0.7, k, 3.3);
  const turn = tumbling(i, seconds);
  if (state === "going") {
    const begins = 0.5 * c(1);
    const t = Math.min(1, Math.max(0, (seconds - begins) / (GOES.seconds - begins)));
    const a = c(2) * TURN + 5 * t;
    const r = (0.2 + 0.12 * c(3)) * (1 - 0.3 * t);
    const round: V3 = [Math.cos(a) * r, 0.02 + SPARKS.over * t, Math.sin(a) * r];
    const [x, y, z] = inCloud(i, seconds);
    return { at: mix(round, [x, y + SPARKS.over, z], t ** 3), turn, size: seconds < begins ? GONE : (0.6 + 0.6 * c(4)) * Math.min(1, t * 6) };
  }
  // Round its rim, once they have come down.
  const [a, r] = [c(2) * TURN, 0.15 + 0.05 * c(3)];
  if (state === "coming") {
    const t = Math.min(1, seconds / 0.35);
    const [x, y, z] = inCloud(i, seconds);
    const at = a - 3 * (1 - t);
    return { at: mix([x, y + SPARKS.over, z], [Math.cos(at) * r, 0.03 + 0.1 * c(5), Math.sin(at) * r], t * t * (3 - 2 * t)), turn, size: (0.6 + 0.6 * c(4)) * Math.min(1, 0.2 + t * 3) };
  }
  const lasts = 0.6 + 0.6 * c(6);
  if (state !== "landed" || seconds >= lasts) return { at: [0, 0.1, 0], turn, size: GONE };
  const out = 1 - Math.exp(-3.4 * seconds);
  const far = r + (0.08 + 0.2 * c(7)) * out;
  return { at: [Math.cos(a + 0.7 * out) * far, Math.max(0.01, 0.03 + 0.1 * c(5) + (0.18 + 0.4 * c(8)) * out - 0.5 * seconds * seconds), Math.sin(a + 0.7 * out) * far], turn, size: (0.6 + 0.6 * c(4)) * (1 - (seconds / lasts) ** 2) };
};
/** The steam of a full bowl, and the sparks. */
const hotAndSparks: Swarm = {
  kinds: () => [spark(), wisps()],
  count: 2 * SPARKS.count,
  shownIn: ["going", "coming", "landed", "warm"],
  moving: { going: GOES.seconds, coming: Infinity, landed: Infinity, warm: Infinity },
  comes: () => 1,
  at: (i, state, seconds) => {
    if (i % 2 === 0) return sparkAt(i >> 1, state, seconds);
    return i >> 1 < STEAM.count ? wisp(i >> 1, FILLED.y, seconds, state === "landed" || state === "warm") : { at: [0, FILLED.y, 0], turn: [0, 0, 0, 1], size: GONE };
  },
};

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
  swarm: hotAndSparks,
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
  draw: () => [{ surface: "woodScrubbed", part: "bowl", geometry: bowl({ tone: 1.2, dark: 0.84 }) }, ...porridge()],
  states: STATES,
  swarm: hotAndSparks,
  body: [BODY],
  references: REFERENCES,
  changed: "Larger, 30 cm across, and paler, as if new.",
  guessed: "The spoon.",
};

/** How much higher each bowl of a pile stands than the one it is in. */
const NEST = 0.034;
/** Where the uppermost of `n` nested bowls stands, for whoever takes it off: how high its foot is over the pile's. */
export const topOf = (n: number): number => (n - 1) * NEST;
/** So many of them, straight in one another. */
const straight = (n: number): Readonly<Record<string, PartPose>> => Object.fromEntries([2, 3, 4].flatMap((k) => (k > n ? [[`bowl-${k}`, HIDDEN]] : [])));
const COUNTS = [["four", 4], ["three", 3], ["two", 2], ["one", 1]] as const;
const { going } = sparked("bowl-1", "bowl-2", "bowl-3");

const bowlStack: MadeThing = {
  id: "bowl-stack",
  name: "Clean bowls, one inside the next",
  category: "prop",
  settings: ["house"],
  carry: true,
  draw: () => [1, 2, 3, 4].map((k) => ({ surface: "woodScrubbed" as const, part: `bowl-${k}`, geometry: put(bowl({ tone: 1.14 + 0.1 * (k % 2), dark: 0.84 }), [0, (k - 1) * NEST, 0], [0, k * 1.3, 0]) })),
  states: {
    // The top one lies askew, for a hand to take, and the others lean a little with it.
    four: { label: "Four, the top one askew", parts: { "bowl-4": { turn: [0.05, 0, -0.2], about: [0, 3 * NEST, 0], at: [0.012, 0.016, 0.004] }, "bowl-3": { turn: [0, 0, 0.03], about: [0, 2 * NEST, 0] } } },
    three: { label: "Three, settled", seconds: 0.35, parts: straight(3) },
    two: { label: "Two", seconds: 0.35, parts: straight(2) },
    one: { label: "One", seconds: 0.35, parts: straight(1) },
    going: { ...going!, label: "Three, going in sparks", parts: { "bowl-1": IN_SPARKS, "bowl-2": IN_SPARKS, "bowl-3": IN_SPARKS, "bowl-4": HIDDEN } },
  },
  swarm: { kinds: () => [spark()], count: SPARKS.count, shownIn: ["going"], moving: { going: GOES.seconds }, comes: () => 1, at: sparkAt },
  body: COUNTS.map(([state, n]) => ({ at: [0, (BOWL.high + topOf(n)) / 2, 0] as V3, size: [0.296, BOWL.high + topOf(n), 0.29] as V3, in: n === 3 ? [state, "going"] : [state] })),
  references: REFERENCES,
  changed: "Four alike, one inside the next.",
  guessed: "How they stand.",
};

/** They keep together as they fly, those behind smaller, with their tail towards -x: whoever sends them turns them. */
const flyingSparks: MadeThing = {
  id: "flying-sparks",
  name: "Sparks that fly together",
  category: "prop",
  settings: ["house", "yard"],
  draw: () => [],
  states: { flying: { label: "Flying", seconds: 0 } },
  swarm: {
    kinds: () => [spark()],
    count: SPARKS.count,
    shownIn: ["flying"],
    moving: { flying: Infinity },
    comes: () => 1,
    at: (i, _state, seconds) => {
      const back = (i / SPARKS.count) ** 2 * Math.min(1, 0.2 + seconds * 2);
      const [x, y, z] = inCloud(i, seconds);
      return { at: [x * (1 - 0.5 * back) - 0.5 * back, y * (1 + back) - 0.06 * back, z * (1 - 0.3 * back)], turn: tumbling(i, seconds), size: (0.6 + 0.6 * hash3(i + 0.7, 4, 3.3)) * (1 - 0.6 * back) };
    },
  },
  body: [{ at: [0, 0, 0], size: [0.2, 0.15, 0.2] }],
  references: [],
  changed: "",
  guessed: "All of it: a small cloud of sparks with a tail.",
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

export default [chippedBowl, cleanBowl, bowlStack, porridgeSteam, flyingSparks];
