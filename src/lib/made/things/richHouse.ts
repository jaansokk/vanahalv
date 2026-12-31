// The front door and the windows of the catalogue's `house_two_rooms`, for a level that sees it only
// from outside, by night: a door with a wooden latch a child can lift, and panes behind every sash, dark
// but for the two of the east room, where a fire burns.

import type { MadeState, MadeThing, PartPose, Reference, Swarm } from "../contract";
import { DOOR as HUNG, HELD_OPEN, pulledAt, PULLS, pushedAt, PUSHES } from "../doorSwing";
import { ball, cut, hewn, mirrored, put, rod, sheet, smooth, type Drawn, type V2, type V3 } from "../kit";
import { plankDoor, toned } from "../logs";
import { hash3 } from "../../random";
import { WALLS, WINDOW } from "../../walkIn/houseTwoRooms";
import { flatTone } from "./light";
import { drift } from "./poorHouse";

const MUIS = "https://www.muis.ee/museaalview/";
const LATCH: Reference = { title: "Hiidlaste rändpüügimaja, eluruumi- ja esikuvahelise ukse puust link ja käepide (EVM F 91:26)", maker: "Olimpi Korzjukov, Juta Saron", year: "1967", collection: "Eesti Vabaõhumuuseum", url: `${MUIS}3065124`, licence: "CC BY 4.0", took: "A flat wooden bar that turns on a round peg at its broad end, its free end held behind a bent staple, a small peg to lift it by, one under it to rest on, and an upright stick for a handle over it" };

// ---- The door.

/** The doorway it fits, 1 m wide and 1.9 m high: its origin is the middle of the sill, in the wall's middle, and it faces +z. */
const DOOR = { wide: 0.985, high: 1.885, z: 0.075 } as const;
const EDGE = -0.4925;
const HINGE: V3 = [HUNG.hinge.x, 0, HUNG.hinge.z];
/** Where a hand lifts the latch, over the sill. */
export const LATCH_AT: V3 = [-0.4, 1.05, DOOR.z + 0.08];
const PIVOT: V3 = [-0.2, 1.05, DOOR.z + 0.03];
const FACE = DOOR.z + 0.021;

const GONE: PartPose = { at: [0, -1.97, 0.16], turn: [0.5, 0, 0], about: [0, 2.03, 0.18], hidden: true };
const swung = (turn: number): PartPose => ({ turn: [0, turn, 0], about: HINGE });
/** The latch on the door as it swings, its bar lifted by so much as well. */
const latchOn = (turn: number, up = 0): PartPose => {
  const [x, z] = [PIVOT[0] - HINGE[0], PIVOT[2] - HINGE[2]];
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  return { turn: [0, turn, up], about: PIVOT, at: [x * c + z * n - x, 0, -x * n + z * c - z] };
};
/** How far the bar turns up as somebody lifts it. */
const UP = -0.33;
/** While he has it in his hand it swings only as he moves it. The bar drops back as it opens. */
const pulled = { leaf: (u: number) => swung(-pulledAt(u)), latch: (u: number, was: string) => latchOn(-pulledAt(u), was === "latch-up" ? UP * Math.max(0, 1 - Math.max(0, u - PULLS.from) / 0.2) : 0) };
const fromHeld = (way: (u: number) => PartPose) => (u: number, was: string) => (was === "held" ? way(u) : null);
const pushed = { leaf: fromHeld((u) => swung(-pushedAt(u))), latch: fromHeld((u) => latchOn(-pushedAt(u))) };

