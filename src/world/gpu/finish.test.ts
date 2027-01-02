import { describe, expect, it } from "vitest";
import { DOWN, PIXELS } from "./finish";

describe("the bright parts of a picture", () => {
  it("are read pixel by pixel with the weights that the means of four have", () => {
    const light = (x: number, y: number) => ((x * 7 + y * 13 + 200) % 11) / 11;
    const mean = (x: number, y: number) => (light(x - 1, y - 1) + light(x, y - 1) + light(x - 1, y) + light(x, y)) / 4;
    const inMeans = DOWN.reduce((sum, [x, y, w]) => sum + mean(x, y) * w, 0);
    const inPixels = PIXELS.reduce((sum, [x, y, w]) => sum + light(x, y) * w, 0);
    expect(inPixels).toBeCloseTo(inMeans, 10);
    expect(PIXELS.reduce((sum, [, , w]) => sum + w, 0)).toBeCloseTo(1, 5);
  });
});
