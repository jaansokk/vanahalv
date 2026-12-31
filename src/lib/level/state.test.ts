// The playthrough's state and steps, on a small invented test level with a mechanic of its own: a
// lever that gives only on the third pull, counted in a fact.
import { describe, expect, it } from "vitest";
import type { LevelContext, LevelModule, LevelState, Place } from "./contract";
import { commitStaged, FALL_DEPTH, FELL, failAttempt, failStaged, fallLimit, footing, hazardAt, interact, isJson, letGo, offerAt, offers, reach, restoreSave, snapshot, startLevel, worldShown, type Staged, type Step, inReachAt, offersNear } from "./state";

const ROOM: Place = { location: "room", x: 2, z: 2 };
const PORCH: Place = { location: "porch", x: 8, z: 0 };

function testRoom(overrides: Partial<LevelModule> = {}): LevelModule {
  return {
    format: 1,
    id: "test-room",
    revision: 2,
    title: "title",
    languages: ["en"],
    strings: { en: { title: "Test room", room: "Room", porch: "Porch", cup: "the cup", lever: "the lever", pull: "Pull", pour: "Pour", creak: "Creak.", "too-soon": "Not yet.", splash: "Splash.", done: "Done." } },
    variations: [{ id: "season", scope: "playthrough", options: ["summer", "winter"], default: "summer" }],
    locations: [
      { id: "room", name: "room", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] } },
      { id: "porch", name: "porch", kind: "exterior", view: "side", area: { x: [4, 10], z: [-1, 1] } },
    ],
    objects: [
      { id: "cup", name: "cup", asset: "library:item_iron_pot", carry: true, location: "room", at: { x: 1, z: 1 } },
      { id: "lever", name: "lever", boxes: [{ at: [0, 0.5, 0], size: [0.1, 1, 0.1] }], location: "room", at: { x: 3, z: 3 }, state: "up" },
    ],
    interactions: [
      {
        id: "pull",
        target: { object: "lever" },
        prompt: "pull",
        offered: (ctx) => !ctx.solved("lever"),
        act: (ctx) => {
          const pulls = (ctx.world.facts.pulls as number) + 1;
          if (pulls < 3) return { facts: { pulls }, say: "creak" };
          return { facts: { pulls }, objects: { lever: { state: "down" } }, solve: "lever", checkpoint: "porch-step" };
        },
      },
      {
        id: "pour",
        target: { place: PORCH },
        prompt: "pour",
        offered: (ctx) => ctx.world.carrying === "cup",
        act: (ctx) => (ctx.solved("lever") ? { objects: { cup: { place: "gone" } }, end: "poured" } : { fail: "too-soon" }),
      },
    ],
    hazards: [{ id: "puddle", area: { x: [6, 7], z: [-1, 1] }, fail: "splash", active: (ctx) => !ctx.solved("lever") }],
    checkpoints: [
      { id: "door", location: "room", at: { x: 2, z: 2 } },
      { id: "porch-step", location: "porch", at: { x: 5, z: 0 }, reach: { x: [4.5, 5.5], z: [-1, 1] } },
    ],
    start: "door",
    endings: [{ id: "poured", text: "done" }],
    facts: { pulls: 0 },
    ...overrides,
  };
}

const level = testRoom();

