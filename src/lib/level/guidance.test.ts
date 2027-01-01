// Guidance's rules, played with an injected clock: the trial's timings for a still player, freezing
// while play is held, a solved step retiring a guide in motion and the next starting afresh, the
// last step leaving nothing queued, a discovery postponing once per stage, an explorer's many small
// discoveries never holding back the last cue, a returning player keeping the stage with a grace and
// a permitted guide, a resume starting afresh, a side path revealing a guide, a cue that waits until
// it can be seen, and a guide's way through doors and closed rooms. An invented meadow.
import { describe, expect, it } from "vitest";
import { defineLevel, type GuideDef, type LevelModule, type LevelState, type Place, type Spot } from "./index";
import { BODY, elliParts } from "./bodies";
import type { GuidanceStepDef, ObjectDef } from "./contract";
import { cameraSees, discoveriesAt, dueAt, GUIDANCE_TRIAL, GUIDE, guideFor, guideGoes, guideSpeed, guideWay, hasLanded, inFrame, routeFor, runAt, startRun, stepFor, stepRun, swept, targetOpen, timingOf, type GuideRun } from "./guidance";
import { bankOf, round, steers, sweepOf, TURNING, turnsOf } from "../turning";
import { playGuided } from "./guidanceTesting";
import { interact, startLevel } from "./state";

const meadow = defineLevel({
  format: 1,
  id: "test-meadow",
  revision: 1,
  title: "title",
  languages: ["en"],
  strings: { en: { title: "Meadow", meadow: "Meadow", shed: "Shed", store: "Store", gate: "gate", bell: "bell", open: "Open", ring: "Ring", fell: "Fell", done: "Done", door: "door" } },
  locations: [
    { id: "meadow", name: "meadow", kind: "exterior", view: "iso", area: { x: [-20, 20], z: [-20, 20] } },
    { id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [5, 9], z: [3, 7] }, doors: ["shed-door"] },
    { id: "store", name: "store", kind: "interior", view: "iso", area: { x: [5, 9], z: [10, 14] }, doors: ["store-door"] },
  ],
  shapes: [
    { id: "ground", at: [0, -0.25, 0], size: [40, 0.5, 40] },
    { id: "stones", at: [-2, 0.05, 0.6], size: [0.3, 0.1, 0.3] },
    { id: "screen", at: [-12, 1, 0], size: [0.4, 2, 6] },
    { id: "shed-wall-north", at: [5, 1, 3.7], size: [0.15, 2, 1.4] },
    { id: "shed-wall-south", at: [5, 1, 6.3], size: [0.15, 2, 1.4] },
    { id: "store-wall-north", at: [5, 1, 10.7], size: [0.15, 2, 1.4] },
    { id: "store-wall-south", at: [5, 1, 13.3], size: [0.15, 2, 1.4] },
  ],
  objects: [
    { id: "gate", name: "gate", location: "meadow", at: { x: 5, z: 0 }, boxes: [{ at: [0, 0.6, 0], size: [0.15, 1.2, 2] }] },
    { id: "bell", name: "bell", location: "meadow", at: { x: -6, z: 6 }, boxes: [{ at: [0, 1, 0], size: [0.3, 0.3, 0.3] }] },
    { id: "shed-door", name: "door", location: "shed", at: { x: 5, z: 5 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 1, 0], size: [0.15, 2, 1.2] }] },
    { id: "store-door", name: "door", location: "store", at: { x: 5, z: 12 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 1, 0], size: [0.15, 2, 1.2] }] },
  ],
  interactions: [
    { id: "open-gate", target: { object: "gate" }, prompt: "open", offered: (ctx) => !ctx.solved("find-gate"), act: () => ({ solve: "find-gate", checkpoint: "by-gate" }) },
    { id: "ring-bell", target: { object: "bell" }, prompt: "ring", consequential: true, act: () => ({ solve: "ring-bell", end: "done" }) },
    { id: "open-shed", target: { object: "shed-door" }, prompt: "open", offered: (ctx) => ctx.world.objects["shed-door"]?.state === "shut", act: () => ({ objects: { "shed-door": { state: "open" } } }) },
  ],
  hazards: [{ id: "pit", area: { x: [-1, 1], z: [8, 9] }, fail: "fell" }],
  encounters: [
    { id: "find-gate", area: { x: [3, 7], z: [-2, 2] } },
    { id: "ring-bell", area: { x: [-8, -4], z: [4, 8] } },
  ],
  checkpoints: [
    { id: "start", location: "meadow", at: { x: -6, z: 0 } },
    { id: "by-gate", location: "meadow", at: { x: 4, z: 0 } },
  ],
  start: "start",
  endings: [{ id: "done", text: "done" }],
  facts: { "heard-bell": false },
  guidance: {
    guides: [
      { id: "hare", asset: "library:animal_fox", path: [{ x: -4, z: 0 }, { x: 0, z: 0 }, { x: 4, z: 0 }], stops: [1], leave: [{ x: 6, z: 3 }, { x: 10, z: 9 }], speed: 3 },
      { id: "bird", asset: "library:animal_tit", flies: true, path: [{ x: -4, z: -1, y: 2 }, { x: 4, z: -1, y: 1.5 }], leave: [{ x: 12, z: -12, y: 4 }], speed: 4 },
      { id: "hare-burrow", asset: "library:animal_fox", path: [{ x: -14, z: 14 }, { x: -4, z: 4 }, { x: 4, z: 0 }], leave: [{ x: 10, z: -9 }], speed: 3 },
      { id: "bell-hare", asset: "library:animal_fox", path: [{ x: 2, z: 2 }, { x: -5, z: 6 }], leave: [{ x: -10, z: 12 }], speed: 3 },
    ],
    steps: [
      {
        id: "to-gate",
        objective: "find-gate",
        target: { object: "gate" },
        clue: ["stones"],
        stir: { location: "meadow", at: { x: 4.5, z: -1.5 } },
        guides: ["hare", "bird"],
        discoveries: [
          { id: "stump", area: { x: [-8, -7], z: [-8, -7] } },
          { id: "well", area: { x: [-6, -5], z: [-8, -7] } },
          { id: "burrow", area: { x: [-16, -13], z: [13, 16] }, reveals: "hare-burrow" },
          ...Array.from({ length: 12 }, (_, i) => ({ id: `nook-${i}`, area: { x: [-19, -18] as const, z: [-19 + 3 * i, -18 + 3 * i] as const } })),
        ],
      },
      { id: "bell-heard", objective: "ring-bell", when: (ctx) => ctx.world.facts["heard-bell"] === true, target: { object: "bell" }, clue: ["stones"], stir: { location: "meadow", at: { x: -6, z: 5 } }, guides: ["bell-hare"] },
      { id: "to-bell", objective: "ring-bell", target: { object: "bell" }, clue: ["stones"], stir: { location: "meadow", at: { x: -5, z: 4 } }, guides: ["bell-hare"] },
    ],
  },
});

