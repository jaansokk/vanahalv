// The check that plays every staged moment, on an invented level: it is content with a moment that goes
// well, and names what goes wrong in each of the ways it looks for.

import { describe, expect, it } from "vitest";
import { placeMade } from "../made/place";
import { walkLevel } from "./companionsTesting";
import type { ArrivalDef, BeatDef, LevelModule, ObjectDef, Place } from "./contract";
import { playMoments } from "./momentsTesting";
import { playthrough } from "./playTesting";

const stool = placeMade("plain-stool", { id: "stool", name: "t", location: "yard", at: { x: 0, z: 3 }, yaw: 0 }).object;
const door = placeMade("bread-house-door", { id: "door", name: "t", location: "yard", at: { x: 3, z: 0 }, yaw: 0 }).object;
/** On the stool, with their back to its far side. */
const SEAT = { x: 0, z: 3.12, y: 0.42, yaw: 0 };
const BEFORE: Place = { location: "yard", x: 0, z: 3.6 };
const THERE: Place = { location: "yard", x: -4, z: 3 };

/** Ash is asked by the post in the yard, does what `beats` say, and then waits at `then`. */
const asked = (beats: readonly BeatDef[], { objects = [], then = THERE, shapes = [], arrivals = [] }: { objects?: ObjectDef[]; then?: Place; shapes?: LevelModule["shapes"]; arrivals?: ArrivalDef[] } = {}): LevelModule => {
  const level = walkLevel({
    objects: [...[stool, door].filter((o) => !objects.some((x) => x.id === o.id)), ...objects],
    shapes,
    arrivals,
    begin: () => ({ companions: { ash: { doing: "following" } } }),
    interactions: [
      {
        id: "ask",
        target: { place: { location: "yard", x: 0, z: 0, y: 0.8 } },
        reach: 1.5,
        prompt: "t",
        offered: (ctx) => !ctx.solved("asked"),
        act: () => ({ stage: "asked", solve: "asked", companions: { ash: { doing: "waiting", place: then } } }),
      },
    ],
    moments: [{ id: "asked", beats: [...beats] }],
  });
  return { ...level, companions: level.companions!.slice(0, 1) };
};
const through = (level: LevelModule) => playthrough(level).act("ask");
const faults = (level: LevelModule) => playMoments(level, through).faults.map((f) => f.key);

describe("the check of staged moments", () => {
  const sitsDown: BeatDef[] = [
    { seconds: 1, waits: 6, walk: { ash: BEFORE } },
    { seconds: 2.5, sit: { ash: SEAT } },
  ];

  it("plays each from several places, and is content where all goes well", () => {
    const { faults, unplayed, played } = playMoments(asked(sitsDown), through);
    expect(faults).toEqual([]);
    expect(unplayed).toEqual([]);
    expect(played.get("asked")).toBeGreaterThan(3);
  });

  it("finds one who sits on nothing", () => {
    const away = { ...stool, at: { ...stool.at, x: 1.2 } };
    expect(faults(asked(sitsDown, { objects: [away] }))).toEqual(["asked: ash's seat has nothing under it"]);
  });

  it("finds one who doesn't get to where the moment sends them", () => {
    const walls = [[-4, 2.2, 1.8, 0.2], [-4, 3.8, 1.8, 0.2], [-4.8, 3, 0.2, 1.8], [-3.2, 3, 0.2, 1.8]].map(([x, z, w, d], i) => ({ id: `wall-${i}`, at: [x!, 1, z!] as const, size: [w!, 2, d!] as const }));
    expect(faults(asked(sitsDown, { shapes: walls }))).toEqual(["asked: ash doesn't get to where it waits"]);
  });

  it("finds one who has something solid put down on them", () => {
    const crate: ObjectDef = { id: "crate", name: "t", location: "yard", at: { x: -2, z: 3 }, state: "gone", hiddenIn: ["gone"], solidIn: ["there"], boxes: [{ at: [0, 0.5, 0], size: [0.6, 1, 0.6] }] };
    const comes: BeatDef[] = [{ seconds: 1.2, waits: 6, walk: { ash: { x: -2, z: 3 } } }, { seconds: 1.5, objects: { crate: { state: "there" } } }];
    expect(faults(asked(comes, { objects: [crate] }))).toContain("asked: ash is in crate");
  });

  it("finds a door that swings through whoever stands in its way", () => {
    const opens: BeatDef[] = [{ seconds: 1.2, waits: 6, walk: { ash: { x: 2.9, z: 0.5 } } }, { seconds: 2, objects: { door: { state: "open" } } }];
    expect(faults(asked(opens)).some((f) => /door's leaf swings through ash/.test(f))).toBe(true);
  });

  it("finds something that glides through whoever stands in its way", () => {
    const glides: BeatDef[] = [{ seconds: 1.2, waits: 6, walk: { ash: { x: -2, z: 3 } } }, { seconds: 2, glides: { stool: { to: { x: -4, z: 3 } } } }];
    expect(faults(asked(glides))).toContain("asked: stool glides through ash");
  });

  describe("with Elli on the spot where somebody is sent after it", () => {
    /** Ash tells something where they were sent, once within `near` of it. */
    const tells = (near: number): ArrivalDef => ({
      id: "ash-tells",
      area: { x: [-14, 6], z: [-8, 8] },
      active: (ctx) => ctx.solved("asked") && Math.hypot((ctx.companion("ash")?.x ?? 99) - THERE.x, (ctx.companion("ash")?.z ?? 99) - THERE.z) < near,
      act: () => ({ facts: { told: true } }),
    });
    const level = (near: number): LevelModule => ({ ...asked(sitsDown, { arrivals: [tells(near)] }), begin: () => ({ companions: { ash: { doing: "following" } }, facts: { told: false } }) });

    it("finds what waits for them for as long as she stays", () => {
      expect(faults(level(0.3))).toEqual(["ash-tells: waits for as long as Elli stands where ash is to"]);
    });

    it("is content where it begins with them beside her", () => {
      expect(faults(level(1.2))).toEqual([]);
    });
  });

  it("names a moment that nothing brings on", () => {
    const level = asked(sitsDown);
    expect(playMoments({ ...level, moments: [...level.moments!, { id: "forgotten", beats: [{ seconds: 1 }] }] }, through).unplayed).toEqual(["forgotten"]);
  });

  it("finds a moment that a step beside the way brings on", () => {
    const level = asked(sitsDown);
    const aside: LevelModule = {
      ...level,
      interactions: [
        ...level.interactions!,
        { id: "turn", target: { place: { location: "yard", x: 3, z: -4, y: 0.8 } }, prompt: "t", offered: (ctx) => !ctx.world.facts.turned, act: () => ({ facts: { turned: true } }) },
        { id: "ring", target: { place: { location: "yard", x: 3, z: -5, y: 0.8 } }, prompt: "t", offered: (ctx) => ctx.world.facts.turned === true, act: () => ({ stage: "rings" }) },
      ],
      begin: () => ({ companions: { ash: { doing: "following" } }, facts: { turned: false } }),
      moments: [...level.moments!, { id: "rings", beats: [{ seconds: 1 }] }],
    };
    expect(playMoments(aside, through).unplayed).toEqual([]);
  });
});
