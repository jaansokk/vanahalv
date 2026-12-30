// The boy's hat, what goes through a keyhole, and the food on the table: in every state they lie on
// what is under them, and the twig is the same wherever it turns up.
import { Box3, Euler, Matrix4, Quaternion, Vector3, type BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { TWIG } from "../figures/hatful";
import { drawnOf, findThing, layersOf, poseOf, statesOf } from "./catalogue";
import { triangles } from "./kit";
import { BONE } from "./things/berryHat";

const thing = (id: string) => findThing(id)!;
/** The extent of each part of a thing that shows in a state. */
function shown(id: string, state: string): Map<string, Box3> {
  const t = thing(id);
  const out = new Map<string, Box3>();
  for (const { part, geometry } of layersOf(t)) {
    const pose = poseOf(t, state, part);
    if (pose?.hidden) continue;
    const at = new Matrix4().compose(new Vector3(...(pose?.at ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(pose?.turn ?? [0, 0, 0]))), new Vector3(1, 1, 1));
    const box = new Box3().setFromBufferAttribute(geometry.clone().applyMatrix4(at).getAttribute("position") as BufferAttribute);
    out.set(part, (out.get(part) ?? new Box3()).union(box));
  }
  return out;
}
const ALL = ["porridge-bowl", "roast-bird", "great-pie", "boys-hat", "through-the-keyhole", "keyhole-twig", "gnarled-stick"];

it.each(ALL)("%s keeps within 12,000 triangles", (id) => {
  expect(triangles(drawnOf(thing(id)))).toBeLessThan(12_000);
});

it.each(ALL.filter((id) => id !== "through-the-keyhole").flatMap((id) => Object.keys(statesOf(thing(id))).map((s) => [id, s] as const)))("%s stands on the ground: %s", (id, state) => {
  const low = Math.min(...[...shown(id, state).values()].map((b) => b.min.y));
  expect(Math.abs(low)).toBeLessThan(0.006);
});

describe("the hat", () => {
  it("shows the twig, the bone and the gold only in their states", () => {
    const parts = (s: string) => [...shown("boys-hat", s).keys()].sort();
    expect(parts("twig")).toEqual(["berries", "hat", "twig"]);
    expect(parts("plain")).toEqual(["berries", "hat"]);
    expect(parts("gold")).toEqual(["gold", "hat"]);
    expect(parts("fallen-twig")).toEqual(["hat", "rolled", "twig"]);
    expect(parts("fallen-bone")).toEqual(["bone", "hat", "rolled"]);
  });

  it("has its twig well out over the brim, and what fell out of it on the floor", () => {
    const up = shown("boys-hat", "twig");
    expect(up.get("twig")!.max.z - up.get("hat")!.max.z).toBeGreaterThan(0.08);
    for (const [state, part] of [["fallen-twig", "twig"], ["fallen-bone", "bone"], ["fallen-twig", "rolled"]] as const) expect(Math.abs(shown("boys-hat", state).get(part)!.min.y), part).toBeLessThan(0.012);
  });
});

describe("the pie", () => {
  it("is whole, and then has a good piece gone, with its berries seen from the side the game looks from", () => {
    expect([...shown("great-pie", "whole").keys()].sort()).toEqual(["body", "piece"]);
    expect([...shown("great-pie", "cut").keys()].sort()).toEqual(["body", "cut"]);
    const crust = (part: string) => layersOf(thing("great-pie")).filter((l) => l.part === part && l.surface === "whiteCrust").reduce((n, l) => n + l.geometry.getAttribute("position").count, 0);
    expect(crust("piece") / (crust("piece") + crust("body"))).toBeCloseTo(1 / 3, 1);
    // Towards +z, where the camera stands.
    const gone = shown("great-pie", "whole").get("piece")!;
    expect(gone.min.z).toBeGreaterThan(-0.01);
    expect(gone.max.z).toBeGreaterThan(0.17);
  });
});

describe("what goes through the keyhole", () => {
  it("sticks out along +z as far as the thing is long, and nothing does at first", () => {
    expect(shown("through-the-keyhole", "nothing").size).toBe(0);
    for (const [state, long] of [["finger", 0.1], ["twig", TWIG], ["bone", BONE]] as const) {
      const parts = shown("through-the-keyhole", state);
      expect([...parts.keys()]).toEqual([state]);
      const { min, max } = parts.get(state)!;
      expect(max.z, state).toBeGreaterThan(long - 0.005);
      expect(max.z, state).toBeLessThan(long * 1.35);
      expect(min.z, state).toBeLessThan(0.01);
    }
  });

  it("is the same twig as in the hat and on the ground", () => {
    const [inTheHat, through, fallen] = ([["boys-hat", "twig"], ["through-the-keyhole", "twig"], ["keyhole-twig", "body"]] as const).map(([id, part]) => layersOf(thing(id)).filter((l) => l.part === part).map((l) => [l.surface, l.geometry.getAttribute("position").count]));
    expect(through).toEqual(inTheHat);
    expect(fallen).toEqual(inTheHat);
  });
});
