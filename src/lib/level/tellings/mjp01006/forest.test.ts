// The valley by the level's rules: that the five stay on the brow, that a jump out of the slide
// reaches the pine's limb and a fall into the branches is only a mistake, and that landing on the far
// bank loses the five, whatever she did before.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import { NO_INTENT } from "../../../traversal/intent";
import { terrainOf } from "../../../traversal/terrain";
import { keys, play, seconds, simOn, type Sim } from "../../../traversal/testing";
import { HOLLOW, LIMB, ROOTS_AT, SIDE } from "../../../made/things/valley";
import level from "../mjp01006.level";
import { gather, gone, type Walker } from "../../companions";
import { actOut } from "../../companionsTesting";
import { lengthOf } from "../../moments";
import { applyOutcome, arrivalAt, arrive, failAttempt, footing, hazardAt, objective } from "../../state";
import { worldTerrain } from "../../reach";
import { BANK, BOUGH, DOWN, FOOT, LIP, SHORE, WAITS } from "./forest";
import { after, begin, offered, resumed } from "./playing";
import { FIVE } from "./six";

const at = (x: number, y = 0): Required<Place> => ({ location: "valley", x, y, z: 0 });
/** Her feet while she hangs from the limb. */
const HANGING = BOUGH.top - 1.39;
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const all = <T>(value: T) => FIVE.map(() => value);
const moment = (id: string) => level.moments!.find((m) => m.id === id)!;

// They come out of the clearing with her, all that was there solved.
const START = (["the-five-come", "plan-heard", "pond-asked", "pond-drained", "bench-asked", "bench-broken"] as const).reduce(
  (s, solve) => after(level, applyOutcome(level, s, { solve }, null, "before")),
  begin(level, { companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])) }),
);

/** What comes of her feet being there, on the ground or in the air, until nothing more does. */
function comes(s: LevelState, place: Place, standing: boolean): LevelState {
  for (let now = arrivalAt(level, s, place, standing); now; now = arrivalAt(level, s, place, standing)) s = after(level, arrive(level, s, now.id, place));
  return s;
}
const onBrow = () => after(level, applyOutcome(level, comes(START, at(128), true), { checkpoint: "valley-on-the-brow" }, null, "before"));
const over = (s: LevelState) => {
  for (let x = BOUGH.from + 0.1; x <= BANK + 0.3; x += 0.1) s = comes(s, at(x, HANGING), false);
  return comes(s, at(BANK + 0.4, DOWN), true);
};

describe("the five", () => {
  it("stay on the brow, whether she stops there or leaps over its edge, and off her way", () => {
    for (const s of [comes(START, at(128), true), comes(START, at(131, 0.4), false)]) {
      expect(doing(s)).toEqual(all("waiting"));
      for (const id of FIVE) {
        const c = s.world.companions![id]!;
        expect(c.doing === "waiting" && c.place!.x).toBeLessThan(130.4);
        expect(c.doing === "waiting" && c.place!.z).toBeLessThan(-0.9);
      }
      expect(objective(level, s)).toBe("forest-crossed");
    }
  });

  it("are lost as she lands on the far bank, and the game is saved there", () => {
    for (const s of [over(onBrow()), over(START), resumed(level, over(onBrow()))]) {
      expect(doing(s)).toEqual(all("away"));
      expect(s.world.solved).toContain("forest-crossed");
      expect(s.checkpoint).toBe("valley-far-side");
      expect(objective(level, s)).toBe("bore-the-hole");
      // It is no mistake: nothing puts her back, and nothing is left to do.
      expect(s.kept.restored).toBe(0);
      for (let x = 122; x < SHORE; x += 0.5) expect(offered(level, s, at(x, x < 131 ? 0 : DOWN))).toBeNull();
    }
  });

  it("are lost only as she lands: not in the air over the bank, and not on the brow", () => {
    const s = onBrow();
    expect(arrivalAt(level, s, at(BANK + 0.4, DOWN + 0.6), false)).toBeNull();
    expect(arrivalAt(level, s, at(129, 0), true)).toBeNull();
  });

  it("come down one behind the other at a walk, jump one after another, and sink into the branches short of the limb", () => {
    const m = moment("valley-they-follow");
    expect(lengthOf(m)).toBeGreaterThanOrEqual(7);
    expect(lengthOf(m)).toBeLessThanOrEqual(10);
    expect(m.beats.some((b) => b.run || b.say)).toBe(false);
    const s = onBrow();
    const her = at(BANK + 0.6, DOWN);
    const left: string[] = [];
    let before: readonly Walker[] = [];
    const { company } = actOut(level, s, gather(level, s, her, "valley-far-side"), m.id, her, 1 / 60, (c) => {
      for (const w of before) if (!left.includes(w.id) && gone(c.walkers.find((o) => o.id === w.id)!)) {
        left.push(w.id);
        // Where it was last seen: among the branches, its head no higher than they lie.
        expect(w.x, w.id).toBeGreaterThan(FOOT.at + 0.5);
        expect(w.x, w.id).toBeLessThan(BANK - 1);
        expect(w.y, w.id).toBeLessThan(FOOT.y - 1.5);
      }
      before = c.walkers.map((w) => ({ ...w }));
      // Nobody gets as far as the bank, or up to the limb.
      for (const w of c.walkers) expect(w.x).toBeLessThan(BANK - 1);
    });
    expect(left).toEqual([...FIVE]);
    expect(company.walkers).toEqual([]);
  });
});

