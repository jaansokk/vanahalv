import { BufferGeometry, Mesh, MeshStandardMaterial, ShaderMaterial, SkinnedMesh } from "three";
import { describe, expect, it } from "vitest";
import level from "../level/fixtures/cottage-yard.level";
import type { LevelModule } from "../level/contract";
import { openPlaythrough } from "../level/saves";
import six from "../level/tellings/mjp01006.level";
import { around, codeWord, headed, middle, reportOf, saved, steady, steadyMean, stretchOf, verdict, type Device, type Frame, type PlaceResult, type Tried } from "./figures";
import { apartStore, nextPlace, openAtCheckpoint, readBenchOptions, readKept } from "./options";
import { partOf } from "./parts";
import { HELD, PLANS, kept, plansReport, rates } from "./plans";
import { codeSpeed } from "./speed";

const module = level as LevelModule;
const frame = (gap: number, more: Partial<Frame> = {}): Frame => ({ gap, code: 5, drawing: 2, physics: 0.5, steps: 1, ...more });
const tried = (more: Partial<Tried> = {}): Tried => ({ id: "x", label: "No shadows", with: { play: 60, alone: 20 }, before: { play: 98, alone: 25 }, after: { play: 102, alone: 25 }, ...more });
const result = (more: Partial<PlaceResult> = {}): PlaceResult => ({
  place: "by-the-gate", view: "side", picture: "1468 × 658 at a pixel ratio of 2", opened: 9800,
  play: { frames: 40, gap: 100, code: 12, drawing: 6, physics: 2, steps: 6, slow: 130 }, finish: 75, whole: 40, alone: 25, tried: [tried()], ...more,
});
const device: Device = { agent: "A phone", screen: "734 × 329 at 3", scheme: "https", code: 2.3, when: "2026-12-29 12:00", game: "cottage-yard", build: "index-abc" };

describe("what ?bench asks for", () => {
  it("is nothing without it, where Elli stands with it alone, and the checkpoints it names", () => {
    expect(readBenchOptions("?level=x")).toBeNull();
    expect(readBenchOptions("?level=x&bench")).toEqual({ places: [], solved: [], joined: false, sharp: null, cap: null, pages: null, cold: false });
    expect(readBenchOptions("?bench=one,%20two,")).toEqual({ places: ["one", "two"], solved: [], joined: false, sharp: null, cap: null, pages: null, cold: false });
    expect(readBenchOptions("?bench=one&solved=a,b&joined")).toEqual({ places: ["one"], solved: ["a", "b"], joined: true, sharp: null, cap: null, pages: null, cold: false });
    expect(readBenchOptions("?bench&sharp=1.5")?.sharp).toBe(1.5);
    expect(readBenchOptions("?bench&cap=30")?.cap).toBe(30);
    expect(readBenchOptions("?bench&cap=0")?.cap).toBeNull();
    expect(readBenchOptions("?bench&cold")?.cold).toBe(true);
    for (const [asked, pages] of [["2", 2], ["0", 0], ["2.5", 2], ["", null], ["9", null], ["x", null]] as const) expect(readBenchOptions(`?bench&pages=${asked}`)?.pages).toBe(pages);
    for (const no of ["", "x", "0", "-1", "40"]) expect(readBenchOptions(`?bench&sharp=${no}`)?.sharp).toBeNull();
  });

  it("goes on to the next place after a reload, for the same address only", () => {
    const options = readBenchOptions("?bench=one,two")!;
    expect(nextPlace(options, [])).toBe("one");
    const raw = JSON.stringify({ search: "?bench=one,two", results: [result()] });
    expect(nextPlace(options, readKept(raw, "?bench=one,two"))).toBe("two");
    expect(readKept(raw, "?bench=three")).toEqual([]);
    for (const bad of [null, "", "{", "null", "[]", '{"search":"?bench=one,two"}']) expect(readKept(bad, "?bench=one,two")).toEqual([]);
    expect(nextPlace(readBenchOptions("?bench")!, [])).toBeNull();
  });
});

