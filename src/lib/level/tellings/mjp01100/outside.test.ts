// The wood, the lake and the pale house from outside, by the level's rules: that nothing goes on until
// both children are there, and what is only there to play with.
import { describe, expect, it } from "vitest";
import type { LevelState, Place, Spot } from "@vanahalv/level";
import level from "../mjp01100.level";
import { FOV, ISO_OFFSET } from "../../../controls";
import { wetsBasket } from "../../../traversal/step";
import { LAND_KINDS } from "../../landscape/contract";
import { landOf, topOf } from "../../landscape/land";
import { plantsOf, TUFT, tuftsOf } from "../../landscape/planting";
import { basketNow } from "../../onArm";
import { routeFor, runAt, startRun, stepRun, type GuideRun } from "../../guidance";
import { hopOnto } from "../../onto";
import { worldTerrain } from "../../reach";
import { begin, comes, does, goes, offered, resumed } from "../../playTesting";
import { AT_HER_BERRIES } from "./house";
import { edgeAt, LANDINGS, REEDS, STRIP } from "./lake";
import { STANDS, through } from "./through";
import { ACROSS, by, SEAM } from "./way";
import { BERRIES, BOOK_STONE, BY_THE_WATER, FIRST_BERRIES, HOMEWARD, ON_THE_LIMBS, START as SET_OUT, STOPS } from "./wood";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const wood = (x: number, z: number): Place => ({ location: "wood", x, z });
const clearing = ([x, z]: readonly [number, number]): Place => ({ location: "clearing", x, z });
const boy = (s: LevelState) => s.world.companions!.boy!;
const START = begin(level);
const norm = (v: readonly [number, number, number]): readonly [number, number, number] => [v[0] / Math.hypot(...v), v[1] / Math.hypot(...v), v[2] / Math.hypot(...v)];