function start(module: LevelModule = level): LevelState {
  const started = startLevel(module);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

/** Runs `steps` of [offer, where Elli stands], each on the state the last left. */
function play(state: LevelState, ...steps: [string, Place][]): Step {
  let step: Step = { state, events: [] };
  for (const [id, at] of steps) step = interact(level, step.state, id, at);
  return step;
}

const ids = (state: LevelState) => offers(level, state).map((o) => o.id);

describe("starting a playthrough", () => {
  it("lays out the module's world at its start, with each variation at its default", () => {
    const s = start();
    expect(s).toMatchObject({ level: "test-room", revision: 2, checkpoint: "door", variation: { season: "summer" } });
    expect(s.world).toEqual({
      carrying: null,
      objects: {
        cup: { place: { location: "room", x: 1, z: 1 }, state: "rest", yaw: 0 },
        lever: { place: { location: "room", x: 3, z: 3 }, state: "up", yaw: 0 },
      },
      solved: [],
      facts: { pulls: 0 },
      ending: null,
    });
    expect(s.saved).toBe(s.world);
    expect(s.kept).toEqual({ attempts: {}, restored: 0, tries: {}, passages: [] });
  });

  it("freezes the state, so behaviour can only change it by returning an outcome", () => {
    const s = start();
    expect(() => {
      (s.world.facts as { pulls: number }).pulls = 9;
    }).toThrow(TypeError);
    expect(() => s.world.solved.push("lever")).toThrow(TypeError);
  });

  it("chooses a supported option and refuses others", () => {
    const winter = startLevel(level, { season: "winter" });
    expect(winter.ok && winter.state.variation).toEqual({ season: "winter" });
    expect(startLevel(level, { season: "spring" })).toEqual({ ok: false, message: expect.stringContaining('doesn\'t support "spring"') });
    expect(startLevel(level, { weather: "rain" })).toEqual({ ok: false, message: expect.stringContaining('no variation "weather"') });
  });

  it("lets begin set up the playthrough for its variation", () => {
    const module = testRoom({ begin: (ctx) => ({ objects: { lever: { yaw: ctx.variation.season === "winter" ? 90 : 0 } }, facts: { frost: ctx.variation.season === "winter" } }) });
    const winter = startLevel(module, { season: "winter" });
    expect(winter.ok && winter.state.world.objects.lever!.yaw).toBe(90);
    expect(winter.ok && winter.state.world.facts.frost).toBe(true);
    expect(startLevel(testRoom({ begin: () => ({ objects: { ghost: { state: "x" } } }) }))).toEqual({ ok: false, message: expect.stringContaining('no object "ghost"') });
    expect(startLevel(testRoom({ begin: () => { throw new Error("broken"); } }))).toEqual({ ok: false, message: expect.stringContaining("broken") });
  });
});

describe("what Interact offers", () => {
  it("offers the level's interactions and picking up, each where its target stands", () => {
    const list = offers(level, start());
    expect(list.map((o) => o.id)).toEqual(["pull", "take:cup"]);
    expect(list[1]).toMatchObject({ kind: "take", prompt: "@take", name: "cup", place: { location: "room", x: 1, z: 1 }, reach: 1.2 });
  });

  it("follows the state: a carried cup can be put down or poured, but not taken again", () => {
    const { state, events } = play(start(), ["take:cup", ROOM]);
    expect(events).toEqual([{ kind: "took", object: "cup" }]);
    expect(state.world.carrying).toBe("cup");
    expect(state.world.objects.cup!.place).toBe("carried");
    expect(ids(state)).toEqual(["pull", "pour", "put:cup"]);
  });

  it("offers what is done from one side only to whoever stands there", () => {
    const [x, z] = [offers(level, start())[0]!.place!.x, offers(level, start())[0]!.place!.z];
    const sided = { ...level, interactions: level.interactions!.map((i) => (i.id === "pull" ? { ...i, from: { x: [x, x + 3], z: [z - 3, z + 3] } } : i)) } as typeof level;
    const has = (dx: number) => offersNear(sided, start(), { location: "room", x: x + dx, z }).length > 0 && inReachAt(sided, start(), { location: "room", x: x + dx, z }).some((o) => o.id === "pull");
    expect([has(0.4), has(-0.4)]).toEqual([true, false]);
  });

  it("doesn't offer to put down what she keeps for now", () => {
    const kept = { ...level, objects: level.objects!.map((o) => (o.id === "cup" ? { ...o, keeps: (ctx: LevelContext) => !ctx.world.facts.poured } : o)) };
    const { state } = play(start(), ["take:cup", ROOM]);
    const put = (s: LevelState) => offers(kept, s).some((o) => o.kind === "put");
    expect(put(state)).toBe(false);
    expect(offerAt(kept, state, { location: "porch", x: 9, z: 0 })?.id).not.toBe("put:cup");
    expect(put({ ...state, world: { ...state.world, facts: { ...state.world.facts, poured: true } } })).toBe(true);
  });

  it("puts a carried object down where Elli stands, to be picked up again", () => {
    const { state } = play(start(), ["take:cup", ROOM], ["put:cup", { location: "porch", x: 9, z: 0 }]);
    expect(state.world.carrying).toBeNull();
    expect(state.world.objects.cup!.place).toEqual({ location: "porch", x: 9, z: 0 });
    expect(ids(state)).toEqual(["pull", "take:cup"]);
  });

  it("offers nothing once the level has ended", () => {
    const { state } = play(start(), ["pull", ROOM], ["pull", ROOM], ["pull", ROOM], ["take:cup", ROOM], ["pour", PORCH]);
    expect(state.world.ending).toBe("poured");
    expect(offers(level, state)).toEqual([]);
  });
});

describe("what Interact acts on", () => {
  it("is what is in reach now, not a prompt shown before an interaction moved its target", () => {
    const module = testRoom({
      interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => ({ objects: { lever: { place: { location: "porch", x: 8, z: 0 } } } }) }],
    });
    const by: Place = { location: "room", x: 3, z: 2.5 };
    const s = start(module);
    expect(offerAt(module, s, by)?.id).toBe("pull");
    const moved = interact(module, s, "pull", by).state;
    // Still offered, but on the porch now, out of reach of where Elli stands.
    expect(offers(module, moved).map((o) => o.id)).toContain("pull");
    expect(offerAt(module, moved, by)).toBeNull();
    expect(offerAt(module, moved, { location: "porch", x: 8, z: 0.5 })?.id).toBe("pull");
  });
});