/** Elli on the brow, on a device that draws so many frames a second. */
function goes(fps: number): Sim {
  const w = simOn(terrainOf(level), { ...at(128) }, "side", { x: 1, z: 0 });
  w.fps = fps;
  w.safe = (feet) => hazardAt(level, onTheWay, feet) === null;
  return w;
}
const onTheWay = onBrow();
const way = (run: boolean, ...more: string[]) => keys("KeyD", ...(run ? ["ShiftLeft"] : []), ...more);
const fallen = (w: Sim) => hazardAt(level, onTheWay, w.feet) !== null;
/** How it ends: hanging from the limb, or in the branches. */
function ends(w: Sim, held = NO_INTENT): "hangs" | "falls" {
  for (let i = 0; i < 4 * w.fps!; i++) {
    if (w.s.mode.kind === "hang") return "hangs";
    if (fallen(w)) return "falls";
    play(w, held, 1);
  }
  throw new Error(`she is still ${w.s.mode.kind} at ${w.feet.x}, ${w.feet.y}`);
}

describe("the slide and the jump", () => {
  it("runs down into the branches if she doesn't jump, whatever she holds", () => {
    for (const held of [NO_INTENT, keys("KeyA"), keys("KeyD", "ShiftLeft"), keys("KeyW")]) {
      const w = goes(60);
      while (w.s.mode.kind !== "slide") play(w, way(false), 1);
      expect(ends(w, held)).toBe("falls");
    }
  });

  it("can't be jumped over from the brow without sliding first", () => {
    for (const run of [false, true]) {
      const w = goes(60);
      while (w.feet.x < 130.4) play(w, way(run), 1);
      play(w, way(run, "Space"), 1);
      expect(w.s.mode.kind).toBe("air");
      while (w.s.mode.kind === "air") play(w, way(run), 1);
      expect(w.s.mode.kind).toBe("slide");
    }
  });

  it("reaches the limb from any jump in the last half second and more, on a slow device too", () => {
    for (const run of [false, true])
      for (const fps of [60, 30, 20, 10]) {
        const caught: number[] = [];
        const tried: number[] = [];
        const down = goes(fps);
        for (let i = 1; ; i++) {
          play(down, way(run), 1);
          if (fallen(down)) break;
          if (down.s.mode.kind !== "slide") continue;
          tried.push(i);
          // She jumps from here, and slides on for the next try.
          const w: Sim = { ...down, feet: { ...down.feet }, v: { ...down.v }, drives: [] };
          play(w, way(run, "Space"), 1);
          if (ends(w, way(run)) === "hangs") caught.push(i);
        }
        const name = `${run ? "running" : "walking"}, ${fps} frames a second`;
        // Every frame from the first that reaches it until the branches, with no gaps in between.
        expect(caught, name).toEqual(tried.filter((i) => i >= caught[0]!));
        expect(caught.length / fps, name).toBeGreaterThanOrEqual(0.7);
      }
  });

  it("has the roots across the way where the jump is good, with time after them to press", () => {
    const roots = FOOT.at + ROOTS_AT;
    for (const late of [0, 0.15, 0.3, 0.4]) {
      const w = goes(60);
      while (w.feet.x < roots) play(w, way(false), 1);
      play(w, way(false), Math.round(late * 60));
      expect(w.s.mode.kind).toBe("slide");
      play(w, way(false, "Space"), 1);
      expect(ends(w), `${late} s after them`).toBe("hangs");
    }
  });

  it("goes on along the limb hand over hand, never up onto it, and ends with a drop to the far bank", () => {
    const w = goes(60);
    while (w.feet.x < 134.6) play(w, way(false), 1);
    play(w, way(false, "Space"), 1);
    expect(ends(w)).toBe("hangs");
    play(w, NO_INTENT, seconds(0.3));
    play(w, keys("KeyW"), seconds(1.5));
    play(w, keys("Space"), 1);
    if (w.s.mode.kind !== "hang") throw new Error("she let go");
    expect(w.feet.y).toBeCloseTo(HANGING, 1);
    play(w, keys("KeyD"), seconds(16));
    expect(fallen(w)).toBe(false);
    if (w.s.mode.kind === "hang") play(w, keys("KeyS"), 2);
    play(w, NO_INTENT, seconds(1));
    expect(w.feet.x).toBeGreaterThan(BANK + 0.1);
    expect(w.feet.y).toBeCloseTo(DOWN, 1);
  });

  it("can't be done backwards: nobody climbs the slope from its foot", () => {
    const w = goes(60);
    w.feet = { x: 134, y: -2.7, z: 0 };
    play(w, keys("KeyA"), seconds(1));
    expect(w.feet.x).toBeGreaterThan(134);
  });
});