describe("guidance for a still player", () => {
  it("starts with the clue alone, stirs at 15 s, sends a guide at 30 and repeats once at 60 with the next permitted guide, then stops", () => {
    const h = playGuided(meadow);
    h.begin();
    expect(h.guidance.state).toMatchObject({ step: "to-gate", shown: 0, cue: null });
    expect(dueAt(h.guidance.state, GUIDANCE_TRIAL)).toBe(15);
    h.play(14.75);
    expect(h.starts()).toEqual([]);
    h.play(300);
    expect(h.starts()).toEqual([
      { kind: "stir", stage: 1, guide: null, clock: 15 },
      { kind: "guide", stage: 2, guide: "hare", clock: 30 },
      { kind: "guide", stage: 3, guide: "bird", clock: 60 },
    ]);
    // Nothing more is due once the repeat has started, and no cue is left running.
    expect(dueAt(h.guidance.state, GUIDANCE_TRIAL)).toBeNull();
    expect(h.guidance.state.cue).toBeNull();
    expect(h.events("finished")).toHaveLength(3);
  });

  it("freezes while the menu, a hidden page or a failure's showing holds play", () => {
    const h = playGuided(meadow);
    h.begin();
    h.play(10);
    for (const why of ["menu", "hidden", "presentation"] as const) {
      h.life.emit({ kind: "hold", why });
      h.play(100);
      h.life.emit({ kind: "release", why });
    }
    expect(h.guidance.state.clock).toBe(10);
    h.play(5);
    expect(h.starts()).toEqual([{ kind: "stir", stage: 1, guide: null, clock: 15 }]);
  });

  it("holds a guide in place while play is held mid-cue, and lets it go on after", () => {
    const h = playGuided(meadow);
    h.begin();
    h.play(31);
    const before = h.guidance.state.cue!.run!;
    h.life.emit({ kind: "hold", why: "hidden" });
    h.play(20);
    expect(h.guidance.state.cue!.run).toEqual(before);
    h.life.emit({ kind: "release", why: "hidden" });
    h.play(0.5);
    expect(h.guidance.state.cue!.run).not.toEqual(before);
  });

  it("uses the level's own timings where it tunes them, one cue at a time", () => {
    const tuned = { ...meadow, guidance: { ...meadow.guidance!, timing: { stir: 5, guide: 10, repeat: 40 } } };
    expect(timingOf(tuned)).toEqual({ ...GUIDANCE_TRIAL, stir: 5, guide: 10, repeat: 40 });
    const h = playGuided(tuned);
    h.begin();
    h.play(60);
    expect(h.starts().map((s) => s.clock)).toEqual([5, 10, 40]);
  });
});

describe("solving and the next step", () => {
  it("retires a guide in motion when its step is solved, and starts the next step afresh with its own target", () => {
    const h = playGuided(meadow);
    h.begin();
    h.play(31);
    expect(h.guidance.state.cue).toMatchObject({ kind: "guide", stage: 2 });
    expect(h.guidance.state.cue!.run!.phase).toBe("run");
    h.act("open-gate");
    expect(h.events("retired").map((e) => [e.cue.stage, e.why])).toEqual([[2, "solved"]]);
    expect(h.guidance.state).toMatchObject({ step: "to-bell", clock: 0, shown: 0, cue: null });
    h.play(14.75);
    expect(h.starts()).toHaveLength(2);
    h.play(0.25);
    expect(h.starts()[2]).toEqual({ kind: "stir", stage: 1, guide: null, clock: 15 });
  });

  it("treats a change of the level's step as progress: the target switches and the clock starts again", () => {
    const h = playGuided(meadow);
    h.begin();
    h.act("open-gate");
    expect(stepFor(meadow, h.state)!.id).toBe("to-bell");
    h.play(20);
    expect(h.starts()).toHaveLength(1);
    // The level learns something, and its step for the same objective changes.
    h.state = { ...h.state, world: { ...h.state.world, facts: { "heard-bell": true } } };
    h.play(0.25);
    expect(h.guidance.state).toMatchObject({ step: "bell-heard", clock: 0.25, shown: 0 });
    expect(h.events("retired")).toEqual([]);
  });

  it("leaves nothing queued once the last step is solved", () => {
    const h = playGuided(meadow);
    h.begin();
    h.act("open-gate");
    h.play(32);
    expect(h.guidance.state.cue).toMatchObject({ kind: "guide", stage: 2, run: { guide: "bell-hare" } });
    h.act("ring-bell");
    expect(h.events("retired").at(-1)).toMatchObject({ why: "solved", cue: { stage: 2 } });
    expect(h.guidance.state).toMatchObject({ step: null, cue: null });
    const logged = h.guidance.log.length;
    h.play(120);
    expect(h.guidance.log.length).toBe(logged);
    expect(h.life.watch.ended).toBe(true);
  });
});

