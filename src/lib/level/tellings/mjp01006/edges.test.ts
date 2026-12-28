// Nobody walks off the land: from every checkpoint there is ground under Elli wherever she can go, or
// something too high to get over.
import { describe, expect, it } from "vitest";
import level from "../mjp01006.level";
import { walkedFrom } from "../../edgesTesting";
import { through } from "./through";

describe("the edges of Room for six", () => {
  for (const { name, state } of through(level)) {
    it(`hold her in: ${name}`, () => {
      const c = level.checkpoints.find((p) => p.id === state.checkpoint)!;
      const { spots, off } = walkedFrom(level, state, { x: c.at.x, y: c.at.y ?? 0, z: c.at.z });
      expect(off).toBeNull();
      expect(spots).toBeGreaterThan(200);
    });
  }
});
