// The cold room by the level's rules: what is offered at its table and its hearth, before he is awake and after.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { does, offered } from "../../playTesting";
import { TABLE } from "./room";
import { through } from "./through";
import { by } from "./way";

const at = (name: string): LevelState => through(level).find((s) => s.name === name)!.state;
const inRoom = (x: number, z: number): Place => ({ location: "poor-room", ...by(x, z), y: 0.45 });
const [ASLEEP, AWAKE] = [at("start"), at("he-is-awake")];
/** By the hearth on the room's side of it, and by the shutter. */
const HEARTH = inRoom(-2.9, -1.55);
/** Along the front of the table, and past its left end. */
const FRONT = [TABLE.left + 0.1, TABLE.left + 0.3, TABLE.left + 0.6].map((x) => inRoom(x, TABLE.z + 0.65));
const END = inRoom(TABLE.left - 0.35, TABLE.z);

describe("the table in the cold room", () => {
  it("has the book to read wherever she stands at it, until it is read to its end", () => {
    for (const p of [...FRONT, END]) expect(offered(level, ASLEEP, p), JSON.stringify(p)).toBe("read:book");
  });

  it("has the book along its front after that too, and the empty bowl to turn over past its end", () => {
    for (const p of FRONT) expect(offered(level, AWAKE, p), JSON.stringify(p)).toBe("read:book");
    expect(offered(level, AWAKE, END)).toBe("turn-the-bowl");
    const over = does(level, AWAKE, "turn-the-bowl", END);
    expect(over.world.objects["old-bowl"]!.state).toBe("over");
    expect(does(level, over, "turn-the-bowl", END).world.objects["old-bowl"]!.state).toBe("empty");
  });
});

describe("the stick in the cold ash", () => {
  const held = (s: LevelState) => does(level, s, "light-the-stick", HEARTH);
  const isOffered = (s: LevelState) => offered(level, s, HEARTH) === "light-the-stick";

  it("can be held to it twice while he sleeps, or once when he is up, and lights nothing", () => {
    const [once, twice] = [held(ASLEEP), held(held(ASLEEP))];
    expect([ASLEEP, once, twice].map(isOffered)).toEqual([true, true, false]);
    expect([AWAKE, held(AWAKE)].map(isOffered)).toEqual([true, false]);
    for (const s of [once, twice, held(AWAKE)]) expect(s.world.objects.hearth!.state).toBe("stick");
  });

  it("is offered again once the coals are in the room", () => {
    expect(isOffered(at("the-coals-are-cold"))).toBe(true);
    expect(held(at("the-coals-are-cold")).world.solved).toContain("fire-lit");
  });
});