describe("a mechanic of the level's own", () => {
  it("counts in a fact, then changes the world, marks the work solved and saves", () => {
    const first = play(start(), ["pull", ROOM]);
    expect(first.events).toEqual([{ kind: "said", text: "creak" }]);
    expect(first.state.world.facts.pulls).toBe(1);
    const third = play(first.state, ["pull", ROOM], ["pull", ROOM]);
    expect(third.state.world.objects.lever!.state).toBe("down");
    expect(third.state.world.solved).toEqual(["lever"]);
    expect(third.events).toEqual([
      { kind: "solved", id: "lever" },
      { kind: "saved", checkpoint: "porch-step" },
    ]);
    expect(third.state.checkpoint).toBe("porch-step");
    expect(third.state.saved).toBe(third.state.world);
  });

  it("ignores a repeat press on the spent mechanism: nothing changes and its prompt is gone", () => {
    const solved = play(start(), ["pull", ROOM], ["pull", ROOM], ["pull", ROOM]).state;
    expect(ids(solved)).not.toContain("pull");
    const again = interact(level, solved, "pull", ROOM);
    expect(again.state).toBe(solved);
    expect(again.events).toEqual([{ kind: "ignored", reason: "not-offered" }]);
    expect(interact(level, solved, "nothing-here", ROOM).events).toEqual([{ kind: "ignored", reason: "not-offered" }]);
  });
});

