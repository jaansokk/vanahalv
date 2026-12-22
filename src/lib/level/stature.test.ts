// The level's rules at both sizes: Elli's body, a six-year-old's, 1.15 m tall, which is the body in
// play, and the grown Elli's, whose numbers the rules are written in. What she reaches, sees, steps
// to, holds and fits under is her own, and so is what makes a level valid; a level's own places and
// a save hold nothing of her size; and the grown Elli's numbers hold exactly at her size. Each test
// starts from the grown Elli's body and puts Elli's in play where it says. On a small invented
// yard, and on the invented fixtures where a whole level is asked.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cameraPose, ISO_OFFSET, SIDE_OFFSET } from "../controls";
import { ADULT, ELLI, body, setBody, type Vec3 } from "../traversal/body";
import { elliParts } from "./bodies";
import type { LevelModule, LevelState, MoverDef, ObjectDef, ObjectState, WorldState } from "./contract";
import { OUTSIDE, outsideOf, standable } from "./doors";
import cottageYard from "./fixtures/cottage-yard.level";
import trail from "./fixtures/encounter-trail.level";
import { HOLD, MOVE, STEP_SPEED, approach, handover, heldAt, squatFor, stepApproach } from "./gesture";
import { caughtBy, freeRounds } from "./movers";
import { DEFAULT_REACH, LOCATION_MARGIN } from "./place";
import { ARM, EYES, PUT_AHEAD, PUT_CHEST, PUT_STEP, REACH_HIGH, SHOULDERS, STEP_MAX, TIPTOE, clearReach, inSight, putHigh, reachOf, reachPoint, spotFor, stepToward, tiptoeGain, worldTerrain } from "./reach";
import { openPlaythrough, recordOf, writeSave, type SaveStore } from "./saves";
import { initialWorld, offerAt, reach, startLevel } from "./state";
import { shotAt, shotPose } from "./turns";
import { validateLevel } from "./validate";

/** Elli's height, a six-year-old's, as a share of the grown Elli's 1.66 m. */
const SIX = ELLI.scale;

beforeEach(() => setBody(ADULT.scale));
afterEach(() => setBody(SIX));

const lamp: ObjectDef = { id: "lamp", name: "t", location: "yard", at: { x: -8, z: -8 }, carry: true, boxes: [{ at: [0, 0.15, 0], size: [0.2, 0.3, 0.2] }] };

/** A yard with a fence 1.1 m tall, a ledge 0.3 m high, a canopy 1.4 m up, a bell and a ferryman out over the water. */
function yard(extra: Partial<LevelModule> = {}): LevelModule {
  return {
    format: 1,
    id: "stature-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Yard" } },
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
    shapes: [
      { id: "ground", at: [0, -0.5, 0], size: [20, 1, 20] },
      { id: "fence", at: [1, 0.55, 5], size: [0.1, 1.1, 2] },
      { id: "ledge", at: [-4, 0.15, -5], size: [2, 0.3, 2] },
      { id: "canopy", at: [6, 1.5, 6], size: [2, 0.2, 2] },
    ],
    objects: [lamp],
    interactions: [
      { id: "ring", target: { place: { location: "yard", x: 5, z: 0 } }, prompt: "t", act: () => ({}) },
      { id: "hail", target: { place: { location: "yard", x: 5, z: -6 } }, prompt: "t", reach: 2.4, act: () => ({}) },
    ],
    checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 0 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
    ...extra,
  };
}

const feet = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const started = (module: LevelModule) => (startLevel(module) as { state: LevelState }).state;
const safe = () => true;

