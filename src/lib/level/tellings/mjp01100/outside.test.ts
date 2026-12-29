// The wood, the lake and the pale house from outside, by the level's rules: that nothing goes on until
// both children are there, and what is only there to play with.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { begin, comes, does, goes, offered, resumed } from "../../playTesting";
import { LANDINGS, REEDS } from "./lake";
import { STANDS, through } from "./through";
import { by, SEAM } from "./way";
import { BY_THE_WATER, PATCHES } from "./wood";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const wood = (x: number, z: number): Place => ({ location: "wood", x, z });
const clearing = ([x, z]: readonly [number, number]): Place => ({ location: "clearing", x, z });
const boy = (s: LevelState) => s.world.companions!.boy!;
const START = begin(level);

describe("the berry wood", () => {
  it("has berries to pick that change nothing", () => {
    const { x, z } = PATCHES[0];
    const s = does(level, START, "pick-berries-first", wood(x, z - 1));
    expect(s.world.solved).toEqual([]);
    expect(offered(level, s, wood(x, z - 1))).toBe("pick-berries-first");
  });

  it("has the boy go ahead from patch to patch to the water, and hurry after her where she has run past him", () => {
    const by1 = { boy: wood(50.6, 1.6) };
    expect(boy(comes(level, START, wood(50, 0), "standing", by1).state).place).toMatchObject({ x: PATCHES[1].x + 0.6 });
    expect(boy(goes(level, START, wood(50, 0), wood(44, 0), wood(36, 0))).place).toMatchObject(BY_THE_WATER);
    expect(boy(comes(level, START, wood(36, 0), "standing", by1).state).doing).toBe("following");
  });

  it("shows nothing of home until they have been over the lake and back", () => {
    for (const { name, state } of steps) {
      const home = ["home-over-the-lake", "the-end"].includes(name);
      expect([name, state.world.objects["home-house"]!.state === "lit", state.world.objects["short-of-home"]!.state === "open"]).toEqual([name, home, home]);
    }
  });

  it("ends only once the boy is there too", () => {
    const s = at("home-over-the-lake");
    const gate = wood(SEAM.gate - 2, 0);
    expect(comes(level, s, gate, "standing", { boy: wood(40, 0) }).state.world.ending).toBeNull();
    expect(comes(level, s, gate).state.world.ending).toBe("home");
  });
});

describe("the ducks", () => {
  const BESIDE = wood(REEDS.wood.x + 2.9, REEDS.wood.z + 1.2);
  const there = goes(level, START, wood(50, 0), wood(44, 0), wood(36, 0));

  it("are called from close by, by both", () => {
    expect(offered(level, there, BESIDE)).toBe("call-the-ducks");
    expect(offered(level, there, wood(SEAM.bank + 6, 0))).toBeNull();
    expect(offered(level, there, BESIDE, undefined, { boy: wood(42, 0) })).toBeNull();
  });

  it("carry nobody over alone, and both together", () => {
    const s = at("the-ducks-are-called");
    const on = wood(LANDINGS.wood.x, 0);
    expect(comes(level, s, on, "standing", { boy: wood(31, 0) }).state.world.solved).not.toContain("over-the-lake");
    const over = comes(level, s, on).state;
    expect(over.world.solved).toContain("over-the-lake");
    expect(resumed(level, over).checkpoint).toBe("on-the-far-bank");
  });

  it("sleep on the far side by the time they come out, and are called again", () => {
    const s = at("out-in-the-night");
    expect(s.world.objects.flock).toMatchObject({ state: "asleep", place: { location: "clearing", ...REEDS.far } });
    expect(offered(level, s, clearing([SEAM.farBank - 1, REEDS.far.z + 0.8]))).toBe("call-the-ducks");
  });
});

describe("the pale house", () => {
  const s = at("over-the-lake");
  const WALL = clearing(STANDS.atTheWall);
  const away = { boy: clearing([9, 0]) };
  const beside = { boy: { location: "clearing", ...by(3.45, 0.5) } };

  it("has nobody answer one child alone, however much she eats", () => {
    let now = s;
    for (let i = 0; i < 4; i++) now = does(level, now, "break-off-a-piece", WALL, undefined, away);
    now = comes(level, now, WALL, "standing", away).state;
    expect(now.world.solved).not.toContain("walls-torn");
    expect(now.world.objects["house-door"]!.state).toBe("shut");
  });

  it("opens once both are at it, whoever comes last", () => {
    expect(comes(level, s, WALL, "standing", beside).state.world.solved).not.toContain("walls-torn");
    const bitten = does(level, s, "break-off-a-piece", WALL, undefined, away);
    const open = comes(level, bitten, WALL, "standing", beside).state;
    expect(open.world.solved).toContain("walls-torn");
    expect(open.world.objects["house-door"]!.state).toBe("open");
    expect(open.world.companions!["old-woman"]!.place).toMatchObject({ location: "room" });
  });

  it("waits for the boy at the end too, with its door open until he is out", () => {
    const out = clearing([by(4.4, 0).x, by(0, 1.6).z]);
    const alone = comes(level, at("the-way-out"), out, "standing", { boy: { location: "room", ...by(0, -0.6) } }).state;
    expect([alone.world.solved.includes("out-of-the-house"), alone.world.objects["house-door"]!.state]).toEqual([false, "open"]);
    const both = comes(level, alone, out).state;
    expect([both.world.solved.includes("out-of-the-house"), both.world.objects["house-door"]!.state]).toEqual([true, "shut"]);
  });
});