/** Snow off the lintel, half of it at one knock and half at the next. It lies on the sill until its turn comes again. */
const FLAKES = 28;
/** After how many seconds it comes off: as somebody knocks, or as the door slams. */
const COMES_OFF: Readonly<Record<string, number>> = { shaken: 0, "shaken-again": 0, "latch-up": 0, slammed: PUSHES.seconds * PUSHES.to };
const flakes: Swarm = {
  kinds: () => [{ surface: "snowField", geometry: ball(0.026, [1, 0.75, 1], 0.3, 1) }],
  count: FLAKES,
  shownIn: ["shaken", "shaken-again", "latch-up", "held", "slammed", "open"],
  moving: { shaken: 1.5, "shaken-again": 1.5, "latch-up": 1.5, slammed: PUSHES.seconds + 1.5 },
  comes: () => 1,
  at: (i, state, seconds) => {
    const c = (k: number) => hash3(i * 1.9 + 0.7, k, 8.3);
    const falls = state in COMES_OFF && (state === "shaken-again" ? i % 2 === 1 : state === "latch-up" || i % 2 === 0);
    // Not all at once: a handful, and then what trickles after it.
    const t = falls ? Math.max(0, seconds - COMES_OFF[state]! - 0.7 * c(1) ** 2) : 9;
    const drop = 2.02 - 0.02;
    const y = Math.max(0.02, 0.02 + drop - 3.4 * t * t);
    const far = Math.min(t, Math.sqrt(drop / 3.4));
    return { at: [0.95 * (c(2) - 0.5) + 0.12 * (c(3) - 0.5) * far, y, 0.15 + 0.1 * c(4) + 0.22 * far * c(5)], turn: [0, 0, 0, 1], size: t > 0 ? 0.6 + 0.9 * c(6) : 0 };
  },
};
const latchDoor: MadeThing = {
  id: "latch-door",
  name: "Plank door with a wooden latch",
  category: "building",
  settings: ["house", "yard"],
  draw: () => {
    const out: Drawn[] = [];
    for (const d of plankDoor({ wide: DOOR.wide, high: DOOR.high, seed: 31, board: 0.24, tone: 1.3, rows: [0.14, 0.93] })) out.push({ ...d, part: "leaf", geometry: put(mirrored(d.geometry, "x"), [-EDGE, 0, DOOR.z]) });
    // The bar, broad where it turns, and the peg to lift it by.
    const bar: V2[] = [[0.045, -0.02], [0.07, 0], [0.045, 0.024], [0, 0.032], [-0.1, 0.022], [-0.275, 0.017], [-0.275, -0.015], [-0.1, -0.022], [0, -0.032]];
    out.push({ surface: "woodPale", part: "latch", geometry: put(cut(bar, 0.026, [], 0.004), [PIVOT[0], PIVOT[1], FACE + 0.016]) });
    out.push({ surface: "woodDark", part: "latch", geometry: rod([-0.4, 1.05, FACE + 0.02], [-0.4, 1.056, FACE + 0.085], 0.016, 0.019, 7) });
    // On the leaf: the peg it turns on, the one it rests on, the staple that keeps it to the door, and the handle.
    out.push({ surface: "woodDark", part: "leaf", geometry: rod([PIVOT[0], PIVOT[1], FACE - 0.01], [PIVOT[0], PIVOT[1], FACE + 0.05], 0.018, 0.016, 8) });
    out.push({ surface: "woodDark", part: "leaf", geometry: rod([-0.34, 1.018, FACE - 0.01], [-0.34, 1.018, FACE + 0.04], 0.013, 0.013, 6) });
    for (const y of [1.0, 1.13]) out.push({ surface: "iron", part: "leaf", geometry: rod([-0.445, y, FACE - 0.01], [-0.445, y, FACE + 0.045], 0.007, 0.007, 5) });
    out.push({ surface: "iron", part: "leaf", geometry: rod([-0.445, 1.0, FACE + 0.043], [-0.445, 1.13, FACE + 0.043], 0.007, 0.007, 5) });
    out.push({ surface: "woodPale", part: "leaf", geometry: toned(rod([-0.375, 1.19, FACE + 0.055], [-0.37, 1.52, FACE + 0.055], 0.019, 0.017, 8), 0.8) });
    for (const y of [1.225, 1.485]) out.push({ surface: "woodDark", part: "leaf", geometry: rod([-0.373, y, FACE - 0.01], [-0.373, y, FACE + 0.06], 0.012, 0.012, 6) });
    // The catch on the frame, that the bar's end lies behind.
    out.push({ surface: "woodDark", geometry: put(hewn(0.05, 0.12, 0.022, 0.004, 0.001), [-0.51, 1.045, FACE + 0.045]) }, { surface: "woodDark", geometry: put(hewn(0.022, 0.12, 0.08, 0.004, 0.001), [-0.512, 1.045, FACE + 0.015]) });
    // Snow the wind has laid along the frame's top, thick enough in the middle to fall when somebody knocks.
    out.push({ surface: "snowField", geometry: put(drift(0.5, 0.11, 0.06, 5), [-0.36, 2.02, 0.12]) }, { surface: "snowField", geometry: put(drift(0.42, 0.1, 0.05, 6), [0.42, 2.02, 0.12]) });
    out.push({ surface: "snowField", part: "loose", geometry: put(drift(0.62, 0.14, 0.09, 7), [0.02, 2.02, 0.11]) });
    return out;
  },
  states: {
    shut: { label: "Shut", seconds: 0.8 },
    shaken: { label: "Shut, some of the snow shaken off", parts: { loose: GONE }, takes: { loose: 0.55 } },
    // At each knock after that a little more comes off.
    "shaken-again": { label: "Shut, and shaken once more", parts: { loose: GONE } },
    "latch-up": { label: "The latch lifted", seconds: 0.25, parts: { loose: GONE, latch: { turn: [0, 0, UP], about: PIVOT } }, takes: { loose: 0.55 } },
    held: { label: "Held open from inside", seconds: PULLS.seconds, parts: { loose: GONE, leaf: swung(-HELD_OPEN), latch: latchOn(-HELD_OPEN) }, takes: { loose: 0.1 }, goes: pulled },
    slammed: { label: "Shut again from inside", seconds: PUSHES.seconds, parts: { loose: GONE }, goes: pushed },
    open: { label: "Open", seconds: 0.9, parts: { loose: GONE, leaf: swung(-1.58), latch: swung(-1.58) } },
  },
  swarm: flakes,
  body: [
    { at: [0, DOOR.high / 2, DOOR.z], size: [1, DOOR.high, 0.09], in: ["shut", "shaken", "shaken-again", "latch-up", "slammed"] },
    { at: [0.49, DOOR.high / 2, DOOR.z - 0.52], size: [0.08, DOOR.high, 0.98], in: ["open"] },
    // Out of whoever's way who stands behind it, as a box can't stand aslant.
    { at: [0.42, DOOR.high / 2, DOOR.z - 0.3], size: [0.2, DOOR.high, 0.5], in: ["held"] },
  ],
  references: [LATCH],
  changed: "The latch sits at 1.05 m, where a child reaches it, and its bar is a third larger than the one in the photograph.",
  guessed: "That a Seto house's front door had such a latch: the photograph is of an inner door from Hiiumaa. The snow.",
};

