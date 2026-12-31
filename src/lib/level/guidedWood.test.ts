// The guided wood, played through with guidance: the route that reads by its persistent clue when
// every moving cue is missed, a side path that sends a guide out before any timer, the rule taught
// on safe ground and the danger that uses it, a step solved while its guide runs, a retry that keeps
// the difficulty and swaps only a permitted guide, the foreshadowing watcher on the ridge, a variation
// that moves only what it lists, and the last step that leaves nothing queued.
import { describe, expect, it } from "vitest";
import type { LevelModule, LevelState } from "./contract";
import wood from "./fixtures/guided-wood.level";
import { guideFor, stepFor } from "./guidance";
import { playGuided } from "./guidanceTesting";
import { caughtBy, freeRounds, eyesOpen, moverAt, watcherOf } from "./movers";
import { groundDistance } from "./place";
import { levelSources, loadLevel } from "./registry";
import { startLevel } from "./state";
import { terrainOf } from "../traversal/terrain";
import { validateLevel } from "./validate";

const START = { location: "clearing", x: -6, z: 1 };
const movers = Object.fromEntries((wood.movers ?? []).map((m) => [m.id, m]));
const shapes = Object.fromEntries((wood.shapes ?? []).map((s) => [s.id, s]));
const gate = { x: 2, z: -5 };

