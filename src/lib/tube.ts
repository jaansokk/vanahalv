// Building a garment as rings of points joined into tubes: a boot's shaft, its foot, a sleeve
// (./wellies.ts, ./sleeves.ts). Every point carries a colour and the bones it follows, so the
// finished geometry is skinned to the body's skeleton as the body is. Pure three.js, so it can be
// tested without a renderer.

import { BufferAttribute, BufferGeometry } from "three";
import type { Rgb } from "./outfit";

/** A point of a garment in the body's bind pose. */
export type Place = readonly [number, number, number];

/** The bones a point follows, by their numbers in the skeleton, each with its share. The four largest are kept. */
export type Shares = readonly (readonly [number, number])[];

/** The points and faces of a garment as they are added. */
export class Tubes {
  private readonly position: number[] = [];
  private readonly colour: number[] = [];
  private readonly skinIndex: number[] = [];
  private readonly skinWeight: number[] = [];
  private readonly index: number[] = [];

  /** How many points there are so far: the number the next one gets. */
  get points(): number {
    return this.position.length / 3;
  }

  /** How many corners of faces there are so far: where the next face starts in the index. */
  get corners(): number {
    return this.index.length;
  }

  /** Adds a point and returns its number. */
  point(at: Place, colour: Rgb, shares: Shares): number {
    this.position.push(...at);
    this.colour.push(...colour);
    const kept = shares
      .filter(([, share]) => share > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const total = kept.reduce((sum, [, share]) => sum + share, 0) || 1;
    for (let k = 0; k < 4; k++) {
      this.skinIndex.push(kept[k]?.[0] ?? 0);
      this.skinWeight.push((kept[k]?.[1] ?? 0) / total);
    }
    return this.points - 1;
  }

  /** Adds a ring of points and returns the number of its first. */
  ring(places: readonly Place[], colour: Rgb | ((k: number) => Rgb), shares: (at: Place, k: number) => Shares): number {
    const first = this.points;
    places.forEach((at, k) => this.point(at, typeof colour === "function" ? colour(k) : colour, shares(at, k)));
    return first;
  }

  /** Joins two rings of `count` points, by the numbers of their first points, with a band of faces. `flip` turns the faces over. */
  join(a: number, b: number, count: number, flip = false): void {
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % count;
      const [p, q, r, s] = [a + k, a + next, b + k, b + next];
      if (flip) this.index.push(p, q, r, q, s, r);
      else this.index.push(p, r, q, q, r, s);
    }
  }

  /** Closes a ring of `count` points with faces to the point `centre`. `flip` turns the faces over. */
  cap(ring: number, count: number, centre: number, flip = false): void {
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % count;
      if (flip) this.index.push(centre, ring + next, ring + k);
      else this.index.push(centre, ring + k, ring + next);
    }
  }

  /** The finished geometry: places, colours, the bones each point follows, and smooth normals. */
  geometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(this.colour), 3));
    geometry.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(this.skinIndex), 4));
    geometry.setAttribute("skinWeight", new BufferAttribute(new Float32Array(this.skinWeight), 4));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}
