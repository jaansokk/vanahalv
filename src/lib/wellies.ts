// Wellington boots for the nightgown: real boots, built here around her feet and calves as the body
// has them in the pose it is bound in, instead of boots painted onto her legs. Each is a wide,
// nearly straight shaft that stands a little off her calf, with a thicker rim and a dark inside, and
// a foot clearly bigger than hers, with a rounded toe, a sole and a low heel. They follow her calf,
// foot and toe bones. Rubber bends where her toes do, or the toe of a stiff boot would dip into the
// ground as her heel lifts. Nothing of her is drawn below a height a little way inside the boot, so
// a foot never shows through one. Placeholders like the rest of what she wears: no boot is from a
// pack or a model. Pure three.js, so it can be tested without a renderer.

import { Vector3, type BufferAttribute, type BufferGeometry, type SkinnedMesh } from "three";
import { bindPlace, bodyLimb, boneIndex, limbAt, limbOf, pointsOn, type Limb } from "./limbs";
import type { Rgb } from "./outfit";
import { Tubes, type Place, type Shares } from "./tube";

/** The boots' shape and colours, as trial values, in the grown body's units. */
export const WELLIES = {
  /** How high a boot comes: this share of the way from her ankle to her knee. Not too high. */
  height: 0.42,
  /** How far the shaft stands off her calf at its top. */
  gap: 0.016,
  /** The shaft's width at her ankle, as a share of its width at the top: nearly straight. */
  taper: 0.88,
  /** The rim at the top: how much thicker than the shaft, and how tall. */
  rim: 0.005,
  rimHeight: 0.016,
  /** How far the boot's foot stands beyond hers behind her heel, at each side, and at her toes. */
  heel: 0.014,
  side: 0.014,
  toe: 0.026,
  /** How high the toe of the boot is, and its instep where it meets the shaft, above the ground. */
  toeHeight: 0.078,
  instep: 0.125,
  /** The sole: how thick, how far it stands out from the boot, and how high the arch is cut in front of the heel. */
  sole: 0.016,
  welt: 0.004,
  arch: 0.009,
  /** How far below her bare sole the boot's sole comes. */
  under: 0.003,
  /** How far inside the boot, below its top, her leg stops being drawn. */
  hidden: 0.05,
  /** How much of the boot's toe bends with her toes, at its tip. */
  bend: 0.85,
  /** How rough the rubber is: a little gloss. */
  roughness: 0.42,
  /** A dull mustard yellow, its darker sole, and the dark inside of the shaft: linear red, green and blue. */
  colour: [0.42, 0.27, 0.035] as Rgb,
  soleColour: [0.1, 0.075, 0.03] as Rgb,
  inside: [0.03, 0.024, 0.016] as Rgb,
};

/** How many points go round a shaft, and over the upper of a foot from one side of the sole to the other. */
const ROUND = 20;
const OVER = 11;
/** How many cross-sections a foot has from the shaft to the toe. */
const SECTIONS = 14;

