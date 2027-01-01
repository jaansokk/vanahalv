// Building a person from sheets: every part of the body and every garment is a net of points, in
// rows, that follow the skeleton's bones or the joints of hanging cloth (./hang.ts). All of a
// person's sheets become one mesh, one stretch of it for each surface, so a person is drawn at one
// go when the game shows it in a single tone. Pure three.js, so it can be tested without a renderer.

import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { hash3 } from "../random";
import type { V3 } from "../made/kit";
import type { SurfaceId } from "../made/surfaces";

/** The bones or joints a point follows, by number, each with its share. */
export type Shares = readonly (readonly [number, number])[];

/** A point of a sheet, in the pose the person is built in. */
export interface Knot {
  at: Vector3;
  follows: Shares;
  /** It is where it belongs already, over a hump too. */
  placed?: true;
  /** How light or dark it is there against the rest of its sheet: 1 by default. */
  tone?: number;
  /** Where it is in the grain, if that doesn't run straight down: hair's runs along each lock, and goes on from one to the next. */
  grain?: V3;
}

export interface SheetOptions {
  /** The last point of each row meets the first. */
  round?: boolean;
  /** Closes the first or the last row to a point in its middle. */
  closed?: "first" | "last" | "both";
  /** Turns the faces over. They face outwards when the rows go down and the points go from the front to the left. */
  flip?: boolean;
  /** How light or dark this sheet is against others of its surface: 1 by default. */
  tone?: number;
}

/** A person's mesh, and which stretch of it has which surface. */
export interface Woven {
  geometry: BufferGeometry;
  surfaces: SurfaceId[];
}

export class Weave {
  /** `shape` moves every point as it is laid, for a body that is not as its pieces are cut: with a hump, say. */
  constructor(private readonly shape?: (k: Knot) => Vector3) {}

  /** Where a point comes to be. */
  shaped(k: Knot): Vector3 {
    return this.shape && !k.placed ? this.shape(k) : k.at;
  }

  private readonly at: number[] = [];
  private readonly grain: number[] = [];
  private readonly index: number[] = [];
  private readonly weight: number[] = [];
  private readonly faces = new Map<SurfaceId, number[]>();
  private sheets = 0;

  private knot(k: Knot, tone: number, shift: number): number {
    const { x, y, z } = this.shaped(k);
    this.at.push(x, y, z);
    const light = tone * (k.tone ?? 1);
    if (k.grain) this.grain.push(...k.grain, light);
    else this.grain.push(x + shift, y + shift * 0.7, z - shift, light);
    const kept = [...k.follows].filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = kept.reduce((s, [, w]) => s + w, 0) || 1;
    for (let i = 0; i < 4; i++) {
      this.index.push(kept[i]?.[0] ?? 0);
      this.weight.push((kept[i]?.[1] ?? 0) / total);
    }
    return this.at.length / 3 - 1;
  }

