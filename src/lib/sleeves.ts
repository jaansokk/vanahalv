// The nightgown's sleeves: a loose tube of cloth round each arm, from inside her shoulder to her
// wrist, built here round her arms as the body has them in the pose it is bound in. The arm
// underneath stays painted in the gown's colour (./outfit.ts), and the sleeve stands off it. Each
// point of a sleeve follows the bones that the body under it follows, so it bends at her shoulder
// and her elbow as her arm does and the arm stays inside it; it does not follow her hand. A
// placeholder like the rest of what she wears. Pure three.js, so it can be tested without a renderer.

import { Vector3, type BufferAttribute, type BufferGeometry, type SkinnedMesh } from "three";
import { bindPlace, bodyLimb, boneIndex, limbAt } from "./limbs";
import { GOWN } from "./outfit";
import { Tubes, type Place, type Shares } from "./tube";

/** The sleeves' cut, as trial values. */
export const SLEEVES = {
  /** How wide a sleeve is round her upper arm, as a multiple of the arm's own thickness there. */
  loose: 1.5,
  /** How wide it is at the cuff, as a multiple of the same: a little wider. */
  cuff: 1.75,
  /** How far inside her shoulder a sleeve starts, so it comes out from under the gown's shoulder without a rim, in the grown body's units. */
  inside: 0.07,
  /** How narrow it is where it starts, as a share of its width on her upper arm, and how far down her upper arm it is by the time it has all its width. */
  start: 0.8,
  full: 0.55,
  /** How much of its looseness hangs under her arm at her shoulder, where the sleeve lies on the top of it: 1 is all of it. */
  under: 0.85,
  /** How near her shoulder it comes, as a multiple of the shoulder's own thickness. */
  clear: 1.06,
  /** How narrow its hidden start is, inside the gown's shoulder, as a share of what it would be. */
  tuck: 0.74,
  /** How far apart its rings are along her arm. */
  spacing: 0.03,
};

/** How many points go round a sleeve. */
const ROUND = 20;
/** How many of the body's points a sleeve's point takes its bones from: the nearest. */
const NEAREST = 3;