describe("how near Elli stands", () => {
  it("is nearer by what her arm is shorter, and no more", () => {
    setBody(SIX);
    // Of the default 1.2 m, 0.7 m is her arm: a six-year-old's is 0.49 m.
    expect(reachOf(DEFAULT_REACH)).toBeCloseTo(DEFAULT_REACH - ARM * (1 - SIX));
    expect(reachOf(DEFAULT_REACH)).toBeCloseTo(0.985, 3);
    // A long reach, as across the water to a ferryman, loses no more than that.
    expect(reachOf(2.4)).toBeCloseTo(2.4 - ARM * (1 - SIX));
    // A reach shorter than her arm is all hers.
    expect(reachOf(0.5)).toBeCloseTo(0.5 * SIX);
  });

  it("decides what Interact means, for a default reach and for a written one alike", () => {
    const level = yard();
    const s = started(level);
    const by = (x: number, z: number) => offerAt(level, s, { location: "yard", x, z })?.id ?? null;
    // 1.1 m from the bell, and 2.3 m from the ferryman.
    expect(by(3.9, 0)).toBe("ring");
    expect(by(5, -3.7)).toBe("hail");
    setBody(SIX);
    expect(by(3.9, 0)).toBeNull();
    expect(by(4.05, 0)).toBe("ring");
    expect(by(5, -3.7)).toBeNull();
    expect(by(5, -3.85)).toBe("hail");
  });

  it("is the grown Elli's reach, exactly, at her size", () => {
    setBody(SIX);
    setBody(ADULT.scale);
    for (const r of [0.5, ARM, DEFAULT_REACH, 2.4]) expect(reachOf(r)).toBe(r);
  });
});

describe("what Elli reaches and sees", () => {
  const level = yard();
  const t = worldTerrain(level, initialWorld(level));

  it("reaches as high and as low as her own body does", () => {
    // The grown Elli reaches 2.2 m above her feet and 1 m below them.
    expect(clearReach(t, feet(0, 0), reachPoint({ x: 0.3, z: 0, y: 1.9 }))).toBe(true);
    expect(clearReach(t, feet(0, 0, 0.9), reachPoint({ x: 0.3, z: 0 }))).toBe(true);
    setBody(SIX);
    // A six-year-old, 1.52 m above and 0.69 m below.
    expect(REACH_HIGH * SIX).toBeCloseTo(1.524, 3);
    expect(clearReach(t, feet(0, 0), reachPoint({ x: 0.3, z: 0, y: 1.9 }))).toBe(false);
    expect(clearReach(t, feet(0, 0), reachPoint({ x: 0.3, z: 0, y: 1.3 }))).toBe(false);
    expect(clearReach(t, feet(0, 0), reachPoint({ x: 0.3, z: 0, y: 1.2 }))).toBe(true);
    expect(clearReach(t, feet(0, 0, 0.9), reachPoint({ x: 0.3, z: 0 }))).toBe(true);
    expect(clearReach(t, feet(0, 0, 1.05), reachPoint({ x: 0.3, z: 0 }))).toBe(false);
  });

  it("reaches a little higher on her toes, where she stands on the ground, and the grown Elli no higher", () => {
    const up = (y: number, toes: boolean) => clearReach(t, feet(0, 0), reachPoint({ x: 0.3, z: 0, y }), new Set(), toes);
    // The grown Elli's reach is 2.2 m, on her toes or not.
    expect(tiptoeGain()).toBe(0);
    expect([1.9, 1.95].map((y) => up(y, true))).toEqual([true, false]);
    setBody(SIX);
    // A six-year-old's heels come up 0.07 m and her stretch adds 0.05 m: 1.65 m for her 1.52 m.
    expect(TIPTOE.heels * SIX).toBeCloseTo(0.069, 3);
    expect(tiptoeGain()).toBeCloseTo(0.121, 3);
    expect(REACH_HIGH * SIX + tiptoeGain()).toBeCloseTo(1.645, 3);
    expect([1.2, 1.3, 1.34, 1.36].map((y) => up(y, true))).toEqual([true, true, true, false]);
    expect([1.2, 1.3].map((y) => up(y, false))).toEqual([true, false]);
    // Not to a hook at a grown height, 1.6 m up, which a level lowers for her instead.
    expect(up(1.6, true)).toBe(false);
  });

  it("is offered what is above her flat-footed reach only while she stands", () => {
    const level = yard({ interactions: [{ id: "hook", target: { place: { location: "yard", x: 5, z: 0, y: 1.3 } }, prompt: "t", act: () => ({}) }] });
    const s = started(level);
    const by = (standing?: boolean) => offerAt(level, s, { location: "yard", x: 4.4, z: 0 }, { standing })?.id ?? null;
    setBody(SIX);
    expect(by()).toBe("hook");
    expect(by(true)).toBe("hook");
    expect(by(false)).toBeNull();
    // In mid-jump her feet are higher, and she reaches it without her toes.
    expect(offerAt(level, s, { location: "yard", x: 4.4, z: 0, y: 0.3 }, { standing: false })?.id).toBe("hook");
  });

  it("reaches from her own shoulders, so not over what the grown Elli reaches over", () => {
    // Over the fence, 1.1 m tall, to a thing 0.9 m up beyond it.
    const beyond = reachPoint({ x: 1.8, z: 5, y: 0.9 });
    expect(clearReach(t, feet(0.6, 5), beyond)).toBe(true);
    setBody(SIX);
    expect(SHOULDERS * SIX).toBeLessThan(1.1);
    expect(clearReach(t, feet(0.6, 5), beyond)).toBe(false);
  });

  it("sees from her own eyes, so not over what the grown Elli sees over", () => {
    const beyond = { x: 1.8, y: 1, z: 5 };
    expect(inSight(t, feet(0.6, 5), beyond)).toBe(true);
    setBody(SIX);
    // Her eyes are 1.07 m up, under the fence's top.
    expect(EYES * SIX).toBeCloseTo(1.074, 3);
    expect(inSight(t, feet(0.6, 5), beyond)).toBe(false);
    expect(inSight(t, feet(0.6, 5), { x: 1.8, y: 1.4, z: 5 })).toBe(true);
  });
});

