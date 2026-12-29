// A boy's hat full of berries, the twig in it and a bone, which may each pass for a finger through a
// keyhole, and the gnarled stick of whoever asks for one. The twig and the bone are the same wherever
// they turn up, so that they are known again, and all of it is drawn larger than life: it has to be
// told apart from as far as a level is seen.

import { hash3, mulberry32 } from "../../random";
import { drawHeld } from "../../figures/held";
import { from } from "../../figures/sources";
import type { MadeState, MadeThing, PartPose, Reference } from "../contract";
import { cross, plus, skin, toned, unit } from "../growing";
import { ball, bent, cut, merged, put, ring, rod, sheet, smooth, turned, type Drawn, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

const TURN = Math.PI * 2;

/** A skin of `rows` rings of `n` points about the y axis, smooth all over. Going up its rows, or inwards over its top, it faces out. */
export function round(rows: number, n: number, point: (row: number, angle: number) => { at: V3; tone: number }): Drawn["geometry"] {
  const [points, faces, tones]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    const { at, tone } = point(i, (j / n) * TURN);
    points.push(...at);
    tones.push(tone);
    if (i + 1 === rows) continue;
    const [p, q] = [i * n + j, i * n + ((j + 1) % n)];
    faces.push(p, p + n, q, q, p + n, q + n);
  }
  return skin(points, faces, tones, rows);
}

// ---- The twig and the bone. Each lies along +z from the origin, where a hand or a keyhole has it.

/** How long each is, in metres. */
export const TWIG = 0.3;
export const BONE = 0.2;

/** A pointed leaf from `at` along `way`, its face to `out`: folded along its rib, and bent down at its tip. */
function leaf(at: V3, way: V3, out: V3, long: number, wide: number, tone: number): Drawn["geometry"] {
  const d = unit(way);
  const side = unit(cross(d, out));
  const up = cross(side, d);
  const g = sheet(4, 7, (u, v) => {
    const s = 2 * u - 1;
    const w = (wide / 2) * Math.sin(Math.PI * v ** 0.8) ** 0.95;
    const lift = Math.abs(s) * w * 0.35 - long * 0.22 * v * v;
    return plus(plus(plus(at, d, long * v), side, s * w), up, lift);
  });
  const rib = (x: number, y: number, z: number) => Math.abs((x - at[0]) * side[0] + (y - at[1]) * side[1] + (z - at[2]) * side[2]);
  return toned(g, (x, y, z) => tone * (rib(x, y, z) < 0.003 ? 0.78 : 1.06));
}

/** A leafy twig, a young shoot still green, with three broad leaves on its outer half, so that its foot goes through a hole. */
export function twig(part?: string): Drawn[] {
  const line: V3[] = [[0, 0, 0], [0.004, 0.003, 0.07], [-0.007, 0.011, 0.14], [0.005, 0.012, 0.21], [0.001, 0.022, TWIG - 0.015]];
  const face: V3 = [-0.35, 0.85, 0.3];
  return [{ surface: "leavesFresh", part, geometry: merged([
    toned(merged([
      bent(line, (t) => (0.0128 - 0.005 * t) * (1 + 0.28 * Math.exp(-(((t - 0.47) / 0.03) ** 2)) + 0.28 * Math.exp(-(((t - 0.72) / 0.03) ** 2))), 7, 24),
      bent([[-0.006, 0.011, 0.137], [-0.02, 0.018, 0.146], [-0.03, 0.022, 0.15]], 0.0042, 5, 4),
      bent([[0.005, 0.012, 0.21], [0.016, 0.018, 0.216], [0.026, 0.021, 0.219]], 0.0042, 5, 4),
    ]), 0.82),
    leaf([-0.028, 0.021, 0.149], [-0.8, 0.28, 0.62], face, 0.124, 0.084, 1.1),
    leaf([0.024, 0.02, 0.218], [0.82, 0.2, 0.55], face, 0.118, 0.08, 1.04),
    leaf([0.001, 0.021, TWIG - 0.018], [-0.12, 0.22, 1], face, 0.106, 0.076, 1.18),
  ]) }];
}