describe("failing and restoring", () => {
  it("stages a moment first where a failure asks for it, and changes nothing until the moment ends", () => {
    const state = start();
    const at = { location: level.locations[0]!.id, x: 0, z: 0 };
    const step = failStaged(state, "puddle", true, "a-moment", at, "capture");
    expect(step.state).toBe(state);
    expect(step.events).toEqual([{ kind: "staged", staged: { moment: "a-moment", by: "puddle", at, outcome: { fail: true, as: "capture" } } }]);
    const over = commitStaged(level, state, (step.events[0] as { staged: Staged }).staged);
    expect(over.events.map((e) => e.kind)).toEqual(["failed", "restored"]);
    expect(over.events[0]).toMatchObject({ by: "puddle", text: true, as: "capture" });
    expect(over.state.world).toEqual(state.saved);
  });

  it("restores the last checkpoint's world after a failed interaction, and keeps the attempt", () => {
    const holding = play(start(), ["take:cup", ROOM]).state;
    const { state, events } = interact(level, holding, "pour", PORCH);
    expect(events).toEqual([
      { kind: "failed", by: "pour", text: "too-soon", as: "slip", repeat: false, encounter: null },
      { kind: "restored", checkpoint: "door" },
    ]);
    // The cup goes back where it was at the checkpoint; the attempt is kept.
    expect(state.world).toBe(holding.saved);
    expect(state.world.carrying).toBeNull();
    expect(state.kept).toEqual({ attempts: { pour: 1 }, restored: 1, tries: {}, passages: [] });
  });

  it("shows a failure in the world it failed in, not the checkpoint's it brings back, and any other step in its own", () => {
    const taken = interact(level, start(), "take:cup", ROOM);
    expect(worldShown(start().world, taken)).toBe(taken.state.world);
    // Pouring too soon fails with the cup in hand: it stays there until Elli is put back.
    const failed = interact(level, taken.state, "pour", PORCH);
    expect(failed.state.world.carrying).toBeNull();
    expect(worldShown(taken.state.world, failed)).toBe(taken.state.world);
  });

  it("keeps solved work and carried things saved at a checkpoint through a failure", () => {
    let s = play(start(), ["take:cup", ROOM], ["pull", ROOM], ["pull", ROOM], ["pull", ROOM]).state;
    expect(s.checkpoint).toBe("porch-step");
    s = failAttempt(s, "puddle", "splash").state;
    s = failAttempt(s, "puddle", "splash").state;
    expect(s.world.solved).toEqual(["lever"]);
    expect(s.world.carrying).toBe("cup");
    expect(s.kept).toEqual({ attempts: { puddle: 2 }, restored: 2, tries: {}, passages: [] });
  });

  it("finds the active hazard under Elli's feet", () => {
    const s = start();
    expect(hazardAt(level, s, { x: 6.5, y: 0, z: 0 })?.id).toBe("puddle");
    expect(hazardAt(level, s, { x: 8, y: 0, z: 0 })).toBeNull();
    const solved = play(s, ["pull", ROOM], ["pull", ROOM], ["pull", ROOM]).state;
    expect(hazardAt(level, solved, { x: 6.5, y: 0, z: 0 })).toBeNull();
  });

  it("catches only below a hazard's height when it names one", () => {
    const ditch = testRoom({ hazards: [{ id: "ditch", area: { x: [6, 7], z: [-1, 1] }, below: -0.3, fail: "splash" }] });
    const s = start(ditch);
    expect(hazardAt(ditch, s, { x: 6.5, y: 0.4, z: 0 })).toBeNull();
    expect(hazardAt(ditch, s, { x: 6.5, y: -1, z: 0 })?.id).toBe("ditch");
  });

  it("fails before it saves, so a checkpoint over a hazard never saves the step that failed", () => {
    const overlap = testRoom({ checkpoints: [level.checkpoints[0]!, { id: "porch-step", location: "porch", at: { x: 5, z: 0 }, reach: { x: [4.5, 7], z: [-1, 1] } }] });
    const s = start(overlap);
    expect(footing(overlap, s, { location: "porch", x: 6.5, z: 0 }, new Set())).toEqual({ kind: "fail", by: "puddle", text: "splash", as: "slip" });
    expect(footing(overlap, s, { location: "porch", x: 5, z: 0 }, new Set())).toEqual({ kind: "safe", entered: ["porch-step"], inside: new Set(["porch-step"]) });
    expect(footing(overlap, s, { location: "porch", x: 5.2, z: 0 }, new Set(["porch-step"]))).toMatchObject({ kind: "safe", entered: [] });
  });

  it("fails the attempt when Elli falls out of the level, below its lowest shape", () => {
    const floored = testRoom({ shapes: [{ id: "floor", at: [5, -1, 0], size: [10, 2, 10] }] });
    const s = start(floored);
    // The floor's underside is at -2, so she has fallen out 2 m below it.
    expect(footing(floored, s, { location: "porch", x: 9, z: 0, y: -3.5 }, new Set())).toMatchObject({ kind: "safe" });
    expect(footing(floored, s, { location: "porch", x: 9, z: 0, y: -4.5 }, new Set())).toEqual({ kind: "fail", by: FELL, text: FELL, as: "slip" });
    const fell = failAttempt(s, FELL, FELL);
    expect(fell.state.kept.attempts).toEqual({ [FELL]: 1 });
    expect(restoreSave(floored, JSON.parse(JSON.stringify(snapshot(fell.state)))).ok).toBe(true);
  });

  it("counts a tilted shape's lowest corner as its bottom", () => {
    // A 10 m ramp tilted 40°: its low end reaches 3.4 m below its centre, not just half its thickness.
    const ramp = testRoom({ shapes: [{ id: "ramp", at: [5, 0, 0], size: [10, 0.4, 4], slope: { down: "+x", degrees: 40 } }] });
    const a = (40 * Math.PI) / 180;
    expect(fallLimit(ramp)).toBeCloseTo(-(5 * Math.sin(a) + 0.2 * Math.cos(a)) - FALL_DEPTH);
    expect(footing(ramp, start(ramp), { location: "porch", x: 9.5, z: 0, y: -2.9 }, new Set())).toMatchObject({ kind: "safe" });
  });

  it("saves on walking into a checkpoint, once until something changes", () => {
    const s = start();
    const saved = reach(level, s, "porch-step");
    expect(saved.events).toEqual([{ kind: "saved", checkpoint: "porch-step" }]);
    expect(reach(level, saved.state, "porch-step")).toEqual({ state: saved.state, events: [] });
    const holding = play(saved.state, ["take:cup", PORCH]).state;
    expect(reach(level, holding, "porch-step").state.saved.carrying).toBe("cup");
    expect(reach(level, s, "nowhere").events).toEqual([{ kind: "error", message: 'There is no checkpoint "nowhere".' }]);
  });
});

describe("ending", () => {
  it("completes the level, saves the completion and ignores what follows", () => {
    const { state, events } = play(start(), ["pull", ROOM], ["pull", ROOM], ["pull", ROOM], ["take:cup", ROOM], ["pour", PORCH]);
    expect(events).toEqual([{ kind: "ended", ending: "poured" }]);
    expect(state.world.ending).toBe("poured");
    expect(state.world.objects.cup!.place).toBe("gone");
    expect(state.world.carrying).toBeNull();
    expect(state.saved).toBe(state.world);
    expect(interact(level, state, "take:cup", ROOM).events).toEqual([{ kind: "ignored", reason: "ended" }]);
    expect(failAttempt(state, "puddle", "splash").state).toBe(state);
    expect(hazardAt(level, state, { x: 6.5, y: 0, z: 0 })).toBeNull();
  });
});

