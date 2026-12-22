// The invented encounter trail played through its pure steps: the objective step by step, a dead end
// shown in full and then as a blink, an inevitable consequence, a solved encounter whose prompts go
// and whose passage stays, a death after the solution, a capture by a mover outside the reaction
// window, what a restore and a resume bring back, backtracking and repeated attempts.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LevelState, Place } from "./contract";
import trail from "./fixtures/encounter-trail.level";
import { elliParts } from "./bodies";
import { caughtBy, freeRounds, moverAt, REACTION_S, restartRounds, roundsAt, stepRounds } from "./movers";
import { experienced } from "./passages";
import { encounterAt, failAttempt, footing, interact, objective, offerAt, offers, reach, restartPoint, restoreSave, returnToCheckpoint, snapshot, startLevel, type LevelEvent, type Step } from "./state";
import { validateLevel } from "./validate";

function start(choices: Record<string, string> = {}): LevelState {
  const started = startLevel(trail, choices);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

/** Presses Interact with Elli at `at`, checking that what it acts on is `id`. */
function press(state: LevelState, at: Place, id: string): Step {
  expect(offerAt(trail, state, at)?.id).toBe(id);
  return interact(trail, state, id, at);
}

const failed = (events: LevelEvent[]) => events.find((e) => e.kind === "failed") as Extract<LevelEvent, { kind: "failed" }>;
const offered = (state: LevelState) => offers(trail, state).map((o) => o.id);

const REEDS: Place = { location: "yard", x: -6, z: -4 };
const PIN: Place = { location: "lane", x: 12.2, z: 0 };
const WINCH: Place = { location: "lane", x: 14.5, z: 0 };
const GATE: Place = { location: "green", x: 33.4, z: 0 };
const HOME: Place = { location: "road", x: 41.5, z: 0 };

/** The trail up to the bridge: on the lane, saved before it. */
function atTheBridge(): LevelState {
  let s = reach(trail, start(), "before-ditch").state;
  s = reach(trail, s, "before-bridge").state;
  return s;
}

describe("the encounter trail", () => {
  it("validates", () => {
    expect(validateLevel(trail, { file: "encounter-trail" }).problems).toEqual([]);
  });

  it("has an objective for each encounter in turn, and none once they are solved", () => {
    let s = atTheBridge();
    expect(objective(trail, s)).toBe("bridge");
    s = press(s, WINCH, "wind-winch").state;
    expect(objective(trail, s)).toBe("goose-crossing");
    s = press(s, GATE, "open-gate").state;
    expect(objective(trail, s)).toBeNull();
    // Entering an encounter is where Elli stands in its area.
    expect(encounterAt(trail, { x: 13, z: 0 })).toBe("bridge");
    expect(encounterAt(trail, { x: 10, z: 0 })).toBeNull();
  });

  it("shows a selected dead end in full the first time and as a blink after, and wakes Elli at the checkpoint", () => {
    const s = start();
    const first = press(s, REEDS, "follow-lights");
    expect(failed(first.events)).toMatchObject({ by: "follow-lights", as: "dead-end", repeat: false });
    expect(first.events.at(-1)).toEqual({ kind: "restored", checkpoint: "trailhead" });
    const again = press(first.state, REEDS, "follow-lights");
    expect(failed(again.events)).toMatchObject({ as: "dead-end", repeat: true });
    // The dead end met twice is kept, as the resets seen.
    expect(again.state.kept).toMatchObject({ attempts: { "follow-lights": 2 }, restored: 2 });
    expect(restartPoint(trail, again.state)).toMatchObject({ location: "yard", view: "iso", place: { x: -3, z: 0 } });
  });

  it("shows an inevitable consequence briefly, then brings back the world from before the decision", () => {
    const s = atTheBridge();
    const pulled = press(s, PIN, "pull-pin");
    const f = failed(pulled.events);
    expect(f).toMatchObject({ as: "consequence", encounter: "bridge", text: "plank-falls" });
    // What the decision did is shown, and none of it is kept.
    expect(f.shown?.objects.plank).toMatchObject({ state: "fallen", place: { y: -1.3 } });
    expect(pulled.state.world.objects.plank).toMatchObject({ state: "up" });
    expect(pulled.state.world).toBe(s.saved);
    // The encounter can be tried again, from its checkpoint.
    expect(offered(pulled.state)).toEqual(expect.arrayContaining(["pull-pin", "wind-winch"]));
    expect(pulled.state.kept.tries).toEqual({ bridge: 1 });
  });

  it("solves the bridge once: its prompts go, its passage stays, and a later death keeps the solution", () => {
    let s = atTheBridge();
    const solved = press(s, WINCH, "wind-winch");
    expect(solved.events.map((e) => e.kind)).toEqual(["solved", "said", "saved"]);
    s = solved.state;
    expect(s.saved.solved).toEqual(["bridge"]);
    // The spent mechanisms lose their prompts, and the plank bridges the chasm.
    expect(offered(s)).not.toEqual(expect.arrayContaining(["pull-pin"]));
    expect(offered(s)).not.toEqual(expect.arrayContaining(["wind-winch"]));
    expect(s.world.objects.plank!.state).toBe("down");
    expect(experienced(trail, s).map((p) => p.id)).toEqual(["plank-lowered"]);
    // A fall into the chasm after the solution: the checkpoint after it comes back, solved.
    const fall = footing(trail, s, { location: "lane", x: 17, z: 0, y: -2 }, new Set());
    expect(fall).toMatchObject({ kind: "fail", by: "chasm", as: "slip" });
    const died = failAttempt(s, "chasm", "chasm-fail", { encounter: "bridge" });
    expect(died.state.world.solved).toEqual(["bridge"]);
    expect(died.state.world.objects.plank!.state).toBe("down");
    expect(died.state.checkpoint).toBe("at-the-winch");
    expect(offered(died.state)).not.toEqual(expect.arrayContaining(["wind-winch"]));
    expect(experienced(trail, died.state).map((p) => p.id)).toEqual(["plank-lowered"]);
  });

  it("lets the goose catch Elli outside the reaction window, until the crossing is solved", () => {
    let s = reach(trail, atTheBridge(), "before-bridge").state;
    s = press(s, WINCH, "wind-winch").state;
    s = reach(trail, s, "before-goose").state;
    const goose = trail.movers![0]!;
    // Restarting at the green, the goose stands at the far end of its rounds and waits.
    expect(moverAt(goose, "before-goose", 0)).toMatchObject({ x: 28, z: -5.2 });
    expect(moverAt(goose, "before-goose", REACTION_S)).toMatchObject({ x: 28, z: -5.2 });
    const near = { x: 28, z: -4.8 };
    expect(caughtBy(trail, s, near, freeRounds(trail, "before-goose", 0.5))).toBeNull();
    expect(caughtBy(trail, s, near, freeRounds(trail, "before-goose", REACTION_S + 0.1))).toEqual({ by: "goose", text: "goose-caught" });
    // A capture fails the attempt like any other, and counts as a try at the crossing.
    const caught = failAttempt(s, "goose", "goose-caught", { as: "capture", encounter: "goose-crossing" });
    expect(failed(caught.events)).toMatchObject({ as: "capture", encounter: "goose-crossing" });
    expect(caught.state.kept.tries).toEqual({ "goose-crossing": 1 });
    expect(restartPoint(trail, caught.state)).toMatchObject({ location: "green", view: "iso" });
    // Past the gate, the goose walks on and catches no one.
    const through = press(caught.state, GATE, "open-gate").state;
    expect(caughtBy(trail, through, near, freeRounds(trail, "before-goose", REACTION_S + 0.1))).toBeNull();
  });

  it("has the goose stop short of Elli standing in its way, and still catch her there, as designed", () => {
    let s = reach(trail, atTheBridge(), "before-bridge").state;
    s = press(s, WINCH, "wind-winch").state;
    s = reach(trail, s, "before-goose").state;
    const her = { location: "green", x: 28, z: 1 };
    let r = restartRounds(trail, "before-goose");
    let first: ReturnType<typeof caughtBy> = null;
    for (let i = 0; i < 60 * 8 && !first; i++) {
      r = stepRounds(trail, r, 1 / 60, s.world, elliParts({ x: her.x, y: 0, z: her.z }));
      first = caughtBy(trail, s, her, r);
    }
    expect(first).toEqual({ by: "goose", text: "goose-caught" });
    // Once the crossing is solved it stands in front of her instead, and catches no one.
    const solved = { ...s, world: { ...s.world, solved: [...s.world.solved, "goose-crossing"] } };
    r = restartRounds(trail, "before-goose");
    for (let i = 0; i < 60 * 8; i++) {
      r = stepRounds(trail, r, 1 / 60, solved.world, elliParts({ x: her.x, y: 0, z: her.z }));
      expect(caughtBy(trail, solved, her, r)).toBeNull();
    }
    expect(roundsAt(trail, r).goose!.z).toBeLessThan(1 - 0.28);
  });

  it("brings back each object's identity, place and owner, the camera's zone, the light and the objective through a failure, a save and a resume", () => {
    let s = reach(trail, atTheBridge(), "before-bridge").state;
    s = press(s, WINCH, "wind-winch").state;
    const resumed = restoreSave(trail, JSON.parse(JSON.stringify(snapshot(failAttempt(s, "chasm", "chasm-fail").state))));
    if (!resumed.ok) throw new Error(resumed.message);
    const r = resumed.state;
    // One plank, down, where it was; no object carried, none duplicated or lost.
    expect(Object.keys(r.world.objects).sort()).toEqual(["far-gate", "pin", "plank", "winch"]);
    expect(r.world).toEqual(s.saved);
    expect(r.world.carrying).toBeNull();
    expect(objective(trail, r)).toBe("goose-crossing");
    expect(restartPoint(trail, r)).toMatchObject({ location: "lane", view: "side", place: { x: 14.5 } });
    expect(r.kept).toMatchObject({ attempts: { chasm: 1 }, restored: 1, passages: ["plank-lowered"] });
    // The light is the playthrough's, kept with its variations.
    const evening = restoreSave(trail, snapshot(start({ time: "evening" })));
    expect(evening.ok && restartPoint(trail, evening.state).light).toEqual({ time: "evening", weather: "fog" });
  });

  it("goes back to the checkpoint when the player chooses, counting nothing", () => {
    const s = atTheBridge();
    const back = returnToCheckpoint(s);
    expect(back.events).toEqual([{ kind: "restored", checkpoint: "before-bridge" }]);
    expect(back.state.kept).toEqual(s.kept);
  });

  it("keeps progress through backtracking and repeated attempts, with nothing doubled", () => {
    let s = atTheBridge();
    for (let i = 0; i < 3; i++) s = press(s, PIN, "pull-pin").state;
    s = press(s, WINCH, "wind-winch").state;
    // Walking back to an earlier checkpoint saves there with the bridge solved.
    s = reach(trail, s, "before-ditch").state;
    expect(s).toMatchObject({ checkpoint: "before-ditch", saved: { solved: ["bridge"] } });
    s = failAttempt(s, "ditch", "ditch-fail").state;
    expect(s.world.solved).toEqual(["bridge"]);
    // A second press of a spent mechanism does nothing.
    expect(interact(trail, s, "wind-winch", WINCH).events).toEqual([{ kind: "ignored", reason: "not-offered" }]);
    expect(s.kept).toEqual({ attempts: { "pull-pin": 3, ditch: 1 }, restored: 4, tries: { bridge: 3 }, passages: ["plank-lowered"] });
  });

  describe("played through with no network", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("reaches the ending once, through every kind of failure, making no request", () => {
      const fetch = vi.fn(() => {
        throw new Error("No request during play.");
      });
      vi.stubGlobal("fetch", fetch);
      let s = start();
      s = press(s, REEDS, "follow-lights").state;
      s = reach(trail, s, "before-ditch").state;
      s = failAttempt(s, "ditch", "ditch-fail").state;
      s = reach(trail, s, "before-bridge").state;
      s = press(s, PIN, "pull-pin").state;
      s = press(s, WINCH, "wind-winch").state;
      s = reach(trail, s, "before-goose").state;
      s = failAttempt(s, "goose", "goose-caught", { as: "capture", encounter: "goose-crossing" }).state;
      s = press(s, GATE, "open-gate").state;
      const end = press(s, HOME, "go-home");
      expect(end.events.filter((e) => e.kind === "ended")).toEqual([{ kind: "ended", ending: "home" }]);
      // Completed once: nothing more happens, and the save keeps the completion.
      expect(interact(trail, end.state, "go-home", HOME).events).toEqual([{ kind: "ignored", reason: "ended" }]);
      expect(snapshot(end.state).world.ending).toBe("home");
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});
