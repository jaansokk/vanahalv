import { BoxGeometry, Color, Float32BufferAttribute, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Box } from "../lib/level/contract";

/** A box's colour when it names none. */
export const BOX_COLOUR = "#6b6455";

/**
 * Boxes as one geometry, each in its own colour at its vertices, so that a door of a dozen boards
 * takes one draw call. Null for none. A box that glows needs a material of its own: leave it out.
 */
export function boxesGeometry(boxes: readonly Box[]): BufferGeometry | null {
  if (boxes.length === 0) return null;
  const each = boxes.map((b) => {
    const g = new BoxGeometry(...b.size).translate(...b.at);
    const { r, g: green, b: blue } = new Color(b.colour ?? BOX_COLOUR);
    g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: g.getAttribute("position").count }, () => [r, green, blue]).flat(), 3));
    return g;
  });
  const all = mergeGeometries(each);
  for (const g of each) g.dispose();
  if (!all) throw new Error("Could not merge boxes");
  return all;
}