/** A pair of sleeves made for one body. */
export interface Sleeves {
  /** Both sleeves, skinned to the body's skeleton. */
  geometry: BufferGeometry;
  /**
   * Each sleeve as a tube facing outwards: the corners of its faces, the points round its two open
   * ends, and where it runs in the pose the body is bound in, from her shoulder's joint along
   * `axis` as far as `cuff`.
   */
  shells: { side: "l" | "r"; faces: number[]; open: Set<number>; from: Vector3; axis: Vector3; cuff: number }[];
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * A pair of sleeves for the body `mesh`, ending where its painted sleeves end: `wrist` from her
 * middle, along her arms. Null where its skeleton lacks a bone of her arms. The body must be bound
 * with its arms held out to the sides, as the painted sleeves need it too.
 */
export function sleeves(mesh: SkinnedMesh, wrist: number): Sleeves | null {
  const position = mesh.geometry.getAttribute("position") as BufferAttribute;
  const skinIndex = mesh.geometry.getAttribute("skinIndex") as BufferAttribute;
  const skinWeight = mesh.geometry.getAttribute("skinWeight") as BufferAttribute;
  // A sleeve does not follow her hand or her fingers: what would is given to her forearm.
  const hands = mesh.skeleton.bones.map((bone) => /^(hand|index|middle|pinky|ring|thumb)_/.test(bone.name));
  const tubes = new Tubes();
  const shells: { side: "l" | "r"; from: number; to: number; open: Set<number>; start: Vector3; axis: Vector3; cuff: number }[] = [];
  const v = new Vector3();
  const v2 = new Vector3();
  for (const side of ["l", "r"] as const) {
    const [upper, lower, hand] = [`upperarm_${side}`, `lowerarm_${side}`, `hand_${side}`].map((bone) => boneIndex(mesh, bone)) as [number, number, number];
    const [arm, forearm] = [bodyLimb(mesh, `upperarm_${side}`, `lowerarm_${side}`), bodyLimb(mesh, `lowerarm_${side}`, `hand_${side}`)];
    if (upper < 0 || lower < 0 || hand < 0 || !arm || !forearm) return null;
    const [shoulder, elbow, end] = [bindPlace(mesh, upper), bindPlace(mesh, lower), bindPlace(mesh, hand)];
    const axis = end.clone().sub(shoulder).normalize();
    const bend = shoulder.distanceTo(elbow);
    const cuff = (wrist - Math.abs(shoulder.x)) / Math.abs(axis.x);
    const up = new Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize();
    const ahead = axis.clone().cross(up);
    // Her arm's own thickness, halfway down her upper arm.
    const half = limbAt(arm, bend / 2);
    const thick = (half.across + half.along) / 2;

    // The body's points on this side, which a sleeve's points take their bones from.
    const near: number[] = [];
    for (let i = 0; i < position.count; i++) if (position.getX(i) * shoulder.x > 0 && Math.abs(position.getX(i)) > Math.abs(shoulder.x) - 0.1) near.push(i);
    const follows = (at: Place): Shares => {
      const best: [number, number][] = [];
      for (const i of near) {
        const d = v.fromBufferAttribute(position, i).distanceToSquared(v2.set(at[0], at[1], at[2]));
        if (best.length < NEAREST || d < best[best.length - 1]![1]) {
          best.push([i, d]);
          best.sort((a, b) => a[1] - b[1]);
          best.length = Math.min(best.length, NEAREST);
        }
      }
      const shares = new Map<number, number>();
      for (const [i, d] of best) {
        const closeness = 1 / (Math.sqrt(d) + 0.005);
        for (let k = 0; k < 4; k++) {
          const bone = skinIndex.getComponent(i, k);
          const to = hands[bone] ? lower : bone;
          shares.set(to, (shares.get(to) ?? 0) + skinWeight.getComponent(i, k) * closeness);
        }
      }
      return [...shares];
    };

    const from = tubes.corners;
    const rings: number[] = [];
    const count = Math.ceil((cuff + SLEEVES.inside) / SLEEVES.spacing);
    for (let n = 0; n <= count; n++) {
      const d = mix(-SLEEVES.inside, cuff, n / count);
      // The middle of her arm here: her upper arm's, then her forearm's, eased from one to the other at her elbow.
      const centre = limbAt(arm, d).centre.lerp(limbAt(forearm, d - bend).centre, smooth(bend - 0.04, bend + 0.04, d));
      // It is never closer to her than `clear`, round the thickest of her shoulder.
      const own = limbAt(arm, Math.max(0.01, d));
      const skin = Math.max(own.across, own.along) * (1 - smooth(bend * 0.5, bend, d));
      const loose = thick * mix(SLEEVES.loose, SLEEVES.cuff, smooth(bend * 0.5, cuff, d)) * mix(SLEEVES.start, 1, smooth(-SLEEVES.inside, bend * SLEEVES.full, d));
      const tucked = mix(SLEEVES.tuck, 1, smooth(-SLEEVES.inside, bend * 0.12, d));
      const radius = Math.max(loose, skin * SLEEVES.clear) * tucked;
      // On her shoulder and her upper arm the sleeve lies on the top of her arm, and what is loose hangs under it.
      const lies = Math.max(0, radius - Math.max(thick * 1.12, skin * SLEEVES.clear) * tucked) * SLEEVES.under * (1 - smooth(bend * 0.4, bend * 1.1, d));
      centre.addScaledVector(up, -lies);
      const places: Place[] = Array.from({ length: ROUND }, (_, k) => {
        const angle = (k * Math.PI * 2) / ROUND;
        v.copy(centre).addScaledVector(up, Math.cos(angle) * radius).addScaledVector(ahead, Math.sin(angle) * radius);
        return [v.x, v.y, v.z];
      });
      rings.push(tubes.ring(places, GOWN, follows));
    }
    for (let n = 1; n < rings.length; n++) tubes.join(rings[n - 1]!, rings[n]!, ROUND, true);
    const open = new Set<number>();
    for (let k = 0; k < ROUND; k++) open.add(rings[0]! + k).add(rings[rings.length - 1]! + k);
    shells.push({ side, from, to: tubes.corners, open, start: shoulder, axis, cuff });
  }
  const geometry = tubes.geometry();
  const index = geometry.getIndex()!;
  return {
    geometry,
    shells: shells.map(({ side, from, to, open, start, axis, cuff }) => ({ side, faces: Array.from({ length: to - from }, (_, k) => index.getX(from + k)), open, from: start, axis, cuff })),
  };
}