describe("Elli's step after a press", () => {
  const level = yard();
  const t = worldTerrain(level, initialWorld(level));
  const go = (x: number, z: number, to: { x: number; z: number }) => stepToward(level, t, feet(x, z), to, safe);

  it("brings her to within her own arm's reach, by no longer a step than the grown Elli's", () => {
    // 0.6 m is within the grown Elli's arm, and beyond a six-year-old's.
    expect(go(0, 0, { x: 0.6, z: 0 })).toBeNull();
    expect(go(0, 0, { x: 1, z: 0 })!.x).toBeCloseTo(1 - ARM + 0.05);
    setBody(SIX);
    expect(go(0, 0, { x: 0.6, z: 0 })!.x).toBeCloseTo(0.6 - ARM * SIX + 0.05);
    expect(go(0, 0, { x: 1, z: 0 })!.x).toBeCloseTo(1 - ARM * SIX + 0.05);
    expect(go(0, 0, { x: 3, z: 0 })!.x).toBeCloseTo(STEP_MAX);
    // From as far as a default reach lets her stand, the step still brings her there.
    expect(reachOf(DEFAULT_REACH) - ARM * SIX + 0.05).toBeLessThanOrEqual(STEP_MAX);
  });

  it("needs room for her own body, so goes where the grown Elli's doesn't fit", () => {
    // Under the canopy, 1.4 m up from x 5 to 7.
    expect(go(4.2, 6, { x: 5.4, z: 6 })).toBeNull();
    setBody(SIX);
    expect(go(4.2, 6, { x: 5.4, z: 6 })).not.toBeNull();
  });

  it("goes at her own pace", () => {
    const speedOf = () => stepApproach(approach({ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0.5, z: 0 }), { x: 0, z: 0 }, 1 / 60).velocity.x;
    expect(speedOf()).toBe(STEP_SPEED);
    setBody(SIX);
    expect(speedOf()).toBeCloseTo(STEP_SPEED * Math.sqrt(SIX));
  });
});

