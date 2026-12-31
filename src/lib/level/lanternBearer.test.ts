// The invented lantern bearer played through its rules, as the player would: whose hands have the
// lantern and the coals, where their light is then, and what a save made in the middle gives back.
import { describe, expect, it } from "vitest";
import { gather } from "./companions";
import type { Id, LevelState, Place } from "./contract";
import yard from "./fixtures/lantern-bearer.level";
import { inHandsOf } from "./bearing";
import { doesIn, play, shownIn, stage, type Staging } from "./moments";
import { glowShares, roomsLit } from "./roomLight";
import { commitStaged, interact, offerAt, restoreSave, returnToCheckpoint, snapshot, startLevel, type Staged, type Step } from "./state";
import { validateLevel } from "./validate";

const BEFORE_THE_DOOR: Place = { location: "yard", x: 0, z: -2.3 };
const BY_THE_BLOCK: Place = { location: "shed", x: 0.9, z: -5 };
const BY_THE_PIT: Place = { location: "yard", x: 3.9, z: 4.3 };
const BY_THE_HEARTH: Place = { location: "shed", x: -0.9, z: -6.4 };

function start(): LevelState {
  const s = startLevel(yard);
  if (!s.ok) throw new Error(s.message);
  return s.state;
}
/** What each companion has in its hands as `world` has it. */
const hands = (world: LevelState["world"]) => Object.fromEntries(yard.companions!.map((c) => [c.id, inHandsOf(c, world)?.object ?? null]));
function press(s: LevelState, id: Id, at: Place): Step {
  expect(offerAt(yard, s, at)?.id).toBe(id);
  const step = interact(yard, s, id, at);
  expect(step.events.filter((e) => e.kind === "ignored" || e.kind === "error")).toEqual([]);
  return step;
}
/** Presses Interact and watches what it stages to the end: who had what in each beat, and the world after it. */
function watch(s: LevelState, id: Id, at: Place) {
  const step = press(s, id, at);
  const held = step.events.find((e): e is { kind: "staged"; staged: Staged } => e.kind === "staged")!.staged;
  const company = gather(yard, s, at, "start");
  let now: Staging = stage(yard, s, company, held.moment)!.staging;
  const beats = [shownIn(yard, s.world, now)];
  for (let i = 0; i < 60 * 20; i++) {
    const next = play(yard, s, company, now, 1 / 60);
    if (next.over) break;
    if (next.staging.beat !== now.beat) beats.push(shownIn(yard, s.world, next.staging));
    now = next.staging;
  }
  return { during: step.state, beats: beats.map(hands), shown: beats, after: commitStaged(yard, s, held).state };
}
/** With the shed's door open, as it is once she has knocked. */
const inside = () => press(start(), "knock", BEFORE_THE_DOOR).state;
const setDown = () => watch(inside(), "set-down", BY_THE_BLOCK).after;
const filled = () => watch(setDown(), "fill", BY_THE_PIT).after;

