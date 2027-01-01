// The feast as it goes on by itself once she has beckoned them in, with everybody walking as they do in play: who
// goes in when, that nobody goes in through her, and that what comes next still comes after a reload at any time.
import { describe, expect, it } from "vitest";
import type { Id, LevelState, Place, Spot } from "@vanahalv/level";
import level from "../mjp01007.level";
import { gather, join, standsOf } from "../../companions";
import { actOut, DT, frame, goTo, outing, RUN, WALK, type Outing } from "../../companionsTesting";
import { locationAt } from "../../place";
import { does, resumed } from "../../playTesting";
import { arrivalAt, arrive, commitStaged, dueFor, type Due } from "../../state";
import { SEATS } from "./houses";
import { COALS, ROOM, TABLE } from "./room";
import { STANDS, through } from "./through";
import { beforeIt, by, HE_WAITS, POOR_DOOR, STEP } from "./way";

const beckoned = through(level).find((s) => s.name === "the-guests-come")!.state;
/** Out in the yard, clear of everybody's way, and in it. */
const ASIDE = { x: HE_WAITS.x + 0.6, z: HE_WAITS.z + 1.6 };
const IN_THE_DOORWAY = { x: POOR_DOOR.x, z: POOR_DOOR.z + 0.2, y: POOR_DOOR.floor };

interface Play {
  o: Outing;
  /** What has happened, with the second it did, but for where she is, and which saves were made. */
  happened: { id: Id; t: number }[];
  saves: LevelState[];
}
const begins = (state: LevelState, at?: Spot): Play => {
  const o = outing(level, state.checkpoint, 16 / 9, state);
  if (at) o.feet = { x: at.x, y: at.y ?? 0, z: at.z };
  o.company = gather(level, state, { location: locationAt(level.locations, o.feet)!, ...o.feet }, state.checkpoint);
  return { o, happened: [], saves: [] };
};
/** Stands where she is until `id` has happened, or for `most` seconds. A moment is over as soon as it begins. */
function until(play: Play, id: Id, most: number): boolean {
  const { o } = play;
  let due: Due = {};
  for (const end = o.t + most; o.t < end; ) {
    frame(o, 0, 0);
    const at: Place = { location: locationAt(level.locations, o.feet)!, ...o.feet };
    const stands = standsOf(level, o.company);
    due = dueFor(level, o.state, at, true, due, DT, stands);
    const next = arrivalAt(level, o.state, at, true, null, stands, due);
    if (!next) continue;
    let step = arrive(level, o.state, next.id, at, stands);
    const staged = step.events.find((e) => e.kind === "staged");
    if (staged?.kind === "staged") step = commitStaged(level, step.state, staged.staged, stands);
    if (step.state.saved !== o.state.saved) play.saves.push(step.state);
    o.state = step.state;
    o.company = join(o.company, step.events);
    if (!next.id.startsWith("she-is-")) play.happened.push({ id: next.id, t: o.t });
    if (next.id === id) return true;
  }
  return false;
}