describe("where Elli holds and sets down what she carries", () => {
  const level = yard();
  const world = initialWorld(level);
  const put = (x: number, z: number, facing: { x: number; z: number }) => spotFor(level, world, feet(x, z), facing, lamp, safe);

  it("holds it at her own waist, as far ahead as her own arms hold it", () => {
    expect(heldAt(feet(0, 0), 0, 0)).toEqual({ x: 0, y: HOLD.height, z: HOLD.out });
    setBody(SIX);
    const held = heldAt(feet(0, 0), 0, 0);
    // 0.64 m up, for the grown Elli's 0.93 m.
    expect(held.y).toBeCloseTo(HOLD.height * SIX);
    expect(held.y).toBeCloseTo(0.644, 3);
    expect(held.z).toBeCloseTo(HOLD.out * SIX);
    expect(heldAt(feet(0, 0), 0, 1).y).toBeCloseTo((HOLD.height + HOLD.lift) * SIX);
  });

  it("holds out what she gives no lower than her own hold", () => {
    const worldWith = (carrying: string | null, place: ObjectState["place"]) => ({ objects: { sack: { state: "rest", place, yaw: 0 } }, carrying, solved: [], facts: {}, ending: null }) as unknown as WorldState;
    setBody(SIX);
    expect(handover(worldWith("sack", "carried"), worldWith(null, "gone"), { x: 1, y: 0.2, z: 0 }, feet(0, 0))!.thing.y).toBeCloseTo(HOLD.height * SIX);
  });

  it("squats for what is below her own hips", () => {
    const squat = (y: number) => squatFor(feet(0, 0), { x: 0.4, y, z: 0 });
    // 0.65 m up is below the grown Elli's hips, 0.9 m, and above a six-year-old's, 0.62 m.
    expect(squat(0.65)).toBeCloseTo((MOVE.hip - 0.65) / (MOVE.hip - MOVE.ground));
    expect(squat(MOVE.ground)).toBe(1);
    setBody(SIX);
    expect(squat(0.65)).toBe(0);
    expect(squat(MOVE.ground)).toBeLessThan(1);
    expect(squat(MOVE.ground * SIX)).toBeCloseTo(1);
  });

  it("sets it down as far ahead as her own arms reach, and lifts it onto what is no higher than her chest", () => {
    expect(put(0, 0, { x: 1, z: 0 })).toEqual({ location: "yard", x: PUT_AHEAD, z: 0 });
    // Onto the ledge, 0.3 m up from x -5 to -3: within the grown Elli's 0.35 m, which is hers still.
    expect(putHigh()).toBe(PUT_STEP);
    expect(put(-2.6, -5, { x: -1, z: 0 })).toEqual({ location: "yard", x: -2.6 - PUT_AHEAD, z: -5, y: 0.3 });
    setBody(SIX);
    expect(put(0, 0, { x: 1, z: 0 })!.x).toBeCloseTo(PUT_AHEAD * SIX);
    // A six-year-old lifts it up to her chest, 0.8 m: onto the ledge, which the 0.24 m she bends by wouldn't reach.
    expect(PUT_STEP * SIX).toBeLessThan(0.3);
    expect(putHigh()).toBeCloseTo(PUT_CHEST * SIX);
    expect(putHigh()).toBeCloseTo(0.797, 3);
    expect(put(-2.6, -5, { x: -1, z: 0 })).toEqual({ location: "yard", x: -2.6 - PUT_AHEAD * SIX, z: -5, y: 0.3 });
  });

  it("puts it on a table at her chest and not on a shelf above it, and no lower than she bends", () => {
    // A table 0.75 m high, a shelf 0.9 m high, and a pit 0.3 m deep, each ahead of her.
    const level = yard({
      shapes: [
        { id: "ground", at: [-5, -0.5, 0], size: [10, 1, 20] },
        { id: "low", at: [5, -0.8, 0], size: [10, 1, 20] },
        { id: "table", at: [-4, 0.375, 3], size: [1, 0.75, 1] },
        { id: "shelf", at: [-4, 0.45, 7], size: [1, 0.9, 1] },
      ],
    });
    const w = initialWorld(level);
    const down = (x: number, z: number, facing: { x: number; z: number }) => spotFor(level, w, feet(x, z), facing, lamp, safe);
    setBody(SIX);
    expect(down(-3.2, 3, { x: -1, z: 0 })).toMatchObject({ y: 0.75 });
    expect(down(-3.2, 7, { x: -1, z: 0 })).toEqual({ location: "yard", x: -3.2, z: 7 });
    // Over the edge of the pit, 0.3 m down: further than she bends, so at her feet.
    expect(down(-0.2, 0, { x: 1, z: 0 })).toEqual({ location: "yard", x: -0.2, z: 0 });
    // The grown Elli sets it on neither: 0.75 m is above the 0.35 m she lifts it.
    setBody(ADULT.scale);
    expect(down(-3.2, 3, { x: -1, z: 0 })).toEqual({ location: "yard", x: -3.2, z: 3 });
  });
});

