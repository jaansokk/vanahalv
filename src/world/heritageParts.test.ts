// A building drawn part by part draws what the whole one does: nothing of the farmhouse's outside is
// lost, doubled or moved by being cut into parts, but its door, which a level makes an object.
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../lib/buildings";
import { SNOW_LOADS, WALK_INS, type SurfaceName } from "../lib/walkIn";
import { buildParts, partGeometry } from "./HeritageBuildings";

const farmhouse = WALK_INS.find((b) => b.id === "heritage_farmhouse")!;
/** The surfaces the farmhouse is drawn in. */
const SURFACES: SurfaceName[] = ["logsX", "logsZ", "thatch", "boards", "stone", "dark"];

/** Every vertex, to a tenth of a millimetre, in order. */
const vertices = (list: (BufferGeometry | null)[]) =>
  list
    .flatMap((g) => {
      const p = g?.getAttribute("position");
      return p ? Array.from({ length: p.count }, (_, i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`) : [];
    })
    .sort();

describe("the farmhouse in parts", () => {
  const b = BUILDINGS.heritage_farmhouse;
  const whole = buildParts({ ...b, doors: [], trim: b.roof, logGable: false });
  const parts = farmhouse.parts.filter((p) => !p.temporary).map((p) => partGeometry(farmhouse, p));

  it.each(SURFACES)("has the whole house's %s", (surface) => {
    const all = vertices([whole[surface]]);
    expect(all.length).toBeGreaterThan(0);
    expect(vertices(parts.map((p) => p[surface]))).toEqual(all);
  });

  it("draws something for every part, stand-ins too", () => {
    for (const p of farmhouse.parts) expect(vertices(Object.values(partGeometry(farmhouse, p))).length, p.name).toBeGreaterThan(0);
  });

  it("draws a part's own drawing in the surface it names", () => {
    const g = whole.stone!;
    const drawn = partGeometry(farmhouse, { name: "oven", draw: () => [{ surface: "stone", geometry: g }] });
    expect(vertices([drawn.stone])).toEqual(vertices([g]));
    expect(drawn.boards).toBeNull();
  });
});

describe("snow on a roof", () => {
  const roofs = WALK_INS.flatMap((b) => (b.coverings ?? [undefined]).map((covering) => [`${b.id}, ${covering ?? "its own thatch"}`, b, covering] as const)).filter(([, b]) => b.roof);
  /** The highest point of `g` over (x, z), or null where it has nothing there. */
  const over = (g: BufferGeometry, x: number, z: number): number | null => {
    const p = g.getAttribute("position");
    const at = (n: number) => (g.index ? g.index.getX(n) : n);
    let top: number | null = null;
    for (let n = 0; n < (g.index?.count ?? p.count); n += 3) {
      const [a, b, c] = [at(n), at(n + 1), at(n + 2)];
      const area = (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a));
      if (Math.abs(area) < 1e-6) continue;
      const u = ((p.getX(b) - x) * (p.getZ(c) - z) - (p.getX(c) - x) * (p.getZ(b) - z)) / area;
      const v = ((p.getX(c) - x) * (p.getZ(a) - z) - (p.getX(a) - x) * (p.getZ(c) - z)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top ?? -Infinity, u * p.getY(a) + v * p.getY(b) + (1 - u - v) * p.getY(c));
    }
    return top;
  };

  it.each(roofs)("lies on %s, light enough for a phone, and on nothing but the roof", (_, b, covering) => {
    for (const lies of SNOW_LOADS) {
      let triangles = 0;
      for (const part of b.parts) {
        const snow = partGeometry(b, part, covering, { lies }).snow;
        expect(partGeometry(b, part, covering).snow).toBeNull();
        if (!snow) continue;
        expect(part.name).toMatch(/roof|sty/);
        triangles += snow.index!.count / 3;
        const normals = snow.getAttribute("normal");
        for (let i = 0; i < normals.count; i++) expect(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i))).toBeGreaterThan(0.5);
      }
      expect(triangles, lies).toBeGreaterThan(100);
      expect(triangles, lies).toBeLessThan(7000);
    }
  });

  const roof = farmhouse.parts.find((p) => p.name === "roof")!;
  const bare = partGeometry(farmhouse, roof).thatch!;
  const places = [-4, -2, 0, 2, 4].flatMap((x) => [-3, -1.5, 1.5, 3].map((z) => [x, z] as const));

  it("covers all of it where it lies thick, and shows patches of it where it lies thin", () => {
    const lying = (lies: "thin" | "thick") => places.filter(([x, z]) => (over(partGeometry(farmhouse, roof, undefined, { lies }).snow!, x, z) ?? -Infinity) > over(bare, x, z)!).length;
    expect(lying("thick")).toBe(places.length);
    expect(lying("thin")).toBeGreaterThan(places.length / 4);
    expect(lying("thin")).toBeLessThan(places.length);
  });

  it("is gone where a level says it has thawed", () => {
    const snow = partGeometry(farmhouse, roof, undefined, { lies: "thick", thawed: [{ x: 2, z: 1.5, radius: 1 }] }).snow!;
    expect(over(snow, 2, 1.5) ?? -Infinity).toBeLessThan(over(bare, 2, 1.5)!);
    expect(over(snow, -2, 1.5)).toBeGreaterThan(over(bare, -2, 1.5)!);
  });

  it("leaves a chimney standing out of it", () => {
    const house = WALK_INS.find((b) => b.id === "house_two_rooms")!;
    const snow = partGeometry(house, house.parts.find((p) => p.name === "roof")!, undefined, { lies: "thick" }).snow!;
    expect(over(snow, 4.42, -1.28)).toBeNull();
    expect(over(snow, 1, -1.28)).not.toBeNull();
  });
});
