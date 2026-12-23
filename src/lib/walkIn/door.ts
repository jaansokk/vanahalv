// A building's door leaves, as the boxes of a level's object: upright boards side by side on
// battens, with iron straps and a handle. Pure, so it can be tested. ../level/building.ts hangs them.

import type { Box } from "../level/contract";
import { hash3 } from "../random";

/** How a doorway's door looks. */
export interface DoorLook {
  /** One leaf, or two that meet in the middle, as a gate's or a barn's. */
  leaves?: 1 | 2;
  /** The boards' colour: weathered grey-brown by default. */
  colour?: string;
  /** About how wide each board is, in metres. */
  board?: number;
  /** How high its battens run on the inside, each a share of its height. */
  battens?: readonly number[];
  /** The same for iron straps on the outside. None by default. */
  straps?: readonly number[];
  /**
   * How far its top falls from the doorway's middle to its sides, in metres, for a doorway under an
   * arch: each board is cut square, to the arch's height over its higher edge. Keep its battens and
   * straps below the arch's foot. The leaves overlap the arch when the panel is a little larger.
   */
  arch?: number;
}

/** How much lower an arch is at `d` from its middle than at its crown: part of a circle `half` wide to each side that falls `fall` in all. */
export function archDrop(half: number, fall: number, d: number): number {
  if (fall <= 0) return 0;
  const r = (half * half + fall * fall) / (2 * fall);
  return r - Math.sqrt(Math.max(0, r * r - Math.min(d, half) ** 2));
}

export const DOOR = { colour: "#6c6253", board: 0.17, battens: [0.18, 0.82], thick: 0.05, iron: "#2b2724", wood: "#cdbf9c" } as const;

/** A colour `by` times as light. */
function shade(colour: string, by: number): string {
  const n = parseInt(colour.slice(1), 16);
  const part = (shift: number) => Math.max(0, Math.min(255, Math.round(((n >> shift) & 255) * by)));
  return `#${((part(16) << 16) | (part(8) << 8) | part(0)).toString(16).padStart(6, "0")}`;
}

const round = (n: number) => Math.round(n * 1e4) / 1e4 + 0;

/**
 * One leaf as boxes, `wide` by `high`: x across it from its middle, y up from its foot, z through it.
 * `outer` is the side of z its outer face looks to, and `hinge` the side of x it hangs by. Its handle
 * is at `handle` above its foot, on the other side.
 */
export function leafBoxes(look: DoorLook | undefined, wide: number, high: number, outer: 1 | -1, hinge: 1 | -1, handle: number): Box[] {
  const colour = look?.colour ?? DOOR.colour;
  const count = Math.max(2, Math.round(wide / (look?.board ?? DOOR.board)));
  const each = wide / count;
  // Where the doorway's middle lies: at this leaf's free side, if it is one of two.
  const [middle, half] = look?.leaves === 2 ? [(-hinge * wide) / 2, wide] : [0, wide / 2];
  /** How high a board is that runs from `x0` to `x1`. */
  const cut = (x0: number, x1: number) => high - archDrop(half, look?.arch ?? 0, Math.max(0, x0 - middle, middle - x1));
  const boxes: Box[] = Array.from({ length: count }, (_, i) => {
    const x = -wide / 2 + (i + 0.5) * each;
    const tall = cut(x - each / 2, x + each / 2);
    // Each board of its own tone, set a little forward or back of the next, so the joints show.
    const out = i % 2 === 0 ? 0.004 : -0.004;
    return { at: [round(x), round(tall / 2), out], size: [round(each - 0.006), round(tall), DOOR.thick], colour: shade(colour, 0.84 + 0.32 * hash3(i, wide, high)) };
  });
  // What shows through the joints.
  const behind = { colour: shade(colour, 0.35) };
  if (!look?.arch) boxes.push({ at: [0, round(high / 2), 0], size: [round(wide - 0.01), round(high - 0.01), 0.03], ...behind });
  else {
    // Under an arch, a strip behind each joint, as high as the lower of its two boards.
    for (let i = 1; i < count; i++) {
      const x = -wide / 2 + i * each;
      const tall = Math.min(cut(x - each, x), cut(x, x + each)) - 0.01;
      boxes.push({ at: [round(x), round(tall / 2), 0], size: [0.05, round(tall), 0.03], ...behind });
    }
  }
  for (const h of look?.battens ?? DOOR.battens) boxes.push({ at: [0, round(h * high), -outer * 0.042], size: [round(wide * 0.92), 0.12, 0.035], colour: shade(colour, 0.9) });
  for (const h of look?.straps ?? []) boxes.push({ at: [round(hinge * wide * 0.16), round(h * high), outer * 0.034], size: [round(wide * 0.64), 0.045, 0.014], colour: DOOR.iron });
  for (const side of [outer, -outer]) boxes.push({ at: [round(-hinge * (wide / 2 - 0.12)), round(handle), side * 0.06], size: [0.04, 0.16, 0.035], colour: side === outer ? DOOR.iron : DOOR.wood });
  return boxes;
}
