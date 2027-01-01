// What old people do, as postures one after another (./moves.ts). How bent they are is their
// build's (./frame.ts), and comes on top. Who has a stick leans on it wherever a posture says where
// its foot is, and has put it away otherwise. Numbers are Claude's trial values.

import { MAN, WOMAN, backwards, sitting, type Key, type Move } from "./moves";
import type { Build } from "./frame";
import type { Stick } from "./held";
import type { Hold } from "./posture";

/** A hand over the knee as they let themselves down, clear of the cloth that lies on it. */
const OVER_KNEE: Hold = { at: [0.04, 0.32, -0.12], from: "knee", palm: [0, -1, 0] };

/** Standing with the stick planted beside them, as they do before and after a movement. */
export function leaning(stick: Stick, b: Build): Partial<Key> & { stick: NonNullable<Key["stick"]>; r: Hold } {
  const leg = b.height * (b.legs - 0.045);
  return { stick: [-stick.out / leg, 0, stick.ahead / leg], r: { at: [(stick.out - 0.03) / leg, stick.hand / leg, (stick.ahead - 0.05) / leg], from: "place" } };
}

/** Sits with the stick upright before them and both hands on it, one over the other. `aside` is how far to the right of their face it stands. */
const sitsOnStick = (stick: Stick, b: Build, aside = 0): Move => {
  const { keys, ...sit } = sitting({}, 0.12);
  const leg = b.height * (b.legs - 0.045);
  const top = Math.min(stick.hand, 0.84) / leg;
  const ahead = 0.4 / leg;
  const before = (back: number): Partial<Key> => ({ stick: [-aside, 0, ahead + 0.08], r: { at: [aside, top - 0.02, ahead - back], from: "place" }, l: { at: [-aside, top + 0.09, ahead - back], from: "place", round: true } });
  return { ...sit, seconds: 2.2, keys: [{ ...keys[0]!, ...leaning(stick, b) }, { ...keys[1]!, both: undefined, l: OVER_KNEE, r: { at: [0.16, top, ahead - 0.1], from: "place" }, stick: [-0.16, 0, ahead + 0.1] }, { ...keys[2]!, ...before(0), back: [10, 0, 0] }] };
};

/** Sits with the staff upright beside the knee in the right hand, the left in the lap. */
export const sitsByStaff = (stick: Stick, b: Build, seat = 0.45): Move => {
  const { keys, ...sit } = sitting({}, 0.08, seat);
  const leg = b.height * (b.legs - 0.045);
  const beside: Partial<Key> = { stick: [-0.36, 0, 0.42], r: { at: [0.33, 0.86 / leg, 0.36], from: "place" } };
  return { ...sit, seconds: 2.2, keys: [{ ...keys[0]!, ...leaning(stick, b) }, { ...keys[1]!, both: undefined, l: OVER_KNEE, ...beside }, { ...keys[2]!, ...beside, l: { at: [-0.02, 0.23, -0.26], from: "knee", elbow: [1, 0.1, -0.6], palm: [0, -1, 0], along: [-0.35, -0.35, 1], grip: 0.25 } }] };
};

/** An old man's movements, with his stick. */
export const oldMan = (stick: Stick, b: Build): Readonly<Record<string, Move>> => ({ sit: sitsOnStick(stick, b), carry: MAN.carry! });

/** Sits bent over, her hands in her lap. */
const sitsHandsInLap: Move = { ...WOMAN.sit!, seconds: 2, keys: WOMAN.sit!.keys.map((k, i) => (i === 1 ? { ...k, both: OVER_KNEE } : i === 2 ? { ...k, both: { ...k.both!, at: [-0.19, 0.5, -0.24] } } : k)) };

