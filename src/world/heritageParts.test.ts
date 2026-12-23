// A building drawn part by part draws what the whole one does: nothing of the farmhouse's outside is
// lost, doubled or moved by being cut into parts, but its door, which a level makes an object.
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../lib/buildings";
import { WALK_INS, type SurfaceName } from "../lib/walkIn";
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