describe("a fall into the branches", () => {
  it("shows them give way where she fell in and close again, takes three to four seconds, and puts her back on the brow", () => {
    const s = onBrow();
    for (const [x, stretch] of [[FOOT.at + 0.4, "near"], [139, "middle"], [BANK - 0.4, "far"]] as const) {
      expect(hazardAt(level, s, at(x, HANGING))).toBeNull();
      const here = at(x, FOOT.y - 0.3);
      const fall = footing(level, s, here, new Set());
      expect(fall).toMatchObject({ kind: "fail", by: `valley-branches-${stretch}`, stage: `valley-gives-${stretch}`, text: true });
      const shows = moment(`valley-gives-${stretch}`);
      expect(shows.beats.map((b) => b.objects?.["valley-heap"]?.state)).toEqual([`${stretch}-gives`, "still"]);
      // The dark at the end takes about a second more.
      expect(lengthOf(shows)).toBeGreaterThanOrEqual(2);
      expect(lengthOf(shows)).toBeLessThanOrEqual(3);
      const back = failAttempt(s, `valley-branches-${stretch}`, true, { module: level }).state;
      expect([back.checkpoint, objective(level, back)]).toEqual(["valley-on-the-brow", "forest-crossed"]);
      expect(doing(back)).toEqual(all("waiting"));
      expect(over(back).world.solved).toContain("forest-crossed");
    }
  });

  it("is none where she lets go over the bank's green edge", () => {
    for (const x of [LIP.at + 0.2, BANK - 0.3, BANK + 0.2]) {
      const w = simOn(terrainOf(level), { ...at(x, HANGING - 0.3) }, "side", { x: 1, z: 0 });
      play(w, keys("KeyS"), seconds(1));
      expect(hazardAt(level, onTheWay, w.feet), `${x}`).toBeNull();
      expect(w.s.mode.kind).toBe("ground");
      expect(doing(comes(onBrow(), at(w.feet.x, w.feet.y), true)), `${x}`).toEqual(all("away"));
    }
  });

  it("can't happen to her again once the five are gone: the way back is shut", () => {
    const s = over(onBrow());
    const w = simOn(worldTerrain(level, s.world), { ...at(BANK + 0.4, DOWN) }, "side", { x: -1, z: 0 });
    play(w, keys("KeyA"), seconds(3));
    expect(hazardAt(level, s, w.feet)).toBeNull();
    expect(w.feet.x).toBeGreaterThan(LIP.at);
  });
});

describe("the valley's things", () => {
  it("stand where the scene's ground is made for them", () => {
    const put = (id: string) => level.objects!.find((o) => o.id === id)!.at;
    const heap = put("valley-heap");
    expect(heap.x + HOLLOW.foot).toBeCloseTo(FOOT.at, 1);
    expect(heap.x + HOLLOW.bank).toBeCloseTo(BANK, 1);
    expect(heap.y! + HOLLOW.high).toBeCloseTo(DOWN, 2);
    const pine = put("valley-pine");
    expect([pine.x + LIMB.from, pine.x + LIMB.to, pine.y! + LIMB.top, pine.z + LIMB.z]).toEqual([BOUGH.from, BOUGH.to, BOUGH.top, 0].map((n) => expect.closeTo(n, 2)));
    const slope = put("valley-slope");
    expect([slope.x, slope.y]).toEqual([FOOT.at, FOOT.y]);
    expect(slope.y! + SIDE.brow).toBeCloseTo(-0.3, 2);
  });

  it("say nothing", () => {
    for (const m of level.moments!.filter((m) => m.id.startsWith("valley"))) expect(m.beats.some((b) => b.say)).toBe(false);
    for (const h of level.hazards!.filter((h) => h.id.startsWith("valley"))) expect(h.fail).toBe(true);
    expect(WAITS).toHaveLength(FIVE.length);
  });
});