describe("the guided wood", () => {
  it("validates, and only it, the animal meadow and the starter of the fixtures have guidance", async () => {
    expect(validateLevel(wood, { file: "guided-wood" }).problems).toEqual([]);
    // The walk levels are each a building's, not guidance's, so there is one more with every building.
    const others = levelSources().filter((s) => s.origin === "fixture" && !s.id.startsWith("walk-") && s.id !== "guided-wood" && s.id !== "animal-meadow" && s.id !== "starter");
    expect(others).toHaveLength(17);
    for (const s of others) {
      const loaded = await loadLevel(s.id);
      expect(loaded.ok && (loaded.module as LevelModule).guidance).toBeUndefined();
    }
  });

  it("marks the way to the gate with a line of stones and a lamp, which stay whatever cues are missed", () => {
    const step = stepFor(wood, (startLevel(wood) as { state: LevelState }).state)!;
    expect(step.id).toBe("find-the-gate");
    const stones = step.clue.filter((id) => id.startsWith("stone-")).map((id) => shapes[id]!);
    // Each stone nearer the gate than the one before, from the start.
    const near = stones.map((s) => groundDistance({ x: s.at[0], z: s.at[2] }, gate));
    expect(near).toEqual([...near].sort((a, b) => b - a));
    expect(groundDistance({ x: stones[0]!.at[0], z: stones[0]!.at[2] }, START)).toBeLessThan(2);
    expect(shapes["gate-lamp"]!.glow).toBeTruthy();
    // A player who stays at the start and looks away misses all three cues, and nothing more follows.
    const h = playGuided(wood, START);
    h.begin();
    h.play(200);
    expect(h.starts().map((s) => [s.stage, s.clock])).toEqual([
      [1, 15],
      [2, 30],
      [3, 60],
    ]);
    expect(h.guidance.state).toMatchObject({ step: "find-the-gate", shown: 3, cue: null });
  });

  it("sends a hare from the burrow on the side path, before any timed cue", () => {
    const h = playGuided(wood, START);
    h.begin();
    h.play(4);
    h.at(-10.8, 4.2);
    h.play(1);
    h.at(-12.6, 6.2);
    h.play(0.5);
    expect(h.starts()).toEqual([{ kind: "guide", stage: 0, guide: "hare-from-burrow", clock: 5.25 }]);
    // It leads back towards the gate, its last stop just before it.
    const run = h.guidance.state.cue!.run!;
    expect(groundDistance(run.points[run.end]!, gate)).toBeLessThan(1.5);
  });

  it("retires the hare in motion when the gate is opened, and turns to the strip", () => {
    const h = playGuided(wood, START);
    h.begin();
    h.play(31);
    expect(h.guidance.state.cue).toMatchObject({ stage: 2, run: { guide: "hare", phase: "run" } });
    h.at(1, -5);
    h.act("open-gate");
    expect(h.events("retired").map((e) => e.why)).toEqual(["solved"]);
    expect(h.guidance.state).toMatchObject({ step: "cross-the-strip", clock: 0, cue: null });
  });

  it("teaches the watcher's rule on safe ground: the mouse crosses only while the owl's eyes are shut, and the owl only shows it saw her", () => {
    const owl = movers.owl!;
    const mouse = movers.mouse!;
    expect(watcherOf(wood, mouse)).toBe(owl);
    for (let t = 1.5; t < 30; t += 0.25) {
      const moved = groundDistance(moverAt(mouse, "by-gate", t + 0.25, owl), moverAt(mouse, "by-gate", t, owl)) > 0.01;
      // It moves only in quarter-seconds wholly within the owl's shut eyes.
      if (eyesOpen(owl, t + 0.01) && eyesOpen(owl, t + 0.24)) expect(moved).toBe(false);
      if (!eyesOpen(owl, t + 0.01) && !eyesOpen(owl, t + 0.24) && t > 1.5) expect(moved).toBe(true);
    }
    const s = (startLevel(wood) as { state: LevelState }).state;
    const practice = { location: "meadow", x: 8.5, z: 6.5 };
    expect(caughtBy(wood, s, practice, freeRounds(wood, "by-gate", 3.5), true)).toEqual({ by: "owl", text: "owl-saw", harmless: true });
    expect(caughtBy(wood, s, practice, freeRounds(wood, "by-gate", 3.5), false)).toBeNull();
    // No hazard and no harmful catch on the practice ground.
    expect(wood.hazards ?? []).toEqual([]);
    // The watcher keeps the owl's rhythm, and catches movement on the strip while its eyes are open.
    const watcher = movers.watcher!;
    expect(watcher.eyes).toMatchObject({ open: owl.eyes!.open, shut: owl.eyes!.shut });
    const strip = { location: "meadow", x: 20, z: 0 };
    expect(caughtBy(wood, s, strip, freeRounds(wood, "before-strip", 3.5), true)).toEqual({ by: "watcher", text: "watcher-caught" });
    expect(caughtBy(wood, s, strip, freeRounds(wood, "before-strip", 3.5), false)).toBeNull();
    expect(caughtBy(wood, s, strip, freeRounds(wood, "before-strip", 2), true)).toBeNull();
  });

  it("keeps the difficulty through a retry at the strip, swapping only to a permitted guide", () => {
    const h = playGuided(wood, START);
    h.begin();
    h.at(1, -5);
    h.act("open-gate");
    h.at(14, 0);
    const before = h.state;
    h.play(40);
    expect(h.starts().map((s) => s.guide).filter(Boolean)).toEqual(["hare-meadow"]);
    // Caught on the strip: the checkpoint's world comes back exactly, and the watcher restarts its rhythm.
    h.at(20, 0);
    h.state = { ...h.state, checkpoint: "before-strip", saved: before.world };
    h.fail("watcher", "capture");
    expect(h.state.world).toEqual(before.world);
    expect(h.state.kept.tries.strip).toBe(1);
    expect(h.guidance.state).toMatchObject({ step: "cross-the-strip", shown: 2, notBefore: 45 });
    h.at(14, 0);
    h.play(30);
    const step = stepFor(wood, h.state)!;
    const guides = h.starts().map((s) => s.guide).filter(Boolean);
    expect(guides).toEqual(["hare-meadow", "hare-meadow"]);
    expect(guideFor(step, false, 1)).toBe("bird-meadow");
    for (const g of guides) expect(step.guides).toContain(g);
    // Nothing about the challenge varies: after the restart the watcher catches exactly where and when it did at the first try.
    for (let t = 0; t < 10; t += 0.25) {
      for (const x of [16.5, 20, 25.5]) {
        const at = { location: "meadow", x, z: 0 };
        expect(caughtBy(wood, h.state, at, freeRounds(wood, "before-strip", t), true)).toEqual(caughtBy(wood, before, at, freeRounds(wood, "before-strip", t), true));
      }
    }
  });

  it("foreshadows the watcher on the ridge, where Elli can't reach, with the same look and rhythm, catching no one", () => {
    const far = movers["watcher-far"]!;
    const watcher = movers.watcher!;
    expect(far.boxes).toEqual(watcher.boxes);
    expect(far.eyes).toEqual(watcher.eyes);
    expect(far.catches).toBeUndefined();
    const ridge = shapes["ridge-rock"]!;
    expect(ridge.at[1] + ridge.size[1] / 2).toBeGreaterThan(2);
    for (const p of far.path) expect(p.y).toBeCloseTo(ridge.at[1] + ridge.size[1] / 2);
    expect(terrainOf(wood).grips).toEqual([]);
  });

  it("lets a variation move only the cart it lists", () => {
    const a = (startLevel(wood, { cart: "by-well" }) as { state: LevelState }).state.world;
    const b = (startLevel(wood, { cart: "by-stump" }) as { state: LevelState }).state.world;
    const differs = Object.keys(a.objects).filter((id) => JSON.stringify(a.objects[id]) !== JSON.stringify(b.objects[id]));
    expect(differs).toEqual(["cart"]);
    expect(wood.variations!.find((v) => v.id === "cart")!.changes).toEqual(["cart"]);
  });

  it("leaves nothing queued once the last step is done", () => {
    const h = playGuided(wood, START);
    h.begin();
    h.act("open-gate");
    h.act("lift-latch");
    h.at(27.4, 0);
    h.play(31);
    expect(h.guidance.state).toMatchObject({ step: "go-home", cue: { run: { guide: "bird-home" } } });
    h.act("knock");
    expect(h.guidance.state).toMatchObject({ step: null, cue: null });
    const logged = h.guidance.log.length;
    h.play(90);
    expect(h.guidance.log.length).toBe(logged);
  });
});
