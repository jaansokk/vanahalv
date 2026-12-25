// Shapes to draw a building with: boxes, rods, polygons and stones, each a geometry with positions,
// normals and a colour that tints its surface. Pure, so a building's drawing can be tested.

import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Box, Point } from "../buildings";
import { hash3 } from "../random";

export const v = (p: Point) => new Vector3(...p);

/** A geometry with just what the surfaces read: positions, normals and a tint, white where it has none, and how its straw lies if `laid`. */
function plain(g: BufferGeometry, laid: boolean): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone();
  for (const name of Object.keys(out.attributes)) if (name !== "position" && name !== "normal" && name !== "color" && !(laid && name === "lay")) out.deleteAttribute(name);
  if (!out.getAttribute("normal")) out.computeVertexNormals();
  if (!out.getAttribute("color")) out.setAttribute("color", new Float32BufferAttribute(new Float32Array(out.getAttribute("position").count * 3).fill(1), 3));
  out.morphAttributes = {};
  return out;
}

/** One geometry of several. Where every one of them says how its straw lies, in `lay`, so does it. */
export function merged(parts: readonly BufferGeometry[]): BufferGeometry {
  const laid = parts.every((p) => p.hasAttribute("lay"));
  const g = mergeGeometries(parts.map((p) => plain(p, laid)));
  if (!g) throw new Error("Could not merge a building's geometry");
  return g;
}

/** Tints a geometry: a colour that multiplies its surface's, or a number that darkens or lightens it. In place. */
export function tint(g: BufferGeometry, by: number | string): BufferGeometry {
  const c = typeof by === "number" ? new Color().setRGB(by, by, by) : new Color(by);
  const n = g.getAttribute("position").count;
  const list = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) list.set([c.r, c.g, c.b], i * 3);
  return g.setAttribute("color", new Float32BufferAttribute(list, 3));
}

/** Tints a geometry a little lighter or darker than the next, by where it lies, as pieces of different trees. In place. */
export function varied(g: BufferGeometry, at: Point, amount = 0.18): BufferGeometry {
  return tint(g, 1 + (hash3(...at) - 0.5) * 2 * amount);
}

/** A cylinder from `a` to `b`, or a cone where it ends at another radius. */
export function rod(a: Vector3, b: Vector3, r: number, segments = 8, end = r): BufferGeometry {
  const dir = new Vector3().subVectors(b, a);
  const g = new CylinderGeometry(end, r, dir.length(), segments, 1);
  g.deleteAttribute("uv");
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

export function box(b: Box): BufferGeometry {
  const g = new BoxGeometry(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
  g.deleteAttribute("uv");
  return g.translate((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
}

/** A box from its size and centre, turned about its centre by `turn`, in radians about x, y and z. */
export function block(size: Point, at: Point, turn: Point = [0, 0, 0]): BufferGeometry {
  const g = new BoxGeometry(...size);
  g.deleteAttribute("uv");
  if (turn[0]) g.rotateX(turn[0]);
  if (turn[1]) g.rotateY(turn[1]);
  if (turn[2]) g.rotateZ(turn[2]);
  return g.translate(...at);
}

/**
 * A board from `a` to `b`, along its middle, `wide` across and `thick` through. `up` is the way its
 * flat face looks, as a roof's normal for a board laid on it.
 */
export function board(a: Vector3, b: Vector3, wide: number, thick: number, up: Vector3): BufferGeometry {
  const along = new Vector3().subVectors(b, a);
  const long = along.length();
  along.normalize();
  const side = new Vector3().crossVectors(up, along).normalize();
  const face = new Vector3().crossVectors(along, side).normalize();
  const g = new BoxGeometry(wide, thick, long);
  g.deleteAttribute("uv");
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const mid = new Vector3().addVectors(a, b).multiplyScalar(0.5);
  const turn = (x: number, y: number, z: number) => new Vector3().addScaledVector(side, x).addScaledVector(face, y).addScaledVector(along, z);
  for (let i = 0; i < p.count; i++) {
    const q = turn(p.getX(i), p.getY(i), p.getZ(i)).add(mid);
    p.setXYZ(i, q.x, q.y, q.z);
    const m = turn(n.getX(i), n.getY(i), n.getZ(i));
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return g;
}

/** Flat polygons, fanned into triangles, with their own normals. */
export function polygons(list: readonly Point[][], lift = 0): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of list) {
    const a = v(p[0]!);
    for (let i = 1; i + 1 < p.length; i++) {
      const b = v(p[i]!);
      const c = v(p[i + 1]!);
      const n = new Vector3().crossVectors(new Vector3().subVectors(b, a), new Vector3().subVectors(c, a)).normalize();
      for (const q of [a, b, c]) {
        pos.push(q.x + n.x * lift, q.y + n.y * lift, q.z + n.z * lift);
        nor.push(n.x, n.y, n.z);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  return g;
}