describe("the berry wood", () => {
  it("has berries to pick that change nothing", () => {
    const { x, z } = FIRST_BERRIES.at;
    const s = does(level, START, `pick-${FIRST_BERRIES.id}`, wood(x, z - 0.6));
    expect(s.world.solved).toEqual([]);
    expect(offered(level, s, wood(x, z - 0.6))).toBe(`pick-${FIRST_BERRIES.id}`);
  });

  it("has berries that lead from where they set out to the lake, by each place where the boy stops, and none that lead elsewhere", () => {
    // The book lies on its stone between the first two.
    const way = [[SET_OUT.x, SET_OUT.z] as const, BERRIES[0]!, [BOOK_STONE.x, BOOK_STONE.z] as const, ...BERRIES.slice(1), [BY_THE_WATER.x, BY_THE_WATER.z] as const];
    way.reduce((a, b) => (expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${a} to ${b}`).toBeLessThan(4.8), expect(b[0]).toBeLessThan(a[0]), b));
    for (const s of STOPS.slice(0, -1)) expect(Math.min(...BERRIES.map(([x, z]) => Math.hypot(x - s.x, z - s.z))), `${s.x}`).toBeCloseTo(0.8, 1);
  });

  it("offers the book and no berries in front of its stone", () => {
    const round = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
    const offers = (far: number) => round.map((a) => offered(level, START, wood(BOOK_STONE.x + far * Math.cos(a), BOOK_STONE.z + far * Math.sin(a))));
    expect(new Set(offers(0.85))).toEqual(new Set(["read:wood-book"]));
    for (const id of offers(1.6)) expect(id ?? "").not.toMatch(/^pick/);
  });

  describe("the owl", () => {
    const owl = level.guidance!.guides.find((g) => g.id === "owl")!;
    const [first, second] = ON_THE_LIMBS as [Spot, Spot];
    const route = routeFor(level, at("home-over-the-lake"), owl, wood(SEAM.bank + 1.4, 0), new Set(), () => true)!;

    it("waits on two bare limbs, over the way home", () => {
      expect(route.stops.map((s) => route.points[s])).toMatchObject([first, second]);
      expect(route.leaves).toBe(true);
      // Ahead of where they come ashore, and in the picture from there.
      expect(first.x - SEAM.bank).toBeGreaterThan(6);
      expect(first.x - SEAM.bank).toBeLessThan(11);
      for (const { z } of [first, second]) expect(Math.abs(z)).toBeLessThan(2);
    });

    it.each([-7, -4, 0, 4, 7])("is never left behind them, wherever they go home, at z %s", (z) => {
      let r: GuideRun | null = startRun(route, owl.speed);
      // It gets there first, and then waits for as long as they stand by the water.
      for (let t = 0; t < 60; t += 0.1) r = stepRun(r!, 0.1, { x: SEAM.bank + 1.4, z });
      expect(r!.phase).toBe("wait");
      for (let x = SEAM.bank + 1.4; r && x < SEAM.home; x += 0.16) {
        r = stepRun(r, 0.1, { x, z });
        // A few steps past it at most, out at the sides, by when it opens its wings.
        if (r?.phase === "wait") expect(runAt(r, { x, z }).x, `with Elli at ${x.toFixed(1)}`).toBeGreaterThan(x - 2.5);
      }
      expect(r).toBeNull();
    });
  });

  it("has the boy go ahead from stop to stop to the water, and hurry after her where she has run past him", () => {
    const at0 = { boy: wood(STOPS[0].x, STOPS[0].z) };
    expect(boy(comes(level, START, wood(STOPS[0].x, 0), "standing", at0).state).place).toMatchObject(STOPS[1]);
    expect(boy(goes(level, START, ...STOPS.map((s) => wood(s.x, 0)))).place).toMatchObject(BY_THE_WATER);
    expect(boy(comes(level, START, wood(STOPS[3].x, 0), "standing", at0).state).doing).toBe("following");
  });

  it("has him go ahead home at night too, and hurry after her there", () => {
    const s = at("home-over-the-lake");
    expect(boy(s).place).toMatchObject(HOMEWARD[0]);
    expect(boy(goes(level, s, ...HOMEWARD.map((h) => wood(h.x, 0)))).place).toMatchObject(HOMEWARD.at(-1)!);
    expect(boy(comes(level, s, wood(HOMEWARD[3].x, 0), "standing", { boy: wood(HOMEWARD[0].x, 0) }).state).doing).toBe("following");
  });

  it("holds them short of home until they have been over the lake and back", () => {
    for (const { name, state } of steps) expect([name, state.world.objects["short-of-home"]!.state === "open"]).toEqual([name, ["home-over-the-lake", "the-end"].includes(name)]);
  });

  // On a screen as wide as 2.4 to 1, wherever she can stand before that.
  it("shows nothing of home from where they are held", () => {
    const ahead = norm([-ISO_OFFSET.x, 0.9 - ISO_OFFSET.y, -ISO_OFFSET.z]);
    const right = norm([-ahead[2], 0, ahead[0]]);
    const up = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]] as const;
    const t = Math.tan((FOV.iso * Math.PI) / 360);
    const home = [...level.shapes!.filter((s) => s.id.startsWith("home")).map((s) => ({ at: s.at, size: s.size })), ...level.objects!.filter((o) => o.id.startsWith("home-fence")).map((o) => ({ at: [o.at.x, 0.5, o.at.z] as const, size: o.yaw === 90 ? ([0.2, 1, 8.2] as const) : ([8.2, 1, 0.2] as const) }))];
    const seen = new Set<string>();
    for (let ez = ACROSS[0]; ez <= ACROSS[1]; ez += 0.5) {
      for (const { at: a, size } of home) for (const i of [-0.5, 0, 0.5]) for (const j of [-0.5, 0.5]) for (const k of [-0.5, 0, 0.5]) {
        const p = [a[0] + i * size[0] - SEAM.hold - ISO_OFFSET.x, a[1] + j * size[1] - ISO_OFFSET.y, a[2] + k * size[2] - ez - ISO_OFFSET.z] as const;
        const [x, y, z] = [right, up, ahead].map((v) => p[0] * v[0]! + p[1] * v[1]! + p[2] * v[2]!) as [number, number, number];
        if (z > 0.5 && Math.abs(x / z) < t * 2.4 && Math.abs(y / z) < t) seen.add(`${a.map((n) => n.toFixed(1))} from z ${ez}`);
      }
    }
    expect([...seen]).toEqual([]);
  });

  it("ends only once the boy is there too", () => {
    const s = at("home-over-the-lake");
    const door = wood(SEAM.home, 0);
    expect(comes(level, s, door, "standing", { boy: wood(60, 0) }).state.world.ending).toBeNull();
    expect(goes(level, s, ...HOMEWARD.map((h) => wood(h.x, 0)), door).world.ending).toBe("home");
  });
});

describe("the lake", () => {
  it("has shores that wind, and that she and the boy can walk along in the shallows", () => {
    for (const side of ["wood", "far"] as const) {
      const strips = (what: string) => level.shapes!.filter((s) => s.id.startsWith(`${what}-${side}-`)).map((s) => topOf(s));
      const edges = strips("shallows").map((_, i) => edgeAt(side, ACROSS[0] + STRIP * (i + 0.5)));
      expect(Math.max(...edges) - Math.min(...edges)).toBeGreaterThan(1.5);
      for (const what of ["shallows", "drop"]) {
        const tops = strips(what);
        for (let i = 1; i < tops.length; i++) for (const x of [Math.max(tops[i]!.x0, tops[i - 1]!.x0), Math.min(tops[i]!.x1, tops[i - 1]!.x1)]) {
          const y = (n: number) => tops[n]!.a + tops[n]!.bx * x;
          expect(Math.abs(y(i) - y(i - 1))).toBeLessThan(0.3);
        }
      }
    }
  });

  it("is bare by the water and overgrown above it, but for where they step on and off: there it is bare, with nothing in the way", () => {
    const land = landOf(level)!;
    const peat = (x: number, z: number) => land.kinds(x, z)[LAND_KINDS.indexOf("peat")]!;
    const { data, count } = tuftsOf(level, land);
    const grown = [...plantsOf(level, land), ...Array.from({ length: count }, (_, i) => ({ id: "tuft", x: data[i * TUFT]!, z: data[i * TUFT + 2]! }))];
    for (const [side, bank, out] of [["wood", SEAM.bank, -1], ["far", SEAM.farBank, 1]] as const) {
      for (let z = -1; z <= 1; z += 0.25) for (const off of [0.35, 0.7, 1.5, 2.5]) expect(peat(bank + out * off, z), `${side} ${off}, ${z}`).toBeGreaterThan(0.8);
      expect(grown.filter((p) => Math.abs(p.z) < 1 && (p.x - bank) * out > 0.35 && (p.x - bank) * out < 3).map((p) => p.id), side).toEqual([]);
      for (let z = ACROSS[0] + 0.5; z < ACROSS[1]; z += 0.5) expect(peat(bank - out * 2.5, z), `${side} ${z}`).toBeLessThan(0.05);
      expect(grown.filter((p) => p.id === "sedge" && (p.x - bank) * out > -1 && (p.x - bank) * out < 6).length, side).toBeGreaterThan(60);
    }
  });
});

describe("the ducks", () => {
  const BESIDE = wood(SEAM.bank + 0.4, REEDS.wood.z + 1);
  const there = goes(level, START, ...STOPS.map((s) => wood(s.x, 0)));

  it("are called from close by, by both", () => {
    expect(offered(level, there, BESIDE)).toBe("call-the-ducks");
    expect(offered(level, there, wood(SEAM.bank + 6, 0))).not.toBe("call-the-ducks");
    expect(offered(level, there, BESIDE, undefined, { boy: wood(42, 0) })).toBeNull();
  });

  it("are the only way over: with the basket on her arm she wades out from either side, and nowhere across", () => {
    for (const s of [START, at("the-ducks-are-called"), at("over-the-lake"), at("out-in-the-night"), at("home-over-the-lake")]) {
      expect(basketNow(level, s.world)).not.toBeNull();
      const t = worldTerrain(level, s.world);
      const step = 0.25;
      for (const [from, to] of [[SEAM.bank, SEAM.farBank], [SEAM.farBank, SEAM.bank]] as const) {
        // Everywhere she gets to on foot, in the air or not, from anywhere on this bank.
        const goes = Math.sign(to - from) * step;
        const reached = new Set<string>();
        const next = Array.from({ length: (ACROSS[1] - ACROSS[0]) / step + 1 }, (_, i): readonly [number, number] => [0, i]);
        let furthest = 0;
        for (let spot = next.pop(); spot; spot = next.pop()) {
          const [i, k] = spot;
          const key = `${i},${k}`;
          const [x, z] = [from + i * goes, ACROSS[0] + k * step];
          if (i < 0 || reached.has(key) || z < ACROSS[0] || z > ACROSS[1] || wetsBasket(t, { x, y: 0.3, z })) continue;
          reached.add(key);
          furthest = Math.max(furthest, i * step);
          next.push([i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]);
        }
        expect(furthest).toBeGreaterThan(2);
        expect(furthest).toBeLessThan(7);
      }
    }
  });

  it("carry nobody over alone, and both together", () => {
    const s = at("the-ducks-are-called");
    const on = wood(LANDINGS.wood.x, 0);
    expect(comes(level, s, on, "standing", { boy: wood(31, 0) }).state.world.solved).not.toContain("over-the-lake");
    const over = comes(level, s, on).state;
    expect(over.world.solved).toContain("over-the-lake");
    expect(resumed(level, over).checkpoint).toBe("on-the-far-bank");
  });

  it("carry them once she only touches them, from the water at their sides or at their end, and she gets up on her side of them first", () => {
    for (const [name, side, bank, out] of [["the-ducks-are-called", "wood", SEAM.bank, -1], ["home-over", "far", SEAM.farBank, 1]] as const) {
      const s = side === "wood" ? at(name) : does(level, at("out-in-the-night"), "call-the-ducks", clearing([SEAM.farBank - 1, REEDS.far.z + 0.8]));
      const [location, x] = [side === "wood" ? "wood" : "clearing", LANDINGS[side].x];
      const boy = { boy: { location, x: bank - out * 0.6, z: -0.4 } };
      const counts = (dx: number, z: number, y = 0) => comes(level, s, { location, x: x + dx, y, z }, "standing", boy).happened.length > 0;
      for (const [dx, z] of [[0, 1.2], [0.6, -1.2], [-0.6, 1.2], [out * 1.42, 0], [out * 1.4, 0.8], [-out * 1.1, 0], [0, -0.9]] as const) expect(counts(dx, z, -0.4), `${side} ${dx}, ${z}`).toBe(true);
      // On the bank before them, and in the water beside them.
      for (const [dx, z] of [[-out * 1.5, 0], [0, 1.6], [out * 1.8, 0]] as const) expect(counts(dx, z), `${side} ${dx}, ${z}`).toBe(false);
      const ride = level.moments!.find((m) => m.id === `over-from-${side}`)!;
      const { onto } = ride.beats[0]!.elli!;
      const boys = ride.beats[0]!.walk!.boy!;
      for (const [dx, z] of [[0, 1.2], [out * 0.45, -1.2], [out * 1.42, 0], [out * 0.45, -0.6]] as const) {
        const { to } = hopOnto(onto!, { x: x + dx, y: -0.4, z })!;
        expect(to.y).toBe(0);
        expect(Math.hypot(to.x - boys.x, to.z - boys.z)).toBeGreaterThan(0.45);
        expect(Math.max(Math.abs(to.x - x) - 1.2, Math.abs(to.z) - 1)).toBeLessThan(-0.15);
      }
      // One who stands on them well enough already stays where she is.
      expect(hopOnto(onto!, { x: x - out * 0.4, y: 0, z: 0.3 })).toBeNull();
    }
  });

  it("sleep on the far side by the time they come out, and are called again", () => {
    const s = at("out-in-the-night");
    expect(s.world.objects.flock).toMatchObject({ state: "asleep", place: { location: "clearing", ...REEDS.far } });
    expect(offered(level, s, clearing([SEAM.farBank - 1, REEDS.far.z + 0.8]))).toBe("call-the-ducks");
  });
});

describe("the pale house", () => {
  const s = at("over-the-lake");
  const WALL = clearing(STANDS.atTheWall);
  const away = { boy: clearing([2, 0]) };
  const beside = { boy: { location: "clearing", ...by(3.45, 0.5) } };

  it("has nobody answer one child alone, however much she eats", () => {
    let now = s;
    for (let i = 0; i < 4; i++) now = does(level, now, "break-off-a-piece", WALL, undefined, away);
    now = comes(level, now, WALL, "standing", away).state;
    expect(now.world.solved).not.toContain("walls-torn");
    expect(now.world.objects["house-door"]!.state).toBe("shut");
  });

  it("opens once both are at it, whoever comes last", () => {
    expect(comes(level, s, WALL, "standing", beside).state.world.solved).not.toContain("walls-torn");
    const bitten = does(level, s, "break-off-a-piece", WALL, undefined, away);
    const open = comes(level, bitten, WALL, "standing", beside).state;
    expect(open.world.solved).toContain("walls-torn");
    expect(open.world.objects["house-door"]!.state).toBe("open");
    // She picks from then on, however long they stay outside.
    expect(open.world.companions!["old-woman"]).toMatchObject({ doing: "waiting", place: { location: "clearing", ...AT_HER_BERRIES }, stays: { does: "pick" } });
  });

  it("gives what is said at the door, one thing after another, 4 seconds at least before the next", () => {
    const { beats } = level.moments!.find((m) => m.id === "she-asks-them-in")!;
    const said: { quote: string; seconds: number }[] = [];
    for (const b of beats) {
      if (b.quote) said.push({ quote: b.quote, seconds: 0 });
      if (said.length > 0) said.at(-1)!.seconds += b.seconds;
    }
    expect(said.map((s) => s.quote)).toEqual(["my-walls", "come-in", "a-finger"]);
    // The last goes on after the moment, over play.
    for (const s of said.slice(0, -1)) expect(s.seconds, s.quote).toBeGreaterThanOrEqual(4);
  });

  it("waits for the boy at the end too, with its door open until he is out", () => {
    const out = clearing([by(6.6, 0).x, by(0, 1.6).z]);
    const alone = comes(level, at("the-way-out"), out, "standing", { boy: { location: "room", ...by(0, -0.6) } }).state;
    expect([alone.world.solved.includes("out-of-the-house"), alone.world.objects["house-door"]!.state]).toEqual([false, "open"]);
    const both = comes(level, alone, out).state;
    expect([both.world.solved.includes("out-of-the-house"), both.world.objects["house-door"]!.state]).toEqual([true, "shut"]);
  });
});
