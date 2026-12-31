// The choice by the level's rules: his stool or the rail, only once the host has shown him, only one of
// them, and by nothing else that she does.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { comes, does, goes, offered, resumed } from "../../playTesting";
import { STANDS, through } from "./through";
import { FENCE, FIRE, RICH_DOOR } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const HOUSE: Place = { location: "poor-yard", x: STANDS.houseSide[0], z: STANDS.houseSide[1] };
const STOOL: Place = { location: "poor-room", x: STANDS.byTheStool[0], z: STANDS.byTheStool[1], y: 0.45 };
const choice = at("the-choice");
const both = (s: LevelState) => [offered(level, s, STOOL), offered(level, s, HOUSE)];

describe("the choice", () => {
  it("is there once the host has shown him the fold, and after a return too", () => {
    for (const name of ["enough", "the-guests-come"]) expect(both(at(name))).not.toEqual(expect.arrayContaining(["pull-out-the-stool", "lift-the-rail-for-him"]));
    expect(both(choice)).toEqual(["pull-out-the-stool", "lift-the-rail-for-him"]);
    expect(both(resumed(level, choice))).toEqual(["pull-out-the-stool", "lift-the-rail-for-him"]);
  });

  it("isn't made by going through the gap, or to the fire, or to his door", () => {
    const wandered = goes(level, choice, { location: "poor-yard", x: FENCE, z: 1.48 }, { location: "poor-yard", x: FENCE - 2, z: 0 }, { location: "lane", x: FIRE.x, z: 0 }, { location: "rich-yard", x: RICH_DOOR.x, z: -8 }, HOUSE);
    expect(wandered.world.facts.chosen).toBeNull();
    expect(both(wandered)).toEqual(["pull-out-the-stool", "lift-the-rail-for-him"]);
  });

  it("closes the one way as she takes the other", () => {
    const rail = does(level, choice, "lift-the-rail-for-him", HOUSE);
    expect(offered(level, rail, STOOL)).not.toBe("pull-out-the-stool");
    const stool = does(level, choice, "pull-out-the-stool", STOOL);
    expect(offered(level, stool, HOUSE)).not.toBe("lift-the-rail-for-him");
    // She may still lift it for the fun of it, and he comes to the table all the same.
    expect(does(level, stool, "lift-the-rail", HOUSE).world.companions!.rich!.place).toMatchObject({ location: "poor-room" });
  });

  it("ends at the table once he has come in, and not with her outside", () => {
    const stool = does(level, choice, "pull-out-the-stool", STOOL);
    expect(comes(level, stool, HOUSE).state.world.ending).toBeNull();
    expect(comes(level, stool, STOOL).state.world.ending).toBe("shared-table");
  });
});
