// What stands where a farm splits its firewood: the axe, a log on a stump that comes in two, and the
// shed the wood dries in.

import { Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from "three";
import { hash3, mulberry32 } from "../../random";
import type { BodyBox, MadeThing, Swarm } from "../contract";
import { ball, bent, cut, hewn, merged, own, put, rod, sheet, type Drawn, type V2, type V3 } from "../kit";
import { beam, between, boardSlope, courses, logWall, moved, pitched, roofPoles, toned } from "../logs";
import { chips, piece, stump } from "./felled";

const GUESSED = "All of it, as such things commonly are in Estonia, after no one source.";

// ---- The axe. It lies along x, its head at +x and its edge towards +z, as it is carried.

/** Where its handle ends, and where its head sits on it. */
const AXE = { butt: -0.3, eye: 0.265, thick: 0.034, edge: 0.128 } as const;

/** The line of its handle: a slight bow, and a turn at the end that stops the hand. */
const HAFT: readonly V3[] = [[AXE.butt, 0.019, 0.02], [-0.262, 0.019, 0.004], [-0.16, 0.019, -0.004], [0, 0.019, 0.002], [0.14, 0.019, 0.004], [AXE.eye + 0.036, 0.019, 0]];

/** Thins a head cut from a plate, from its full width round the eye to nothing at its edge. */
function forged(g: BufferGeometry): BufferGeometry {
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const out = at.getY(i) / AXE.edge;
    at.setZ(i, at.getZ(i) * (out < 0 ? 0.8 : out < 0.16 ? 1 : Math.max(0.05, 0.82 * Math.max(0, 1 - out) ** 0.8)));
  }
  g.deleteAttribute("normal");
  return own(g);
}

function axe(): Drawn[] {
  // Its poll behind the handle, its cheeks drawn in below the eye, and a beard that hangs towards the hand.
  const head: readonly V2[] = [
    [-0.028, -0.03], [0.026, -0.031], [0.03, 0.0], [0.028, 0.02], [0.031, 0.05], [0.041, 0.085], [0.05, 0.117], [0.045, 0.124], [0.02, AXE.edge], [-0.02, AXE.edge], [-0.052, 0.123], [-0.066, 0.113], [-0.052, 0.082], [-0.036, 0.05], [-0.029, 0.02], [-0.031, 0.0],
  ];
  const lay = (g: BufferGeometry) => put(g, [AXE.eye, 0.019, 0], [Math.PI / 2, 0, 0]);
  const iron = forged(cut(head, AXE.thick));
  // Bright only where it has been ground.
  const ground = forged(cut([[0.046, 0.11], [0.0515, 0.1175], [0.0455, 0.1255], [0.02, AXE.edge + 0.0015], [-0.02, AXE.edge + 0.0015], [-0.053, 0.1245], [-0.0672, 0.113], [-0.0615, 0.104], [-0.02, 0.114], [0.02, 0.1145]], AXE.thick * 1.12));
  return [
    { surface: "ironWorn", geometry: lay(iron) },
    { surface: "ironBright", geometry: lay(ground) },
    // Pale from hands, so that it is seen against bark and earth.
    { surface: "woodPale", geometry: toned(bent(HAFT, (t) => 0.0145 + 0.0035 * Math.max(0, 1 - t * 7) + 0.0012 * Math.sin(t * 9), 10, 26), (x) => (x < 0.12 ? 1.3 : 1.55)) },
  ];
}

/** How it stands in a block: its edge down in the wood, `sunk` metres deep, and its handle up and out at `DEG` degrees, along -x. */
const STANDS = (() => {
  const [a, sunk] = [(50 * Math.PI) / 180, 0.03];
  const [c, n] = [Math.cos(a), Math.sin(a)];
  const m = new Matrix4().makeBasis(new Vector3(c, -n, 0), new Vector3(0, 0, 1), new Vector3(-n, -c, 0));
  const turn = new Euler().setFromRotationMatrix(m);
  const edge = new Vector3(AXE.eye - 0.01, 0.019, AXE.edge).applyMatrix4(m);
  return { turn: [turn.x, turn.y, turn.z] as V3, at: [-edge.x, -edge.y - sunk, -edge.z] as V3 };
})();

