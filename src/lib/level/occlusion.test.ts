// What hides Elli from the camera: a large figure or a wall in front of her, but never one behind
// her, beside her or one she stands in. When she counts as fully concealed, so that her glow fades
// in, and that it never flickers at an edge. Nothing here fades anything.
import { describe, expect, it } from "vitest";
import { ADULT, ELLI, type Vec3 } from "../traversal/body";
import type { Solid } from "../traversal/terrain";
import type { LevelState, Place } from "./contract";
import { stepFades } from "./fading";
import yard from "./fixtures/cottage-yard.level";
import { moversAt, type MoverSpot } from "./movers";
import { CONCEALMENT, SEEN, bodyHidden, glowStrength, hiddenBy, occluders, stepConcealment, type Body, type Concealment, type Sight } from "./occlusion";
import { locationAt } from "./place";
import { startLevel } from "./state";
import { shotAt, shotPose } from "./turns";

// In the cottage yard these tests play Elli, whose middle stands this far above her feet.
const CENTER = ELLI.center;

const block = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, ry = 0, id = "block"): Solid => ({
  id,
  center: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 },
  half: { x: (x1 - x0) / 2, y: (y1 - y0) / 2, z: (z1 - z0) / 2 },
  rx: 0,
  rz: 0,
  ry,
});
// The rule's own tests are over invented blocks, set against a body with the grown Elli's measures.
const elli = { x: 0, y: ADULT.center, z: 0 };
// The isometric camera, up and to the east and south of her.
const iso = { x: 9.4, y: 11, z: 11.5 };
// The side camera, a little above her and to the south.
const side = { x: 0, y: 2.3, z: 11.5 };

/**
 * Points standing for a body with its feet at `f`: the top of the head, the head, shoulders, hands,
 * hips, knees and feet. They are written as the grown Elli's, and `scale` sizes them, as to Elli.
 */
const standing = (f: Vec3, scale = ADULT.scale): Vec3[] =>
  [
    [0, 1.66, 0],
    [0, 1.48, 0],
    [-0.2, 1.36, 0],
    [0.2, 1.36, 0],
    [-0.24, 0.84, 0.02],
    [0.24, 0.84, 0.02],
    [-0.1, 0.92, 0],
    [0.1, 0.92, 0],
    [-0.1, 0.48, 0.04],
    [0.1, 0.48, 0.04],
    [-0.1, 0.08, 0],
    [0.1, 0.08, 0.08],
  ].map(([x, y, z]) => ({ x: f.x + x! * scale, y: f.y + y! * scale, z: f.z + z! * scale }));

/** Steps concealment over `frames` of 1/60 s with the body each frame gives, returning each frame's. */
function run(start: Concealment, frames: number, body: (i: number) => Body, sight: Sight): Concealment[] {
  const out: Concealment[] = [];
  let c = start;
  for (let i = 0; i < frames; i++) out.push((c = stepConcealment(c, body(i), sight, 1 / 60)));
  return out;
}
const flips = (cs: Concealment[]) => cs.filter((c, i) => i > 0 && c.concealed !== cs[i - 1]!.concealed).length;

describe("what hides Elli from the camera", () => {
  it("is a large creature or a wall between the camera and her, in either view", () => {
    expect(hiddenBy([block(0.5, 0, 0.6, 2.5, 2.8, 2)])(iso, elli)).toBe(true);
    expect(hiddenBy([block(-1.3, 0, 1, 1.3, 2.2, 2)])(side, elli)).toBe(true);
    expect(hiddenBy([block(-2, 0, 0.15, 2, 2.4, 0.4)])(side, elli)).toBe(true);
  });

  it("is never what stands behind her or to one side, a box that holds her, or one that holds the camera", () => {
    const sight = (b: Solid, eye: Vec3) => hiddenBy([b])(eye, elli);
    expect(sight(block(-3, 0, -3, -1, 2.8, -1), iso)).toBe(false);
    expect(sight(block(-1, 0, -3, 1, 3, -1), side)).toBe(false);
    expect(sight(block(4, 0, 1, 6, 3, 3), side)).toBe(false);
    // A wall just north of her, behind her from both cameras, and the ground she stands on.
    expect(sight(block(-2, 0, -0.4, 2, 2.4, -0.15), iso)).toBe(false);
    expect(sight(block(-5, -0.5, -5, 5, 0, 5), iso)).toBe(false);
    expect(sight(block(-1, 0, -1, 1, 2, 1), iso)).toBe(false);
    expect(sight(block(-1, 0, 10, 1, 3, 13), side)).toBe(false);
  });

  it("follows a box's turn, as an object's or a mover's", () => {
    // A wall 4 m long across the side camera's line, and the same wall turned a quarter, beside it.
    expect(hiddenBy([block(-0.5, 0, 2.9, 3.5, 2, 3.1)])(side, elli)).toBe(true);
    expect(hiddenBy([block(-0.5, 0, 2.9, 3.5, 2, 3.1, Math.PI / 2)])(side, elli)).toBe(false);
  });
});

