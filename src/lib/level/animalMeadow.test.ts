// The invented animal meadow: that it is valid, holds every animal made for the game in both views,
// ends at its bell, and turns the camera steadily however Elli comes to its lane.
import { describe, expect, it } from "vitest";
import manifest from "../../../assets/library/manifest.v1.json";
import { body, type Vec3 } from "../traversal/body";
import { roomFor } from "../traversal/terrain";
import meadow from "./fixtures/animal-meadow.level";
import { locate } from "./place";
import { worldTerrain } from "./reach";
import { startLevel } from "./state";
import { bandOf, bandVelocity, shotAt, shotPose } from "./turns";
import { validateLevel } from "./validate";

describe("the animal meadow", () => {
  it("is a valid level", () => {
    const v = validateLevel(meadow, { file: "animal-meadow" });
    expect(v.problems).toEqual([]);
    expect(v.languages).toEqual(["en", "et"]);
    expect(v.endings).toEqual(["bell-rung"]);
  });

  it("shows every animal the project shaped, in both views", () => {
    const shaped = manifest.assets.filter((a) => a.id.startsWith("animal_") && a.sources.some((s) => s.title.startsWith("Reference: "))).map((a) => `library:${a.id}`);
    for (const location of ["meadow", "lane"]) {
      const shown = meadow.actors!.filter((a) => a.location === location).map((a) => a.asset);
      expect(shown.sort()).toEqual([...shaped].sort());
    }
  });

  it("turns the camera a little with each step, wherever she comes to the lane or walks off it", () => {
    const started = startLevel(meadow, {});
    if (!started.ok) throw new Error(started.message);
    const terrain = worldTerrain(meadow, started.state.world);
    const r = body.radius;
    const stands = (x: number, z: number) => roomFor(terrain, { x: x - r, y: 0.06, z: z - r }, { x: x + r, y: body.height, z: z + r });
    const DT = 1 / 60;
    const across = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    let through = 0;
    // From along the meadow's middle, and from the lane back, each way she can lean on the stick.
    for (const from of [-3, 1, 8]) {
      for (let z0 = -3.5; z0 <= 3.5; z0 += 0.25) {
        if (from === 8 && z0 !== 0) continue;
        if (!stands(from, z0)) continue;
        for (let angle = 0; angle < 360; angle += 15) {
          const [vx, vz] = [1.3 * Math.cos((angle * Math.PI) / 180), 1.3 * Math.sin((angle * Math.PI) / 180)];
          let [x, z] = [from, z0];
          let location = locate(meadow.locations, { x, z }, "meadow");
          let last = shotPose(shotAt(meadow, location, { x, z }), { x, y: 0, z });
          for (let t = 0; t < 9; t += DT) {
            const led = bandVelocity(bandOf(shotAt(meadow, location, { x, z })), z, vz, DT);
            const was = { x, z };
            if (stands(x + vx * DT, z)) x += vx * DT;
            if (stands(x, z + led * DT)) z += led * DT;
            if (x < -6 || x > 12) break;
            location = locate(meadow.locations, { x, z }, location);
            const pose = shotPose(shotAt(meadow, location, { x, z }), { x, y: 0, z });
            const moved = Math.hypot(x - was.x, z - was.z);
            const jump = across(pose.position, last.position);
            if (jump > 0.02 + 4 * moved) throw new Error(`from ${from}, ${z0} at ${angle}°: the camera jumps ${jump.toFixed(2)} m at ${x.toFixed(2)}, ${z.toFixed(2)}`);
            last = pose;
          }
          if (from < 2 && x > 6) through++;
        }
      }
    }
    expect(through).toBeGreaterThan(10);
  });
});
