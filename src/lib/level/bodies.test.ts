// Bodies and what is in their way: how far apart a post and a box, two posts and two turned boxes
// are, heights that don't meet, a step held up only when it comes nearer, and what stands in a
// character's way in a world: figures, what can be carried where it rests, and solids but the ground.
import { describe, expect, it } from "vitest";
import { ELLI } from "../traversal/body";
import type { Solid } from "../traversal/terrain";
import { BODY, bodyOf, elliParts, figureParts, heldUp, inTheWay, placed, restingParts, separation, type Post } from "./bodies";
import type { LevelModule, LevelState } from "./contract";
import { startLevel } from "./state";

// These tests play Elli, whose body is the one in play: a post 0.19 m in radius and 1.15 m tall.
const { height: HEIGHT, radius: RADIUS } = ELLI;

const post = (x: number, z: number, r = 0.3, y0 = 0, y1 = 1.7): Post => ({ id: `post@${x},${z}`, x, z, r, y0, y1 });
const box = (x: number, z: number, w: number, d: number, yaw = 0, y = 0.5, h = 1): Solid => placed(`box@${x},${z}`, { x, z }, yaw, { at: [0, y, 0], size: [w, h, d] });

describe("how far apart two bodies are", () => {
  it("measures two posts by their middles less their radii", () => {
    expect(separation(post(0, 0), post(1, 0))).toBeCloseTo(0.4);
    expect(separation(post(0, 0), post(0.5, 0))).toBeCloseTo(-0.1);
  });

  it("measures a post and a box, turned or not, from the box's nearest side or corner", () => {
    expect(separation(post(1, 0), box(0, 0, 1, 1))).toBeCloseTo(0.2);
    expect(separation(post(1, 1), box(0, 0, 1, 1))).toBeCloseTo(Math.hypot(0.5, 0.5) - 0.3);
    // Turned a quarter, a long box lies along z.
    expect(separation(post(1, 0), box(0, 0, 4, 0.4, 90))).toBeCloseTo(0.5);
    expect(separation(post(0, 1.9), box(0, 0, 4, 0.4, 90))).toBeLessThan(0);
  });

  it("measures two boxes by the axis that best separates them, turned too, and as far as they overlap", () => {
    expect(separation(box(0, 0, 1, 1), box(2, 0, 1, 1))).toBeCloseTo(1);
    expect(separation(box(0, 0, 1, 1), box(0.8, 0, 1, 1))).toBeCloseTo(-0.2);
    // A diamond beside a square: its corner reaches 0.707 from its middle.
    expect(separation(box(0, 0, 1, 1), box(1.5, 0, 1, 1, 45))).toBeCloseTo(1.5 - 0.5 - Math.SQRT1_2);
  });

  it("never meet where their heights don't: a roof over a head, the ground under feet", () => {
    expect(separation(post(0, 0), box(0, 0, 4, 4, 0, 2.5, 0.2))).toBe(Infinity);
    expect(separation(post(0, 0), box(0, 0, 4, 4, 0, -0.25, 0.5))).toBe(Infinity);
  });

  it("makes Elli a post of her radius and height, with what she carries a small one where she holds it", () => {
    const [her, held] = elliParts({ x: 1, y: 0, z: 2 }, { x: 1, y: 0.64, z: 2.2 });
    expect(her).toMatchObject({ x: 1, z: 2, r: RADIUS, y0: 0, y1: HEIGHT });
    expect(held).toMatchObject({ x: 1, z: 2.2, r: BODY.held });
    expect(elliParts({ x: 0, y: 0, z: 0 })).toHaveLength(1);
  });
});