describe("discoveries", () => {
  it("postpone the pending cue once per stage, until a while after the discovery", () => {
    const h = playGuided(meadow);
    h.begin();
    h.play(12);
    h.at(-7.5, -7.5);
    h.play(0.25);
    expect(h.events("postponed").map((e) => e.by)).toEqual([7.25]);
    // Another discovery in the same stage doesn't postpone again.
    h.play(1);
    h.at(-5.5, -7.5);
    h.play(0.25);
    expect(h.events("found").map((e) => e.id)).toEqual(["stump", "well"]);
    expect(h.events("postponed")).toHaveLength(1);
    h.at(-6, 0);
    h.play(100);
    expect(h.starts().map((s) => s.clock)).toEqual([22.25, 37.25, 67.25]);
  });

  it("don't postpone a cue that is still far off, and keep that stage's postponement for later", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(-7.5, -7.5);
    h.play(1);
    expect(h.events("found")).toHaveLength(1);
    expect(h.events("postponed")).toHaveLength(0);
    h.at(-6, 0);
    h.play(10);
    h.at(-5.5, -7.5);
    h.play(0.25);
    expect(h.events("postponed")).toHaveLength(1);
  });

  it("count once each: circling back to the same place never postpones again", () => {
    const h = playGuided(meadow);
    h.begin();
    for (let i = 0; i < 40; i++) {
      h.at(-7.5, -7.5);
      h.play(1);
      h.at(-6, 0);
      h.play(1);
    }
    expect(h.events("found").map((e) => e.id)).toEqual(["stump"]);
    expect(h.starts().map((s) => s.clock)).toEqual([15, 30, 60]);
  });

  it("never hold back the last cue, however many small discoveries an explorer makes", () => {
    const h = playGuided(meadow);
    h.begin();
    const timing = timingOf(meadow);
    // A new nook every three seconds, each a relevant first visit, for longer than the trial lasts.
    for (let i = 0; i < 12; i++) {
      h.at(-18.5, -18.5 + 3 * i);
      h.play(0.25);
      h.at(-6, 0);
      h.play(2.75);
    }
    h.play(100);
    expect(h.events("found")).toHaveLength(12);
    // One postponement per stage at most: three stages, each held at most `postpone` seconds.
    expect(h.events("postponed").length).toBeLessThanOrEqual(3);
    const starts = h.starts();
    expect(starts.map((s) => s.stage)).toEqual([1, 2, 3]);
    expect(starts.at(-1)!.clock).toBeLessThanOrEqual(timing.repeat + 3 * timing.postpone);
  });

  it("can reveal a guide on a side path before any timed cue", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(-14, 14);
    h.play(5);
    expect(h.starts()).toEqual([{ kind: "guide", stage: 0, guide: "hare-burrow", clock: 0.25 }]);
    // It isn't the stage's guide: the timed cues keep their schedule.
    expect(h.guidance.state.shown).toBe(0);
    const d = discoveriesAt(stepFor(meadow, h.state)!, h.state, { location: "meadow", x: -14, z: 14 });
    expect(d.map((x) => x.id)).toEqual(["burrow"]);
  });

  it("can have the guide it reveals come a little later, and once, as the only one of its step", () => {
    const { guides, steps } = meadow.guidance!;
    const [first, ...rest] = steps;
    const one: GuidanceStepDef = { ...first!, guides: [], discoveries: [{ id: "burrow", area: { x: [-16, -13], z: [13, 16] }, reveals: "hare-burrow", after: 4 }] };
    const late = { ...meadow, guidance: { guides, steps: [one, ...rest] } };
    const h = playGuided(late);
    h.begin();
    h.play(2);
    h.at(-14, 14);
    h.play(1);
    h.at(-10, 10);
    h.play(200);
    // Four seconds from when it was found, wherever she has gone since, and no other after it.
    expect(h.starts().filter((x) => x.kind === "guide").map((x) => [x.guide, x.clock])).toEqual([["hare-burrow", 6.25]]);
  });

  it("stirs again where a guide would have come, in a step that has none", () => {
    const { guides, steps } = meadow.guidance!;
    const [first, ...rest] = steps;
    const alone: GuidanceStepDef = { ...first!, guides: [], discoveries: [] };
    const h = playGuided({ ...meadow, guidance: { guides, steps: [alone, ...rest] } });
    h.begin();
    h.play(200);
    const { stir, guide, repeat } = GUIDANCE_TRIAL;
    expect(h.starts().map((x) => [x.kind, x.stage, Math.round(x.clock)])).toEqual([["stir", 1, stir], ["stir", 2, guide], ["stir", 3, repeat]]);
  });

  it("keeps a revealed guide waiting until its way can be seen, and gives it again after a return cuts it short", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(-14, 14);
    h.see(() => false);
    h.play(2);
    // Found once, but not lost: it waits, even after she walks on.
    expect(h.events("found").map((e) => e.id)).toEqual(["burrow"]);
    expect(h.guidance.state).toMatchObject({ reveal: "hare-burrow", cue: null });
    h.at(-10, 10);
    h.see(undefined);
    h.play(0.25);
    expect(h.starts()).toEqual([{ kind: "guide", stage: 0, guide: "hare-burrow", clock: 2.25 }]);
    expect(h.guidance.state.reveal).toBeNull();
    // A return before it could be seen: it comes again once the grace is over.
    h.play(1);
    h.back();
    expect(h.guidance.state).toMatchObject({ reveal: "hare-burrow", cue: null });
    h.play(5.25);
    expect(h.starts().map((x) => [x.guide, x.clock])).toEqual([
      ["hare-burrow", 2.25],
      ["hare-burrow", 8.25],
    ]);
  });
});