// ---- The windows.

/** The panes' foot over the ground, where the origin is, over the house's middle. */
export const PANES = WINDOW.bottom - 0.05;
const windowsOf = Object.values(WALLS).flatMap((w) => w.windows);
/** Those of the east room that aren't at its back: two in front, and one in its gable. */
const lit = windowsOf.filter((w) => w.at > 0 && (w.axis === "z" || w.mid > 0));
/** Where they are: along the front from the porch on, and along the gable. */
export const LIT = { front: lit.filter((w) => w.axis === "x").map((w) => w.mid), gable: lit.filter((w) => w.axis === "z").map((w) => ({ x: w.at, z: w.mid })) } as const;

/** Which of the lit ones are dark in each state, counted from the porch on and round to the gable: they go out in that order, and come back in it. */
const DARK: Readonly<Record<string, readonly number[]>> = { lit: [], "one-out": [0], "two-out": [0, 1], dark: [0, 1, 2], "one-back": [1, 2], "two-back": [2] };
/** How strongly the lit window `i` shines in each state, from 0 to 1, for a level's lights that come out of it. */
export const shines = (i: number): Record<string, number> => Object.fromEntries(Object.entries(DARK).map(([state, dark]) => [state, dark.includes(i) ? 0 : 1]));
const windowState = (label: string, state: string): MadeState => ({ label, seconds: 0.7, parts: Object.fromEntries(DARK[state]!.map((i) => [`lit-${i}`, { light: 0 }])) });

const richWindows: MadeThing = {
  id: "rich-windows",
  name: "Panes for a house with two rooms, those of one room lit",
  category: "building",
  settings: ["house", "yard"],
  draw: () => {
    const out: Drawn[] = [];
    const tall = WINDOW.top - WINDOW.bottom;
    for (const w of windowsOf) {
      const flip = (w.axis === "x") === (w.facing < 0);
      const pane = (off: number, n: number) => sheet(n, n, (u, v): V3 => {
        const along = w.mid + (u - 0.5) * WINDOW.wide;
        const y = WINDOW.bottom - PANES + v * tall;
        const at = w.at + w.facing * off;
        return w.axis === "x" ? [along, y, at] : [at, y, along];
      }, { flip: !flip });
      out.push({ surface: "paneDark", geometry: pane(0.036, 1) });
      if (!lit.includes(w)) continue;
      // The fire is low and to one side of the room: they are brightest at the foot, and unevenly so.
      out.push({ surface: "paneGlow", part: `lit-${lit.indexOf(w)}`, geometry: toned(flatTone(pane(0.044, 10)), (x, y) => 0.62 + 0.3 * (1 - y / tall) + 0.16 * (smooth(x * 3, y * 3, 4) - 0.5)) });
    }
    return out;
  },
  states: {
    lit: windowState("Lit", "lit"),
    "one-out": windowState("The one by the porch gone dark", "one-out"),
    "two-out": windowState("Both in front gone dark", "two-out"),
    dark: windowState("Dark", "dark"),
    "one-back": windowState("The one by the porch lit again", "one-back"),
    "two-back": windowState("Both in front lit again", "two-back"),
  },
  body: lit.map((w) => ({ at: w.axis === "x" ? [w.mid, WINDOW.bottom - PANES + 0.58, w.at + 0.05] : [w.at + 0.05, WINDOW.bottom - PANES + 0.58, w.mid], size: w.axis === "x" ? [WINDOW.wide, 1.16, 0.04] : [0.04, 1.16, WINDOW.wide] })),
  references: [],
  changed: "They fit the sashes of the catalogue's house, whose panes are open.",
  guessed: "How bright they are.",
};

export default [latchDoor, richWindows];
