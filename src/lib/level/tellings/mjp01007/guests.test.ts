// The guests at the rail, with everybody walking and the time running: from her beckoning, or from the rail
// that she lays up for them, until the brothers talk.
import { describe, expect, it } from "vitest";
import type { Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { goTo, RUN, walker, WALK } from "../../companionsTesting";
import { goes, offered } from "../../playTesting";
import { SEATS } from "./houses";
import { plays } from "./plays";
import { ROOM } from "./room";
import { STANDS, through } from "./through";
import { beforeIt, by, FENCE, HE_WAITS, POOR_DOOR } from "./way";

const enough = through(level).find((s) => s.name === "enough")!.state;
const here = (x: number, z: number): Place => ({ location: "poor-yard", x, z });
const [HOUSE, STEP] = [here(...STANDS.houseSide), here(...STANDS.onTheStep)];
const GUESTS = ["rich", "kinsman", "kinswoman"] as const;

const out = goes(level, enough, here(-2.125, -3), STEP);

describe("the guests, asked in", () => {
  it("are whom she waves to, out by the rail, and not the porch beside her", () => {
    const { calls } = level.interactions!.find((i) => i.id === "beckon")!;
    const to = (at: { x: number; z: number }) => Math.atan2(at.x - STEP.x, at.z - STEP.z);
    for (const id of GUESTS) {
      const { place } = out.world.companions![id]!;
      expect(Math.cos(to(place!) - to(calls!)), id).toBeGreaterThan(0.95);
    }
    expect(Math.cos(to(POOR_DOOR) - to(calls!))).toBeLessThan(0.7);
  });

  it.each([
    ["by her hand from the step", STEP, "beckon"],
    ["by the rail that she lays up for them", HOUSE, "lift-the-rail-for-them"],
  ] as const)("%s, are in and the brothers talk within 20 seconds, with the staged part of it", { timeout: 60_000 }, (_, from, asks) => {
    const play = plays(goes(level, out, from), from);
    const [began, stood] = [play.time(), { ...play.o.feet }];
    play.does(asks);
    play.runs(1, () => play.o.state.world.solved.includes("guests-in"));
    // It has come down behind them, and nobody has to see to it any more.
    expect([play.rail(), play.o.state.world.facts["he-is-in"]]).toEqual(["slipped", true]);
    for (const id of GUESTS) expect(walker(play.o, id).x, id).toBeGreaterThan(FENCE + 0.8);
    expect(offered(level, play.o.state, HOUSE)).toBeNull();
    // She stays about where she was, and hasn't to come up to them.
    expect(Math.hypot(play.o.feet.x - stood.x, play.o.feet.z - stood.z)).toBeLessThan(1.8);
    const talk = () => play.happened.find((h) => h.id === "the-confidence");
    play.runs(25, () => talk() !== undefined);
    expect(play.happened.map((h) => h.id).filter((id) => /goes-in|confidence/.test(id))).toEqual(["the-first-goes-in", "the-second-goes-in", "the-confidence"]);
    expect(talk()!.t - began).toBeLessThan(20);
    // By the end of it both of his kin sit at the table, whichever way they had come by then.
    for (const id of ["kinsman", "kinswoman"]) expect(walker(play.o, id).sit, id).toBeDefined();
  });

  it.each([
    ["on the step", STEP.x, -1.6, 0.2],
    ["on the porch", -1.6, -2.7, 0.45],
  ])("get in past her too, who has gone to stand %s: she steps aside", { timeout: 60_000 }, (_, x, z, y) => {
    const play = plays(out, STEP);
    play.does("beckon");
    play.o.feet = { x, y, z };
    const talks = () => play.happened.some((h) => h.id === "the-confidence");
    play.runs(40, talks);
    expect(talks(), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
    expect(play.happened.filter((h) => h.id === "she-lets-them-by")).toHaveLength(1);
  });
});

describe("the talk by the window", () => {
  const { x, z } = HE_WAITS;
  it.each([
    ["to the right of the two, close by the wall", [[x + 0.8, z + 2.2], [x + 0.8, z + 0.4], [x + 0.7, z - 0.5]]],
    ["where he is to stand", [[x, z + 2.2], [x, z]]],
    ["along the wall from them", [[x + 2.6, z + 2.2], [x + 2.6, z - 0.5]]],
    ["out by the rail", [[-5, 0.2], [FENCE + 1.5, 0.5]]],
    ["on the far side of the yard", [[x, z + 2.2], [x + 4.5, z + 5]]],
  ] as const)("begins with her %s, where she ran as soon as they were called in", { timeout: 60_000 }, (_, way) => {
    const play = plays(out, STEP);
    play.does("beckon");
    for (const [x, z] of way) goTo(play.o, { x, z }, RUN());
    const talks = () => play.happened.some((h) => h.id === "the-confidence");
    play.runs(50, talks);
    expect(talks(), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
  });
});

describe("Elli behind the bench, as his kin come in to sit there", () => {
  const KIN = ["kinsman", "kinswoman"] as const;
  const called = through(level).find((s) => s.name === "the-guests-come")!.state;
  const [HIS, , HERS] = SEATS.bench.map(beforeIt) as [Place, Place, Place];
  const ITS_END = by(2.3, -2.2);
  /** In the corner that she comes out to, clear of their way. */
  const CORNER = by(3.5, -2.4);
  const room = ({ x, z }: { x: number; z: number }): Place => ({ location: ROOM, x, z, y: POOR_DOOR.floor });
  const sit = (play: ReturnType<typeof plays>) => KIN.every((id) => walker(play.o, id).sit);
  const counts = (play: ReturnType<typeof plays>, id: string) => play.happened.filter((h) => h.id === id).length;
  /** Both have sat down by their own places, nobody went through her, and she is out in the corner. */
  const over = (play: ReturnType<typeof plays>) => {
    expect(sit(play), JSON.stringify({ at: play.o.feet, happened: play.happened })).toBe(true);
    for (const [id, place] of [["kinsman", HIS], ["kinswoman", HERS]] as const) expect(Math.hypot(walker(play.o, id).x - place.x, walker(play.o, id).z - place.z), id).toBeLessThan(0.5);
    expect(play.o.wrong).toEqual([]);
  };

  it.each([
    ["the first one's place", HIS],
    ["the second one's", HERS],
    ["the free one between them", beforeIt(SEATS.bench[1]!)],
    ["its open end", ITS_END],
  ])("comes out to let them in, a moment after they have come to wait for her: from %s", { timeout: 60_000 }, (_, at) => {
    const play = plays(called, room(at));
    const waits = () => Math.hypot(walker(play.o, "kinsman").x - by(3.35, 0).x, walker(play.o, "kinsman").z - by(0, -1.25).z) < 0.3;
    play.runs(20, waits);
    const came = play.time();
    play.runs(12, () => sit(play));
    over(play);
    expect(counts(play, "she-comes-out-for-them")).toBe(1);
    expect(play.happened.find((h) => h.id === "she-comes-out-for-them")!.t - came).toBeLessThan(2);
    expect(Math.hypot(play.o.feet.x - CORNER.x, play.o.feet.z - CORNER.z)).toBeLessThan(0.5);
  });

  it.each([
    ["before he is at the bench", 9.5],
    ["as he goes in there", 11],
    ["with him a step behind her, and the other behind him", 12],
    ["with him right beside her", 12.5],
  ])("has them go back out for her where she got to his place just before him: %s", { timeout: 60_000 }, (_, seconds) => {
    const play = plays(called, room(CORNER));
    play.runs(seconds);
    play.o.feet = { ...HIS, y: POOR_DOOR.floor };
    play.runs(16, () => sit(play));
    over(play);
    expect(counts(play, "she-comes-out-for-them")).toBe(1);
  });

  it.each([
    ["in the corner beyond their way in", CORNER],
    ["by the bed, at the other end of the bench", by(-0.28, -2.39)],
    ["across from them, past the table's end", by(2.6, 0.6)],
  ])("is left where she is, in nobody's way: %s", { timeout: 60_000 }, (_, at) => {
    const play = plays(called, room(at));
    play.runs(20, () => sit(play));
    over(play);
    expect(play.happened.filter((h) => /bench|comes-out|behind-it/.test(h.id))).toEqual([]);
    expect(Math.hypot(play.o.feet.x - at.x, play.o.feet.z - at.z)).toBeLessThan(0.05);
  });

  it("doesn't turn him back by coming in after him, and the other waits for her", { timeout: 60_000 }, () => {
    const play = plays(called, room(CORNER));
    play.runs(12.5);
    play.o.feet = { ...by(1.65, -2.39), y: POOR_DOOR.floor };
    play.runs(16, () => sit(play));
    over(play);
    expect([counts(play, "kinsman-waits-by-the-bench"), counts(play, "kinswoman-waits-by-the-bench")]).toEqual([0, 1]);
  });
});

describe("Elli at the door, in the evening of the feast", () => {
  const KIN = ["kinsman", "kinswoman"] as const;
  const called = through(level).find((s) => s.name === "the-guests-come")!.state;
  const room = ({ x, z }: { x: number; z: number }): Place => ({ location: ROOM, x, z, y: POOR_DOOR.floor });
  const sit = (play: ReturnType<typeof plays>) => KIN.every((id) => walker(play.o, id).sit);
  const talks = (play: ReturnType<typeof plays>) => play.happened.some((h) => h.id === "the-confidence");
  const ids = (play: ReturnType<typeof plays>) => play.happened.map((h) => h.id);
  const told = (play: ReturnType<typeof plays>) => JSON.stringify({ at: play.o.feet, happened: play.happened, kin: KIN.map((id) => walker(play.o, id)).map(({ x, z }) => [x, z]) });
  const BY_THE_COALS = by(-3.3, 0.3);
  /** The stations of the way out, and the same the other way round in. The gallery is open to the step at one place only, to a side of the door. */
  const [DOOR, PORCH, OPENING, STONE, YARD] = [by(-2.06, 0.8), by(-2.06, 2.55), by(-1.41, 2.55), by(-1.41, 3.6), by(-1.41, 4.5)];
  const OUT = [DOOR, PORCH, OPENING, STONE, YARD];

  describe("once both of them are in", () => {
    const fills = plays(called, room(BY_THE_COALS));
    fills.runs(40, () => sit(fills));
    const both = fills.o.state;

    const starts = [
      ["the corner by the coals", [BY_THE_COALS]],
      ["before the table", [by(-0.3, 0.3)]],
      ["behind the bench", [by(1.1, -2.4), by(2.5, -2.3), by(3.1, -1), by(2.8, 0.1)]],
      ["the corner beyond the table", [by(3.5, -2.4), by(3.1, -1), by(2.8, 0.1)]],
    ] as const;
    it.each(starts.flatMap(([from, way]) => ([["walks", WALK()], ["runs", RUN()]] as const).map(([how, speed]) => [how, from, way, speed] as const)))("she %s out to the two from %s, and they talk", { timeout: 60_000 }, (_, __, [from, ...way], speed) => {
      for (const stops of [null, DOOR, PORCH, STONE]) {
        const play = plays(both, room(from));
        for (const to of [...way, ...OUT]) {
          expect(play.goes([to], speed, () => talks(play)), told(play)).toBe(true);
          if (to === stops) play.runs(3, () => talks(play));
        }
        play.runs(3, () => talks(play));
        // Nobody has her go back in, and nobody leads her while she goes by herself.
        expect(ids(play).filter((id) => !/^she-(goes-out-to-them|is-out-of-the-house)$/.test(id)), told(play)).toEqual(["the-confidence"]);
        if (!stops) expect(ids(play)).not.toContain("she-goes-out-to-them");
      }
    });

    it("she gets out by the far end of the gallery too", { timeout: 60_000 }, () => {
      for (const speed of [WALK(), RUN()]) {
        const play = plays(both, room(BY_THE_COALS));
        play.goes([DOOR, by(-2.86, 2), by(-2.86, 2.5), OPENING, STONE, YARD], speed, () => talks(play));
        play.runs(3, () => talks(play));
        expect(ids(play).filter((id) => !/^she-(goes-out-to-them|is-out-of-the-house)$/.test(id)), told(play)).toEqual(["the-confidence"]);
      }
    });

    it.each([
      ["a step inside the door", by(-2.06, 0.4)],
      ["in the doorway", by(-2.06, 1.3)],
      ["on the gallery", PORCH],
      ["at its far end", by(-2.86, 2.2)],
      ["in its opening", by(-1.41, 3)],
      ["on the step", STONE],
    ])("she goes on out to them after a few seconds if she stays %s, and the host gets in past her", { timeout: 60_000 }, (_, at) => {
      const play = plays(both, room(at));
      play.runs(12, () => talks(play));
      expect(ids(play).filter((id) => !id.startsWith("she-is-")), told(play)).toEqual(["she-goes-out-to-them", "the-confidence"]);
      expect(ids(play)).not.toContain("she-is-in-the-house");
      expect(play.o.feet.z).toBeGreaterThan(by(0, 4).z);
      play.runs(25, () => walker(play.o, "poor").sit !== undefined);
      expect(walker(play.o, "poor").sit, JSON.stringify(walker(play.o, "poor"))).toBeDefined();
      expect(play.o.wrong).toEqual([]);
    });
  });

  it.each([
    ["walks", WALK()],
    ["runs", RUN()],
  ])("they get in past her too where she %s out at the door just as they come in, and stays wherever they meet", { timeout: 120_000 }, (_, speed) => {
    for (let waits = 0; waits < 6; waits += 0.5) {
      const play = plays(called, room(BY_THE_COALS));
      play.runs(waits);
      play.goes([DOOR, PORCH, OPENING, STONE], speed, undefined, 2.5);
      play.runs(40, () => sit(play) || talks(play));
      // Under the roof they sit down by the time the two talk, whichever way they had come.
      expect(sit(play) || talks(play), `after ${waits} s: ${told(play)}`).toBe(true);
      expect(play.o.wrong).toEqual([]);
    }
  });

  it("nobody sends them on again on their way in with her out of it", () => {
    const play = plays(called, room(BY_THE_COALS));
    play.runs(20, () => sit(play));
    expect(sit(play), told(play)).toBe(true);
    expect(ids(play).filter((id) => id.startsWith("they-try"))).toEqual([]);
  });

  const ends = [
    ["to the coals", [BY_THE_COALS]],
    ["to the table, where they have to get by her", [by(-0.3, 0.3)]],
    ["round the table's end", [by(-0.3, 0.1), by(3.3, 0)]],
  ] as const;
  it.each(ends.flatMap(([to, way]) => ([["walks", WALK()], ["runs", RUN()]] as const).map(([how, speed]) => [how, to, way, speed] as const)))("they both get to their places however close before or behind them she %s in %s, and the two talk once she is out again", { timeout: 120_000 }, (_, __, way, speed) => {
    // From before the first is at the step until the second has gone in.
    for (let waits = 0; waits < 5; waits += 0.5) {
      const play = plays(called, { location: "poor-yard", ...by(-1.41, 4.2) });
      play.runs(waits);
      play.goes([STONE, OPENING, PORCH, DOOR, ...way], speed);
      play.runs(30, () => sit(play));
      expect(sit(play), `after ${waits} s: ${told(play)}`).toBe(true);
      play.goes([...way].reverse().concat(OUT), speed, () => talks(play));
      play.runs(5, () => talks(play));
      expect(talks(play), `after ${waits} s: ${told(play)}`).toBe(true);
      expect(play.o.wrong).toEqual([]);
    }
  });
});