describe("guides that can't be drawn", () => {
  it("give way to the next permitted guide, and with none left, the clue and the stir remain", () => {
    const h = playGuided(meadow);
    h.begin();
    h.miss(["hare"]);
    h.play(100);
    expect(h.starts().map((x) => [x.stage, x.guide])).toEqual([
      [1, null],
      [2, "bird"],
      [3, "bird"],
    ]);
    const none = playGuided(meadow);
    none.begin();
    none.miss(["hare", "bird"]);
    none.play(100);
    expect(none.starts().map((x) => x.stage)).toEqual([1]);
    expect(none.events("skipped").map((e) => [e.stage, e.clock])).toEqual([
      [2, 30],
      [3, 60],
    ]);
    expect(guideFor(meadow.guidance!.steps[0]!, false, 0, (id) => id !== "hare")).toBe("bird");
    expect(guideFor(meadow.guidance!.steps[0]!, false, 0, () => false)).toBeNull();
  });
});

describe("a target that stops offering anything", () => {
  it("retires a cue leading to it, a guide in mid-run included, and starts none while it offers nothing", () => {
    const toShed = { ...meadow, guidance: { ...meadow.guidance!, steps: [{ ...meadow.guidance!.steps[0]!, target: { object: "shed-door" } }] } };
    const h = playGuided(toShed);
    h.begin();
    h.at(4.2, 5);
    h.play(31);
    expect(h.guidance.state.cue).toMatchObject({ kind: "guide", stage: 2 });
    // Opening the door spends its only offer, though the encounter isn't solved.
    h.act("open-shed");
    h.play(0.25);
    expect(h.events("retired").map((e) => e.why)).toEqual(["target"]);
    expect(h.guidance.state.cue).toBeNull();
    h.play(100);
    expect(h.starts().map((x) => x.stage)).toEqual([1, 2]);
  });
});

describe("a returning player", () => {
  it("keeps the stage reached after a failure, with a grace, and the retry swaps in the next permitted guide", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(4, 0);
    h.play(40);
    expect(h.starts().map((s) => s.stage)).toEqual([1, 2]);
    h.fail();
    expect(h.state.kept.tries["find-gate"]).toBe(1);
    expect(h.guidance.state).toMatchObject({ step: "to-gate", shown: 2, clock: 40, notBefore: 45, cue: null });
    h.play(100);
    // The repeat is due at 60, after the grace, and a retry moves the guides on: the hare's turn passes to the bird and back.
    expect(h.starts().at(-1)).toEqual({ kind: "guide", stage: 3, guide: "hare", clock: 60 });
    expect(guideFor(stepFor(meadow, h.state)!, false, 1)).toBe("bird");
  });

  it("doesn't count a cue cut short before it could be seen, and gives it again after the grace", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(4, 0);
    h.play(31);
    expect(h.guidance.state.cue).toMatchObject({ stage: 2 });
    h.fail();
    expect(h.events("retired").at(-1)).toMatchObject({ why: "failed" });
    expect(h.guidance.state).toMatchObject({ shown: 1, clock: 31, notBefore: 36 });
    h.play(5);
    expect(h.starts().at(-1)).toEqual({ kind: "guide", stage: 2, guide: "bird", clock: 36 });
  });

  it("starts a step afresh after a failure when the restored world is on a step it hadn't reached", () => {
    const h = playGuided(meadow);
    h.begin();
    h.play(20);
    h.back();
    expect(h.guidance.state).toMatchObject({ step: "to-gate", shown: 1, clock: 20, notBefore: 25 });
    h.act("open-gate");
    h.play(3);
    h.fail();
    expect(h.guidance.state).toMatchObject({ step: "to-bell", shown: 0, clock: 3, notBefore: 8 });
  });

  it("starts afresh on a resume, which keeps no stage", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(-7.5, -7.5);
    h.play(45);
    h.begin("resumed");
    expect(h.guidance.state).toMatchObject({ step: "to-gate", clock: 0, shown: 0, found: [], cue: null });
  });
});

