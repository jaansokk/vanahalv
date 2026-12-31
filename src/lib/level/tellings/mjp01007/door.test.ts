// The rich brother's door by the level's rules: every knock is answered in a way that can be seen, and it opens once, for his brother.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { does, offered, resumed, stopsOn } from "../../playTesting";
import type { Stands } from "../../state";
import { STANDS, through } from "./through";
import { FENCE, RICH_DOOR } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const DOOR: Place = { location: "rich-yard", x: STANDS.atTheDoor[0], z: STANDS.atTheDoor[1], y: RICH_DOOR.floor };
const door = (s: LevelState) => s.world.objects["rich-door"]!.state;
/** She knocks with everybody at `stands`, or where they wait: what is staged by it, and what has come of it. */
const knocks = (s: LevelState, stands?: Stands): { shows: string | undefined; after: LevelState } => {
  let after = s;
  const [stop] = stopsOn(level, () => (after = does(level, s, "knock-at-the-rich-door", DOOR, undefined, stands)));
  return { shows: stop?.staged?.moment, after };
};

describe("the rich brother's door", () => {
  it("opens for his brother beside her, and is shut again", () => {
    const { shows, after } = knocks(at("on-the-lane"));
    expect([shows, door(after), after.world.solved.includes("refused")]).toEqual(["refusal", "slammed", true]);
  });

  it("stays shut while he is still on his way, who then comes up to it by himself", () => {
    const far = { poor: { location: "lane", x: -24, z: 0 } };
    const first = knocks(at("on-the-lane"), far);
    expect([first.shows, first.after.world.solved.includes("refused")]).toEqual(["nobody-opens", false]);
    const { doing, place } = first.after.world.companions!.poor!;
    expect([doing, Math.hypot(place!.x - DOOR.x, place!.z - DOOR.z) < 1.5]).toEqual(["waiting", true]);
    expect(knocks(first.after).shows).toBe("refusal");
    expect(knocks(resumed(level, first.after)).shows).toBe("refusal");
  });

  it("shows him at the rail as often as she knocks, while it is down before him", () => {
    const out = at("the-door-is-open");
    const alone: LevelState = { ...out, world: { ...out.world, companions: { ...out.world.companions, poor: { ...out.world.companions!.poor!, doing: "waiting", place: { location: "poor-yard", x: FENCE + 1, z: 0 } } } } };
    const first = knocks(alone);
    const second = knocks(first.after);
    expect([first.shows, second.shows, knocks(second.after).shows]).toEqual(["he-stands-at-the-rail", "he-stands-there-still", "he-stands-at-the-rail"]);
    expect(second.after.world.companions).toEqual(alone.world.companions);
    expect(second.after.world.solved).toEqual(alone.world.solved);
  });

  it("only lets go of some more snow after that, at every knock", () => {
    const refused = at("refused");
    expect(offered(level, refused, DOOR)).toBe("knock-at-the-rich-door");
    const first = knocks(refused);
    const second = knocks(first.after);
    expect([first.shows, second.shows]).toEqual(["nobody-opens", "nobody-opens-again"]);
    expect(door(first.after)).not.toBe(door(second.after));
    expect(second.after.world.solved).toEqual(refused.world.solved);
  });
});