/** Bends down, picks up something very small, and holds it on the palm to look at it. */
const lift: Move = {
  label: "Lift from the ground",
  loops: false,
  seconds: 3.6,
  enter: 0.5,
  keys: [
    { t: 0 },
    { t: 0.36, hips: [0, 0.74, -0.14], lean: [44, 0, 0], back: [40, 0, 0], head: [2, 0, 0], l: { at: [0.06, 0.31, -0.02], from: "knee", elbow: [1, 0.2, -0.4], palm: [0, -1, 0], along: [-0.2, -0.4, 1], grip: 0.3 }, r: { at: [0.05, 0.16, 0.5], from: "place", elbow: [1, 0, -0.4], palm: [-0.2, -0.4, -1], along: [-0.1, -1, 0.3], grip: 0.2 }, left: { at: [0.07, 0, 0.06], out: 14 }, right: { at: [0.07, 0, -0.06], out: 14 } },
    { t: 0.47, r: { at: [0.05, 0.13, 0.5], from: "place", elbow: [1, 0, -0.4], palm: [-0.2, -0.4, -1], along: [-0.1, -1, 0.3], grip: 0.6 } },
    { t: 0.68, hips: [0, 0.9, -0.05], lean: [18, 0, 0], back: [18, 0, 0], head: [10, 0, 0], l: { at: [-0.05, -0.62, 0.42], from: "level", elbow: [1, 0, -0.6], palm: [-0.4, 0.8, 0], along: [-0.8, 0, 0.6], grip: 0.25 }, r: { at: [-0.12, -0.42, 0.62], from: "level", elbow: [1, -0.3, -0.6], palm: [-0.4, 0.9, 0], along: [-0.5, 0.05, 1], grip: 0.45 } },
    // It lies on the open palm, near her eyes, the other hand under it.
    { t: 0.88, hips: [0, 0.98, 0], lean: [2, 0, 0], back: [6, 0, -4], head: [24, 0, -6], l: { at: [-0.18, -0.42, 0.46], from: "level", elbow: [1, -0.4, -0.4], palm: [0, 1, 0], along: [-1, 0, 0.3], grip: 0.25 }, r: { at: [-0.16, -0.2, 0.54], from: "level", elbow: [0.9, -0.7, -0.3], palm: [0, 1, -0.1], along: [-0.6, 0.1, 0.9], grip: 0.12 } },
    { t: 1, head: [28, 0, -4] },
  ],
};

/** Stays bent over low plants, and picks from them into her gathered apron. */
const pick: Move = {
  label: "Pick from the ground",
  loops: true,
  seconds: 2.4,
  enter: 0.7,
  keys: [0, 0.34, 0.46, 0.8, 1].map((t, i): Key => {
    const { t: _, ...bent } = lift.keys[1]!;
    const reaching = i === 1 || i === 2;
    const r: Hold = reaching ? { ...lift.keys[i]!.r!, at: [0.02 + 0.06 * i, 0.14, 0.5] } : { at: [-0.14, 0.4, 0.16], from: "knee", elbow: [1, 0, -0.4], palm: [-0.2, 0.9, 0], along: [-0.7, -0.2, 0.6], grip: 0.5 };
    const l: Hold = { at: [-0.1, 0.36, 0.1], from: "knee", elbow: [1, 0.2, -0.4], palm: [0, 1, 0], along: [-0.8, 0, 0.6], grip: 0.6 };
    return { t, ...bent, ...(reaching ? {} : { back: [34, 0, 0] }), l, r };
  }),
};

/** Waves somebody nearer with an empty hand: out, and in to her. */
const waved: Hold = { at: [0.16, 0.02, 0.88], from: "level", elbow: [0.6, -1, 0], palm: [-0.2, 1, 0], along: [-0.15, 0.15, 1], grip: 0.08 };
const drawn: Hold = { at: [0.08, 0.12, 0.44], from: "level", elbow: [0.7, -1, 0.2], palm: [-0.2, 0.3, -1], along: [-0.2, 1, 0.1], grip: 0.5 };
const beckon: Move = {
  label: "Beckon",
  loops: true,
  seconds: 1.5,
  enter: 0.45,
  keys: [
    { t: 0, lean: [4, 0, 0], head: [-6, 0, -4], r: waved },
    { t: 0.42, back: [-1, 0, 4], head: [-2, 0, -6], r: drawn },
    { t: 0.55, r: { ...drawn, grip: 0.65 } },
    { t: 1, back: [2, 0, 0], head: [-6, 0, -4], r: waved },
  ],
};