describe("the lantern bearer", () => {
  it("is a valid level", () => {
    expect(validateLevel(yard, { file: "lantern-bearer" }).problems).toEqual([]);
  });

  it("has the carter go with the lantern from the start, set it down, and the herder take it up", () => {
    const s = inside();
    expect(hands(s.world)).toMatchObject({ carter: "lantern", herder: null });
    // Its light can come in with him, so the dark shed has none of its own.
    expect(roomsLit(yard, s, "night")[0]!.existing).toBe(false);
    const down = watch(s, "set-down", BY_THE_BLOCK);
    expect(hands(down.during.world).carter).toBe("lantern");
    expect(down.beats).toMatchObject([{ carter: "lantern", herder: null }, { carter: null, herder: null }]);
    expect(down.shown[1]!.objects.lantern!.place).toMatchObject({ x: 1.6, z: -5.2, y: 0.42 });
    expect(down.after.world.objects.lantern!.place).toMatchObject({ x: 1.6, z: -5.2, y: 0.42 });
    const over = watch(down.after, "hand-over", BY_THE_BLOCK);
    expect(over.beats).toMatchObject([{ carter: null, herder: null }, { carter: null, herder: "lantern" }, { carter: null, herder: "lantern" }]);
    expect(hands(over.after.world)).toMatchObject({ carter: null, herder: "lantern" });
    for (const world of [s.world, down.after.world, over.after.world]) expect(glowShares(yard, { ...s, world }, "night")["lantern-light"]).toBe(1);
  });

  it("fills the porter's shirt front, and its light comes with the coals and goes with them", () => {
    const at = setDown();
    const { beats, shown, after } = watch(at, "fill", BY_THE_PIT);
    expect(beats.map((b) => b.porter)).toEqual([null, ...Array.from({ length: 7 }, () => "coals")]);
    const light = (world: LevelState["world"]) => glowShares(yard, { ...at, world }, "night")["coals-light"];
    expect(shown.map(light)).toEqual([0, 0, 0, 1, 1, 1, 1, 1]);
    const out = watch(after, "tip", BY_THE_HEARTH);
    expect(out.beats.map((b) => b.porter)).toEqual(["coals", "coals", null]);
    expect(out.shown.map(light)).toEqual([1, 1, 0]);
    expect(out.after.world.objects.coals!.place).toMatchObject({ location: "shed" });
    expect(interact(yard, out.after, "finish", BY_THE_HEARTH).events).toContainEqual({ kind: "ended", ending: "warmed" });
  });

  it("gives each thing back to the same hands, once, after a restore and a resume", () => {
    const s = watch(filled(), "hand-over", BY_THE_BLOCK).after;
    const all = { carter: null, porter: "coals", stoker: null, herder: "lantern" };
    expect(hands(s.world)).toEqual(all);
    const reloaded = restoreSave(yard, JSON.parse(JSON.stringify(snapshot(s))));
    if (!reloaded.ok) throw new Error(reloaded.message);
    for (const back of [returnToCheckpoint(s).state, reloaded.state]) expect(hands(back.world)).toEqual(all);
    // Cut short in the middle of tipping them out, he has them still.
    expect(hands(returnToCheckpoint(press(s, "tip", BY_THE_HEARTH).state).state.world).porter).toBe("coals");
  });

  it("has its door opened by her knock", () => {
    expect(start().world.objects["shed-door"]!.state).toBe("shut");
    expect(inside().world.objects["shed-door"]).toMatchObject({ state: "open", yaw: 90 });
  });

  it("has her hold up her hem through the moment she shows it in, until the beat that has her let go", () => {
    const at: Place = { location: "shed", x: 1.2, z: -6.1 };
    const s = inside();
    const step = press(s, "show-hem", at);
    const { moment } = step.events.find((e): e is { kind: "staged"; staged: Staged } => e.kind === "staged")!.staged;
    const does = [0, 1, 2].map((beat) => doesIn(yard, { ...stage(yard, s, gather(yard, s, at, "start"), moment)!.staging, beat }));
    expect(does).toEqual([{ how: "hem", since: 0 }, { how: "hem", since: 0 }, null]);
    expect(commitStaged(yard, s, step.events.find((e) => e.kind === "staged")!.staged).state.world.facts.shown).toBe(true);
  });

  it("has the rail stay low for a try from the ground, and go up from the stump", () => {
    const tried = press(start(), "try-rail", { location: "lane", x: 12.5, z: 4.4 }).state;
    expect(tried.world.objects.rail!.state).toBe("low-marked");
    const from = { location: "lane", x: 12.4, z: 4.4 };
    expect(offerAt(yard, start(), from)?.id).not.toBe("lift-rail");
    expect(press(tried, "lift-rail", from).state.world.objects.rail!.state).toBe("high");
  });

  it("has him wait with the lantern where he stands, and come on with it", () => {
    const by: Place = { location: "yard", x: 0.85, z: 2.5 };
    const waits = press(start(), "wait", by).state;
    expect([waits.world.companions!.carter!.doing, hands(waits.world).carter]).toEqual(["waiting", "lantern"]);
    const comes = press(waits, "follow", by).state;
    expect([comes.world.companions!.carter!.doing, hands(comes.world).carter]).toEqual(["following", "lantern"]);
  });
});