describe("where a level opens to be measured", () => {
  const asIs = { solved: [], joined: false };

  it("is the checkpoint asked for, with the rest as the level starts", () => {
    const last = module.checkpoints.at(-1)!.id;
    const opened = openAtCheckpoint(module, last, asIs, {}, new Date(0));
    if (!opened.ok) throw new Error(opened.message);
    expect(opened.opened.state.checkpoint).toBe(last);
    expect(opened.opened.how).toBe("new");
    // A checkpoint the level hasn't got is refused, with the ones it has.
    const wrong = openAtCheckpoint(module, "nowhere", asIs, {}, new Date(0));
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) for (const c of module.checkpoints) expect(wrong.message).toContain(c.id);
  });

  it("has what is said to be solved solved, and everyone who goes with Elli with her", () => {
    const opened = openAtCheckpoint(six as LevelModule, "to-the-clearing", { solved: ["pond-drained"], joined: true }, {}, new Date(0));
    if (!opened.ok) throw new Error(opened.message);
    const { world } = opened.opened.state;
    expect(world.solved).toContain("pond-drained");
    expect(Object.values(world.companions ?? {}).map((c) => c.doing)).toEqual(Array(5).fill("following"));
  });

  it("reads the player's save and never writes over it", () => {
    const device = new Map<string, string>();
    const real = { getItem: (k: string) => device.get(k) ?? null, setItem: (k: string, v: string) => void device.set(k, v) };
    openPlaythrough(real, module, {}, new Date(0));
    const before = new Map(device);
    expect(before.size).toBeGreaterThan(0);
    const apart = apartStore(real);
    const resumed = openPlaythrough(apart, module, {}, new Date(1000));
    expect(resumed.ok && resumed.opened.how).toBe("resumed");
    openPlaythrough(apart, module, {}, new Date(2000), true);
    expect(device).toEqual(before);
    // What is written while measuring is read back, and without any storage it still works.
    apart.setItem("k", "v");
    expect(apart.getItem("k")).toBe("v");
    expect(apartStore(null).getItem("k")).toBeNull();
  });
});

describe("the sums", () => {
  it("leave a hitch out of the mean, and keep the screen's beats in it", () => {
    expect(steadyMean([10, 10, 10, 10, 10, 10, 10, 10, 10, 500])).toBe(10);
    // Half the frames wait for the next beat, so the mean lies between them.
    expect(steadyMean([...Array(10).fill(16), ...Array(10).fill(32)])).toBe(24);
    expect(steadyMean([])).toBeNaN();
    expect(middle([5, 1, 9])).toBe(5);
    expect(middle([])).toBeNaN();
  });

  it("make a stretch of its frames", () => {
    const s = stretchOf([...Array(19).fill(0).map(() => frame(100, { steps: 6 })), frame(300)]);
    expect(s).toMatchObject({ frames: 20, gap: 100, code: 5, steps: 6, slow: 300 });
  });

  it("weigh a change against play just before and just after it", () => {
    expect(saved(tried(), "play")).toBeCloseTo(0.4);
    expect(saved(tried(), "alone")).toBeCloseTo(0.2);
    expect(around(tried(), "play")).toBe(100);
    // The phone slowed down under the second one, so what it saves is a guess.
    expect(steady(tried(), "play")).toBe(true);
    expect(steady(tried({ before: { play: 30, alone: 25 } }), "play")).toBe(false);
    expect(steady(tried({ before: { play: 30, alone: 25 } }), "alone")).toBe(true);
  });

  it("say what takes most of a frame", () => {
    const play = result().play;
    expect(verdict({ play: { ...play, gap: 16.7 }, alone: 5 })).toMatch(/kept up/);
    expect(verdict({ play: { ...play, code: 80 }, alone: 25 })).toMatch(/own code/);
    expect(verdict({ play, alone: 85 })).toMatch(/graphics chip drawing/);
    expect(verdict({ play, alone: 25 })).toBe("75 ms of a frame is neither the game's code nor drawing alone.");
  });
});