  /** Adds a sheet of rows of points, each row as long as the first. */
  sheet(surface: SurfaceId, rows: readonly (readonly Knot[])[], { round = false, closed, flip = false, tone = 1 }: SheetOptions = {}): void {
    const n = ++this.sheets;
    const shade = tone * (1 + (hash3(n, 3, 7) - 0.5) * 0.12);
    const shift = hash3(n, 11, 5) * 30;
    const faces = this.faces.get(surface) ?? [];
    this.faces.set(surface, faces);
    const face = (a: number, b: number, c: number) => (flip ? faces.push(a, c, b) : faces.push(a, b, c));
    const across = rows[0]!.length;
    const first = rows.map((row) => {
      const start = this.at.length / 3;
      for (const k of row) this.knot(k, shade, shift);
      return start;
    });
    const bands = round ? across : across - 1;
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c < bands; c++) {
        const d = (c + 1) % across;
        const [p, q, s, t] = [first[r]! + c, first[r]! + d, first[r + 1]! + c, first[r + 1]! + d];
        face(p, s, q);
        face(q, s, t);
      }
    }
    const close = (row: readonly Knot[], start: number, below: boolean) => {
      const at = row.reduce((sum, k) => sum.add(k.at), new Vector3()).divideScalar(across);
      const middle = this.knot({ at, follows: blend(row.map((k) => [k.follows, 1 / across])) }, shade, shift);
      for (let c = 0; c < bands; c++) {
        const d = (c + 1) % across;
        if (below) face(start + c, middle, start + d);
        else face(middle, start + c, start + d);
      }
    };
    if (closed === "first" || closed === "both") close(rows[0]!, first[0]!, false);
    if (closed === "last" || closed === "both") close(rows[rows.length - 1]!, first[rows.length - 1]!, true);
  }

  /** Adds a stiff piece built elsewhere, such as with ../made/kit.ts, that follows one bone. `place` puts each of its points where it goes. With `toned` each keeps how light it was made. */
  stiff(surface: SurfaceId, piece: BufferGeometry, bone: number, place: (at: Vector3) => Vector3, toned = false): void {
    const position = piece.getAttribute("position");
    const tones = toned ? piece.getAttribute("grain") : null;
    const faces = this.faces.get(surface) ?? [];
    this.faces.set(surface, faces);
    const start = this.at.length / 3;
    const shift = hash3(++this.sheets, 2, 9) * 30;
    for (let i = 0; i < position.count; i++) this.knot({ at: place(new Vector3().fromBufferAttribute(position, i)), follows: [[bone, 1]] }, tones?.getW(i) ?? 1, shift);
    const index = piece.getIndex();
    for (let i = 0; i < (index?.count ?? position.count); i++) faces.push(start + (index ? index.getX(i) : i));
  }

  finish(): Woven {
    const geometry = new BufferGeometry();
    const surfaces = [...this.faces.keys()];
    const index: number[] = [];
    surfaces.forEach((s, i) => {
      const faces = this.faces.get(s)!;
      geometry.addGroup(index.length, faces.length, i);
      for (const f of faces) index.push(f);
    });
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.at), 3));
    geometry.setAttribute("grain", new BufferAttribute(new Float32Array(this.grain), 4));
    geometry.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(this.index), 4));
    geometry.setAttribute("skinWeight", new BufferAttribute(new Float32Array(this.weight), 4));
    geometry.setAttribute("normal", new BufferAttribute(this.normals(), 3));
    geometry.setIndex(index);
    return { geometry, surfaces };
  }

  /** Normals from the faces, shared by points in one place, so that where two sheets of a surface meet there is no seam. */
  private normals(): Float32Array {
    const count = this.at.length / 3;
    const out = new Float32Array(count * 3);
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (const faces of this.faces.values()) {
      const place = new Map<string, number>();
      const mine = new Set(faces);
      const group = new Map<number, number>();
      for (const i of mine) {
        const key = `${Math.round(this.at[i * 3]! * 1e4)},${Math.round(this.at[i * 3 + 1]! * 1e4)},${Math.round(this.at[i * 3 + 2]! * 1e4)}`;
        if (!place.has(key)) place.set(key, place.size);
        group.set(i, place.get(key)!);
      }
      const sum = new Float32Array(place.size * 3);
      for (let f = 0; f < faces.length; f += 3) {
        a.fromArray(this.at, faces[f]! * 3);
        b.fromArray(this.at, faces[f + 1]! * 3).sub(a);
        c.fromArray(this.at, faces[f + 2]! * 3).sub(a);
        b.cross(c);
        for (let k = 0; k < 3; k++) {
          const g = group.get(faces[f + k]!)! * 3;
          sum[g] = sum[g]! + b.x;
          sum[g + 1] = sum[g + 1]! + b.y;
          sum[g + 2] = sum[g + 2]! + b.z;
        }
      }
      for (const i of mine) a.fromArray(sum, group.get(i)! * 3).normalize().toArray(out, i * 3);
    }
    return out;
  }
}

/** Shares of shares: a point part of the way between others. */
export function blend(of: readonly (readonly [Shares, number])[]): Shares {
  const all = new Map<number, number>();
  for (const [shares, much] of of) for (const [bone, w] of shares) all.set(bone, (all.get(bone) ?? 0) + w * much);
  return [...all];
}

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Values along a line, and a smooth curve through them that never swings past them. The places go up. */
export function curve(places: readonly number[], values: readonly number[]): (x: number) => number {
  const n = places.length;
  const slope = places.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const [a, b] = [(values[i]! - values[i - 1]!) / (places[i]! - places[i - 1]!), (values[i + 1]! - values[i]!) / (places[i + 1]! - places[i]!)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= places[0]!) return values[0]!;
    if (x >= places[n - 1]!) return values[n - 1]!;
    let i = 0;
    while (places[i + 1]! < x) i++;
    const wide = places[i + 1]! - places[i]!;
    const t = (x - places[i]!) / wide;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * values[i]! + (t3 - 2 * t2 + t) * wide * slope[i]! + (3 * t2 - 2 * t3) * values[i + 1]! + (t3 - t2) * wide * slope[i + 1]!;
  };
}

/** A smooth unevenness from -1 to 1, for the creases that lie across worn cloth. */
export const rumple = (x: number, y: number, z: number, scale = 1): number =>
  0.5 * Math.sin((x * 31 + y * 47) * scale + 1.3 * Math.sin((z * 37 - y * 21) * scale)) + 0.5 * Math.sin((z * 43 - x * 23 + y * 29) * scale + 2.1);