describe("fully concealed", () => {
  const tall = hiddenBy([block(-2, 0, 1, 2, 2.6, 1.3)]);

  it("is every point of her hidden, with a margin around each", () => {
    const body = { eye: side, points: standing({ x: 0, y: 0, z: 0 }) };
    expect(bodyHidden(body, tall, CONCEALMENT.enter)).toBe(true);
    // A wall lower than her head hides only part of her.
    expect(bodyHidden(body, hiddenBy([block(-2, 0, 1, 2, 1.2, 1.3)]), 0)).toBe(false);
    // A wall whose end is just past her right hand, as the camera sees it, hides every point, but not with the margin around it.
    const edge = hiddenBy([block(-2, 0, 1, 0.25, 2.6, 1.3)]);
    expect(bodyHidden(body, edge, 0)).toBe(true);
    expect(bodyHidden(body, edge, CONCEALMENT.leave)).toBe(true);
    expect(bodyHidden(body, edge, CONCEALMENT.enter)).toBe(false);
  });

  it("is never while nothing of her is shown", () => {
    expect(bodyHidden({ eye: side, points: [] }, tall, 0)).toBe(false);
    expect(run(SEEN, 60, () => ({ eye: side, points: [] }), tall).every((c) => !c.concealed && c.glow === 0)).toBe(true);
  });
});

describe("her glow", () => {
  const wall = hiddenBy([block(-5, 0, 1, 5, 2.6, 1.3)]);
  const at = (x: number): Body => ({ eye: { x, y: side.y, z: side.z }, points: standing({ x, y: 0, z: 0 }) });

  it("fades in once she has stayed concealed a moment, and out as soon as she shows", () => {
    const hidden = run(SEEN, 60, () => at(0), wall);
    const starts = hidden.findIndex((c) => c.concealed);
    expect(starts / 60).toBeCloseTo(CONCEALMENT.dwellIn, 1);
    expect(hidden[starts - 1]!.glow).toBe(0);
    const full = run(hidden.at(-1)!, 60, () => at(0), wall).at(-1)!;
    expect(glowStrength(full)).toBe(1);
    // She steps out beside the wall: the camera follows, and her body shows.
    const out = run(full, 60, () => ({ eye: { x: 0, y: side.y, z: side.z }, points: standing({ x: 5.6, y: 0, z: 0 }) }), wall);
    const ends = out.findIndex((c) => !c.concealed);
    expect(ends / 60).toBeCloseTo(CONCEALMENT.dwellOut, 1);
    expect(out[Math.ceil(60 * (CONCEALMENT.dwellOut + CONCEALMENT.fadeOut)) + 1]!.glow).toBe(0);
  });

  it("never shows while she is only partly concealed", () => {
    // Behind a low wall, a slab over her head and one leg, and all but her feet.
    for (const [y0, y1, x1] of [[0, 1.2, 5], [0, 2.6, 0.05], [0.3, 2.6, 5]] as const) {
      const part = hiddenBy([block(-5, y0, 1, x1, y1, 1.3)]);
      expect(run(SEEN, 180, () => at(0), part).every((c) => c.glow === 0), `${y0} to ${y1}`).toBe(true);
    }
  });

  it("stays while no more than a foot of her shows, and doesn't come for all but a foot", () => {
    // A bush of many leaves, with a gap that one foot shows through.
    const but = (shows: (p: Vec3) => boolean): Sight => (_, p) => !shows(p);
    const foot = but((p) => p.y < 0.2 && p.x > 0);
    const feet = but((p) => p.y < 0.2);
    expect(run(SEEN, 180, () => at(0), foot).every((c) => c.glow === 0)).toBe(true);
    const hidden: Concealment = { concealed: true, held: 0, glow: 1 };
    expect(run(hidden, 180, () => at(0), foot).every((c) => c.concealed)).toBe(true);
    expect(run(hidden, 180, () => at(0), feet).at(-1)!.glow).toBe(0);
  });

  it("doesn't come for passing a post, nor flicker at an edge, along a wall or along a fence with gaps", () => {
    // Behind a post for less than the dwell, at a walk.
    const post = hiddenBy([block(-0.3, 0, 1, 0.3, 2.6, 1.3)]);
    expect(run(SEEN, 12, () => at(0), post).every((c) => c.glow === 0)).toBe(true);
    // Swaying 2 cm either way at the wall's end, between the two margins: as she was, seen or concealed.
    const edge = hiddenBy([block(-5, 0, 1, 0.238, 2.6, 1.3)]);
    const sway = (i: number): Body => ({ eye: side, points: standing({ x: 0.02 * Math.sin(i / 7), y: 0, z: 0 }) });
    expect(flips(run(SEEN, 600, sway, edge))).toBe(0);
    expect(flips(run({ concealed: true, held: 0, glow: 1 }, 600, sway, edge))).toBe(0);
    // Walking 1.4 m a second along the wall and past its end, the camera following her.
    const walk = run(SEEN, 600, (i) => at(-8 + (14 * i) / 600), wall);
    expect(flips(walk)).toBe(2);
    // And along a fence of posts with gaps between, which never hides all of her.
    const fence = hiddenBy(Array.from({ length: 30 }, (_, i) => block(-7.5 + i * 0.5, 0, 1, -7.35 + i * 0.5, 2.6, 1.3, 0, `post-${i}`)));
    expect(run(SEEN, 600, (i) => at(-6 + (12 * i) / 600), fence).every((c) => !c.concealed && c.glow === 0)).toBe(true);
  });
});