/** A bird's leg bone, clean and pale: thin in the middle, a small head at its foot and the two knobs of the joint at its end. */
export function bone(part?: string): Drawn {
  return { surface: "bone", part, geometry: toned(merged([
    bent([[0, 0, 0.008], [0.002, 0.002, 0.07], [-0.001, 0.003, 0.13], [0, 0, BONE - 0.018]], (t) => 0.0105 + 0.0085 * Math.abs(2 * t - 1) ** 2.6, 10, 22),
    put(ball(0.0165, [1.15, 0.95, 0.8], 0.1, 1), [0, 0, 0.012]),
    put(ball(0.0205, [0.95, 0.95, 1], 0.08, 2), [0.0165, 0, BONE - 0.02]),
    put(ball(0.0195, [0.95, 0.95, 1], 0.08, 2), [-0.0165, 0, BONE - 0.018]),
  ]), 1.22) };
}

const bilberry = (took: string): Reference => ({ title: "Lahemaa mustikad", maker: "Abrget47j", year: "2013", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Lahemaa_mustikad.jpg", licence: "CC BY-SA 3.0", took });
const LEAVES = "The pale green, pointed oval leaves, one by one along a thin twig that is green itself";
const LINGONBERRY: Reference = { title: "Cowberry (Vaccinium vitis-idaea) - Oslo, Norway 2020-08-30 (02)", maker: "Ryan Hodnett", year: "2020", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Cowberry_(Vaccinium_vitis-idaea)_-_Oslo,_Norway_2020-08-30_(02).jpg", licence: "CC BY-SA 4.0", took: "The clear dark red of ripe lingonberries, and that they are as large as bilberries" };

// ---- The hat, upside down.

/**
 * The hat's felt from the middle of its crown, over its side and its brim, and back up its inside. Each
 * row is how wide it is against the band, how far beyond that it stands out, its height as it is worn,
 * how deep the crown is pressed in there from front to back, how much the brim is bent, and how light it is. As
 * ../../figures/headwear.ts cuts it for the boy (../figures/boy.ts).
 */
const FELT: readonly (readonly [wide: number, out: number, y: number, crease: number, bend: number, tone: number])[] = [
  [0.02, 0, 0.096, 0.004, 0, 1],
  [0.32, 0, 0.098, 0.005, 0, 1],
  [0.66, 0, 0.108, 0.01, 0, 1],
  [0.84, 0, 0.107, 0.009, 0, 1],
  [0.93, 0, 0.094, 0.005, 0, 1],
  [0.985, 0.001, 0.058, 0, 0, 1],
  [1, 0.0014, 0.02, 0, 0, 0.94],
  [1, 0.002, 0.003, 0, 0, 0.82],
  [1, 0.02, -0.003, 0, 0.3, 0.98],
  [1, 0.042, -0.003, 0, 0.8, 1.04],
  [1, 0.056, -0.002, 0, 1.15, 1.12],
  [1, 0.0565, -0.006, 0, 1.15, 1.16],
  [1, 0.054, -0.0095, 0, 1.12, 1.12],
  [1, 0.028, -0.0095, 0, 0.5, 1.04],
  [1, 0.001, -0.007, 0, 0.05, 0.96],
  [1, -0.005, 0.004, 0, 0, 0.72],
  [0.96, -0.004, 0.056, 0, 0, 0.6],
  [0.9, -0.004, 0.088, 0.004, 0, 0.5],
  [0.6, 0, 0.1, 0.009, 0, 0.5],
  [0.02, 0, 0.09, 0.004, 0, 0.5],
];
/** Half its width at the band and half its length, which lies along x, and how high its brim is over its crown. */
const BAND = [0.098, 0.115] as const;
const HIGH = 0.108;

function felt(): Drawn {
  const geometry = round(FELT.length, 40, (i, a) => {
    const [wide, out, y, crease, bend, tone] = FELT[i]!;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const worn = y - crease * Math.abs(c) ** 3 + bend * 0.0125 * (s * s - 0.9 * c * c);
    const by = out + 0.0022 * (smooth(s * 2.1 + 5, i * 0.35, c * 2.1 + 5) - 0.5);
    return { at: [c * (BAND[1] * wide + by), HIGH - worn, s * (BAND[0] * wide + by)], tone };
  });
  return { surface: "woolGrey", part: "hat", geometry };
}

/** Berries of two kinds, each at its place, one kind here and the other there. */
function berries(part: string, places: readonly V3[], seed: number): Drawn[] {
  const kinds = new Map<SurfaceId, Drawn["geometry"][]>();
  places.forEach((p, i) => {
    const red = smooth(p[0] * 17 + seed, 2, p[2] * 17 + seed) > 0.5;
    const r = 0.0155 * (0.9 + 0.22 * hash3(i, seed, 3));
    // The mark of the flower is a dark spot on top.
    const g = toned(ball(r, [1, 0.94, 1], 0, 1), (_x, y) => (y > r * 0.85 ? 0.55 : 1));
    toned(g, (red ? 1.15 : 0.72) * (0.85 + 0.3 * hash3(i, seed, 8)));
    const surface: SurfaceId = red ? "cardRed" : "linenBlue";
    kinds.set(surface, [...(kinds.get(surface) ?? []), put(g, p, [0.7 * (hash3(i, 1, seed) - 0.5), 0, 0.7 * (hash3(i, 2, seed) - 0.5)])]);
  });
  return [...kinds].map(([surface, all]) => ({ surface, part, geometry: merged(all) }));
}

/** Where something lies on the heap in the hat, `k` of the way from its middle to the band, at an angle. */
const onHeap = (k: number, a: number, high = 0.036): V3 => [Math.cos(a) * k * 0.102, HIGH - 0.012 + high * (1 - k * k), Math.sin(a) * k * 0.086];

function heapOfBerries(): Drawn[] {
  const n = 42;
  return [
    ...berries("berries", Array.from({ length: n }, (_, i) => onHeap(Math.sqrt((i + 0.4) / n), i * 2.39996)), 4),
    // The dark between them.
    { surface: "linenBlue", part: "berries", geometry: toned(put(ball(1, [0.106, 0.034, 0.09], 0, 2), [0, HIGH - 0.02, 0]), 0.3) },
  ];
}

/** Those that rolled out over the floor as it fell, thickest before its mouth. */
function rolled(): Drawn[] {
  const random = mulberry32(31);
  const places: V3[] = [];
  for (let tries = 0; places.length < 22 && tries < 900; tries++) {
    const d = random() ** 0.8;
    const a = (random() - 0.5) * 1.9;
    const p: V3 = [0.1 + 0.34 * d * Math.cos(a), 0.0145, 0.32 * d * Math.sin(a)];
    if (places.every((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.031)) places.push(p);
  }
  return berries("rolled", places, 9);
}

/** Coins and lumps of gold, heaped well over the band. */
function heapOfGold(): Drawn {
  const n = 46;
  const pieces = Array.from({ length: n }, (_, i) => {
    const [k, a] = [Math.sqrt((i + 0.3) / n), i * 2.39996];
    const [x, y, z] = onHeap(k, a, 0.066);
    const tilt = (j: number) => (hash3(i, j, 5) - 0.5) * 1.1;
    const g = i % 5 === 0 ? ball(0.02, [1, 0.7, 0.85], 0.2, 1) : turned([[0, 0], [0.0215, 0], [0.0215, 0.005], [0, 0.005]], 10);
    return toned(put(g, [x, y, z], [tilt(1) + z * 6, 0, tilt(2) - x * 6]), 1.2 + 0.5 * hash3(i, 3, 3));
  });
  return { surface: "brass", part: "gold", geometry: merged([toned(put(ball(1, [0.106, 0.06, 0.09], 0.06, 2), [0, HIGH - 0.018, 0]), 0.8), ...pieces]) };
}

/** What turns something that lies along +z to lie along `way`, rolled about itself first. */
function towards(way: V3, roll = 0): V3 {
  const [x, y, z] = unit(way);
  return [Math.atan2(-y, z), Math.asin(x), roll];
}

/** The hat's parts in a state: only `shown`, each where it was built or where that says. */
function hatAs(label: string, shown: Readonly<Record<string, PartPose | null>>): MadeState {
  const parts: Record<string, PartPose> = {};
  for (const part of ["hat", "berries", "twig", "bone", "rolled", "gold"]) {
    const pose = part in shown ? shown[part] : { hidden: true };
    if (pose) parts[part] = pose;
  }
  return { label, parts };
}
/** The twig's foot is among the berries, and it stands out over the brim to the left and the front, its leaves turned up to whoever looks from above. */
const IN_THE_HAT: PartPose = { at: [0.02, HIGH + 0.012, -0.01], turn: towards([-0.45, 0.35, 0.82], -1.5) };
/** On its side: it rests on the edges of its crown and its brim, its mouth to +x and a little up. */
const FALLEN: PartPose = { at: [-0.09, 0.094, 0], turn: [0, 0, -1.08] };

const boysHat: MadeThing = {
  id: "boys-hat",
  name: "The boy's hat with berries",
  category: "prop",
  settings: ["house", "forest", "field", "road"],
  draw: () => [felt(), ...heapOfBerries(), ...twig("twig"), bone("bone"), ...rolled(), heapOfGold()],
  states: {
    twig: hatAs("Berries, and a twig", { hat: null, berries: null, twig: IN_THE_HAT }),
    // The twig is lifted out.
    plain: hatAs("Berries", { hat: null, berries: null, twig: { ...IN_THE_HAT, at: [0.02, HIGH + 0.14, -0.01], hidden: true } }),
    gold: hatAs("Heaped with gold", { hat: null, gold: null }),
    "fallen-twig": hatAs("Fallen over, with the twig", { hat: FALLEN, rolled: null, twig: { at: [0.15, 0.012, 0.13], turn: towards([0.8, 0, 0.6]) } }),
    "fallen-bone": hatAs("Fallen over, with the bone", { hat: FALLEN, rolled: null, bone: { at: [0.17, 0.02, 0.14], turn: towards([0.8, 0, 0.6]) } }),
  },
  body: [{ at: [0.03, 0.11, 0], size: [0.38, 0.22, 0.34] }],
  references: [from("shepherdBoy", "The felt hat, as the boy himself wears it: its low crown pressed in along the top, and a broad brim"), bilberry(`Bilberries: round, a dull blue black, with the mark of the flower on top. ${LEAVES}`), LINGONBERRY],
  changed: "The berries are three times as large as real ones, and the twig's leaves four times, so that they show from afar.",
  guessed: "The hat's inside. The gold, in plain coins and lumps. That bilberries and lingonberries are ripe together.",
};

// ---- What sticks out of a keyhole, and the twig that has slipped out of one.

/** A child's fingertip and two joints: thicker at each joint, bent a little, with a pale nail on top. */
function finger(): Drawn[] {
  const joints = (t: number) => 0.0155 + 0.0028 * Math.exp(-(((t - 0.34) / 0.1) ** 2)) + 0.0016 * Math.exp(-(((t - 0.72) / 0.09) ** 2)) - 0.0035 * Math.max(0, t - 0.8) * 5 * Math.max(0, t - 0.8) * 5;
  return [{ surface: "skin", part: "finger", geometry: merged([
    toned(bent([[0, 0, -0.03], [0, 0.002, 0.012], [0, 0.003, 0.05], [0, -0.003, 0.0935]], joints, 12, 26), 1.42),
    toned(put(ball(1, [0.0082, 0.0035, 0.0105], 0, 2), [0, 0.0085, 0.083], [0.16, 0, 0]), 1.75),
  ]) }];
}

/** Drawn back through the hole, and gone once it is in. */
const drawnBack = (long: number): PartPose => ({ at: [0, 0, -long], hidden: true });
const through = (label: string, shown?: string): MadeState => ({
  label,
  seconds: 0.7,
  parts: Object.fromEntries(Object.entries({ finger: 0.1, twig: TWIG, bone: BONE }).filter(([part]) => part !== shown).map(([part, long]) => [part, drawnBack(long)])),
});
/** How much thicker the bone is here than on its plate, since it is seen from further off. It is dark below, to stand out from a door. */
const STOUT = 1.45;
const throughTheKeyhole: MadeThing = {
  id: "through-the-keyhole",
  name: "What sticks out of a keyhole",
  category: "prop",
  settings: ["house", "yard"],
  // The leaves and the bone's two knobs are turned to be seen from above and from -x, as from the right of its house.
  draw: () => [...finger(), ...twig("twig").map((d) => ({ ...d, geometry: put(d.geometry, [0, 0, 0], [0, 0, 0.4]) })), { ...bone("bone"), geometry: toned(put(bone().geometry, [0, 0, 0], [0, 0, 0.9]).scale(STOUT, STOUT, 1.1), (_x, y) => (y < -0.004 ? 0.4 : 1.06)) }],
  states: {
    nothing: through("Nothing"),
    finger: through("A finger", "finger"),
    twig: through("The twig", "twig"),
    bone: through("The bone", "bone"),
  },
  body: [{ at: [0, 0, TWIG / 2], size: [0.1, 0.06, TWIG] }],
  references: [bilberry(LEAVES)],
  changed: "The twig's leaves are four times as large as a bilberry's, and the finger and the bone thicker than life, so that they show from afar.",
  guessed: "The finger, and the bone: a leg bone of no bird in particular.",
};

const keyholeTwig: MadeThing = {
  id: "keyhole-twig",
  name: "The twig on the ground",
  category: "prop",
  settings: ["house", "yard", "forest"],
  // Along x, as whatever is long lies.
  draw: () => twig().map((d) => ({ ...d, geometry: put(d.geometry, [-TWIG / 2, 0.011, 0], [0, Math.PI / 2, 0]) })),
  body: [{ at: [0, 0.03, 0], size: [TWIG, 0.06, 0.16] }],
  references: [bilberry(LEAVES)],
  changed: "Its leaves are four times as large as a bilberry's.",
  guessed: "How the twig is bent.",
};

// ---- The stick, and the key on it.

const STICK = 1.3;
/** It leans back to a wall 12 cm behind its middle: its foot is out before that, and its top touches. */
const LEAN = { foot: 0.13, turn: -0.166 } as const;
/** Where the key hangs, at the top of its bow. */
const KEY: V3 = [0.112, 1.075, -0.03];

function gnarled(): Drawn[] {
  const drawn = drawHeld("stick", { kind: "gnarled", long: STICK, hand: 0.84, out: 0, ahead: 0 });
  // Its root is left on as a knob.
  const knob = toned(merged([put(ball(0.05, [1.15, 0.85, 0.95], 0.3, 2, 2.4), [-0.012, STICK - 0.012, 0.034]), put(ball(0.03, [1, 0.8, 1], 0.3, 2, 2), [-0.058, STICK + 0.008, 0.03])]), 1.05);
  return [...drawn, { surface: "woodDark" as const, geometry: knob }].map((d) => ({ ...d, geometry: put(d.geometry, [0, 0, LEAN.foot], [LEAN.turn, 0, 0]) }));
}

/** An old door key, 28 cm long: a ring to hold, a round shank and a broad bit with a cut in it. */
function key(): Drawn[] {
  const [x, y, z] = KEY;
  const drawn = merged([
    put(ring(0.045, 0.0125, 8, 22), [0, -0.0575, 0], [Math.PI / 2, 0, 0]),
    rod([0, -0.1, 0], [0, -0.28, 0], 0.0145, 0.013, 10),
    put(ring(0.0155, 0.0065, 6, 12), [0, -0.113, 0]),
    put(cut([[0, 0], [0.07, 0], [0.07, 0.026], [0.042, 0.026], [0.042, 0.04], [0.07, 0.04], [0.07, 0.068], [0, 0.068]], 0.02, [], 0.003), [0.006, -0.272, 0]),
  ]);
  return [
    { surface: "ironWorn", part: "key", geometry: put(toned(drawn, 1.1), [x, y, z], [0, 0, 0.05]) },
    // Its loop of string hangs over the stub by the top.
    { surface: "rope", part: "key", geometry: bent([[x + 0.004, y - 0.018, z + 0.012], [x + 0.002, y + 0.03, z + 0.008], [0.076, 1.15, -0.022], [0.052, 1.16, -0.05], [0.074, 1.145, -0.076], [x, y + 0.03, z - 0.018], [x + 0.004, y - 0.018, z - 0.008]], 0.0058, 6, 34, true) },
  ];
}

const gnarledStick: MadeThing = {
  id: "gnarled-stick",
  name: "Gnarled stick",
  category: "prop",
  settings: ["house", "yard", "forest"],
  draw: () => [...gnarled(), ...key()],
  states: {
    leaning: { label: "Leaning on a wall", parts: { key: { hidden: true } } },
    "with-key": { label: "With a key on it" },
  },
  body: [{ at: [0, STICK / 2, 0], size: [0.16, STICK, 0.3] }],
  references: [{ title: "kepp, AM _ 9466 E 237", maker: "maker not stated", year: "undated", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/1710958", licence: "none stated", took: "From its description, as the page has no picture: knotty wood, and for a handle a knotty knob as large as a fist, which looks to be a tree's root" }],
  changed: "Longer than the museum's, which is 91.5 cm, dark where that is varnished yellow, and more bent.",
  guessed: "Its bends, and the key on its string, which is twice as large as a door's.",
};

export default [boysHat, throughTheKeyhole, keyholeTwig, gnarledStick];
