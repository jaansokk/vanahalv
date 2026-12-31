// The five bowls by the level's rules: in whatever order they come to the coals, five places get laid,
// and a bowl left lying anywhere can be fetched again.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { comes, does, offered, resumed } from "../../playTesting";
import { STANDS, through } from "./through";

const at = (name: string): LevelState => through(level).find((s) => s.name === name)!.state;
const inRoom = ([x, z]: readonly [number, number]): Place => ({ location: "poor-room", x, z, y: 0.45 });
const [TABLE, SHELF, BEFORE, COALS] = [STANDS.byTheBowl, STANDS.byTheShelf, STANDS.beforeTheShelf, STANDS.byTheCoals].map(inRoom) as [Place, Place, Place, Place];
const NEW = at("the-new-house");

/** Takes a load by `take`, sets it among the coals, and lets come what comes. */
const brings = (s: LevelState, take: string): LevelState => comes(level, does(level, does(level, s, take, { "take:bowl": TABLE, "take-the-top-one": BEFORE }[take] ?? SHELF), "set-among-the-coals", COALS), COALS).state;
const full = (s: LevelState) => ["at-host", "at-second", "at-third", "at-fourth", "at-guest"].filter((id) => s.world.objects[id]!.state === "full").length;

describe("the bowls", () => {
  it.each([
    [["take:bowl", "take-them-all"]],
    [["take-them-all", "take:bowl"]],
    [["take:bowl", "take-the-top-one", "take-them-all"]],
    [["take-the-top-one", "take:bowl", "take-them-all"]],
    [["take-the-top-one", "take-them-all", "take:bowl"]],
  ])("lay five places, whichever comes first: %s", (order) => {
    const states = order.reduce<LevelState[]>((all, take) => [...all, brings(all.at(-1)!, take)], [NEW]);
    expect(states.map((s) => s.world.solved.includes("enough"))).toEqual(states.map((_, i) => i === order.length));
    expect(full(states.at(-1)!)).toBe(5);
    expect(states.at(-1)!.world.objects.coals!.state).toBe("one-red");
  });

  it("take one trip with all four, or two if she has taken the top one", () => {
    expect(does(level, NEW, "take-them-all", SHELF).world.objects.nest!.state).toBe("four");
    expect(does(level, brings(NEW, "take-the-top-one"), "take-them-all", SHELF).world.objects.nest!.state).toBe("three");
  });

  it("can be put down out in the yard, saved there, and brought back in", () => {
    const out: Place = { location: "poor-yard", x: -3, z: 1 };
    const left = does(level, does(level, NEW, "take:bowl", TABLE), "put:bowl", out);
    expect(left.world.objects.bowl!.place).toMatchObject({ location: "poor-yard" });
    const back = resumed(level, left);
    const lies = back.world.objects.bowl!.place as Place;
    const beside = { ...lies, x: lies.x - 0.5 };
    expect(offered(level, back, beside)).toBe("take:bowl");
    const again = comes(level, does(level, does(level, back, "take:bowl", beside), "set-among-the-coals", COALS), COALS).state;
    expect(again.world.solved).toContain("first-bowl");
  });

  it("stay as they are for as long as she holds one of them", () => {
    const holds = does(level, NEW, "take:bowl", TABLE);
    expect([TABLE, SHELF].map((p) => offered(level, holds, p))).not.toContain("take-them-all");
    expect(offered(level, holds, COALS)).toBe("set-among-the-coals");
  });
});