describe("the report", () => {
  it("gives the device, where a frame goes and what each change saves", () => {
    const text = reportOf(device, [result(), result({ place: "indoors", opened: null, finish: null })]);
    for (const said of ["cottage-yard, build index-abc", "A phone", "https", "fast, as it should be", "== by-the-gate (side)", "open after 9.8 s", "100.0 ms a frame, 10.0 a second", "play 4.0, physics 2.0 in 6.0 steps, drawing calls 6.0", "75.0 ms after the last call", "== indoors", "can't say"]) expect(text).toContain(said);
    expect(text).toMatch(/No shadows +60\.0 +100\.0 +40% +20\.0 +25\.0 +20%/);
    expect(text).not.toContain("SLOWED DOWN");
  });

  it("says when a change had nothing to change, and never a saving of minus nothing", () => {
    const text = reportOf(device, [result({ tried: [tried({ label: "No people", void: "none found here" }), tried({ with: { play: 100.2, alone: 30 } })] })]);
    expect(text).toMatch(/No people +none found here/);
    expect(text).toMatch(/No shadows +100\.2 +100\.0 +0% +30\.0 +25\.0 +−20%/);
  });

  it("says when the device slowed down, and which savings that makes a guess", () => {
    const play = { ...result().play, gap: 30 };
    const text = reportOf(device, [result({ play, tried: [tried({ before: { play: 30, alone: 13 }, after: { play: 100, alone: 60 } }), tried({ label: "No mist" })] })]);
    expect(text).toContain("In play at first: 30.0 ms");
    expect(text).toMatch(/SLOWED DOWN.*up to 100\.0 ms, 10\.0 a second/);
    expect(text).toMatch(/No shadows +60\.0 +65\.0 +\?8% /);
    expect(text).toMatch(/No mist +60\.0 +100\.0 +40% /);
  });

  it("warns where the browser runs code slowly, as Safari does on plain http", () => {
    expect(codeWord(2)).toMatch(/fast/);
    expect(codeWord(42)).toMatch(/SLOW.*https/);
    expect(codeWord(15)).toMatch(/neither/);
    expect(codeSpeed(() => performance.now())).toBeGreaterThan(0);
  });
});

describe("the parts of the picture", () => {
  const named = (key: string) => Object.assign(new MeshStandardMaterial(), { customProgramCacheKey: () => key });
  const mesh = new Mesh(new BufferGeometry());

  it("are told apart by their materials, also under a room's lights", () => {
    expect(partOf(named("land-2|rooms"), mesh)).toBe("ground");
    expect(partOf(named("land-water"), mesh)).toBe("water");
    for (const key of ["sway", "leaves|rooms", "fringe"]) expect(partOf(named(key), mesh)).toBe("plants");
    expect(partOf(named("surface"), mesh)).toBe("rest");
    expect(partOf(named("surface"), new SkinnedMesh(new BufferGeometry()))).toBe("people");
    expect(partOf(new ShaderMaterial({ uniforms: { uDrift: { value: 0 }, uFlat: { value: 0 } } }), mesh)).toBe("mist");
    expect(partOf(new ShaderMaterial(), mesh)).toBe("rest");
  });
});

describe("the plans over time", () => {
  /** Frames of `gap` ms each, until `until` ms. */
  const run = (...parts: [gap: number, until: number][]) => {
    const beats: { at: number; gap: number }[] = [];
    let at = 0;
    for (const [gap, until] of parts) while (at + gap <= until) beats.push({ at: (at += gap), gap });
    return beats;
  };

  it("give the frames a second in each stretch, and leave out one cut short", () => {
    expect(rates(run([25, 10_000], [100, 25_000]), 10_000)).toEqual([40, 10]);
    expect(rates([], 10_000)).toEqual([]);
  });

  it("tell a plan that held its speed from one the phone slowed down under", () => {
    expect(kept([60, 60, 59, 60, 58, 60])).toBe("held steady: 59 a second at the end, 58 at the lowest");
    expect(kept([33, 28, 12, 10, 10, 10])).toBe("slowed down from 33: 10 a second at the end, 10 at the lowest");
    expect(kept([60])).toMatch(/too short/);
  });

  it("are reported one after another, under the device", () => {
    const report = (free: number) =>
      headed(device, [plansReport({ place: "by-the-gate", view: "side", each: 10_000, rest: 30_000, timed: [{ plan: PLANS.find((p) => p.id === "a")!, picture: "734 × 329", rates: [60, 60, 60], free, code: 1.84 }] })]);
    const text = report(60);
    for (const said of ["A phone", "== by-the-gate (side), the plans over time", "every 10 s, each plan after 30 s of rest", "Plan A: pixel ratio 1", " 60  60  60", "It held steady", "could draw 60 times a second", "Code ran in 1.8 ms"]) expect(text).toContain(said);
    // Safari halves the page's 60 in Low Power Mode, and then the figures don't show what the phone can do.
    expect(text).not.toContain(HELD);
    expect(report(30)).toContain(HELD);
  });

  it("end with the game as it is", () => {
    expect(PLANS.at(-1)!.changes).toEqual([]);
    expect(PLANS.filter((p) => p.changes.length === 0)).toHaveLength(1);
  });
});
