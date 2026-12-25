// Thatch over any roof: gabled, hipped and with gablets, and over one slope by itself.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { roofHeightAt, type Roof } from "../../buildings";
import type { Drawing, SlopeFace } from "./index";
import { coursesOf, thatch } from "./thatch";

const roof = (gablet: number, more: Partial<Roof> = {}): Roof => ({ cx: 1, cz: -2, length: 12, depth: 8, eave: 2.5, ridge: 6.3, gablet, thatch: 0.25, ...more });
const points = (list: Drawing[], ...surfaces: string[]) =>
  list
    .filter((d) => surfaces.includes(d.surface))
    .flatMap(({ geometry }) => {
      const p = geometry.getAttribute("position");
      return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
    });
const triangles = (list: Drawing[]) => list.reduce((n, d) => n + d.geometry.getAttribute("position").count / 3, 0);

describe("thatch", () => {
  it.each([0, 0.3, 0.7, 1])("covers a roof with a gablet of %s, keeps to its outline and leaves its underside free", (gablet) => {
    const r = roof(gablet);
    const drawn = thatch.roof(r);
    const straw = points(drawn, "thatch", "thatchEnd");
    expect(straw.flat().every(Number.isFinite)).toBe(true);
    // Its hang and its thickness go past the roof's outline, and no more.
    // Kept as extremes, since there are many points.
    let [past, under] = [-Infinity, -Infinity];
    for (const [x, y, z] of straw) {
      past = Math.max(past, Math.abs(x - r.cx) - r.length / 2, Math.abs(z - r.cz) - r.depth / 2);
      // The end's straw stops at a gablet's foot, where the roof's height jumps, so take the lower side of it.
      const out = x + Math.sign(x - r.cx) * 0.05;
      const [here, beside] = [roofHeightAt(r, x, z), roofHeightAt(r, out, z)];
      if (here !== null && beside !== null) under = Math.max(under, Math.min(here, beside) - y);
    }
    expect(past).toBeLessThan(0.45);
    expect(under).toBeLessThan(0.12);
    // It reaches every eave.
    for (const s of [1, -1]) expect(Math.max(...straw.map((p) => s * (p[2] - r.cz)))).toBeGreaterThan(r.depth / 2);
    for (const s of [1, -1]) expect(Math.max(...straw.map((p) => s * (p[0] - r.cx)))).toBeGreaterThan(r.length / 2);
    expect(drawn.some((d) => d.surface === "turf")).toBe(true);
    expect(triangles(drawn)).toBeLessThan(16_000);
  });

  it("ends at the verge above a gablet's foot, with nothing across the notch beside it", () => {
    const r = roof(0.3);
    const run = (r.depth / 2) * 0.7;
    const verge = r.length / 2 - run + 0.15;
    // Clear of the end's own straw, which stands as thick as this over the gablet's foot.
    const over = r.eave + ((r.ridge - r.eave) / (r.depth / 2)) * run + 0.5;
    const p = points(thatch.roof(r), "thatch");
    let past = -Infinity;
    for (let i = 0; i < p.length; i += 3)
      for (const [a, b] of [[p[i]!, p[i + 1]!], [p[i + 1]!, p[i + 2]!], [p[i + 2]!, p[i]!]] as const)
        for (let t = 0; t < 1; t += 0.05) if (a[1] + (b[1] - a[1]) * t > over) past = Math.max(past, Math.abs(a[0] + (b[0] - a[0]) * t - r.cx) - verge);
    expect(past).toBeGreaterThan(-0.3);
    expect(past).toBeLessThan(0);
  });

  it("stands past a gable at one end up to its ridge, and runs in over the hip at the other", () => {
    const r = roof(0, { gabled: -1 });
    const p = points(thatch.roof(r), "thatch");
    const high = p.filter(([, y]) => y > r.ridge - 0.3).map(([x]) => x - r.cx);
    expect(Math.min(...high)).toBeLessThan(-r.length / 2);
    expect(Math.max(...high)).toBeLessThan(r.length / 2 - r.depth / 2 + 1);
    expect(points(thatch.roof(r), "thatchEnd").every(([x]) => x > r.cx)).toBe(true);
  });

  it("lays its stalks straight down every slope, and turns them a little towards a hip beside it", () => {
    const r = roof(0.3);
    for (const { surface, geometry: g } of thatch.roof(r).filter((d) => d.surface.startsWith("thatch"))) {
      const [p, n, lay] = [g.getAttribute("position"), g.getAttribute("normal"), g.getAttribute("lay")];
      const [k, sideways] = surface === "thatch" ? (["z", "x"] as const) : (["x", "z"] as const);
      const straight = { of: 0, all: 0 };
      const turned = { of: 0, all: 0 };
      for (let i = 0; i < p.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, i + j)) as [Vector3, Vector3, Vector3];
        const [e, f] = [b.clone().sub(a), c.clone().sub(a)];
        const size = e.clone().cross(f).length();
        // Its upper side alone, without the cut edge of its eaves and the slivers where two of its lines meet.
        if (size < 0.006 || n.getY(i) < 0.3 || Math.min(a.y, b.y, c.y) < r.eave + 0.05) continue;
        const [eu, es, fu, fs] = [lay.getX(i + 1) - lay.getX(i), lay.getY(i + 1) - lay.getY(i), lay.getX(i + 2) - lay.getX(i), lay.getY(i + 2) - lay.getY(i)];
        // Which way the triangle goes for a metre down the stalks.
        const down = f.multiplyScalar(eu).sub(e.multiplyScalar(fu)).divideScalar(eu * fs - es * fu);
        const middle = a.clone().add(b).add(c).divideScalar(3).sub(new Vector3(r.cx, 0, r.cz));
        expect(down[k] * middle[k]).toBeGreaterThan(0);
        const fromHip = Math.abs(r.length / 2 - Math.abs(middle.x) - (r.depth / 2 - Math.abs(middle.z)));
        const lean = (down[sideways] * Math.sign(middle[sideways])) / Math.abs(down[k]);
        // Above a gablet's foot its side is a verge.
        const hipped = r.depth / 2 - Math.abs(middle.z) < (r.depth / 2) * (1 - r.gablet) - 0.3;
        const kind = fromHip > 0.8 ? straight : fromHip < 0.2 && hipped ? turned : null;
        if (!kind) continue;
        kind.all += size;
        // A hip runs out at 1 in plan.
        if (kind === straight ? Math.abs(lean) < 0.03 : lean > 0.2 && lean < 1) kind.of += size;
      }
      // The rest are its loose locks, which lie a little askew.
      expect(straight.of / straight.all).toBeGreaterThan(0.9);
      expect(turned.of / turned.all).toBeGreaterThan(0.8);
    }
  });

  it("steps seven to nine times up a farm building's slope, at uneven distances", () => {
    const feet = coursesOf(6.1);
    expect(feet.length - 1).toBeGreaterThanOrEqual(7);
    expect(feet.length - 1).toBeLessThanOrEqual(9);
    const apart = feet.slice(1).map((s, i) => s - feet[i]!);
    expect(Math.max(...apart) / Math.min(...apart)).toBeGreaterThan(1.25);
  });

  it("has only two faces and no end grain under full gables", () => {
    expect(thatch.roof(roof(1)).some((d) => d.surface === "thatchEnd")).toBe(false);
    expect(thatch.roof(roof(0.3)).some((d) => d.surface === "thatchEnd")).toBe(true);
  });

  it.each([
    ["to +z", [[0, 2, 1], [4, 2, 1], [4, 3, -1], [0, 3, -1]], "thatch"],
    ["to -z", [[4, 2, -1], [0, 2, -1], [0, 3, 1], [4, 3, 1]], "thatch"],
    ["to +x", [[1, 2, 4], [1, 2, 0], [-1, 3, 0], [-1, 3, 4]], "thatchEnd"],
  ] as [string, SlopeFace, string][])("lays one slope that falls %s, above it", (_, face, surface) => {
    const drawn = thatch.slope(face);
    const straw = points(drawn, surface);
    expect(straw.length).toBeGreaterThan(0);
    const [a, , , d] = face;
    for (const [x, y, z] of straw) {
      const [run, along] = surface === "thatch" ? [d[2] - a[2], z - a[2]] : [d[0] - a[0], x - a[0]];
      // Past its eaves loose straw hangs lower.
      if (along / run > 0) expect(y).toBeGreaterThan(a[1] + ((d[1] - a[1]) * along) / run - 0.12);
    }
  });
});
