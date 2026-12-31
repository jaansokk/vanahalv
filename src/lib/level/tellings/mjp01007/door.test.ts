// The rich brother's door by the level's rules: every knock is answered in a way that can be seen, and it opens once, for his brother.
import { describe, expect, it } from "vitest";
import type { LevelState, Place, Spot } from "@vanahalv/level";
import level from "../mjp01007.level";
import { gather, standsOf } from "../../companions";
import { actOut, walker } from "../../companionsTesting";
import { comes, does, offered, resumed, stopsOn } from "../../playTesting";
import { groundDistance } from "../../place";
import { KEEP_MARGIN } from "../../reach";
import type { Stands } from "../../state";
import { walkable } from "../../walking";
import { bandOf, bandVelocity, movementView, shotAt } from "../../turns";
import { plays } from "./plays";
import { BEFORE_HIS_DOOR, HER_HAND } from "./rich";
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
      for (const x of [-0.6, 0, 0.6]) expect(offered(level, given, { location: "rich-yard", x: RICH_DOOR.x + x, z: RICH_DOOR.z + z, y }), `${x}, ${z}`).toMatch(/^lift-the-latch/);
    // From beside the steps too, and there he tries it first.
    const beside = { location: "rich-yard", x: RICH_DOOR.x + 1.6, z: RICH_DOOR.z + 2.2 };
    const tries = comes(level, given, beside);
    expect([tries.happened, offered(level, tries.state, beside)]).toEqual([["he-tries-the-latch"], expect.stringMatching(/^lift-the-latch/)]);
    expect(comes(level, given, { ...beside, x: RICH_DOOR.x + 2.6 }).happened).toEqual([]);
  });

  it.each([
    ["on the spot where he is to stand", 0.38, 0.8],
    ["where she has knocked", 0.45, 0.5],
    ["on the steps", 0, 1.9],
    ["before the steps", 0.1, 2.7],
  ] as const)("is his to try with her %s before him, and isn't offered before he is on the porch", { timeout: 60_000 }, (_, x, z) => {
    const play = plays(at("the-second-gift"), { location: "rich-yard", x: RICH_DOOR.x + x, z: RICH_DOOR.z + z, y: z < 1.5 ? RICH_DOOR.floor : z < 2.4 ? 0.2 : 0 });
    // He comes along the front of his house, and she is there already.
    play.o.company = { ...play.o.company, walkers: play.o.company.walkers.map((w) => (w.id === "rich" ? { ...w, x: RICH_DOOR.x + 8, z: RICH_DOOR.z + 2.4, y: 0 } : w)) };
    const tries = () => play.happened.some((h) => h.id === "he-tries-the-latch");
    const latch = () => offered(level, play.o.state, { location: "rich-yard", ...play.o.feet }, undefined, standsOf(level, play.o.company))?.startsWith("lift-the-latch") ?? false;
    play.runs(20, () => {
      if (!tries()) expect(latch()).toBe(false);
      return tries();
    });
    expect(tries()).toBe(true);
    const he = walker(play.o, "rich");
    expect(Math.hypot(he.x - BEFORE_HIS_DOOR.x, he.z - BEFORE_HIS_DOOR.z)).toBeLessThan(0.3);
    expect(latch()).toBe(true);
  });

  it("leaves her where the latch is offered, wherever she is as he tries it", () => {
    const given = at("the-second-gift");
    for (const x of [-1.2, -0.6, 0, 0.6, 1.1])
      for (const z of [0.9, 1.6, 2.4, 3.1]) {
        const her = { location: "rich-yard", x: RICH_DOOR.x + x, z: RICH_DOOR.z + z, y: z < 1.5 ? RICH_DOOR.floor : z < 2.4 ? 0.2 : 0 };
        const { feet } = actOut(level, given, gather(level, given, her, "by-his-steps"), "elbow", her, 1 / 30);
        expect(offered(level, given, { location: "rich-yard", ...feet }), `from ${x}, ${z} to ${(feet.x - RICH_DOOR.x).toFixed(2)}, ${(feet.z - RICH_DOOR.z).toFixed(2)}`).toMatch(/^lift-the-latch/);
      }
  }, 60_000);

  /** The spots about his steps, measured from his door, and those of them from where the latch isn't hers to lift. */
  const notOffered = (state: LevelState, x: readonly [number, number], z: readonly [number, number]) => {
    const { x: X, z: Z } = RICH_DOOR;
    const spots = walkable(level, state.world, { x: X - 1.4, z: Z + 4.2, y: 0 }, { x: [X - 3, X + 3], z: [Z, Z + 5] }).filter((p) => p.x >= X + x[0] && p.x <= X + x[1] && p.z >= Z + z[0] && p.z <= Z + z[1]);
    return { spots, without: spots.filter((p) => !(offered(level, state, { location: "rich-yard", x: p.x, z: p.z, y: p.y }) ?? "").startsWith("lift-the-latch")) };
  };

  it("offers it from everywhere before the steps, wherever the porch's posts stand", () => {
    const given = at("the-second-gift");
    const { spots, without } = notOffered(given, [-1.6, 1.6], [2.6, 4.2]);
    expect(spots.length).toBeGreaterThan(100);
    // No more than a hand's breadth here and there, which a step goes past.
    expect(without.length / spots.length).toBeLessThan(0.03);
    // He tries it as she comes up from either side, and there she is left.
    for (const side of [[-1.95, -1.4], [1.4, 1.95]] as const) {
      const left = notOffered(given, side, [2.5, 3.2]);
      expect(left.spots.length).toBeGreaterThan(20);
      expect(left.without.map((p) => [(p.x - RICH_DOOR.x).toFixed(2), (p.z - RICH_DOOR.z).toFixed(2)])).toEqual([]);
    }
  });

  it("has her hand on the latch itself, from wherever she came", () => {
    const [latch, past] = ["lift-the-latch", "lift-the-latch-past-a-post"].map((id) => level.interactions!.find((i) => i.id === id)!.target as { place: Spot });
    expect(groundDistance(HER_HAND, past!.place) - groundDistance(HER_HAND, latch!.place)).toBeGreaterThan(KEEP_MARGIN + 0.05);
  });

  it("is where she comes back to after its ending, and after his try", () => {
    const tried = comes(level, at("the-second-gift"), DOOR).state;
    expect([tried.checkpoint, offered(level, resumed(level, tried), { location: "rich-yard", ...level.checkpoints.find((c) => c.id === tried.checkpoint)!.at })]).toEqual(["by-his-steps", expect.stringMatching(/^lift-the-latch/)]);
    const over = resumed(level, at("the-end"));
    expect([over.checkpoint, over.world.ending]).toEqual(["by-his-steps", "own-fire"]);
  });
});