describe("Elli's body among others", () => {
  it("stands as a post as wide and as tall as she is", () => {
    setBody(SIX);
    expect(elliParts(feet(1, 2, 0.5))).toEqual([{ id: "@elli", x: 1, z: 2, r: body.radius, y0: 0.5, y1: 0.5 + body.height }]);
    expect(elliParts(feet(0, 0))[0]!.y1).toBeCloseTo(1.15);
    setBody(ADULT.scale);
    expect(elliParts(feet(0, 0))[0]).toMatchObject({ r: ADULT.radius, y1: ADULT.height });
  });

  it("fits where the grown Elli doesn't", () => {
    // Under the canopy, 1.4 m up.
    expect(standable(yard(), { x: 6, z: 6 })).toBe(false);
    setBody(SIX);
    expect(standable(yard(), { x: 6, z: 6 })).toBe(true);
  });

  it("is caught when a mover's reach comes to her body, which is narrower", () => {
    const hound: MoverDef = { id: "hound", name: "t", location: "yard", path: [{ x: 0, z: 0 }, { x: 0, z: 0 }], speed: 0.1, boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }], catches: { reach: 3, fail: "t" } };
    const level = yard({ movers: [hound] });
    const s = started(level);
    const caught = (z: number) => caughtBy(level, s, { location: "yard", x: 0, z }, freeRounds(level, "start", 4)) !== null;
    expect([2.95, 3.05].map(caught)).toEqual([true, false]);
    setBody(SIX);
    // Her middle comes nearer by the 0.086 m her body is narrower. The mover's own size stays.
    expect(ADULT.radius - body.radius).toBeCloseTo(0.086, 3);
    expect([2.9, 2.95].map(caught)).toEqual([true, false]);
  });
});

describe("the camera on Elli", () => {
  it("looks at the same part of her, from as far and at the same angle", () => {
    for (const view of ["iso", "side"] as const) {
      const grown = cameraPose(view, { x: 1, y: ADULT.center, z: 0 });
      setBody(SIX);
      const child = cameraPose(view, { x: 1, y: body.center, z: 0 });
      // Its aim is as far up her as up the grown Elli.
      expect(child.target.y / body.height).toBeCloseTo(grown.target.y / ADULT.height);
      // The line from its aim to the camera is the view's own.
      const o = view === "iso" ? ISO_OFFSET : SIDE_OFFSET;
      for (const k of ["x", "y", "z"] as const) {
        expect(child.position[k] - child.target[k]).toBeCloseTo(grown.position[k] - grown.target[k]);
        expect(child.position[k] - child.target[k]).toBeCloseTo(o[k] - (k === "y" ? (view === "iso" ? 0.6 : 1.2) : 0));
      }
      expect(child.fov).toBe(grown.fov);
      setBody(ADULT.scale);
      expect(cameraPose(view, { x: 1, y: ADULT.center, z: 0 })).toEqual(grown);
    }
  });

  it("is the same camera through a level's lens", () => {
    setBody(SIX);
    for (const view of ["iso", "side"] as const) {
      const module = { locations: [{ id: "here", name: "here", kind: "exterior", view, area: { x: [-5, 5], z: [-5, 5] } }] } as unknown as LevelModule;
      const p = { x: 1.5, y: body.center, z: view === "side" ? 0 : 2 };
      const shot = shotPose(shotAt(module, "here", p), p);
      const pose = cameraPose(view, p);
      for (const k of ["x", "y", "z"] as const) {
        expect(shot.position[k]).toBeCloseTo(pose.position[k], 9);
        expect(shot.target[k]).toBeCloseTo(pose.target[k], 9);
      }
    }
  });
});