const theAxe: MadeThing = {
  id: "small-axe",
  name: "Small axe with a long handle",
  category: "prop",
  settings: ["forest", "yard"],
  draw: () => axe().map((d) => ({ ...d, part: "axe" })),
  states: {
    rest: { label: "Lying" },
    stuck: { label: "Standing in wood", parts: { axe: STANDS } },
  },
  body: [
    { at: [0, 0.03, 0.02], size: [0.66, 0.06, 0.2], in: ["rest"] },
    { at: [-0.16, 0.25, 0], size: [0.42, 0.5, 0.06], in: ["stuck"] },
  ],
  carry: true,
  haft: { grips: { l: [-0.165, 0.019, 0], r: [-0.03, 0.019, 0] }, along: [1, 0, 0], edge: [0, 0, 1], lands: [AXE.eye - 0.01, 0.019, AXE.edge - 0.02] },
  references: [],
  changed: "",
  guessed: GUESSED,
};

// ---- A log set up on a stump, to be split.

const LOG = { r: 0.1, high: 0.31, stands: 0.25 } as const;

/** Half of the log, the one towards +x or -x: its bark, its split face and its ends. It stands on y 0. */
function halfLog(side: 1 | -1): Drawn[] {
  const n = 9;
  const uneven = (i: number) => 1 + 0.07 * (hash3(i, side, 5) - 0.5);
  const rim = Array.from({ length: n }, (_, i): V2 => {
    const a = -Math.PI / 2 + (i / (n - 1)) * Math.PI;
    return [side * Math.cos(a) * LOG.r * uneven(i), Math.sin(a) * LOG.r * uneven(i)];
  });
  // The face it split along follows the grain, so the two fit.
  const face = [0.055, -0.004, 0.006, -0.005].map((x, i): V2 => [i === 0 ? 0.002 : x, LOG.r * (0.75 - 0.5 * i)]);
  const wood = cut([...rim, ...face], LOG.high);
  const bark = sheet(n - 1, 5, (u, v) => {
    const a = (u - 0.5) * Math.PI;
    const r = LOG.r * (1.03 + 0.05 * hash3(Math.round(u * 8), Math.round(v * 5), side));
    return [side * Math.cos(a) * r, 0.006 + v * (LOG.high - 0.012), Math.sin(a) * r];
  }, { flip: side === -1 });
  const up = (g: BufferGeometry) => put(put(g, [0, 0, 0], [-Math.PI / 2, 0, 0]), [0, LOG.high / 2, 0]);
  return [
    { surface: "woodPale", geometry: up(toned(wood, (x, y) => 1.24 + 0.1 * Math.sin(Math.hypot(x, y) * 260))) },
    { surface: "birchBark", geometry: toned(bark, 1.25) },
  ];
}

const FLY = 12;
const chipsFly: Swarm = {
  kinds: () => [{ surface: "woodPale", geometry: hewn(0.055, 0.01, 0.026, 0.003, 0.003) }],
  count: FLY,
  shownIn: ["split"],
  moving: { split: 1.1 },
  at: (i, state, seconds) => {
    const c = (k: number) => hash3(i * 2.3 + 0.7, k, 3.1);
    const top: V3 = [0, LOG.stands + LOG.high * 0.7, (c(1) - 0.5) * 0.12];
    if (state !== "split") return { at: top, turn: [0, 0, 0, 1], size: 0.01 };
    // Thrown up and out from where the blow falls, each until it lies on the ground.
    const a = (i / FLY) * Math.PI * 2 + c(2);
    const [out, rise] = [0.5 + 0.9 * c(3), 1.2 + 1.5 * c(4)];
    const lands = (rise + Math.sqrt(rise ** 2 + 2 * 9.8 * (top[1] - 0.012))) / 9.8;
    const t = Math.min(seconds, lands);
    const turn = new Quaternion().setFromEuler(t === lands ? new Euler((c(5) - 0.5) * 0.3, c(6) * 6, (c(7) - 0.5) * 0.3) : new Euler(t * 17 * c(5), c(6) * 6 + t * 9, t * 14));
    return { at: [top[0] + Math.cos(a) * out * t, t === lands ? 0.012 : top[1] + rise * t - 4.9 * t * t, top[2] + Math.sin(a) * out * t], turn: [turn.x, turn.y, turn.z, turn.w], size: 0.7 + 0.8 * c(8) };
  },
};