describe("behaviour that goes wrong", () => {
  it("reports a throwing interaction and changes nothing", () => {
    const module = testRoom({ interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => { throw new Error("jammed"); } }] });
    const s = start(module);
    const step = interact(module, s, "pull", ROOM);
    expect(step.state).toBe(s);
    expect(step.events).toEqual([{ kind: "error", message: "pull failed: Error: jammed" }]);
  });

  it("reports what an outcome names that the level lacks, and applies the rest", () => {
    const module = testRoom({
      interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => ({ objects: { ghost: { state: "x" }, lever: { state: "down" } }, checkpoint: "attic", end: "flight", say: "creak" }) }],
    });
    const step = interact(module, start(module), "pull", ROOM);
    expect(step.state.world.objects.lever!.state).toBe("down");
    expect(step.state.world.ending).toBeNull();
    expect(step.events).toEqual([
      { kind: "error", message: 'There is no object "ghost".' },
      { kind: "said", text: "creak" },
      { kind: "error", message: 'There is no ending "flight".' },
      { kind: "error", message: 'There is no checkpoint "attic".' },
    ]);
  });

  it("refuses a change a save couldn't hold, so the playthrough stays restorable", () => {
    const module = testRoom({
      interactions: [
        {
          id: "pull",
          target: { object: "lever" },
          prompt: "pull",
          act: () => ({ objects: { lever: { yaw: 0 / 0 }, cup: { place: { location: "room", x: Number.NaN, z: 1 } } }, facts: { pulls: Infinity }, checkpoint: "door" }),
        },
      ],
    });
    const s = start(module);
    const step = interact(module, s, "pull", ROOM);
    expect(step.state.world.objects).toEqual(s.world.objects);
    expect(step.state.world.facts).toEqual({ pulls: 0 });
    expect(step.events.filter((e) => e.kind === "error")).toHaveLength(3);
    expect(restoreSave(module, JSON.parse(JSON.stringify(snapshot(step.state)))).ok).toBe(true);
  });

  it("puts down what Elli carries when an outcome hands her something else", () => {
    const module = testRoom({
      interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => ({ objects: { lever: { place: "carried" } } }) }],
    });
    const holding = interact(module, start(module), "take:cup", ROOM).state;
    const { state } = interact(module, holding, "pull", ROOM);
    expect(state.world.carrying).toBe("lever");
    expect(state.world.objects.cup!.place).toEqual(ROOM);
    // The place kept is the lever's, the thing now in her hands.
    expect(state.world.pickedUp).toEqual({ place: { location: "room", x: 3, z: 3 }, state: "up", yaw: 0 });
  });
});