/** A pair of boots made for one body. */
export interface Wellies {
  /** Both boots, skinned to the body's skeleton, with a colour at each point. */
  geometry: BufferGeometry;
  /** How high their tops are, in the pose the body is bound in. */
  top: number;
  /** Nothing of her is drawn below this height: it is inside the boots. */
  hidden: number;
  /** The boots as what a skirt lies over: each shaft and each foot. */
  limbs: Limb[];
  /**
   * Each boot's shaft and foot as a shell of its own, facing outwards: the corners of its faces, and
   * the points round the shaft's open top. A point inside either shell of a boot is inside the boot.
   */
  shells: { side: "l" | "r"; faces: number[]; open: Set<number> }[];
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How high a boot's top is on the body `mesh`, in the pose it is bound in, or null where its skeleton lacks a bone the boots follow. */
export function bootTop(mesh: SkinnedMesh): number | null {
  const [calf, foot] = [boneIndex(mesh, "calf_l"), boneIndex(mesh, "foot_l")];
  if (calf < 0 || foot < 0) return null;
  return mix(bindPlace(mesh, foot).y, bindPlace(mesh, calf).y, WELLIES.height);
}

/** A pair of boots for the body `mesh`, or null where its skeleton lacks a bone they follow. */
export function wellies(mesh: SkinnedMesh): Wellies | null {
  const position = mesh.geometry.getAttribute("position") as BufferAttribute;
  const tubes = new Tubes();
  const shells: { side: "l" | "r"; from: number; to: number; open: Set<number> }[] = [];
  /** What a skirt lies over, to be measured from the boots' points once they are all made: a bone, a line along the part, and the part's points. */
  const parts: { bone: number; from: Vector3; to: Vector3; first: number; last: number }[] = [];
  let top = 0;
  for (const side of ["l", "r"] as const) {
    const [calf, foot, ball] = [`calf_${side}`, `foot_${side}`, `ball_${side}`].map((bone) => boneIndex(mesh, bone)) as [number, number, number];
    const leg = bodyLimb(mesh, `calf_${side}`, `foot_${side}`);
    if (calf < 0 || foot < 0 || ball < 0 || !leg) return null;
    const [knee, ankle, toes] = [bindPlace(mesh, calf), bindPlace(mesh, foot), bindPlace(mesh, ball)];

    // Her foot as the body has it: how far it reaches behind, ahead, to each side and down.
    const low = new Vector3(Infinity, Infinity, Infinity);
    const high = new Vector3(-Infinity, -Infinity, -Infinity);
    const v = new Vector3();
    const feet = [foot, ball, boneIndex(mesh, `ball_leaf_${side}`)];
    for (const i of pointsOn(mesh.geometry, feet)) {
      v.fromBufferAttribute(position, i);
      low.min(v);
      high.max(v);
    }
    const ground = low.y - WELLIES.under;

    // The shaft: round her calf where the boot ends, and nearly as wide down to the heel.
    top = mix(ankle.y, knee.y, WELLIES.height);
    // Her calf at a height: its middle and how thick it is there.
    const along = (y: number) => limbAt(leg, ((knee.y - y) / (knee.y - ankle.y)) * knee.distanceTo(ankle));
    const brim = along(top);
    const wide = Math.max(brim.across, brim.along) + WELLIES.gap;
    const heel = along(ankle.y).centre;
    // Far enough back to hold her heel.
    heel.z = Math.min(heel.z, low.z - WELLIES.heel + wide * WELLIES.taper);
    const middle = (y: number) => {
      const t = Math.min(1, Math.max(0, (y - ankle.y) / (top - ankle.y)));
      return [mix(heel.x, brim.centre.x, t), mix(heel.z, brim.centre.z, t)] as const;
    };
    const width = (y: number) => wide * mix(WELLIES.taper, 1, smooth(ankle.y, top, y));
    const follows = (y: number): Shares => {
      // The boot bends where her ankle does, a little above its joint, as her own heel is carried by her foot.
      const up = smooth(ankle.y, ankle.y + 0.08, y);
      return [
        [calf, up],
        [foot, 1 - up],
      ];
    };
    const hoop = (y: number, more: number, colour: Rgb): number => {
      const [cx, cz] = middle(y);
      const r = width(y) + more;
      const places: Place[] = Array.from({ length: ROUND }, (_, k) => {
        const angle = (k * Math.PI * 2) / ROUND;
        return [cx + Math.sin(angle) * r, y, cz + Math.cos(angle) * r];
      });
      return tubes.ring(places, colour, () => follows(y));
    };
    const from = tubes.corners;
    const first = tubes.points;
    // From the top down: the rim, the shaft, and the sole under her heel.
    const steps = 6;
    const heights = [top, top - WELLIES.rimHeight, ...Array.from({ length: steps + 1 }, (_, k) => mix(top - WELLIES.rimHeight, ground + WELLIES.sole, k / steps))];
    const more = [WELLIES.rim, WELLIES.rim, ...Array.from({ length: steps + 1 }, () => 0)];
    const hoops = heights.map((y, k) => hoop(y, more[k]!, WELLIES.colour));
    hoops.push(hoop(ground + WELLIES.sole, WELLIES.welt, WELLIES.soleColour), hoop(ground, WELLIES.welt, WELLIES.soleColour));
    for (let k = 1; k < hoops.length; k++) tubes.join(hoops[k - 1]!, hoops[k]!, ROUND);
    const [bx, bz] = middle(ground);
    tubes.cap(hoops[hoops.length - 1]!, ROUND, tubes.point([bx, ground, bz], WELLIES.soleColour, follows(ground)), true);
    shells.push({ side, from, to: tubes.corners, open: new Set(Array.from({ length: ROUND }, (_, k) => hoops[0]! + k)) });
    parts.push({ bone: calf, from: new Vector3(heel.x, ankle.y, heel.z), to: new Vector3(brim.centre.x, top, brim.centre.z), first, last: tubes.points });

    // Its dark inside, from the rim down to a floor below where her leg stops being drawn.
    const lip = hoop(top, -0.004, WELLIES.inside);
    const depth = hoop(top - WELLIES.hidden - 0.012, -0.004, WELLIES.inside);
    tubes.join(depth, lip, ROUND);
    tubes.join(lip, hoops[0]!, ROUND);
    const [fx, fz] = middle(top - WELLIES.hidden - 0.012);
    tubes.cap(depth, ROUND, tubes.point([fx, top - WELLIES.hidden - 0.012, fz], WELLIES.inside, follows(top)), false);

    // The foot: cross-sections from inside the shaft forward to a rounded toe.
    const tip = high.z + WELLIES.toe;
    const forward = (low.x + high.x) / 2;
    const broad = (high.x - low.x) / 2 + WELLIES.side;
    const rounding = 0.78;
    const start = tubes.corners;
    const footFirst = tubes.points;
    const sections: number[] = [];
    let count = 0;
    for (let n = 0; n < SECTIONS; n++) {
      // Closer together towards the toe, where it rounds off.
      const u = 1 - (1 - n / (SECTIONS - 1)) ** 1.6;
      const z = mix(heel.z, tip, u);
      const round = u > rounding ? Math.sqrt(Math.max(0, 1 - ((u - rounding) / (1 - rounding)) ** 2)) : 1;
      const cx = mix(heel.x, forward, smooth(0, 0.6, u));
      const w = Math.max(0.004, mix(wide * WELLIES.taper * 0.9, broad, smooth(0.05, 0.62, u)) * round);
      // The arch is cut in front of the heel, which is the shaft's foot, and the toe turns up a little.
      const base = ground + WELLIES.arch * smooth(0.27, 0.33, u) * (1 - smooth(0.45, 0.56, u)) + 0.008 * smooth(0.86, 1, u) ** 2;
      const height = Math.max(WELLIES.sole + 0.006, mix(WELLIES.instep, WELLIES.toeHeight, smooth(0.1, 0.5, u)) * mix(0.42, 1, round));
      // How much of this part of the boot bends with her toes.
      const bends = WELLIES.bend * smooth(toes.z - 0.01, mix(toes.z, tip, 0.45), z);
      const shares: Shares = [
        [foot, 1 - bends],
        [ball, bends],
      ];
      const welt = w + WELLIES.welt * round;
      const places: Place[] = [
        [cx - welt, base, z],
        [cx + welt, base, z],
        [cx + welt, base + WELLIES.sole, z],
      ];
      // The upper, from one side over the top to the other: squarer than a circle, as a boot's toe is.
      for (let k = 0; k < OVER; k++) {
        const angle = (k / (OVER - 1)) * Math.PI;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const square = (x: number) => Math.sign(x) * Math.abs(x) ** 0.8;
        places.push([cx + w * square(c), base + WELLIES.sole + (height - WELLIES.sole) * square(s), z]);
      }
      places.push([cx - welt, base + WELLIES.sole, z]);
      count = places.length;
      sections.push(tubes.ring(places, (k) => (k < 3 || k === count - 1 ? WELLIES.soleColour : WELLIES.colour), () => shares));
    }
    for (let n = 1; n < sections.length; n++) tubes.join(sections[n - 1]!, sections[n]!, count, true);
    const closed = (n: number, flip: boolean) => {
      const at = n === 0 ? heel.z : tip + 0.002;
      const bends = n === 0 ? 0 : WELLIES.bend;
      const centre = tubes.point([n === 0 ? heel.x : forward, ground + WELLIES.sole + 0.01, at], WELLIES.colour, [
        [foot, 1 - bends],
        [ball, bends],
      ]);
      tubes.cap(sections[n]!, count, centre, flip);
    };
    closed(0, true);
    closed(sections.length - 1, false);
    shells.push({ side, from: start, to: tubes.corners, open: new Set() });
    parts.push({ bone: foot, from: new Vector3(forward, ground + 0.05, heel.z), to: new Vector3(forward, ground + 0.05, tip), first: footFirst, last: tubes.points });
  }
  const geometry = tubes.geometry();
  const placed = geometry.getAttribute("position").array as Float32Array;
  const index = geometry.getIndex()!;
  return {
    geometry,
    top,
    hidden: top - WELLIES.hidden,
    limbs: parts.map((part) => limbOf(part.bone, part.from, part.to, new Vector3(1, 0, 0), placed.subarray(part.first * 3, part.last * 3), 4)),
    shells: shells.map(({ side, from, to, open }) => ({ side, faces: Array.from({ length: to - from }, (_, k) => index.getX(from + k)), open })),
  };
}