describe("what makes a level valid", () => {
  it("is measured with Elli's body: where she fits is valid, though the grown Elli's body would not fit", () => {
    // A thick bough 1.55 m over the spot outside the bake-house's door, where she is put if the room
    // is closed: Elli fits under it, and a body the grown Elli's size doesn't.
    const out = outsideOf(cottageYard, "bake-house")!;
    const low = { ...cottageYard, shapes: [...cottageYard.shapes!, { id: "bough", at: [out.x, 2.3, out.z], size: [1, 1.5, 1] }] } as LevelModule;
    expect(validateLevel(low).problems.map((p) => p.code)).toContain("bad-door");
    setBody(SIX);
    expect(standable(low, out)).toBe(true);
    expect(validateLevel(low).ok).toBe(true);
    expect(validateLevel(cottageYard).ok).toBe(true);
    // A bough 1 m over it is under her own height, and refused for her too.
    const lower = { ...cottageYard, shapes: [...cottageYard.shapes!, { id: "bough", at: [out.x, 1.75, out.z], size: [1, 1.5, 1] }] } as LevelModule;
    expect(standable(lower, out)).toBe(false);
    expect(validateLevel(lower).problems.map((p) => p.code)).toContain("bad-door");
  });
});

describe("what holds nothing of her size", () => {
  it("is where she is put outside a door: a place in the level, with room for a body up to the grown Elli's", () => {
    setBody(SIX);
    expect(OUTSIDE).toBe(LOCATION_MARGIN + ADULT.radius + 0.25);
    const child = outsideOf(cottageYard, "bake-house");
    setBody(ADULT.scale);
    expect(outsideOf(cottageYard, "bake-house")).toEqual(child);
  });

  it("is a save: one made at either size is the same record, and resumes at the other", () => {
    class Store implements SaveStore {
      data = new Map<string, string>();
      getItem(key: string) {
        return this.data.get(key) ?? null;
      }
      setItem(key: string, value: string) {
        this.data.set(key, value);
      }
    }
    const open = (store: SaveStore) => {
      const result = openPlaythrough(store, trail, {}, new Date("2026-12-22T10:00:00Z"));
      if (!result.ok) throw new Error(result.message);
      return result.opened;
    };
    const play = (store: SaveStore) => {
      const { state, record } = open(store);
      const on = reach(trail, state, "before-ditch").state;
      writeSave(store, recordOf(on, record.playthrough, record.started, new Date("2026-12-22T10:05:00Z")));
      return on;
    };
    const grownStore = new Store();
    const grown = play(grownStore);
    setBody(SIX);
    const childStore = new Store();
    const child = play(childStore);
    // The same record, byte for byte, with nothing of her size in it.
    expect([...childStore.data]).toEqual([...grownStore.data]);
    expect(JSON.stringify([...childStore.data])).not.toMatch(/figure|stature|scale|child|adult/i);
    expect(child).toEqual(grown);
    // Saved with her body in play and resumed with the grown Elli's, and the other way round.
    setBody(ADULT.scale);
    expect(open(childStore)).toMatchObject({ how: "resumed", state: grown });
    setBody(SIX);
    expect(open(grownStore)).toMatchObject({ how: "resumed", state: grown });
  });
});
