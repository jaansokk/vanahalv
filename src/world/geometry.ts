import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { hash3 } from "../lib/random";

/**
 * The same shape with each corner that several triangles share sent to the chip once, and not once for each of
 * them. What is drawn by the thousand should come so: a blade of grass has five corners, and was sent as nine.
 */
export const shared = (g: BufferGeometry): BufferGeometry => (g.index ? g : mergeVertices(g, 1e-5));

/** Push each vertex in or out by a stable amount, so primitives read as organic. */
export function lumpy<T extends BufferGeometry>(g: T, amount: number, scale = 1.7): T {
  const pos = g.attributes.position!;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      hash3(v.x * scale, v.y * scale, v.z * scale) * 0.6 +
      hash3(v.x * scale * 2.3, v.y * scale * 2.3, v.z * scale * 2.3) * 0.4;
    v.multiplyScalar(1 + (n - 0.5) * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts);
  if (!g) throw new Error("Could not merge geometries");
  return g;
}

export function spruceTrunk(): BufferGeometry {
  return new CylinderGeometry(0.1, 0.2, 2.4, 7).translate(0, 1.2, 0);
}

/** Tiered cones. At full width they were the first spruce; narrowed, they are the dense core
 * that the branch cards hang around, so the tree doesn't look hollow. */
export function spruceFoliage(widthScale = 1): BufferGeometry {
  const tiers: [number, number, number][] = [
    [1.75, 1.7, 1.8],
    [1.5, 1.6, 2.6],
    [1.25, 1.5, 3.4],
    [1.0, 1.4, 4.2],
    [0.78, 1.25, 4.9],
    [0.52, 1.1, 5.6],
    [0.28, 1.0, 6.3],
  ];
  return lumpy(
    merged(tiers.map(([r, h, y]) => new ConeGeometry(r * widthScale, h, 14, 3).translate(0, y, 0))),
    0.4,
    3.4,
  );
}

export function birchTrunk(): BufferGeometry {
  return new CylinderGeometry(0.08, 0.13, 5.2, 8).translate(0, 2.6, 0);
}

export function birchCrown(): BufferGeometry {
  const blobs: [number, number, number, number][] = [
    [0, 5.0, 0, 1.3],
    [0.7, 4.4, 0.3, 0.9],
    [-0.6, 4.6, -0.4, 1.0],
    [0.2, 5.9, -0.2, 0.85],
  ];
  return lumpy(
    merged(blobs.map(([x, y, z, r]) => new SphereGeometry(r, 9, 7).translate(x, y, z))),
    0.35,
    1.9,
  );
}

export function bush(): BufferGeometry {
  const blobs: [number, number, number, number][] = [
    [0, 0.35, 0, 0.55],
    [0.45, 0.3, 0.15, 0.42],
    [-0.4, 0.28, -0.1, 0.45],
  ];
  return lumpy(
    merged(blobs.map(([x, y, z, r]) => new SphereGeometry(r, 8, 6).translate(x, y, z))),
    0.4,
    2.5,
  );
}

export function rock(detail = 3): BufferGeometry {
  // Weld the icosahedron's corners, so the normals are smooth and no single facet
  // flips between light and shadow. The surface shader adds the detail.
  const ico = new IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  return lumpy(mergeVertices(ico), 0.45, 1.3);
}
