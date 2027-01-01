import type { Box } from "../lib/level/contract";

// How strongly each light source shines now, as a share of its strength, written each frame by
// RoomLight.tsx and read by every box that glows with a source (`Box.glowsWith`), so a lamp's pane
// is lit while its light is and dull while it is out.

/** Each source's share of its strength now, by id. */
export const sourceShares = new Map<string, number>();
/** Where each source is, or was as it last shone, by id. */
export const sourceSpots = new Map<string, readonly [number, number, number]>();

/** How brightly a box's `glow` shows, `full` being a fixed glow's: as its source shines now, or full for one without a source. */
export function glowFor(box: Box, full: number, shares: ReadonlyMap<string, number> = sourceShares): number {
  if (!box.glow) return 0;
  if (box.glowsWith === undefined) return full;
  return full * Math.min(1, Math.max(0, shares.get(box.glowsWith) ?? 0));
}