describe("in the cottage yard", () => {
  const start = () => (startLevel(yard) as { state: LevelState }).state;
  const place = (x: number, z: number): Place => ({ location: locationAt(yard.locations, { x, z }) ?? "yard", x, z });
  /** Elli standing at `p`, as the play camera sees her there, and what can hide her. */
  function seen(s: LevelState, p: Place, movers?: Record<string, MoverSpot>) {
    const shot = shotAt(yard, p.location, { x: p.x, y: CENTER, z: p.z });
    const eye = shotPose(shot, { x: p.x, y: CENTER, z: p.z }).position;
    const solids = occluders(yard, s.world, stepFades(yard, s.world, shot), movers);
    return { body: { eye, points: standing({ x: p.x, y: 0, z: p.z }, ELLI.scale) }, solids, sight: hiddenBy(solids), shot };
  }

  it("hides her fully behind the bake-house, whose walls never fade", () => {
    const behind = seen(start(), place(2, -9.5));
    expect(bodyHidden(behind.body, behind.sight, CONCEALMENT.enter)).toBe(true);
    expect(behind.solids.map((s) => s.id)).toEqual(expect.arrayContaining(["bake-house-north", "bake-house-east", "bake-house-roof"]));
    // In front of it, nothing hides her.
    const front = seen(start(), place(2, -4));
    expect(bodyHidden(front.body, front.sight, 0)).toBe(false);
  });

  it("never hides her behind the roof or the walls fading out over the room she is in, even partway over the sill", () => {
    const roofed = ["cottage-roof", "cottage-south-a", "cottage-south-b", "cottage-south-lintel", "cottage-east-a"];
    const outside = seen(start(), place(-8, -1.2));
    expect(outside.solids.map((s) => s.id)).toEqual(expect.arrayContaining(roofed));
    const sill = seen(start(), { location: "yard", x: -8, z: -2.2 });
    expect(sill.shot.blend).toBeGreaterThan(0);
    expect(sill.shot.blend).toBeLessThan(1);
    const inside = seen(start(), place(-8, -5));
    for (const s of [sill, inside]) expect(s.solids.map((x) => x.id)).not.toEqual(expect.arrayContaining(roofed.slice(0, 1)));
    expect(bodyHidden(inside.body, inside.sight, 0)).toBe(false);
    // The walls that don't face the camera still stand behind her.
    expect(inside.solids.map((s) => s.id)).toEqual(expect.arrayContaining(["cottage-west", "cottage-north-a"]));
  });

  it("counts the dresser and the housekeeper where she walks, never what Elli carries", () => {
    let s = start();
    const nook = seen(s, place(-6.1, -7.4), moversAt(yard, "yard-start", 3));
    const ids = nook.solids.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(["dresser#0", "dresser#1", "housekeeper#0"]));
    // Were she to carry the owl's boxes, they would be hers, and hide nothing.
    expect(ids).toContain("owl#1");
    s = { ...s, world: { ...s.world, carrying: "owl", objects: { ...s.world.objects, owl: { ...s.world.objects.owl!, place: "carried" } } } };
    expect(seen(s, place(-6.1, -7.4)).solids.some((x) => x.id.startsWith("owl"))).toBe(false);
  });

  it("leaves her partly seen behind the dresser from above, her head over its top", () => {
    const nook = seen(start(), place(-6.1, -7.4));
    const hidden = nook.body.points.filter((p) => nook.sight(nook.body.eye, p)).length;
    expect(hidden).toBeGreaterThan(0);
    expect(bodyHidden(nook.body, nook.sight, 0)).toBe(false);
  });
});
