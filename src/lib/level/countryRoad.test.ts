import { describe, expect, it } from "vitest";
import road from "./fixtures/country-road.level";
import { landOf } from "./landscape/land";
import { landPieces, waterSheets } from "./landscape/mesh";
import { validateLevel } from "./validate";

describe("probe", () => {
  it("valid", () => {
    expect(validateLevel(road, { file: "country-road" }).problems).toEqual([]);
  });
  it("time", () => {
    const t0 = performance.now();
    const land = landOf(road)!;
    const t1 = performance.now();
    const pieces = landPieces(land);
    const t2 = performance.now();
    const w = waterSheets(land);
    const t3 = performance.now();
    console.log("land", (t1 - t0).toFixed(), "pieces", (t2 - t1).toFixed(), "water", (t3 - t2).toFixed(), "n", pieces.length, "verts", pieces.reduce((s, p) => s + p.positions.length / 3, 0), "tris", pieces.reduce((s, p) => s + p.indices.length / 3, 0), w.map((x) => x.indices.length / 3));
  });
});