describe("where a cue can start", () => {
  it("waits until a cue can be seen, passes it over once the next is due, and never passes over the repeat", () => {
    const h = playGuided(meadow);
    h.begin();
    h.at(18, -18);
    h.play(100);
    // Out of sight: the stir and the guide are passed over in turn, and the repeat waits.
    expect(h.starts()).toEqual([]);
    expect(h.events("skipped").map((e) => [e.stage, e.clock])).toEqual([
      [1, 30],
      [2, 60],
    ]);
    expect(h.guidance.state).toMatchObject({ shown: 2, clock: 100 });
    h.at(3, -8);
    h.play(0.25);
    expect(h.starts()).toEqual([{ kind: "guide", stage: 3, guide: "bird", clock: 100.25 }]);
    expect(h.guidance.state.cue!.run!.points[0]).toEqual({ x: -4, z: -1, y: 2 });
  });

  it("starts a guide from the first point of its way the player sees", () => {
    const s = (startLevel(meadow) as { state: LevelState }).state;
    const hare = meadow.guidance!.guides[0]!;
    const route = routeFor(meadow, s, hare, { location: "meadow", x: 0, z: 0 }, new Set(), (p) => p.x > -2);
    expect(route!.points[0]).toEqual({ x: 0, z: 0 });
    expect(route).toMatchObject({ stops: [1], end: 1, leaves: true });
    expect(routeFor(meadow, s, hare, { location: "meadow", x: 0, z: 0 }, new Set(), () => false)).toBeNull();
  });

  it("has one that enters come from the point before it, out of sight", () => {
    const s = (startLevel(meadow) as { state: LevelState }).state;
    const hare = { ...meadow.guidance!.guides[0]!, enters: true as const };
    const from = (sees: (p: { x: number }) => boolean) => routeFor(meadow, s, hare, { location: "meadow", x: 0, z: 0 }, new Set(), sees);
    expect(from((p) => p.x > -2)!.points[0]).toEqual(hare.path[0]);
    expect(from(() => true)!.points[0]).toEqual(hare.path[0]);
    expect(from(() => false)).toBeNull();
  });

  it("sees through a roof faded out over the room Elli is in, never through one that shows", () => {
    const roofed = { ...meadow, shapes: [...meadow.shapes!, { id: "shed-roof", at: [7, 2.6, 5] as const, size: [4.4, 0.2, 4.4] as const, hiddenFrom: ["shed"] }] };
    const s = (startLevel(roofed) as { state: LevelState }).state;
    const camera = { position: { x: 7, y: 12, z: 14 }, target: { x: 7, y: 0, z: 5 }, fov: 40, aspect: 1.6 };
    const spot = { x: 7.5, y: 0.4, z: 5 };
    expect(cameraSees(roofed, s, { location: "shed", x: 6.5, z: 4.5 }, camera)(spot)).toBe(true);
    expect(cameraSees(roofed, s, { location: "meadow", x: 2, z: 5 }, camera)(spot)).toBe(false);
  });

  it("sees past a shut door that went with its wall, never through one that shows", () => {
    // A wall across the camera's side of the meadow's shed, with a door shut in it.
    const wall = { size: [1.6, 2.4, 0.2] as const, hiddenFrom: ["shed"] };
    const front: ObjectDef = { id: "shed-front", name: "door", location: "shed", at: { x: 7, z: 7, y: 1.2 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0, 0], size: [1.4, 2.4, 0.1] }] };
    const walled = {
      ...meadow,
      shapes: [...meadow.shapes!, { id: "shed-left", at: [5.45, 1.2, 7] as const, ...wall }, { id: "shed-right", at: [8.55, 1.2, 7] as const, ...wall }],
      objects: [...meadow.objects!, front],
      locations: meadow.locations.map((l) => (l.id === "shed" ? { ...l, doors: [...l.doors!, "shed-front"] } : l)),
    };
    const s = (startLevel(walled) as { state: LevelState }).state;
    const camera = { position: { x: 7, y: 2.4, z: 14 }, target: { x: 7, y: 0.6, z: 5 }, fov: 40, aspect: 1.6 };
    const spot = { x: 7, y: 0.6, z: 5 };
    expect(cameraSees(walled, s, { location: "shed", x: 6.5, z: 4.5 }, camera)(spot)).toBe(true);
    expect(cameraSees(walled, s, { location: "meadow", x: 2, z: 5 }, camera)(spot)).toBe(false);
  });

  it("sees past a bound of the country, which isn't drawn", () => {
    const bound = { id: "before-the-camera", at: [0, 2, 9] as const, size: [20, 4, 0.2] as const };
    const held = { ...meadow, shapes: [...meadow.shapes!, bound] };
    const s = (startLevel(held) as { state: LevelState }).state;
    const camera = { position: { x: 0, y: 1.5, z: 14 }, target: { x: 0, y: 0.6, z: 0 }, fov: 40, aspect: 1.6 };
    const sees = (m: LevelModule) => cameraSees(m, s, { location: "meadow", x: 0, z: 2 }, camera)({ x: 0, y: 0.6, z: 2 });
    expect(sees(held)).toBe(false);
    expect(sees({ ...held, landscape: { seed: 1, ground: [], bounds: [bound.id] } })).toBe(true);
  });

  it("has a bird fly over a bound that only keeps Elli in, and nothing on the ground go through it", () => {
    const [bound, house] = [{ id: "end-of-the-yard", at: [0, 2, 0] as const, size: [0.2, 4, 20] as const }, { id: "house-wall", at: [0, 2, 0] as const, size: [0.2, 4, 20] as const, of: { building: "house" } }];
    const [a, b] = [{ x: -3, z: 0, y: 1.5 }, { x: 3, z: 0, y: 1.5 }];
    const goes = (shape: typeof bound | typeof house, flies: boolean, bounds = [shape.id]) => {
      const m: LevelModule = { ...meadow, shapes: [...meadow.shapes!, shape], landscape: { seed: 1, ground: [], bounds } };
      const s = (startLevel(m) as { state: LevelState }).state;
      const route = routeFor(m, s, { id: "bird", asset: "library:animal_raven", flies, path: [a, b], leave: [b], speed: 4 }, { location: "meadow", x: -4, z: 1 }, new Set(), () => true);
      return [route !== null, !guideWay(m, s.world, []).blocked({ x: -0.6, y: 1.5, z: 0 }, { x: -0.2, y: 1.5, z: 0 }, flies)];
    };
    expect(goes(bound, true)).toEqual([true, true]);
    expect(goes(bound, false)).toEqual([false, false]);
    // A wall that is there, and one that stands for a building's, hold it as well.
    expect(goes(bound, true, [])).toEqual([false, false]);
    expect(goes(house, true)).toEqual([false, false]);
  });

  it("asks the camera what is in the frame, clear of its edges", () => {
    const camera = { position: { x: 0, y: 10, z: 10 }, target: { x: 0, y: 0, z: 0 }, fov: 40, aspect: 1.6 };
    expect(inFrame(camera, { x: 0, y: 0, z: 0 })).toBe(true);
    expect(inFrame(camera, { x: 4, y: 0, z: 0 })).toBe(true);
    expect(inFrame(camera, { x: 9, y: 0, z: 0 })).toBe(false);
    expect(inFrame(camera, { x: 0, y: 0, z: 30 })).toBe(false);
    expect(inFrame(camera, { x: 0, y: 0, z: -6 })).toBe(true);
    expect(inFrame(camera, { x: 0, y: 0, z: -12 })).toBe(false);
  });

  it("never leads to a target that offers nothing now", () => {
    const h = playGuided(meadow);
    h.begin();
    // The gate is opened behind guidance's back, as by a mechanism, without its step being solved.
    const spent = { ...meadow, interactions: meadow.interactions!.map((i) => (i.id === "open-gate" ? { ...i, offered: () => false } : i)) };
    expect(targetOpen(spent, h.state, stepFor(spent, h.state)!)).toBe(false);
    expect(targetOpen(meadow, h.state, stepFor(meadow, h.state)!)).toBe(true);
  });

  const feet: Place = { location: "meadow", x: 0, z: 5 };
  const into = (to: number): GuideDef => ({ id: "into", asset: "library:animal_fox", path: [{ x: 1, z: to }, { x: 4, z: to }, { x: 7, z: to }], leave: [{ x: 8, z: to + 1 }], speed: 3 });

  it("ends a guide's way at a shut door that can be opened, and never leads to one that can't or into a closed room", () => {
    const s = (startLevel(meadow) as { state: LevelState }).state;
    const shed = routeFor(meadow, s, into(5), feet);
    expect(shed).toMatchObject({ end: 1, leaves: false });
    expect(shed!.points).toEqual([{ x: 1, z: 5 }, { x: 4, z: 5 }]);
    // The store's door offers nothing: no guide goes there.
    expect(routeFor(meadow, s, into(12), { ...feet, z: 12 })).toBeNull();
    // A shed that can't be entered.
    expect(routeFor(meadow, s, into(5), feet, new Set(["shed"]))).toBeNull();
    // Opened, the way runs through.
    const open = interact(meadow, s, "open-shed", feet).state;
    expect(routeFor(meadow, open, into(5), feet)).toMatchObject({ end: 2, leaves: true });
  });

  it("doesn't start where a wall hides the way, or out of sight", () => {
    const s = (startLevel(meadow) as { state: LevelState }).state;
    const behind: GuideDef = { id: "behind", asset: "library:animal_fox", path: [{ x: -14, z: 0 }, { x: -16, z: 0 }], leave: [{ x: -18, z: 0 }], speed: 3 };
    expect(routeFor(meadow, s, behind, { location: "meadow", x: -9, z: 0 })).toBeNull();
    expect(routeFor(meadow, s, behind, { location: "meadow", x: -15, z: 4 })).not.toBeNull();
  });
});