const logOnStump: MadeThing = {
  id: "log-on-stump",
  name: "Log set up on a stump, to be split",
  category: "foliage",
  settings: ["forest", "yard"],
  draw: () => {
    const random = mulberry32(61);
    return [
      ...stump({ at: [0, 0, 0], r: 0.2, high: LOG.stands, seed: 15, foot: 0.35, ridges: 13 }),
      { surface: "woodPale", geometry: chips(26, [0.05, 0.05], 0.7, random) },
      ...([1, -1] as const).flatMap((side) => moved(halfLog(side), [0, LOG.stands + 0.004, 0], [0, 0, 0], side === 1 ? "right" : "left")),
    ];
  },
  states: {
    standing: { label: "Set up" },
    split: {
      label: "Split in two",
      seconds: 0.55,
      parts: {
        // One on its bark and one on its split face, to either side of the stump.
        right: { about: [0.05, LOG.stands, 0], turn: [0.12, 0.35, -Math.PI / 2 - 0.05], at: [0.27, -LOG.stands + 0.075, 0.09], arc: [0.06, 0.13, 0] },
        left: { about: [-0.05, LOG.stands, 0], turn: [-0.1, 0.3, Math.PI / 2 + 0.12], at: [-0.29, -LOG.stands + 0.07, -0.05], arc: [-0.06, 0.16, 0] },
      },
    },
  },
  swarm: chipsFly,
  body: [
    { at: [0, LOG.stands / 2, 0], size: [0.42, LOG.stands, 0.42] },
    { at: [0, LOG.stands + LOG.high / 2, 0], size: [0.2, LOG.high, 0.2], in: ["standing"] },
    ...[0.4, -0.4].map((x): BodyBox => ({ at: [x, 0.07, 0.03], size: [0.34, 0.14, 0.24], in: ["split"] })),
  ],
  references: [
    { title: "Špalek na štípání", maker: "Chmee2", year: "2007", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:%C5%A0palek_na_%C5%A1t%C3%ADp%C3%A1n%C3%AD.jpg", licence: "CC BY-SA 3.0", took: "By eye only: a log stood on end to be split, against the size of what it stands on, and pieces and chips lying round it in no order" },
  ],
  changed: "Lower and thinner than what is photographed, so that a child reaches it.",
  guessed: "That it stands on a stump. How it falls in two, and how the chips fly.",
};

// ---- The woodshed: a roof of boards with one slope, which rests on a wall of logs behind and on
// posts under its front eaves. One half is open, with the wood stacked in it, and one half boarded up.

const SHED = { wide: 5.6, deep: 1.7, front: 2.32, back: 1.72, over: 0.36 } as const;
/** Where its boarded half begins. */
const PART = 0.05;

/** Upright boards from `x0` to `x1` along a wall at z 0, no two equally wide or long, with cracks between them. */
function boards(x0: number, x1: number, high: (x: number) => number, seed: number): BufferGeometry {
  const random = mulberry32(seed);
  const out: BufferGeometry[] = [];
  for (let x = x0; x < x1 - 0.05; ) {
    const wide = Math.min(x1 - x, 0.15 + 0.1 * random());
    const top = high(x + wide / 2) - 0.02 - 0.07 * random();
    const low = 0.03 + 0.05 * random();
    const g = hewn(wide - 0.008 - 0.012 * random(), top - low, 0.024, 0.006, 0.004);
    const light = 0.84 + 0.26 * random();
    // Dark where the rain splashes up on it.
    out.push(toned(put(g, [x + wide / 2, (top + low) / 2, 0.008 * (random() - 0.5)], [0, 0, 0.012 * (random() - 0.5)]), (_x, y) => light * (0.72 + 0.28 * Math.min(1, y / 0.55))));
    x += wide;
  }
  return merged(out);
}

/** Firewood stacked with its ends out, from `x0` to `x1`, up to `high(x)`: each piece `long`, its front end at about z 0. */
export function stack(x0: number, x1: number, high: (x: number) => number, long: number): Drawn[] {
  const random = mulberry32(131);
  const parts = { bark: [] as BufferGeometry[], birchBark: [] as BufferGeometry[], woodPale: [] as BufferGeometry[] };
  const R = 0.082;
  const row = R * 1.62;
  for (let j = 0; j < 14; j++)
    for (let x = x0 + R * (j % 2 === 0 ? 1 : 1.8); x < x1 - R * 0.8; x += R * (1.8 + 0.3 * random())) {
      const y = 0.09 + (j + 0.5) * row;
      if (y + R > high(x) + 0.05 * (random() - 0.5)) continue;
      const kind = random() < 0.16 ? 0 : random() < 0.4 ? 1 : 2;
      const line = piece(R * (0.94 + 0.2 * random()), kind);
      const out = 0.05 * (random() - 0.5) + (random() < 0.05 ? 0.07 : 0);
      const at: V3 = [x, y + 0.012 * (random() - 0.5), -long / 2 + out];
      const turn: V3 = [0.03 * (random() - 0.5), 0.05 * (random() - 0.5), random() * Math.PI * 2];
      const tone = 0.72 + 0.42 * random();
      // Some are birch, white in their bark. The split ones are greyer along their sides than at their ends.
      const birch = random() < 0.36;
      parts[birch ? "birchBark" : kind === 0 ? "bark" : "woodPale"].push(put(toned(cut(line, long), birch ? 0.9 : tone * (kind === 0 ? 1 : 0.6)), at, turn));
      parts.woodPale.push(put(toned(cut(line.map(([a, b]): V2 => [a * 0.96, b * 0.96]), 0.02), tone * 1.04), [at[0], at[1], at[2] + long / 2 - 0.003], turn));
    }
  // It lies on two poles.
  for (const z of [-long * 0.25, -long * 0.75]) parts.bark.push(rod([x0 - 0.05, 0.045, z], [x1 + 0.08, 0.05, z], 0.05, 0.045, 7, 0.006));
  return [
    { surface: "bark", geometry: merged(parts.bark) },
    { surface: "birchBark", geometry: merged(parts.birchBark) },
    { surface: "woodPale", geometry: merged(parts.woodPale) },
  ];
}

function woodshed(): Drawn[] {
  const { wide, deep, front, back, over } = SHED;
  const [hw, hd] = [wide / 2, deep / 2];
  const out: Drawn[] = [];
  const pitch = Math.atan((front - back) / deep);
  const roofAt = (z: number) => back + ((front - back) * (z + hd)) / deep;
  // Posts in their bark under the front eaves, sunk in the ground, and the beam they carry.
  for (const [i, x] of [-hw + 0.02, PART - 0.03, hw - 0.02].entries()) {
      const z = hd - 0.02;
      const top = roofAt(z) - 0.12;
      out.push({ surface: "bark", geometry: bent([[x, -0.2, z], [x + 0.03 * (hash3(i, z, 1) - 0.5), top * 0.5, z + 0.03 * (hash3(i, z, 2) - 0.5)], [x + 0.02, top, z]], (t) => 0.082 - 0.016 * t, 9, 8) });
  }
  // Thin poles that keep the wood from falling out, and a brace at the corner.
  for (const [i, x] of [-1.95, -1.12].entries()) out.push({ surface: "bark", geometry: bent([[x, -0.1, hd - 0.1], [x + 0.05, 1.1, hd - 0.06], [x + 0.02 + 0.04 * i, front - 0.14, hd - 0.07]], (t) => 0.031 - 0.007 * t, 7, 14) });
  out.push({ surface: "bark", geometry: bent([[-hw + 0.1, front - 0.72, hd - 0.03], [-hw + 0.36, front - 0.4, hd - 0.01], [-hw + 0.6, front - 0.13, hd - 0.03]], (t) => 0.04 - 0.006 * t, 7, 8) });
  out.push(...beam([-hw - 0.24, front - 0.07, hd - 0.05], [hw + 0.2, front - 0.09, hd - 0.05], 0.075, { seed: 5, taper: 0.16 }));
  out.push(...beam([-hw - 0.2, back - 0.04, -hd], [hw + 0.24, back - 0.04, -hd], 0.07, { seed: 6, taper: 0.16 }));
  // The roof: poles, boards, and two long poles tied down over them against the wind.
  const down = (deep + 2 * over) / Math.cos(pitch);
  const long = wide + 0.7;
  const roof = [...roofPoles({ long, down, seed: 8, each: 0.75, rafter: 1.35 }), ...boardSlope({ long, down, seed: 21, wide: 0.21, tone: 0.92 })];
  for (const [i, y] of [-0.42, -down + 0.5].entries()) roof.push({ surface: "bark", geometry: bent([[-long / 2 - 0.12, y, 0.115], [-0.6, y + 0.05, 0.125], [1.1, y - 0.03, 0.12], [long / 2 + 0.16, y + 0.03, 0.115]], (t) => 0.036 - 0.01 * t, 7, 14 + i) });
  // Moss where the sun never comes to it.
  const random = mulberry32(77);
  for (let i = 0; i < 70; i++) {
    const [mx, my] = [(random() - 0.5) * (long - 0.3), -down * (0.4 + 0.58 * random() ** 0.6)];
    roof.push({ surface: "moss", geometry: put(ball(0.022 + 0.04 * random() ** 2, [0.8 + 0.5 * random(), 1.5 + 2 * random(), 0.3], 0.5, 1), [mx, my, 0.066]) });
  }
  out.push(...moved(pitched(roof, pitch, 0, true), [0, roofAt(hd + over) + 0.07, hd + over]));
  // Behind and at both ends a wall of thin logs, notched into each other at the back, and boards before the closed half.
  const lines = courses(0.04, back - 0.08, 0.165, 41);
  const thin = { deep: 0.075, sides: 9, foot: 0 } as const;
  out.push(...logWall({ ...thin, runs: "x", at: -hd, from: -hw, to: hw, lines, past: [0.17, 0.17], seed: 42 }));
  const crossing = [...between(lines), back + 0.14, back + 0.3, front - 0.14];
  // Over the back wall's height an end wall's logs go only as far as the roof lets them.
  const under = (y: number): V2 => [Math.max(-hd, Math.min(hd - 0.2, -hd + ((y + 0.1 - back) * deep) / (front - back))), hd - 0.03];
  for (const [i, x] of [-hw, hw].entries()) out.push(...logWall({ ...thin, runs: "z", at: x, from: -hd, to: hd, lines: crossing, ends: under, past: [0.17, 0], seed: 43 + i }));
  out.push({ surface: "plankOld", geometry: toned(put(boards(PART, hw - 0.09, () => front - 0.09, 34), [0, 0, hd + 0.035]), 0.55) });
  // Its wood, higher at the back of the bay and dug into where it is taken from.
  const high = (x: number) => 1.52 + 0.06 * Math.sin(x * 3.1) - 0.72 * Math.max(0, (x + 1.15) / 1.15) ** 1.6;
  out.push(...moved(stack(-hw + 0.12, PART - 0.14, high, 0.46), [0, 0, hd - 0.18]));
  // A few pieces dropped before it, and what falls off as it is carried.
  const fell = ([[-0.62, 0.075, 0.16, 0.5, 2], [-0.95, 0.07, 0.42, -0.7, 1], [-0.35, 0.07, 0.4, 1.9, 2]] as const).map(([x, y, z, yaw, kind], i) => {
    const line = piece(0.085, kind);
    return [toned(cut(line, 0.44), 0.75), cut(line.map(([a, b]): V2 => [a * 0.96, b * 0.96]), 0.452)].map((g) => put(put(g, [0, 0, 0], [0, 0, 1.4 * i + 0.3]), [x, y, z + hd], [0, yaw, 0]));
  });
  out.push({ surface: "woodPale", geometry: merged([...fell.flat(), chips(110, [-1.3, hd + 0.35], 1.7, mulberry32(9))]) });
  return out;
}

const box = (x: number, z: number, w: number, h: number, d: number): BodyBox => ({ at: [x, h / 2, z], size: [w, h, d] });
const shed: MadeThing = {
  id: "woodshed",
  name: "Woodshed, half open, with its wood stacked",
  category: "building",
  settings: ["yard", "forest", "village"],
  draw: woodshed,
  body: [
    // The bay with the wood, the closed half, and the roof over both.
    box(-SHED.wide / 4, -0.1, SHED.wide / 2, 1.5, SHED.deep - 0.2),
    box(SHED.wide / 4 + 0.02, 0.02, SHED.wide / 2, SHED.front - 0.1, SHED.deep + 0.06),
    { at: [0, 2.12, 0], size: [SHED.wide + 0.6, 0.5, SHED.deep + 2 * SHED.over] },
    { at: [-SHED.wide / 2 + 0.08, 1.05, SHED.deep / 2 - 0.05], size: [0.18, 2.1, 0.18] },
  ],
  references: [
    { title: "Estonian winter firewood", maker: "Maasaak", year: "2016", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Estonian_winter_firewood.jpg", licence: "CC BY-SA 4.0", took: "By eye only: the one slope with its high side in front, the round posts with a brace at the corner, the thin poles that hold the stacks, how the split pieces lie with their ends out, white birch bark on a third of them, and what lies loose before it" },
    { title: "Wood shed at Fjällastugan", maker: "W.carter", year: "2017", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Wood_shed_at_Fj%C3%A4llastugan.jpg", licence: "CC0", took: "The grey of its walls, and the ground before it, brown with bark and chips" },
  ],
  changed: "Lower and shorter than the shed photographed, with walls of thin logs behind and at its ends, and its one half closed with boards.",
  guessed: "That a farm here kept its firewood in such a shed: no text or old picture of one was found. That a shelter's roof rests on a wall of logs behind and on posts under its front eaves, and that its logs are thinner than a house's, is told of Seto farmyards by Ilmari Manninen (1925–1926, pp. 9, 29–30), who doesn't mention firewood there. Its boarded half, the two poles over the roof, the moss and all its measures.",
};

// ---- An armful of wood brought in and laid down by an oven.

function armful(): Drawn[] {
  const random = mulberry32(61);
  const [bark, pale]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  // Four side by side, two on those, and one that has slid off.
  const lie: readonly (readonly [x: number, y: number, z: number, yaw: number, kind: number])[] = [
    [-0.22, 0.062, 0, 0.05, 1], [-0.07, 0.066, 0.02, -0.06, 2], [0.08, 0.06, -0.01, 0.03, 1], [0.22, 0.064, 0.015, 0.1, 2], [-0.13, 0.175, 0.01, 0.09, 2], [0.03, 0.18, -0.02, -0.12, 1], [0.38, 0.056, 0.06, 0.42, 1],
  ];
  for (const [i, [x, y, z, yaw, kind]] of lie.entries()) {
    const line = piece(0.074 * (0.95 + 0.15 * random()), kind);
    const roll = random() * Math.PI * 2;
    const birch = i % 3 === 1;
    const set = (g: BufferGeometry) => put(put(g, [0, 0, 0], [0, 0, roll]), [x, y, z], [0, yaw, 0]);
    (birch ? bark : pale).push(set(toned(cut(line, 0.4), birch ? 1 : 0.78 + 0.2 * random())));
    pale.push(set(toned(cut(line.map(([a, b]): V2 => [a * 0.96, b * 0.96]), 0.412), 1.05)));
  }
  return [
    { surface: "birchBark", geometry: merged(bark) },
    { surface: "woodPale", geometry: merged([...pale, chips(14, [0.08, 0.1], 0.24, random)]) },
  ];
}

const byTheOven: MadeThing = {
  id: "armful-of-wood",
  name: "Armful of split wood",
  category: "prop",
  settings: ["house", "yard"],
  draw: armful,
  body: [{ at: [0.05, 0.12, 0.02], size: [0.76, 0.24, 0.44] }],
  references: [shed.references[0]!],
  changed: "A few pieces of it, shorter than the photographed ones.",
  guessed: "How they lie.",
};

export default [theAxe, logOnStump, shed, byTheOven];