describe("letting go of what she carries", () => {
  const CUP = { location: "room", x: 1, z: 1 };
  const SHELF: Place = { location: "room", x: 3.2, z: 1, y: 0.6 };
  /** Takes the cup from where the level has it, standing by it. */
  const holding = (module: LevelModule = level) => interact(module, start(module), "take:cup", { location: "room", x: 1.2, z: 1.4 }).state;

  it("keeps where she picked the thing up, with its state and its turn there, for as long as she carries it", () => {
    expect("pickedUp" in start().world).toBe(false);
    const held = holding();
    expect(held.world.pickedUp).toEqual({ place: CUP, state: "rest", yaw: 0 });
    // Put down, nothing is kept: the world is as one that never held it.
    const down = interact(level, held, "put:cup", ROOM, SHELF).state;
    expect("pickedUp" in down.world).toBe(false);
    // Taken again elsewhere, it is the place of the last pick-up.
    const again = interact(level, down, "take:cup", ROOM).state;
    expect(again.world.pickedUp).toEqual({ place: SHELF, state: "rest", yaw: 0 });
    // Given away or spent, nothing is kept either.
    const pulled = play(held, ["pull", ROOM], ["pull", ROOM], ["pull", ROOM]).state;
    expect(pulled.world.pickedUp).toEqual({ place: CUP, state: "rest", yaw: 0 });
    expect("pickedUp" in interact(level, pulled, "pour", PORCH).state.world).toBe(false);
  });

  it("puts it back where she last picked it up, as it was there, and leaves her hands empty", () => {
    const down = interact(level, holding(), "put:cup", ROOM, SHELF).state;
    const again = interact(level, down, "take:cup", ROOM).state;
    const step = letGo(level, again);
    expect(step.events).toEqual([{ kind: "slipped", object: "cup" }]);
    expect(step.state.world).toEqual(down.world);
    expect(Object.isFrozen(step.state.world.objects.cup)).toBe(true);
    // She can fetch it again from there.
    expect(offerAt(level, step.state, { location: "room", x: 2.6, z: 1.4 })?.id).toBe("take:cup");
    // Nothing is counted against her, and the checkpoint's world is untouched.
    expect(step.state.kept).toBe(again.kept);
    expect(step.state.saved).toBe(again.saved);
  });

  it("brings back the state and the turn it had where it rested, whatever became of it in her hands", () => {
    const module = testRoom({
      interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => ({ objects: { cup: { state: "full", yaw: 90 } } }) }],
    });
    const filled = interact(module, holding(module), "pull", ROOM).state;
    expect(filled.world.objects.cup).toEqual({ place: "carried", state: "full", yaw: 90 });
    // A change to the thing in her hands doesn't move the place it came from.
    expect(filled.world.pickedUp).toEqual({ place: CUP, state: "rest", yaw: 0 });
    expect(letGo(module, filled).state.world.objects.cup).toEqual({ place: CUP, state: "rest", yaw: 0 });
  });

  it("changes nothing with empty hands, or once the level has ended", () => {
    const s = start();
    expect(letGo(level, s)).toEqual({ state: s, events: [] });
    const ended = { ...holding(), world: { ...holding().world, ending: "poured" } };
    expect(letGo(level, ended)).toEqual({ state: ended, events: [] });
  });

  it("is held by a checkpoint taken afterwards, and by one taken while she carried it", () => {
    const down = interact(level, holding(), "put:cup", ROOM, SHELF).state;
    const carrying = reach(level, interact(level, down, "take:cup", ROOM).state, "porch-step").state;
    // Saved in her hands, with where it came from: a save and a failure bring both back.
    const resumed = restoreSave(level, JSON.parse(JSON.stringify(snapshot(carrying))));
    if (!resumed.ok) throw new Error(resumed.message);
    expect(resumed.state.world).toEqual(carrying.world);
    expect(letGo(level, resumed.state).state.world.objects.cup!.place).toEqual(SHELF);
    expect(letGo(level, failAttempt(carrying, "puddle", "splash").state).state.world.objects.cup!.place).toEqual(SHELF);
    // Let go, then a checkpoint: the save has the cup on the shelf and her hands empty.
    const after = reach(level, letGo(level, reach(level, carrying, "door").state).state, "porch-step").state;
    const save = JSON.parse(JSON.stringify(snapshot(after)));
    expect(save.world).toMatchObject({ carrying: null, objects: { cup: { place: SHELF, state: "rest", yaw: 0 } } });
    expect("pickedUp" in save.world).toBe(false);
    const back = restoreSave(level, save);
    expect(back.ok && back.state.world.objects.cup!.place).toEqual(SHELF);
    expect(back.ok && failAttempt(back.state, "puddle", "splash").state.world.carrying).toBeNull();
  });

  it("goes where the playthrough first had it when the world doesn't say where it came from", () => {
    // A save made before the place was kept: the cup in her hands, and nothing more.
    const old = JSON.parse(JSON.stringify(snapshot(reach(level, holding(), "porch-step").state)));
    delete old.world.pickedUp;
    const restored = restoreSave(level, old);
    if (!restored.ok) throw new Error(restored.message);
    expect(restored.state.world.carrying).toBe("cup");
    expect(letGo(level, restored.state).state.world.objects.cup).toEqual({ place: CUP, state: "rest", yaw: 0 });
    // Where the playthrough first had it follows its variations, as `begin` set them up.
    const seasonal = testRoom({ begin: (ctx) => (ctx.variation.season === "winter" ? { objects: { cup: { place: { location: "room", x: 2.5, z: 3 }, state: "iced" } } } : {}) });
    const winter = startLevel(seasonal, { season: "winter" });
    if (!winter.ok) throw new Error(winter.message);
    const handed = { ...winter.state, world: { ...winter.state.world, carrying: "cup", objects: { ...winter.state.world.objects, cup: { place: "carried" as const, state: "iced", yaw: 0 } } } };
    expect(letGo(seasonal, handed).state.world.objects.cup).toEqual({ place: { location: "room", x: 2.5, z: 3 }, state: "iced", yaw: 0 });
    // And so does a thing an interaction handed her from nowhere.
    const given = testRoom({
      begin: () => ({ objects: { cup: { place: "gone" } } }),
      interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => ({ objects: { cup: { place: "carried" } } }) }],
    });
    const got = interact(given, start(given), "pull", ROOM).state;
    expect(got.world.carrying).toBe("cup");
    expect("pickedUp" in got.world).toBe(false);
    // Gone as the playthrough began, it has no first place either: it lies on the last checkpoint, as she carried it.
    expect(letGo(given, got).state.world.objects.cup).toEqual({ place: { location: "room", x: 2, z: 2 }, state: "rest", yaw: 0 });
  });

  it("doesn't put it back where it could no longer be fetched: under a hatch since shut, on a hazard that now holds, or unseen", () => {
    // A hatch that shuts over the shelf, a puddle that spreads once the lever is down, and a cup that hides when it is spent.
    const module = testRoom({
      objects: [
        { id: "cup", name: "cup", asset: "library:item_iron_pot", carry: true, location: "room", at: { x: 1, z: 1 }, hiddenIn: ["spent"] },
        { id: "lever", name: "lever", boxes: [{ at: [0, 0.5, 0], size: [0.1, 1, 0.1] }], location: "room", at: { x: 3, z: 3 }, state: "up" },
        { id: "hatch", name: "lever", boxes: [{ at: [0, 0.4, 0], size: [0.8, 0.8, 0.8] }], location: "room", at: { x: 3.2, z: 1, y: 0.4 }, state: "open", solidIn: ["shut"] },
      ],
      interactions: [{ id: "pull", target: { object: "lever" }, prompt: "pull", act: () => ({ objects: { hatch: { state: "shut" } }, solve: "lever" }) }],
      hazards: [{ id: "puddle", area: { x: [2.2, 2.8], z: [0.5, 1.5] }, fail: "splash", active: (ctx) => ctx.solved("lever") }],
    });
    const from = (place: Place) => interact(module, interact(module, holding(module), "put:cup", ROOM, place).state, "take:cup", ROOM).state;
    const wet: Place = { location: "room", x: 2.5, z: 1 };
    // While the hatch is open and the floor dry, each is a place like any other.
    expect(letGo(module, from(SHELF)).state.world.objects.cup!.place).toEqual(SHELF);
    expect(letGo(module, from(wet)).state.world.objects.cup!.place).toEqual(wet);
    // The lever pulled with the cup in hand: neither place holds it now, so it goes where the level first had it.
    for (const place of [SHELF, wet]) {
      const pulled = interact(module, from(place), "pull", ROOM).state;
      expect(pulled.world.pickedUp?.place).toEqual(place);
      expect(letGo(module, pulled).state.world.objects.cup).toEqual({ place: CUP, state: "rest", yaw: 0 });
    }
    // A state it isn't seen in is no state to put it back in.
    const taken = from(SHELF);
    const unseen = { ...taken, world: { ...taken.world, pickedUp: { ...taken.world.pickedUp!, state: "spent" } } };
    expect(letGo(module, unseen).state.world.objects.cup).toEqual({ place: CUP, state: "rest", yaw: 0 });
    // The level's own shapes don't move: a thing taken from a hook set into a post goes back onto it.
    const post = testRoom({ shapes: [{ id: "post", at: [3.2, 0.5, 1], size: [0.4, 1, 0.4] }] });
    const hooked = interact(post, interact(post, holding(post), "put:cup", ROOM, SHELF).state, "take:cup", ROOM).state;
    expect(letGo(post, hooked).state.world.objects.cup!.place).toEqual(SHELF);
  });

  it("offers her nothing to pick up while she swims, since she would let go of it at once", () => {
    const s = start();
    const by = { location: "room", x: 1.2, z: 1.4 };
    expect(offerAt(level, s, by)?.id).toBe("take:cup");
    expect(offerAt(level, s, by, { swimming: true })).toBeNull();
    // What the level offers there is still hers, as the rope she frees under water at the ferry landing.
    expect(offerAt(level, s, { location: "room", x: 2.6, z: 2.6 }, { swimming: true })?.id).toBe("pull");
  });

  it("refuses a save whose place of the last pick-up isn't one, or stands with empty hands", () => {
    const save = () => JSON.parse(JSON.stringify(snapshot(reach(level, holding(), "porch-step").state)));
    const broken = save();
    broken.world.pickedUp = { place: "carried", state: "rest", yaw: 0 };
    expect(restoreSave(level, broken)).toMatchObject({ ok: false, reason: "malformed" });
    const elsewhere = save();
    elsewhere.world.pickedUp.place.location = "cellar";
    expect(restoreSave(level, elsewhere)).toMatchObject({ ok: false, reason: "unknown-reference" });
    const empty = save();
    Object.assign(empty.world, { carrying: null, objects: { ...empty.world.objects, cup: { place: { location: "room", x: 1, z: 1 }, state: "rest", yaw: 0 } } });
    expect(restoreSave(level, empty)).toMatchObject({ ok: false, reason: "unknown-reference" });
  });
});