describe("a guide's run", () => {
  const route = { guide: "hare", points: [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 6, z: 0 }, { x: 9, z: 9 }], stops: [1, 2], end: 2, leaves: true };

  it("runs to each stop, waits looking back until Elli comes near or a while passes, then leaves and is gone", () => {
    let r = startRun(route, 3);
    r = stepRun(r, 1, { x: -10, z: 0 })!;
    expect(r).toMatchObject({ at: 1, phase: "wait" });
    // Elli far off: it lingers, then runs on.
    r = stepRun(r, GUIDE.linger - 0.1, { x: -10, z: 0 })!;
    expect(r.phase).toBe("wait");
    r = stepRun(r, 0.2, { x: -10, z: 0 })!;
    expect(r.phase).toBe("run");
    r = stepRun(r, 1, { x: -10, z: 0 })!;
    expect(r).toMatchObject({ at: 2, phase: "wait" });
    // Elli comes near its last stop: it leaves by its own way, fades and is gone.
    r = stepRun(r, 0.1, { x: 5, z: 0 })!;
    expect(r.phase).toBe("leave");
    let gone: ReturnType<typeof stepRun> = r;
    for (let i = 0; i < 100 && gone; i++) gone = stepRun(gone, 0.1, { x: 5, z: 0 });
    expect(gone).toBeNull();
  });

  it("waits as long as it takes where it says how near she has to come", () => {
    let r = startRun({ ...route, stops: [2], waits: 4 }, 3);
    r = stepRun(r, 2, { x: -10, z: 0 })!;
    for (let i = 0; i < 600; i++) r = stepRun(r, 0.25, { x: i % 2 ? -10 : 1.5, z: 0 })!;
    expect(r).toMatchObject({ at: 2, phase: "wait" });
    expect(stepRun(r, 0.1, { x: 2.5, z: 0 })!.phase).toBe("leave");
  });

  it("goes on ahead of her where she has passed it out of its reach, and never waits behind her", () => {
    const along: GuideRun["points"] = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 20, z: 0 }, { x: 40, z: 0 }];
    let r = startRun({ guide: "bird", points: along, stops: [1, 2], end: 2, leaves: true, waits: 3 }, 5);
    const play = (seconds: number, elli: Spot) => { for (let t = 0; t < seconds; t += 0.1) r = stepRun(r, 0.1, elli)!; };
    play(30, { x: 8, z: 6 });
    expect(r).toMatchObject({ at: 1, phase: "wait" });
    play(30, { x: 13, z: 6 });
    expect(r).toMatchObject({ at: 2, phase: "wait" });
    play(1, { x: 22, z: 6 });
    expect(r.phase).toBe("leave");
  });

  it("fades where it stopped when its way was cut, never standing there as a second target", () => {
    let r: ReturnType<typeof stepRun> = startRun({ ...route, points: route.points.slice(0, 2), stops: [1], end: 1, leaves: false }, 3);
    for (let i = 0; i < 200 && r; i++) r = stepRun(r, 0.1, { x: -10, z: 0 });
    expect(r).toBeNull();
  });

  describe("as an animal", () => {
    const fox = turnsOf("library:animal_fox", 0.5)!;
    /** Every tenth of what `run` does, until it is gone. */
    const all = (run: GuideRun, elli: Spot) => {
      const seen: GuideRun[] = [run];
      for (let r: GuideRun | null = run, i = 0; r && i < 1200; i++) if ((r = stepRun(r, 1 / 60, elli))) seen.push(r);
      return seen;
    };
    const off = (r: GuideRun, to: number) => Math.abs(round(r.heading!.yaw, to));

    it("sets out facing its way, and steps round to Elli and back rather than turn at once", () => {
      const behind = { x: -2, z: 0 };
      const seen = all(startRun(route, 3, fox), behind);
      expect(seen[0]!.heading!.yaw).toBeCloseTo(90);
      seen.slice(1).forEach((r, i) => expect(off(r, seen[i]!.heading!.yaw)).toBeLessThanOrEqual((steers(r.speed, fox) / 60) * 1.001));
      const waits = seen.filter((r) => r.phase === "wait" && r.at === 1);
      // It looks back before its body has come round.
      const first = waits.find((r) => Math.abs(r.heading!.look) > 40)!;
      expect(off(first, 270)).toBeGreaterThan(90);
      expect(waits.some((r) => r.heading!.turning)).toBe(true);
      expect(off(waits[waits.length - 1]!, 270)).toBeLessThanOrEqual(TURNING.enough + 1);
      // Then round again before it goes on.
      const on = seen.filter((r) => r.phase === "run" && r.at === 1);
      const turning = on.filter((r) => !guideGoes(r));
      expect(turning.length).toBeGreaterThan(20);
      expect(new Set(turning.map((r) => r.along))).toEqual(new Set([0]));
    });

    it("begins to turn before a corner, and never faces far off the way it goes", () => {
      const bend = { ...route, points: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 7, z: 3 }, { x: 9, z: 9 }], stops: [2], end: 2 };
      const run = all(startRun(bend, 3, fox), { x: -9, z: 0 }).filter((r) => r.phase === "run");
      expect(run.find((r) => r.at === 0 && off(r, 90) > 10)).toBeDefined();
      for (const r of run) expect(off(r, r.at === 0 ? 90 : 45)).toBeLessThan(40);
    });

    it("says how fast it goes, slower into a corner and not at all where it stands", () => {
      const bend = { ...route, points: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 5, z: 3 }, { x: 9, z: 9 }], stops: [2], end: 2 };
      const seen = all(startRun(bend, 3, fox), { x: -9, z: 0 });
      seen.slice(1).forEach((r, i) => {
        const [was, is] = [runAt(seen[i]!, { x: -9, z: 0 }), runAt(r, { x: -9, z: 0 })];
        // Past a corner within the step it may go at either speed.
        if (r.at === seen[i]!.at) expect(Math.hypot(is.x - was.x, is.z - was.z) * 60).toBeCloseTo(guideSpeed(seen[i]!), 3);
      });
      const speeds = seen.filter((r) => r.phase === "run").map(guideSpeed);
      expect(speeds[0]).toBeCloseTo(3);
      expect(Math.min(...speeds)).toBeLessThan(2.7);
      expect(seen.filter((r) => r.phase === "wait" || r.phase === "fade").every((r) => guideSpeed(r) === 0)).toBe(true);
    });

    describe("on the wing", () => {
      const owl = turnsOf("library:animal_owl", 0.45, true)!;
      const sharp = { guide: "owl", points: [{ x: 0, z: 0, y: 1 }, { x: 8, z: 0, y: 2 }, { x: 8, z: 8, y: 1 }, { x: 0, z: 14, y: 3 }], stops: [2], end: 2, leaves: true };
      const route = swept(sharp, sweepOf(3.5, owl), () => true);
      const at = (r: GuideRun) => runAt(r, { x: 0, z: 0 });

      it("sweeps round a corner on an arc, and stops where its way says", () => {
        expect(route.points[route.end]).toEqual(sharp.points[2]);
        expect(route.stops).toEqual([route.end]);
        const gap = Math.min(...route.points.map((p) => Math.hypot(p.x - 8, p.z)));
        // As far inside the corner as an arc of that radius passes it.
        expect(gap).toBeCloseTo(sweepOf(3.5, owl) * (Math.SQRT2 - 1), 1);
        // It goes on rising to the corner and sinking from it, and no step of its way turns it far.
        const ways = route.points.slice(1, route.end + 1).map((p, i) => (Math.atan2(p.x - route.points[i]!.x, p.z - route.points[i]!.z) * 180) / Math.PI);
        ways.slice(1).forEach((w, i) => expect(Math.abs(round(ways[i]!, w))).toBeLessThan(10));
        for (const p of route.points.slice(0, route.end + 1)) expect(p.y).toBeLessThanOrEqual(2);
      });

      it("keeps a corner where the arc isn't clear, and where its ways are too short for one", () => {
        expect(swept(sharp, 2, () => false)).toEqual(sharp);
        const tight = { ...sharp, points: [{ x: 0, z: 0 }, { x: 0.3, z: 0 }, { x: 0.3, z: 0.3 }] };
        expect(swept(tight, 2, () => true).points).toEqual(tight.points);
      });

      it("faces along its arc at its full speed, leaning into it as far as its speed and the arc ask, and level again after", () => {
        const seen = all(startRun(route, 3.5, owl), { x: -20, z: 0 });
        const run = seen.filter((r) => r.phase === "run");
        for (const r of run) expect(guideSpeed(r)).toBeCloseTo(3.5, 1);
        run.slice(1).forEach((r, i) => {
          const [a, b] = [at(run[i]!), at(r)];
          expect(off(r, (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI)).toBeLessThan(15);
        });
        const lean = run.map((r) => bankOf(r.heading!, guideSpeed(r), owl));
        // It turns right, from +x to +z, so it never leans to its left by more than it takes to straighten.
        expect(Math.max(...lean)).toBeLessThan(4);
        expect(-Math.min(...lean)).toBeGreaterThan(TURNING.ease - 6);
        expect(-Math.min(...lean)).toBeLessThan(TURNING.bank);
        expect(Math.abs(lean[0]!)).toBeLessThan(0.1);
        expect(Math.abs(lean[lean.length - 1]!)).toBeLessThan(1);
      });

      it("comes down at a stop where it lands, slower and slower, stands and looks round, and is on the wing again as it goes", () => {
        const elli = { x: 16, z: 8 };
        const seen = all(startRun({ ...route, lands: true }, 3.5, owl), elli);
        const waits = seen.filter((r) => r.phase === "wait");
        expect(waits.length).toBeGreaterThan(20);
        for (const r of waits) expect([hasLanded(r), at(r).y]).toEqual([true, 1]);
        for (const r of seen) if (r.phase !== "wait") expect(hasLanded(r)).toBe(false);
        const last = seen.filter((r) => r.phase === "run").slice(-30).map(guideSpeed);
        last.slice(1).forEach((v, i) => expect(v).toBeLessThanOrEqual(last[i]! + 1e-9));
        expect(last.at(-1)).toBeLessThan(1.3);
        expect(guideSpeed(seen.filter((r) => r.phase === "run")[60]!)).toBeCloseTo(3.5, 1);
        // She is to its side: on its feet only its head turns to her, and in the air all of it.
        const turned = (run: readonly GuideRun[]) => off(run.at(-1)!, run[0]!.heading!.yaw);
        expect(turned(waits)).toBeLessThan(1);
        expect(turned(all(startRun(route, 3.5, owl), elli).filter((r) => r.phase === "wait"))).toBeGreaterThan(30);
      });

      it("turns on the spot before it flies back the other way, and never flies sideways", () => {
        const seen = all(startRun(route, 3.5, owl), { x: 8, z: -9 });
        const leaves = seen.filter((r) => r.phase === "leave");
        expect(leaves.length).toBeGreaterThan(30);
        for (const r of leaves) if (guideGoes(r)) expect(off(r, at({ ...r, heading: undefined }).yaw)).toBeLessThan(TURNING.halt);
      });
    });
  });

  describe("keeping clear", () => {
    const yard = {
      format: 1,
      id: "test-yard",
      revision: 1,
      title: "t",
      languages: ["en"],
      strings: { en: { t: "Yard" } },
      locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
      shapes: [{ id: "ground", at: [0, -0.25, 0], size: [20, 0.5, 20] }],
      checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 6 } }],
      start: "start",
      endings: [{ id: "end", text: "t" }],
    } as LevelModule;
    const world = (startLevel(yard) as { state: LevelState }).state.world;
    const run = (elli: { x: number; z: number }, frames: number) => {
      const way = guideWay(yard, world, elliParts({ x: elli.x, y: 0, z: elli.z }));
      let r: ReturnType<typeof stepRun> = startRun(route, 3);
      const seen: NonNullable<ReturnType<typeof stepRun>>[] = [];
      for (let i = 0; i < frames && r; i++) {
        r = stepRun(r, 1 / 30, elli, way);
        if (r) seen.push(r);
      }
      return seen;
    };

    it("never runs into Elli standing in its way: it stands short of her, then gives way and fades", () => {
      const seen = run({ x: 2, z: 0 }, 120);
      const stood = seen.filter((r) => r.phase === "run" && (r.held ?? 0) > 0);
      expect(stood.length).toBeGreaterThan(0);
      // Never past her side, less its own body and the gap.
      for (const r of seen) expect(runAt(r, { x: 2, z: 0 }).x).toBeLessThan(2 - 0.28 - BODY.guide);
      const faded = seen.findIndex((r) => r.phase === "fade");
      expect(faded).toBeGreaterThan(0);
      expect(seen.slice(faded).every((r) => r.phase === "fade")).toBe(true);
      expect(seen.at(-1)!.at).toBe(0);
    });

    it("gives way at once where she walks into it", () => {
      const way = guideWay(yard, world, elliParts({ x: 0.3, y: 0, z: 0 }));
      expect(stepRun(startRun(route, 3), 1 / 30, { x: 0.3, z: 0 }, way)).toMatchObject({ phase: "fade" });
    });

    const elliAt = (x: number, z = 0) => ({ spot: { x, z }, way: guideWay(yard, world, elliParts({ x, y: 0, z })) });

    it("gives way where she catches it from behind, as it runs or leaves, rather than letting her run through it", () => {
      // She runs a little faster than it does, from a metre behind, straight along its way.
      let r: ReturnType<typeof stepRun> = { ...startRun({ ...route, points: [{ x: 0, z: 0 }, { x: 9, z: 0 }], stops: [1], end: 1 }, 3), along: 1 };
      let x = 0;
      while (r && r.phase === "run") {
        x += 3.4 / 30;
        const { spot, way } = elliAt(x);
        r = stepRun(r, 1 / 30, spot, way);
        expect(x).toBeLessThan(5);
        if (r?.phase === "run") expect(runAt(r, spot).x - x).toBeGreaterThan(0.28 + BODY.guide - 0.1);
      }
      expect(r).toMatchObject({ phase: "fade", at: 0 });
      // It fades where it was, still facing the way it ran.
      expect(runAt(r!, { x, z: 0 })).toMatchObject({ yaw: 90 });
      // Leaving, too.
      const leaving = { ...startRun(route, 3), at: 2, along: 1, phase: "leave" as const };
      const { x: lx, z: lz } = runAt(leaving, { x: 0, z: 0 });
      const behind = elliAt(lx - 0.1, lz - 0.3);
      expect(stepRun(leaving, 1 / 30, behind.spot, behind.way)).toMatchObject({ phase: "fade" });
    });

    it("runs on from a stop once she comes near, and gives way there only where she walks into it", () => {
      const waiting = { ...startRun(route, 3), at: 1, phase: "wait" as const };
      for (const x of [3 - GUIDE.near + 0.1, 2, 3 - 0.28 - BODY.guide - 0.01]) {
        const { spot, way } = elliAt(x);
        expect(stepRun(waiting, 1 / 30, spot, way)).toMatchObject({ phase: "run", at: 1 });
      }
      const { spot, way } = elliAt(2.7);
      expect(stepRun(waiting, 1 / 30, spot, way)).toMatchObject({ phase: "fade", at: 1 });
    });

    it("runs off something solid it stands against: only one that walks into it makes it give way", () => {
      const post = { ...yard, shapes: [...yard.shapes!, { id: "post", at: [-0.2, 0.5, 0], size: [0.2, 1, 0.2] }] } as LevelModule;
      const way = guideWay(post, world, elliParts({ x: -5, y: 0, z: 0 }));
      expect(stepRun(startRun(route, 3), 1 / 30, { x: -5, z: 0 }, way)).toMatchObject({ phase: "run", along: expect.closeTo(0.1) });
    });

    it("runs on as before where nothing is in its way, she standing aside", () => {
      expect(run({ x: 1, z: 4 }, 40).at(-1)).toMatchObject({ at: 1, phase: "wait" });
    });
  });
});