describe("the feast", () => {
  it("fills by itself: one goes in after the other, and once both are in at the door the host shows him the fold", () => {
    const play = begins(beckoned, ASIDE);
    expect(until(play, "the-confidence", 60), JSON.stringify(play.happened)).toBe(true);
    const goesOn = ["the-first-goes-in", "the-second-goes-in", "the-confidence"];
    expect(play.happened.map(({ id }) => id).filter((id) => goesOn.includes(id))).toEqual(goesOn);
    // By then he is in at the rail himself, and not only on his way: whatever else the fact says first, it says true now.
    expect(play.o.state.world.facts["he-is-in"]).toBe(true);
    // Both sit at the table by then, with their spoons in their bowls.
    for (const id of ["kinsman", "kinswoman"]) expect(play.o.state.world.companions![id]!.stays, id).toMatchObject({ does: "spoon" });
    expect(["at-fourth", "at-second"].map((id) => play.o.state.world.objects[id]!.state)).toEqual(["eating", "eating"]);
  });

  it("fills as well with her in the room, where each sits down before her eyes, and the talk waits until she is out again", () => {
    const play = begins(beckoned, { ...by(-3.4, 0.3), y: POOR_DOOR.floor });
    until(play, "the-confidence", 25);
    // The one has further to go, past the other's place, and is by it before her.
    expect(play.happened.map(({ id }) => id)).toEqual(["the-first-goes-in", "the-second-goes-in", "kinswoman-sits", "kinsman-sits"]);
    play.o.feet = { ...ASIDE, y: 0 };
    expect(until(play, "the-confidence", 5)).toBe(true);
  });

  it("leaves her the way along the wall behind him, as he waits by the window", () => {
    const [from, to] = [-0.7, HE_WAITS.x + 1.4].map((x) => ({ x, z: HE_WAITS.z - 0.8 })) as [Spot, Spot];
    const { o } = begins(through(level).find((s) => s.name === "the-choice")!.state, from);
    expect(goTo(o, to, WALK())).toBeLessThan(0.1);
    expect(goTo(o, from, WALK())).toBeLessThan(0.1);
  });

  it("waits while she stands in the doorway, and goes on once she has left it", () => {
    const play = begins(beckoned, IN_THE_DOORWAY);
    expect(until(play, "the-first-goes-in", 12)).toBe(false);
    play.o.feet = { ...by(-3.4, 0.3), y: POOR_DOOR.floor };
    expect(until(play, "kinswoman-sits", 60), JSON.stringify(play.happened)).toBe(true);
  });

  it("goes on after a reload at any time, from the beckoning to the choice", () => {
    const first = begins(beckoned, ASIDE);
    until(first, "the-confidence", 60);
    // In the middle of it too, which finds it as it was saved last.
    for (const seconds of [0, 2, 6, 10, 15, 20]) {
      const play = begins(beckoned, ASIDE);
      until(play, "none", seconds);
      const back = begins(resumed(level, play.o.state));
      expect(back.o.state.world.solved.includes("confided") || until(back, "the-confidence", 90), `${seconds} s: ${JSON.stringify(back.happened)}`).toBe(true);
    }
    for (const saved of first.saves) {
      const back = begins(resumed(level, saved));
      expect(back.o.state.world.solved.includes("confided") || until(back, "the-confidence", 90), saved.checkpoint).toBe(true);
    }
  });

  it("goes on once she has gone out from behind the bench by herself while they were to wait for her there, and after a reload then", () => {
    const play = begins(beckoned, { ...beforeIt(SEATS.bench[0]!), y: POOR_DOOR.floor });
    expect(until(play, "kinswoman-waits-by-the-bench", 5)).toBe(true);
    const back = begins(resumed(level, play.o.state));
    play.o.feet = { ...ASIDE, y: 0 };
    for (const now of [play, back]) expect(until(now, "the-confidence", 60), JSON.stringify(now.happened)).toBe(true);
  });

  it("goes on wherever she runs to meanwhile, and she hasn't to come back for it", () => {
    const play = begins(beckoned);
    goTo(play.o, { x: STEP.x - 5, z: 1 }, RUN());
    expect(until(play, "the-confidence", 60), JSON.stringify(play.happened)).toBe(true);
  });
});

describe("his stool, pulled out for him", () => {
  const BY_HIS_STOOL = beforeIt(SEATS.guest);
  const choice = through(level).find((s) => s.name === "the-choice")!.state;
  const pulled = does(level, choice, "pull-out-the-stool", { location: ROOM, x: STANDS.byTheStool[0], z: STANDS.byTheStool[1], y: 0.45 });

  /** She has just pulled it out, and is at the door before him. */
  const waits = (at: Spot): Play => {
    const play = begins(choice, at);
    play.o.state = pulled;
    return play;
  };

  it.each([
    ["in the doorway", { x: -2.27, z: -4.35, y: 0.45 }],
    ["on the threshold", { x: POOR_DOOR.x, z: POOR_DOOR.z, y: 0.45 }],
    ["on the gallery", { x: POOR_DOOR.x + 0.3, z: POOR_DOOR.z + 0.75, y: 0.45 }],
    ["on the stone before it", { x: STEP.x, z: STEP.z + 0.05, y: 0.2 }],
  ])("has him come in past her after a few seconds where she stands %s, and the ending goes on", (_, at) => {
    const play = waits(at);
    expect(until(play, "none", 2.9), JSON.stringify(play.happened)).toBe(false);
    expect(play.happened).toEqual([]);
    const [before, company] = [play.o.state, play.o.company];
    expect(until(play, "he-comes-past-her", 5), JSON.stringify(play.happened)).toBe(true);
    // She goes in before him, and out of his way, and he gets to it and sits.
    const over = actOut(level, before, company, "his-stool-past-her", { location: locationAt(level.locations, at)!, ...at });
    expect(locationAt(level.locations, over.feet)).toBe(ROOM);
    const rich = over.company.walkers.find((w) => w.id === "rich")!;
    expect(Math.hypot(rich.x - BY_HIS_STOOL.x, rich.z - BY_HIS_STOOL.z)).toBeLessThan(0.2);
    play.o.feet = over.feet;
    play.o.company = over.company;
    expect(until(play, "the-bread-goes-round", 2)).toBe(true);
    expect(play.o.state.world.ending).toBe("shared-table");
  });

  it.each([["by the stool", by(TABLE.left - 0.9, TABLE.z + 0.6)], ["on his way", by(-2.1, 0.6)], ["among the coals", by(COALS.x, COALS.z)]])("has her watch from the wall by the shutter, off the coals and not behind him, as he comes in: %s", (_, at) => {
    const feet = { ...at, y: 0.45 };
    const play = begins(pulled, feet);
    const { feet: ends } = actOut(level, pulled, play.o.company, "his-stool", { location: ROOM, ...feet });
    expect(ends.x).toBeLessThan(by(COALS.x - 0.6, 0).x);
    expect(locationAt(level.locations, ends)).toBe(ROOM);
  });
});
