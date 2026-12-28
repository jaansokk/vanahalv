// The old devil against the wall it is made for: 2.9 m high, 0.28 m thick, and 0.4 m from its front.
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ISO_OFFSET } from "../controls";
import { findThing, layersOf, poseOf, statesOf } from "./catalogue";
import { placing } from "./moving";

const devil = findThing("old-devil")!;
const WALL = { from: 1.4, to: 1.68, top: 2.9 } as const;

/** Every point that shows of it in a state, part by part. */
function points(state: string, only: (part: string) => boolean = () => true): Vector3[] {
  return layersOf(devil).flatMap((l) => {
    const p = placing(poseOf(devil, state, l.part));
    if (!p.shown || !only(l.part)) return [];
    const at = l.geometry.getAttribute("position");
    return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).multiply(p.scale).applyQuaternion(p.turn).add(p.at));
  });
}
const middle = (ps: readonly Vector3[]) => ps.reduce((a, p) => a.add(p), new Vector3()).divideScalar(ps.length);
/** How high it is but for the odd twig: a hundredth of its points are higher. */
function height(state: string): number {
  const ys = points(state).map((p) => p.y).sort((a, b) => b - a);
  return ys[Math.round(ys.length / 100)]!;
}

describe("the old devil", () => {
  it("is 2.2 m high asleep, risen over 4 m high, and low when it is broken, but for what hangs on the wall", () => {
    expect(height("asleep")).toBeGreaterThan(2);
    expect(height("asleep")).toBeLessThan(2.7);
    for (const state of ["leaning", "tongue", "straining", "slammed"]) {
      expect(height(state), state).toBeGreaterThan(3.9);
      expect(height(state), state).toBeLessThan(4.9);
    }
    const lies = points("broken", (p) => p !== "bough-2" && p !== "bough-7");
    expect(lies.reduce((top, p) => Math.max(top, p.y), 0)).toBeLessThan(1.3);
  });

  it("goes over the wall and never through it", () => {
    for (const state of Object.keys(statesOf(devil))) {
      const inside = points(state).filter((p) => p.z > WALL.from + 0.06 && p.z < WALL.to - 0.02 && p.y < WALL.top - 0.06);
      expect(inside.length, state).toBe(0);
    }
  });

  it("hangs boughs over the wall's top as it leans, peers and is slammed", () => {
    for (const state of ["leaning", "peering", "slammed"]) expect(points(state).filter((p) => p.z > WALL.to && p.y > 2 && p.y < 3.6).length, state).toBeGreaterThan(200);
  });

  it("shows its eyes over the wall from where the camera looks into the room, and its height over it", () => {
    // It stands at the room's -x side, so its +z is the room's +x, and its +x the room's -z.
    const camera = new Vector3(-ISO_OFFSET.z, ISO_OFFSET.y, ISO_OFFSET.x);
    for (const state of ["leaning", "tongue", "straining", "slammed"]) {
      for (const name of ["eye-left", "eye-right"]) {
        const eye = middle(points(state, (p) => p === name));
        for (const z of [WALL.from, WALL.to]) {
          if (z < eye.z) continue;
          expect(eye.y + (camera.y / camera.z) * (z - eye.z), `${state} ${name}`).toBeGreaterThan(WALL.top + 0.15);
        }
      }
    }
  });

  it("has an eye at the hole as it peers, and its gap there as its tongue is through it", () => {
    const eyes = ["eye-left", "eye-right"].map((n) => middle(points("peering", (p) => p === n)));
    expect(Math.min(...eyes.map((e) => Math.hypot(e.x, e.y - 0.35)))).toBeLessThan(0.05);
    const gap = middle(points("tongue", (p) => p === "gap"));
    expect(Math.hypot(gap.x, gap.y - 0.35)).toBeLessThan(0.2);
    expect(gap.z).toBeGreaterThan(1);
  });

  it("shuts its eyes asleep, and has none when it is broken", () => {
    for (const state of ["asleep", "broken"]) expect(points(state, (p) => p.startsWith("eye-")), state).toHaveLength(0);
    expect(points("asleep", (p) => p === "shut").length).toBeGreaterThan(0);
    expect(points("broken", (p) => p === "shut" || p === "gap" || p.endsWith("-dark"))).toHaveLength(0);
  });
});