/** Puts a fingertip of her left hand to something at the height of her chest and a step ahead, taps it twice, and leaves it there. */
const touches = (off: number): Hold => ({ at: [-0.04, 1.4, 0.8 - off], from: "place", elbow: [1, -0.6, -0.2], palm: [-0.7, -0.7, 0], along: [0, 0, 1], grip: 0.95 });
const point: Move = {
  label: "Put a finger to it",
  loops: false,
  seconds: 1.6,
  enter: 0.4,
  tool: "finger",
  keys: [
    { t: 0 },
    { t: 0.4, hips: [0, 0.97, 0.03], lean: [8, 0, -10], back: [4, 0, -8], head: [0, 0, 8], l: touches(0.14) },
    { t: 0.55, l: touches(0) },
    { t: 0.68, l: touches(0.09) },
    { t: 0.8, l: touches(0) },
    { t: 1, l: touches(0) },
  ],
};

/** An old woman's movements, without a stick. */
export const OLD_WOMAN: Readonly<Record<string, Move>> = { sit: sitsHandsInLap, carry: WOMAN.carry!, lift, pick, beckon, point };

/** Up again from where she lies: she sits up, draws her feet in under her and stands. */
const getsUp = (lie: Move): Move => backwards(lie, "Get up", 2.4);

/** The stooped woman's with the gnarled stick: she waves somebody nearer, tries with her teeth how thin something is, and lies down to show how, and gets up again. `mouth` is how high and how far out her hand comes to it, from her head. */
export const witchMoves = (stick: Stick, b: Build, mouth: readonly [number, number] = [0, 0.36]): Readonly<Record<string, Move>> => {
  const rests = leaning(stick, b);
  const away: Hold = { at: [0.2, 0.02, 0.88], from: "level", elbow: [0.6, -1, 0], palm: [-0.2, 1, 0], along: [-0.15, 0.15, 1], grip: 0.08 };
  const near: Hold = { at: [0.1, 0.12, 0.4], from: "level", elbow: [0.7, -1, 0.2], palm: [-0.2, 0.3, -1], along: [-0.2, 1, 0.1], grip: 0.5 };
  // The thin thing goes from her hand in between her teeth.
  const bites = (pull: number): Hold => ({ at: [0.34, mouth[0] + pull * 0.03, mouth[1] + pull * 0.01], from: "head", elbow: [1, -0.2, 0.1], palm: [0, -0.5, -0.9], along: [-1, -0.45, -0.25], grip: 0.7 });
  const lowered: Hold = { at: [-0.02, -0.38, 0.6], from: "level", elbow: [0.8, -0.8, -0.2], palm: [-0.3, -0.9, 0], along: [-0.5, 0.5, 0.6], grip: 0.7 };
  const shakes = (t: number, way: number): Key => ({ t, head: [8, 0, way], l: lowered });
  const down = WOMAN.lie!.keys;
  const lie: Move = {
    ...WOMAN.lie!,
    seconds: 3.4,
    // Drawn out straight and narrow, as on a board half a metre wide.
    keys: [...down.slice(0, 3), { t: 1, hips: [0, 0, 0.02], on: 0, lean: [-90, 0, 0], back: [0, 0, 0], head: [2, 0, 0], both: { at: [0.02, -0.97, 0.04], elbow: [0.6, 0, -1], palm: [-1, 0, 0], along: [0, 0, 1], grip: 0.12 }, feet: { at: [-0.06, 0, 1], down: -74, out: 6, knee: [0.1, 1, 0] } }],
  };
  return {
    sit: sitsOnStick(stick, b),
    beckon: {
      label: "Beckon",
      loops: true,
      seconds: 1.7,
      enter: 0.5,
      keys: [
        { t: 0, ...rests, lean: [4, 0, 0], head: [-4, 0, 4], l: away },
        { t: 0.42, back: [-1, 0, -4], head: [0, 0, 6], l: near },
        { t: 0.55, l: { ...near, grip: 0.65 } },
        { t: 1, back: [2, 0, 0], head: [-4, 0, 4], l: away },
      ],
    },
    bite: {
      label: "Bite on it",
      loops: false,
      seconds: 5,
      enter: 0.5,
      tool: "twig",
      keys: [
        { t: 0, l: lowered },
        { t: 0.08, l: lowered },
        { t: 0.24, back: [6, 0, 0], head: [2, 0, 0], l: bites(0) },
        // She bites down twice.
        { t: 0.3, ease: "in", head: [12, 0, 0], l: bites(1) },
        { t: 0.36, head: [4, 0, 0], l: bites(0) },
        { t: 0.42, ease: "in", head: [13, 0, 0], l: bites(1) },
        { t: 0.48, head: [4, 0, 0], l: bites(0) },
        shakes(0.6, 0),
        shakes(0.66, 26),
        shakes(0.74, -26),
        shakes(0.82, 24),
        shakes(0.9, -18),
        shakes(1, 0),
      ],
    },
    lie,
    "get-up": getsUp(lie),
  };
};

