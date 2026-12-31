// The rich brother's door by the level's rules: every knock is answered in a way that can be seen, and it opens once, for his brother.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { gather } from "../../companions";
import { actOut } from "../../companionsTesting";
import { comes, does, offered, resumed, stopsOn } from "../../playTesting";
import type { Stands } from "../../state";
import { bandOf, bandVelocity, movementView, shotAt } from "../../turns";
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

describe("the way up to his porch", () => {
  it("can be taken from the lane as soon as the fence ends, by pushing up", () => {
    for (const x of [-32, -33, -34, -34.4, -35]) {
      let [z, view] = [0, "side"];
      for (let i = 0; i < 240 && view === "side"; i++) {
        const shot = shotAt(level, "lane", { x, y: 0, z });
        view = movementView(shot);
        z += bandVelocity(bandOf(shot), z, -1.6, 1 / 60) / 60;
      }
      // Seen from above she is free to go on.
      expect([x, view]).toEqual([x, "iso"]);
      expect(z).toBeGreaterThan(-4);
    }
  });
});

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

  it("has the picture back at the porch before play goes on, once it has shown him at the rail", () => {
    for (const id of ["he-stands-at-the-rail", "he-stands-there-still"]) {
      const beats = level.moments!.find((m) => m.id === id)!.beats;
      const [first, last] = [beats[0]!, beats.at(-1)!];
      expect(beats.map((b) => b.away!.location)).toEqual([first.away!.location, "poor-yard", first.away!.location]);
      expect(last.away).toEqual(first.away);
      expect(beats.reduce((n, b) => n + b.seconds + (b.waits ?? 0), 0)).toBeLessThan(6);
    }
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

  it("offers its latch from the foot of the steps, where she is left as he steps back from trying it", () => {
    const given = at("the-second-gift");
    for (const [z, y] of [[0.8, RICH_DOOR.floor], [1.4, RICH_DOOR.floor], [2.6, 0], [3, 0]] as const)
      for (const x of [-0.6, 0, 0.6]) expect(offered(level, given, { location: "rich-yard", x: RICH_DOOR.x + x, z: RICH_DOOR.z + z, y }), `${x}, ${z}`).toBe("lift-the-latch");
    // From beside the steps too, and there he tries it first.
    const beside = { location: "rich-yard", x: RICH_DOOR.x + 1.6, z: RICH_DOOR.z + 2.2 };
    const tries = comes(level, given, beside);
    expect([tries.happened, offered(level, tries.state, beside)]).toEqual([["he-tries-the-latch"], "lift-the-latch"]);
    expect(comes(level, given, { ...beside, x: RICH_DOOR.x + 2.6 }).happened).toEqual([]);
  });

  it("leaves her where the latch is offered, wherever she is as he tries it", () => {
    const given = at("the-second-gift");
    for (const x of [-1.2, -0.6, 0, 0.6, 1.1])
      for (const z of [0.9, 1.6, 2.4, 3.1]) {
        const her = { location: "rich-yard", x: RICH_DOOR.x + x, z: RICH_DOOR.z + z, y: z < 1.5 ? RICH_DOOR.floor : z < 2.4 ? 0.2 : 0 };
        const { feet } = actOut(level, given, gather(level, given, her, "by-his-steps"), "elbow", her, 1 / 30);
        expect(offered(level, given, { location: "rich-yard", ...feet }), `from ${x}, ${z} to ${(feet.x - RICH_DOOR.x).toFixed(2)}, ${(feet.z - RICH_DOOR.z).toFixed(2)}`).toBe("lift-the-latch");
      }
  }, 60_000);

  it("is where she comes back to after its ending, and after his try", () => {
    const tried = comes(level, at("the-second-gift"), DOOR).state;
    expect([tried.checkpoint, offered(level, resumed(level, tried), { location: "rich-yard", ...level.checkpoints.find((c) => c.id === tried.checkpoint)!.at })]).toEqual(["by-his-steps", "lift-the-latch"]);
    const over = resumed(level, at("the-end"));
    expect([over.checkpoint, over.world.ending]).toEqual(["by-his-steps", "own-fire"]);
  });
});