describe("plain JSON", () => {
  it("refuses what contains itself, and accepts what is only repeated", () => {
    const loop: Record<string, unknown> = { a: 1 };
    loop.self = loop;
    expect(isJson(loop)).toBe(false);
    expect(isJson([loop])).toBe(false);
    const shared = { n: 1 };
    expect(isJson({ a: shared, b: [shared] })).toBe(true);
  });
});

describe("saving and restoring", () => {
  /** A save as it comes back from storage. */
  const stored = (s: LevelState) => JSON.parse(JSON.stringify(snapshot(s))) as unknown;

  it("saves the last checkpoint's world, not the world since", () => {
    const holding = play(start(), ["take:cup", ROOM]).state;
    expect(snapshot(holding).world.carrying).toBeNull();
    expect(snapshot(holding)).toMatchObject({ format: 1, level: "test-room", revision: 2, checkpoint: "door", variation: { season: "summer" } });
  });

  it("restores solved work, what Elli carried and the evidence of play, through plain JSON", () => {
    let s = play(start(), ["take:cup", ROOM], ["pull", ROOM], ["pull", ROOM], ["pull", ROOM]).state;
    s = failAttempt(s, "puddle", "splash").state;
    const restored = restoreSave(level, stored(s));
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.state).toEqual(s);
    expect(restored.state.world).toBe(restored.state.saved);
    // The restored playthrough goes on from there.
    expect(play(restored.state, ["pour", PORCH]).state.world.ending).toBe("poured");
  });

  it("refuses a save for another level, another format or a broken one, with the reason", () => {
    const save = stored(start()) as Record<string, unknown>;
    expect(restoreSave(level, "not a save")).toMatchObject({ ok: false, reason: "malformed" });
    expect(restoreSave(level, { ...save, format: 0 })).toMatchObject({ ok: false, reason: "unsupported-format", message: "The save is in level format 0; this runtime reads format 1." });
    expect(restoreSave(level, { ...save, level: "other" })).toMatchObject({ ok: false, reason: "other-level" });
    expect(restoreSave(level, { ...save, world: { ...(save.world as object), solved: "lever" } })).toMatchObject({ ok: false, reason: "malformed" });
    expect(restoreSave(level, { ...save, kept: { attempts: { pour: -1 }, restored: 0 } })).toMatchObject({ ok: false, reason: "malformed" });
  });

  it("refuses an earlier revision's save unless the module restores it, and upgrades it if asked", () => {
    const older = { ...(stored(start()) as Record<string, unknown>), revision: 1 };
    expect(restoreSave(level, older)).toEqual({
      ok: false,
      reason: "unsupported-revision",
      message: 'The save is from revision 1 of "test-room"; revision 2 restores only its own saves.',
    });
    expect(restoreSave(level, { ...older, revision: 3 })).toMatchObject({ ok: false, reason: "unsupported-revision" });
    const upgrading = testRoom({ restores: [{ from: 1, upgrade: (w) => ({ ...w, facts: { ...w.facts, pulls: 2 } }) }] });
    const upgraded = restoreSave(upgrading, older);
    expect(upgraded.ok && upgraded.state).toMatchObject({ revision: 2, world: { facts: { pulls: 2 } } });
    const failing = testRoom({ restores: [{ from: 1, upgrade: () => { throw new Error("no"); } }] });
    expect(restoreSave(failing, older)).toMatchObject({ ok: false, reason: "unsupported-revision", message: expect.stringContaining("failed") });
    const breaking = testRoom({ restores: [{ from: 1, upgrade: () => ({}) as never }] });
    expect(restoreSave(breaking, older)).toMatchObject({ ok: false, reason: "unsupported-revision", message: expect.stringContaining("broken world") });
  });

  it("refuses a save that names what this revision lacks", () => {
    const save = stored(start()) as { world: { objects: Record<string, unknown>; carrying: unknown }; checkpoint: string; variation: object };
    const without = testRoom({ objects: level.objects!.filter((o) => o.id !== "cup") });
    expect(restoreSave(without, save)).toMatchObject({ ok: false, reason: "unknown-reference", message: expect.stringContaining('the object "cup"') });
    expect(restoreSave(level, { ...save, checkpoint: "attic" })).toMatchObject({ ok: false, reason: "unknown-reference" });
    expect(restoreSave(level, { ...save, world: { ...save.world, carrying: "cup" } })).toMatchObject({ ok: false, reason: "unknown-reference" });
  });

  it("keeps the playthrough's variation, and refuses a save without a supported one", () => {
    const winter = startLevel(level, { season: "winter" });
    if (!winter.ok) throw new Error(winter.message);
    const back = restoreSave(level, stored(winter.state));
    expect(back.ok && back.state.variation).toEqual({ season: "winter" });
    const save = stored(winter.state) as Record<string, unknown>;
    expect(restoreSave(level, { ...save, variation: {} })).toMatchObject({ ok: false, reason: "bad-variation" });
    expect(restoreSave(level, { ...save, variation: { season: "spring" } })).toMatchObject({ ok: false, reason: "bad-variation" });
  });
});