/** The same for the one with a hump: the thin thing goes in between her long nose and her chin, she sits with the stick beside her face, and as she lies the hump under her holds her shoulders up. */
export const humpedWitchMoves = (stick: Stick, b: Build): Readonly<Record<string, Move>> => {
  const moves = witchMoves(stick, b, [0.057, 0.318]);
  const down = moves.lie!.keys;
  const lie: Move = {
    ...moves.lie!,
    lies: { x: [-0.16, 0.16], y: 0.29, z: [-0.51, 0.66] },
    keys: [...down.slice(0, -1), { ...down[down.length - 1]!, lean: [-89, 0, 0], back: [8, 0, 0], head: [-14, 0, 0], both: { at: [-0.02, -0.97, 0.04], elbow: [0.1, 0, -1], palm: [-1, 0, 0], along: [0, 0, 1], grip: 0.12 } }],
  };
  return {
    ...moves,
    sit: sitsOnStick(stick, b, 0.17),
    lie,
    "get-up": getsUp(lie),
  };
};

/** Where the two hands are on a shovel, in leg's lengths from their place: how far to the left, how high and how far ahead each is. */
export const shovelled = (r: readonly [number, number, number], l: readonly [number, number, number], shaft = 0): Partial<Key> => ({
  shaft,
  r: { at: [-r[0], r[1], r[2]], from: "place", elbow: [1, 0, -0.8] },
  l: { at: [l[0], l[1], l[2]], from: "place", elbow: [1, -0.4, -0.2] },
});
const STANCE: Partial<Key> = { left: { at: [0.1, 0, 0.3], out: 12 }, right: { at: [0.1, 0, -0.18], out: 30 } };
const READY: Partial<Key> = { hips: [0, 0.8, -0.1], lean: [34, 0, -16], back: [24, 0, -14], head: [-4, 0, 16], ...shovelled([-0.35, 0.86, -0.02], [-0.24, 0.6, 0.42]) };

/** Takes a shovelful from the ground in front, and tips it out to the left at the height of the waist. */
export const shovel: Move = {
  label: "Shovel",
  loops: true,
  seconds: 3.8,
  enter: 0.6,
  tool: "shovel",
  keys: [
    { t: 0, ...STANCE, ...READY },
    // The pan goes in along the ground.
    { t: 0.14, ease: "in", hips: [0, 0.68, 0.02], lean: [46, 0, -16], back: [26, 0, -14], ...shovelled([-0.38, 0.74, 0.12], [-0.27, 0.46, 0.57]) },
    { t: 0.21, hips: [0, 0.69, 0.02], ...shovelled([-0.38, 0.68, 0.14], [-0.26, 0.47, 0.61]) },
    { t: 0.4, hips: [0, 0.93, -0.06], lean: [10, 0, 4], back: [10, 0, 6], head: [4, 0, 4], ...shovelled([-0.26, 0.94, 0.1], [-0.02, 1.0, 0.54]) },
    { t: 0.56, hips: [0.04, 0.94, -0.03], lean: [4, 0, 30], back: [6, 0, 30], head: [4, 0, 18], ...shovelled([-0.02, 0.98, 0.34], [0.52, 1.02, 0.5]) },
    { t: 0.66, back: [8, 4, 32], head: [8, 0, 20], ...shovelled([-0.02, 1.02, 0.33], [0.54, 1.0, 0.48], 115) },
    { t: 0.73, ...shovelled([-0.02, 1.0, 0.33], [0.54, 1.0, 0.48], 115) },
    { t: 0.86, hips: [0, 0.92, -0.08], lean: [12, 0, 6], back: [12, 0, 6], head: [2, 0, 4], ...shovelled([-0.24, 0.94, 0.08], [-0.02, 0.9, 0.52]) },
    { t: 1, ...READY },
  ],
};

/** The two travellers' movements, with their staffs. */
export const traveller = (stick: Stick, b: Build): Readonly<Record<string, Move>> => ({ sit: sitsByStaff(stick, b), shovel });