describe("a step held up", () => {
  const her = elliParts({ x: 2, y: 0, z: 0 });
  const body = (x: number) => bodyOf("cart", [{ at: [0, 0.5, 0], size: [0.6, 1, 0.6] }], { x, z: 0 }, 90);

  it("only when it comes within the gap of something, nearer than it was", () => {
    expect(heldUp(body(1), body(1.05), her)).toBeNull();
    // Her side is at 1.81. At 1.45 its front is 0.06 from her, already within the gap: nearer is held up.
    expect(2 - RADIUS).toBeCloseTo(1.806, 3);
    expect(heldUp(body(1.45), body(1.5), her)?.id).toBe("@elli");
    // Moving away from her, or along her, is never held up, even touching.
    expect(heldUp(body(1.5), body(1.45), her)).toBeNull();
    expect(heldUp(bodyOf("cart", [{ at: [0, 0.5, 0], size: [0.6, 1, 0.6] }], { x: 1.5, z: 0 }, 0), bodyOf("cart", [{ at: [0, 0.5, 0], size: [0.6, 1, 0.6] }], { x: 1.5, z: 0.05 }, 0), her)).toBeNull();
  });
});

describe("what is in a character's way", () => {
  const yard = {
    format: 1,
    id: "test-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Yard" } },
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
    shapes: [
      { id: "ground", at: [0, -0.25, 0], size: [20, 0.5, 20] },
      { id: "wall", at: [5, 1, 0], size: [0.2, 2, 4] },
    ],
    actors: [{ id: "dog", name: "t", asset: "library:animal_dog", location: "yard", at: { x: -3, z: 0 }, height: 0.6 }],
    objects: [
      { id: "sack", name: "t", asset: "library:item_cloth_sack", size: 0.5, carry: true, location: "yard", at: { x: 0, z: 3 } },
      { id: "basket", name: "t", carry: true, location: "yard", at: { x: 2, z: 3 }, boxes: [{ at: [0, 0.2, 0], size: [0.4, 0.4, 0.4] }] },
      { id: "gate", name: "t", location: "yard", at: { x: 0, z: -3 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0.5, 0], size: [2, 1, 0.1] }] },
      { id: "screen", name: "t", location: "yard", at: { x: 0, z: -5 }, boxes: [{ at: [0, 0.5, 0], size: [2, 1, 0.1] }] },
    ],
    checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 0 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
  } as LevelModule;
  const state = (startLevel(yard) as { state: LevelState }).state;

  it("is the bodies given, figures, carried things where they rest, and solids, but not the ground under it nor what isn't solid", () => {
    const ids = inTheWay(yard, state.world, 0, elliParts({ x: 0, y: 0, z: 0 })).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(["@elli", "dog", "sack", "basket#0", "wall", "gate#0"]));
    expect(ids).not.toContain("ground");
    expect(ids).not.toContain("screen#0");
    expect(figureParts(yard)[0]).toMatchObject({ x: -3, z: 0, r: BODY.figure, y1: 0.6 });
    expect(restingParts(yard, state.world).find((p) => p.id === "sack")).toMatchObject({ r: 0.25, y1: 0.5 });
  });

  it("has somebody who lies where they lie, turned as they are, and somebody very small no wider than they are tall", () => {
    const lies = { id: "sleeper", name: "t", asset: "made:man-plain", location: "yard", at: { x: 4, z: 1 }, yaw: 90, height: 1.7, body: [{ at: [0, 0.17, 0.2], size: [0.5, 0.34, 1.7] }] };
    const small = { id: "thumb", name: "t", asset: "made:thumb-man", location: "yard", at: { x: 5, z: 1 }, height: 0.06 };
    const [sleeper, thumb] = figureParts({ ...yard, actors: [lies, small] } as unknown as LevelModule);
    expect(sleeper).toMatchObject({ id: "sleeper#0", center: { y: 0.17 }, half: { y: 0.17, z: 0.85 } });
    expect((sleeper as Solid).center.x).toBeCloseTo(4.2, 9);
    expect((sleeper as Solid).center.z).toBeCloseTo(1, 9);
    expect(thumb).toMatchObject({ id: "thumb", r: 0.03, y1: 0.06 });
  });

  it("leaves out what Elli carries, and a gate once it no longer blocks", () => {
    const world = { ...state.world, carrying: "sack", objects: { ...state.world.objects, sack: { ...state.world.objects.sack!, place: "carried" as const }, gate: { ...state.world.objects.gate!, state: "open" } } };
    const ids = inTheWay(yard, world, 0, []).map((p) => p.id);
    expect(ids).not.toContain("sack");
    expect(ids).not.toContain("gate#0");
  });
});
