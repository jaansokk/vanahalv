// The figures that go with Elli: they follow about a metre apart at her walk or run, wait when she
// doubles back, keep off her lane in a side view and step aside for her everywhere, go round what is
// in their way, hurry when they fall behind, and walk in again from out of sight when they are left
// far behind. They wait where they are told to, leave and come back, and a restore stands exactly
// those present beside her. The outings (./companionsTesting.ts) check at every frame that nobody
// passes through anybody or anything, or is seen to jump.
import { afterEach, describe, expect, it } from "vitest";
import { setBody, ELLI, ADULT } from "../traversal/body";
import { elliParts, figureParts, nearest, restingParts } from "./bodies";
import { COMPANIONS, companionTurns, companyParts, gather, join, standsOf } from "./companions";
import { BEASTS, cameraOf, distances, DT, FIVE, frame, goTo, outing, RUN, stand, started, WALK, walker, walkLevel, wander, type Outing } from "./companionsTesting";
import type { Id, Outcome, ShapeDef, Spot } from "./contract";
import { iceAt } from "../traversal/ice";
import causeway from "./fixtures/mist-causeway.level";
import { laneRoom, WALKS } from "./ground";
import { figureInFrame } from "./companions";
import { worldTerrain } from "./reach";
import { round, TURNING } from "../turning";
import { applyOutcome, reach, restoreSave, returnToCheckpoint, snapshot } from "./state";

/** A block standing on the ground. */
const block = (id: string, x: [number, number], z: [number, number], h = 2): ShapeDef => ({ id, at: [(x[0] + x[1]) / 2, h / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], h, z[1] - z[0]] });

/** What the level tells its companions. */
const tell = (o: Outing, outcome: Outcome) => {
  const r = applyOutcome(o.module, o.state, outcome, null, "word", standsOf(o.module, o.company));
  expect(r.events.filter((e) => e.kind === "error")).toEqual([]);
  o.state = r.state;
  o.company = join(o.company, r.events);
};

const from = (o: Outing, id: Id, p: Spot) => Math.hypot(walker(o, id).x - p.x, walker(o, id).z - p.z);
const spots = (o: Outing) => o.company.walkers.map((w) => ({ id: w.id, x: w.x, z: w.z }));
/** Elli in the air over `metres` along x, as in a running jump. */
const jump = (o: Outing, metres: number) => {
  for (let i = 0; i < metres / (RUN() * DT); i++) frame(o, RUN(), 0, false);
};
const DITCH = { hazards: [{ id: "ditch", area: { x: [20, 21.5] as const, z: [-9, 9] as const }, fail: "t" }] };

afterEach(() => setBody(ELLI.scale));

describe("following", () => {
  for (const [how, speed, from, to] of [
    ["walks in a yard", WALK, "start", { x: 5, z: 0 }],
    ["runs in a yard", RUN, "start", { x: 5, z: 6 }],
    ["walks on a lane", WALK, "on-lane", { x: 26, z: 0 }],
    ["runs on a lane", RUN, "on-lane", { x: 36, z: 0 }],
  ] as const) {
    it(`keeps about a metre apart behind her as she ${how}, and closes up when she stands`, () => {
      const o = outing(walkLevel(), from);
      expect(goTo(o, to, speed())).toBeLessThan(0.1);
      // Moving, each is less than a metre behind its place.
      distances(o).forEach((d, i) => expect(d).toBeLessThan((i + 1) * COMPANIONS.apart + 1));
      stand(o, 2);
      distances(o).forEach((d, i) => {
        expect(d).toBeGreaterThan((i + 1) * COMPANIONS.apart - 0.3);
        expect(d).toBeLessThan((i + 1) * COMPANIONS.apart + 0.45);
      });
      expect(o.wrong).toEqual([]);
    });
  }

  it("goes at her pace: a run when she runs, a walk when she walks", () => {
    const o = outing(walkLevel(), "on-lane");
    goTo(o, { x: 22, z: 0 }, WALK());
    for (const w of o.company.walkers) expect(w.speed).toBeCloseTo(WALK(), 1);
    goTo(o, { x: 34, z: 0 }, RUN());
    for (const w of o.company.walkers) expect(w.speed).toBeCloseTo(RUN(), 1);
    stand(o, 2);
    for (const w of o.company.walkers) expect(w.speed).toBe(0);
  });

  it("goes over ice at a walk, however fast Elli goes, and comes on at her pace beyond it", () => {
    const sheet: ShapeDef = { id: "sheet", at: [24, -0.04, 0], size: [6, 0.08, 5], ice: true };
    const o = outing(walkLevel({ shapes: [sheet] }), "on-lane");
    const { ice } = worldTerrain(o.module, o.state.world);
    let [on, off] = [0, 0];
    const was = new Map<Id, Spot>();
    o.watch = () => {
      for (const w of o.company.walkers) {
        const before = was.get(w.id);
        const went = before ? Math.hypot(w.x - before.x, w.z - before.z) / DT : 0;
        if (before && iceAt(ice, { ...before, y: 0 })) on = Math.max(on, went);
        else off = Math.max(off, went);
        was.set(w.id, { x: w.x, z: w.z });
      }
    };
    goTo(o, { x: 38, z: 0 }, RUN());
    expect(on).toBeGreaterThan(0.5);
    expect(on).toBeLessThanOrEqual(WALK() + 0.02);
    expect(off).toBeGreaterThan(RUN() * 0.9);
    expect(o.wrong).toEqual([]);
  });

  it("waits when she doubles back, and follows her the other way in the order they then stand", () => {
    const o = outing(walkLevel(), "on-lane");
    goTo(o, { x: 28, z: 0 }, RUN());
    stand(o, 2);
    const before = spots(o);
    const first = o.company.file[0];
    // Back past the first three, who stand where they were.
    goTo(o, { x: 24.5, z: 0 }, WALK());
    for (const b of before) expect(Math.hypot(walker(o, b.id).x - b.x, walker(o, b.id).z - b.z)).toBeLessThan(0.3);
    goTo(o, { x: 16, z: 0 }, WALK());
    stand(o, 2);
    expect(o.company.file[4]).toBe(first);
    expect(o.company.walkers.every((w) => w.x > o.feet.x)).toBe(true);
    expect(o.wrong).toEqual([]);
  });

  it("stops at a ditch she jumps, and the group never waits for whoever can't follow", () => {
    const o = outing(walkLevel(DITCH), "on-lane");
    goTo(o, { x: 19.4, z: 0 }, RUN());
    jump(o, 2.6);
    stand(o, 3);
    expect(o.company.walkers.every((w) => w.x < 20)).toBe(true);
    // Nor do they pace about at its edge.
    const before = spots(o);
    let paced = 0;
    for (let i = 0; i < 240; i++) {
      const was = spots(o);
      frame(o, 0, 0);
      was.forEach((b) => (paced += Math.hypot(walker(o, b.id).x - b.x, walker(o, b.id).z - b.z)));
    }
    expect(paced).toBeLessThan(1);
    expect(before).toHaveLength(5);
    expect(o.wrong).toEqual([]);
  });
});

describe("animals", () => {
  const beasts = (at: Id) => outing(walkLevel({ companions: BEASTS }), at);
  const yawOf = (a: Spot, b: Spot) => (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI;

  it("keep with her as any other does", () => {
    for (const [speed, at, to] of [[WALK, "start", { x: 5, z: 0 }], [RUN, "on-lane", { x: 36, z: 0 }]] as const) {
      const o = beasts(at);
      goTo(o, to, speed());
      distances(o).forEach((d, i) => expect(d).toBeLessThan((i + 1) * COMPANIONS.apart + 1));
      stand(o, 2.5);
      distances(o).forEach((d, i) => expect(d).toBeLessThan((i + 1) * COMPANIONS.apart + 0.45));
      expect(o.wrong).toEqual([]);
    }
  });

  it("step round before they set off the other way, never spinning where they stand", () => {
    const o = beasts("on-lane");
    goTo(o, { x: 28, z: 0 }, WALK());
    stand(o, 3);
    const cow = companionTurns(o.module, "cow")!;
    let was = walker(o, "cow");
    let turned = 0;
    let stepped = 0;
    o.watch = () => {
      const w = walker(o, "cow");
      const by = Math.abs(round(was.yaw, w.yaw));
      turned += by;
      if (w.turning) stepped++;
      // It goes nowhere while it faces away from its way.
      if (w.turning && w.doing === "following") expect(Math.hypot(w.x - was.x, w.z - was.z)).toBeLessThan(0.02);
      if (w.speed < 0.05 && !w.turning) expect(by).toBeLessThan(cow.rate * DT * 1.01);
      was = w;
    };
    goTo(o, { x: 14, z: 0 }, WALK());
    expect(turned).toBeGreaterThan(120);
    expect(stepped * DT).toBeGreaterThan(0.5);
    expect(o.wrong).toEqual([]);
  });

  it("look at her with their heads as she goes about them, and turn only once that isn't enough", () => {
    const o = outing(walkLevel({ companions: [BEASTS[0]!] }));
    stand(o, 3);
    const w = walker(o, "wolf");
    expect(Math.abs(round(w.yaw + w.look, yawOf(w, o.feet)))).toBeLessThan(TURNING.enough);
    // She goes about it, as far from it as she is: a little way, and then half round it.
    const [far, from] = [Math.hypot(o.feet.x - w.x, o.feet.z - w.z), yawOf(w, o.feet)];
    const goesRound = (degrees: number) => {
      for (let i = 1; i <= degrees / 10; i++) goTo(o, { x: w.x + Math.sin(((from + i * 10) * Math.PI) / 180) * far, z: w.z + Math.cos(((from + i * 10) * Math.PI) / 180) * far }, WALK(), 0.1);
      stand(o, 1.5);
      const then = walker(o, "wolf");
      expect(Math.hypot(then.x - w.x, then.z - w.z)).toBeLessThan(0.05);
      expect(Math.abs(round(then.yaw + then.look, yawOf(then, o.feet)))).toBeLessThan(TURNING.enough);
      return Math.abs(round(w.yaw, then.yaw));
    };
    expect(goesRound(40)).toBeLessThan(1);
    expect(goesRound(180)).toBeGreaterThan(60);
  });

  for (const [seed, at, x, z] of [
    [3, "start", [-12, 5], [-7, 7]],
    [27, "start", [-12, 5], [-7, 7]],
    [11, "on-lane", [8, 38], [-2, 2]],
  ] as const) {
    it(`go the way they face, but to make way, wherever she walks and runs from ${at} (${seed})`, { timeout: 20_000 }, () => {
      const o = beasts(at);
      let was = new Map(o.company.walkers.map((w) => [w.id, w]));
      let [all, aside] = [0, 0];
      o.watch = () => {
        for (const w of o.company.walkers) {
          const b = was.get(w.id);
          const went = b ? Math.hypot(w.x - b.x, w.z - b.z) : 0;
          if (!b || went > 0.2) continue;
          all += went;
          if (went > 0.2 * DT && Math.abs(round(w.yaw, yawOf(b, w))) > 60) aside += went;
        }
        was = new Map(o.company.walkers.map((w) => [w.id, w]));
      };
      expect(wander(o, seed, 10, x, z)).toBeLessThan(0.3);
      expect(all).toBeGreaterThan(50);
      expect(aside / all).toBeLessThan(0.04);
      expect(o.wrong).toEqual([]);
    });
  }
});

describe("keeping out of Elli's way", () => {
  it("keeps off her lane in a side view, behind it where there is ground, so she never meets one", () => {
    const o = outing(walkLevel(), "on-lane");
    o.watch = (x) => x.company.walkers.forEach((w) => expect(Math.abs(w.z)).toBeGreaterThanOrEqual(laneRoom() - 1e-6));
    for (const x of [30, 22, 35, 12]) expect(goTo(o, { x, z: 0 }, RUN())).toBeLessThan(0.1);
    expect(o.company.walkers.every((w) => w.z < 0)).toBe(true);
    expect(o.wrong).toEqual([]);
  });

  it("walks before the lane where a wall stands behind it", () => {
    const o = outing(walkLevel({ shapes: [block("house", [22, 28], [-2.5, -0.6])] }), "on-lane");
    expect(goTo(o, { x: 34, z: 0 }, RUN())).toBeLessThan(0.1);
    stand(o, 5);
    expect(distances(o)[4]).toBeLessThan(6);
    expect(o.wrong).toEqual([]);
  });

  it("goes behind the lane as she comes onto it from a yard", () => {
    const o = outing(walkLevel());
    goTo(o, { x: 3, z: 3 }, RUN());
    goTo(o, { x: 6.5, z: 0 }, RUN());
    goTo(o, { x: 20, z: 0 }, RUN());
    stand(o, 2);
    for (const w of o.company.walkers) expect(w.z).toBeCloseTo(-WALKS.lane, 1);
    expect(o.wrong).toEqual([]);
  });

  for (const [how, speed] of [
    ["walks", WALK],
    ["runs", RUN],
  ] as const) {
    it(`steps aside as she ${how} back through the whole file in an isometric view, and costs her nothing`, () => {
      const o = outing(walkLevel());
      goTo(o, { x: 5, z: 0 }, speed());
      stand(o, 2);
      // As long as it takes with nobody there, and a tenth of a second.
      expect(goTo(o, { x: -8, z: 0 }, speed(), 0.1)).toBeLessThan(0.1);
      expect(o.wrong).toEqual([]);
    });
  }

  it("lets her out of a passage they followed her into, where there is no room to step aside", () => {
    const o = outing(walkLevel({ shapes: [block("north", [-9, -1], [-3, -0.65]), block("south", [-9, -1], [0.65, 3]), block("end", [-10, -9], [-3, 3])] }));
    goTo(o, { x: 5, z: 0 }, WALK());
    goTo(o, { x: 5, z: 5 }, RUN());
    goTo(o, { x: 0, z: 5 }, RUN());
    goTo(o, { x: 0, z: 0 }, RUN());
    expect(goTo(o, { x: -8, z: 0 }, RUN())).toBeLessThan(0.1);
    stand(o, 2);
    // All five are in the passage with her, between her and the way out.
    expect(o.company.walkers.filter((w) => w.x < -1)).toHaveLength(5);
    expect(goTo(o, { x: 4, z: 0 }, RUN(), 1)).toBeLessThan(0.1);
    expect(o.wrong).toEqual([]);
  });

  it("steps aside as she slides along a wall she pushes at, though it stands behind the way she pushes", () => {
    const o = outing(walkLevel({ shapes: [block("wall", [0, 0.3], [-8, 8])] }));
    o.feet = { x: -0.27, y: 0, z: 4 };
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: -0.67, z: 2.5 } }, ...Object.fromEntries(["birch", "cedar", "dogwood", "elm"].map((id) => [id, { doing: "away" }])) } });
    stand(o, 6);
    // Mostly into the wall and a little along it, past the one that waits by it.
    for (let i = 0; i < 4 / DT; i++) frame(o, 0.92 * RUN(), -0.39 * RUN());
    expect(o.feet.z).toBeLessThan(0);
    expect(o.wrong).toEqual([]);
  });

  // Seeds of a longer walk that found her held against the yard's fence and the hut, and others.
  for (const [seed, at, x, z] of [
    [1010, "start", [-13, 14], [-6, 6]],
    [1046, "start", [-13, 14], [-6, 6]],
    [2058, "start", [-13, 14], [-6, 6]],
    [3, "by-the-bell", [30, 47], [-6, 6]],
    [2, "on-the-causeway", [-6, 15], [0, 0]],
  ] as const) {
    it(`never holds her for long, nor passes through anyone, wherever she walks and runs from ${at} (${seed})`, { timeout: 20_000 }, () => {
      const o = outing(causeway, at);
      expect(wander(o, seed, 10, x, z)).toBeLessThan(0.3);
      expect(o.wrong).toEqual([]);
    });
  }

  it("makes way through a passage hardly wider than itself, round its corner, however often she turns back", { timeout: 20_000 }, () => {
    // Behind and beside a hut, 0.83 m and 0.93 m wide.
    const level = walkLevel({ shapes: [block("fence-north", [-12.1, 0], [-7.1, -6.925]), block("fence-west", [-12.1, -11.925], [-7, 7]), block("hut", [-11, -8], [-6.1, -3.5])] });
    const round: [number, number][] = [[-7, -6.7], [-8.5, -6.7], [-10, -6.7], [-11.4, -6.6], [-11.45, -5], [-11.45, -3], [-9.5, -2.8], [-7, -3], [-7, -5]];
    let n = 77;
    const draw = () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (let run = 0; run < 5; run++) {
      const o = outing(level);
      goTo(o, { x: -7, z: -3 }, RUN());
      goTo(o, { x: -7, z: -6.7 }, RUN());
      let at = 0;
      let way = 1;
      for (let leg = 0; leg < 20; leg++) {
        if (draw() < 0.4) way = -way;
        at = (at + way + round.length) % round.length;
        const [x, z] = round[at]!;
        if (draw() < 0.2) stand(o, 2 * draw());
        expect(goTo(o, { x, z }, draw() < 0.6 ? RUN() : WALK(), 1.5), `run ${run}, leg ${leg}, to ${x}, ${z}`).toBeLessThan(0.1);
      }
      expect(o.wrong).toEqual([]);
    }
  });

  it("goes to its place through a door that is only too low for others", () => {
    const wall = (id: string, z: [number, number], y: [number, number] = [0, 2.2]): ShapeDef => ({ id, at: [1.1, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [0.2, y[1] - y[0], z[1] - z[0]] });
    // 1.3 m under the lintel: room for ash, but not for the tall one, wherever that is.
    const shapes = [wall("left", [-20, -0.45]), wall("right", [0.45, 20]), wall("lintel", [-0.45, 0.45], [1.3, 2.2])];
    const tall = { id: "tall", name: "t", asset: "made:man-plain", height: 1.8, starts: "away" as const };
    const o = outing(walkLevel({ shapes, companions: [FIVE[0]!, tall] }));
    goTo(o, { x: -2, z: 4 }, WALK(), 5);
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: 3, z: 3 } } } });
    stand(o, 14);
    expect(from(o, "ash", { x: 3, z: 3 })).toBeLessThan(0.15);
    expect(o.wrong).toEqual([]);
  });

  it("gives up while she stands in the only doorway to its place, and goes there once she has left it", () => {
    const wall = (id: string, z: [number, number]): ShapeDef => block(id, [2, 2.2], z);
    const o = outing(walkLevel({ shapes: [wall("left", [-8, -0.45]), wall("right", [0.45, 8])], companions: [FIVE[0]!] }));
    goTo(o, { x: 2.1, z: 0 }, WALK(), 5);
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: 5, z: 3 } } } });
    stand(o, 10);
    expect(walker(o, "ash").x).toBeLessThan(2);
    const kept = spots(o);
    // A step isn't enough: it doesn't set off anew each time she stirs.
    goTo(o, { x: 2.4, z: 0 }, WALK(), 2);
    stand(o, 3);
    expect(from(o, "ash", kept[0]!)).toBeLessThan(0.1);
    goTo(o, { x: 4.5, z: -3 }, WALK(), 8);
    stand(o, 6);
    expect(from(o, "ash", { x: 5, z: 3 })).toBeLessThan(0.15);
    expect(o.wrong).toEqual([]);
  });

  it("goes there by the doorway however soon she has gone on from it, and whether or not it had given up by then", { timeout: 60_000 }, () => {
    const wall = (id: string, z: [number, number]): ShapeDef => block(id, [2, 2.2], z);
    const left: string[] = [];
    for (const speed of [WALK(), RUN()]) {
      for (let waits = 0; waits < 5; waits += 0.2) {
        const o = outing(walkLevel({ shapes: [wall("left", [-8, -0.45]), wall("right", [0.45, 8])], companions: [FIVE[0]!] }));
        goTo(o, { x: 2.1, z: 0 }, WALK(), 5);
        tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: 5, z: 3 } } } });
        stand(o, waits);
        goTo(o, { x: 4.5, z: -3 }, speed, 3);
        stand(o, 12);
        if (from(o, "ash", { x: 5, z: 3 }) > 0.15) left.push(`${waits.toFixed(1)} s at ${speed.toFixed(1)} m/s`);
        expect(o.wrong).toEqual([]);
      }
    }
    expect(left).toEqual([]);
  });

  it("goes there too once she has only stepped from the doorway to beside it", () => {
    const wall = (id: string, z: [number, number]): ShapeDef => block(id, [2, 2.2], z);
    const o = outing(walkLevel({ shapes: [wall("left", [-8, -0.45]), wall("right", [0.45, 8])], companions: [FIVE[0]!] }));
    goTo(o, { x: 2.1, z: 0 }, WALK(), 5);
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: 5, z: 3 } } } });
    stand(o, 10);
    goTo(o, { x: 2.75, z: -0.65 }, WALK());
    expect(Math.hypot(o.feet.x - 2.1, o.feet.z)).toBeLessThan(COMPANIONS.again);
    stand(o, 12);
    expect(from(o, "ash", { x: 5, z: 3 })).toBeLessThan(0.15);
    expect(o.wrong).toEqual([]);
  });

  it("gives up where another waits in the only doorway, and shoves no more, whatever she does", () => {
    const wall = (id: string, z: [number, number]): ShapeDef => block(id, [2, 2.2], z);
    const o = outing(walkLevel({ shapes: [wall("left", [-8, -0.45]), wall("right", [0.45, 8])], companions: [FIVE[0]!, FIVE[1]!] }));
    tell(o, { companions: { ash: { doing: "waiting" }, birch: { doing: "waiting", place: { location: "yard", x: 2.1, z: 0 } } } });
    stand(o, 8);
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: 5, z: 3 } } } });
    stand(o, 15);
    expect(walker(o, "ash").x).toBeLessThan(2);
    const kept = spots(o);
    goTo(o, { x: -3, z: 2 }, WALK());
    stand(o, 10);
    for (const { id, ...at } of kept) expect(from(o, id, at), id).toBeLessThan(0.05);
    expect(o.wrong).toEqual([]);
  });

  it("comes in at a door to beside her when she stands on the very spot where it is to wait, and onto it once she has left it", () => {
    const wall = (id: string, z: [number, number]): ShapeDef => block(id, [2, 2.2], z);
    // The door is well to a side of the straight way there.
    const o = outing(walkLevel({ shapes: [wall("left", [-8, 2.5]), wall("right", [3.5, 8])], companions: [FIVE[0]!] }));
    const place = { x: 5, z: 0 };
    // She runs ahead to it, and it is told to come there only then, from the other side of the wall.
    tell(o, { companions: { ash: { doing: "waiting" } } });
    goTo(o, { x: 2.1, z: 3 }, RUN());
    goTo(o, place, RUN());
    expect(walker(o, "ash").x).toBeLessThan(2);
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", ...place } } } });
    stand(o, 15);
    expect(from(o, "ash", place)).toBeLessThan(laneRoom() + 0.3);
    // It stays there for as long as she does.
    const kept = spots(o);
    stand(o, 5);
    expect(from(o, "ash", kept[0]!)).toBeLessThan(0.1);
    goTo(o, { x: 5, z: -3 }, WALK());
    stand(o, 4);
    expect(from(o, "ash", place)).toBeLessThan(0.15);
    expect(o.wrong).toEqual([]);
  });

  it("steps back to where it was told to wait once she has gone by", () => {
    const o = outing(walkLevel());
    tell(o, { companions: { ash: { doing: "waiting", place: { location: "yard", x: 3, z: 0 } } } });
    stand(o, 5);
    expect(from(o, "ash", { x: 3, z: 0 })).toBeLessThan(0.1);
    let aside = 0;
    o.watch = (x) => (aside = Math.max(aside, Math.abs(walker(x, "ash").z)));
    expect(goTo(o, { x: 5.5, z: 0 }, RUN(), 0.2)).toBeLessThan(0.1);
    expect(aside).toBeGreaterThan(0.5);
    goTo(o, { x: 5.5, z: 5 }, RUN());
    stand(o, 2);
    expect(from(o, "ash", { x: 3, z: 0 })).toBeLessThan(0.1);
    expect(o.wrong).toEqual([]);
  });

  it("holds for the grown Elli's wider body too", () => {
    setBody(ADULT.scale);
    const o = outing(walkLevel());
    goTo(o, { x: 5, z: 0 }, RUN());
    expect(goTo(o, { x: -8, z: 0 }, RUN(), 0.2)).toBeLessThan(0.1);
    goTo(o, { x: 25, z: 0 }, RUN());
    goTo(o, { x: 15, z: 0 }, RUN());
    expect(o.wrong).toEqual([]);
  });
});

describe("going round and catching up", () => {
  it("goes round a post, a house's corner and through a doorway a metre wide", () => {
    const o = outing(walkLevel({ shapes: [block("post", [-2, -1], [-0.5, 0.5]), block("house", [1, 3.5], [-3, 1.6]), block("wall-north", [4.6, 4.9], [-8, 3.5]), block("wall-south", [4.6, 4.9], [4.5, 8])] }));
    goTo(o, { x: 0, z: 4 }, RUN());
    goTo(o, { x: 5.6, z: 4 }, RUN());
    goTo(o, { x: 5.6, z: -4 }, RUN());
    stand(o, 6);
    expect(distances(o)[4]).toBeLessThan(6);
    expect(o.wrong).toEqual([]);
  });

  it("goes round a fixed figure and a thing put down that are lower than a step", () => {
    const low = { id: "hen", name: "t", asset: "library:human_king", location: "lane", at: { x: 20, z: -0.75 }, height: 0.3 };
    const o = outing(walkLevel({ actors: [low], objects: [{ id: "crate", name: "t", location: "lane", at: { x: 25, z: -0.75 }, carry: true, boxes: [{ at: [0, 0.1, 0], size: [0.3, 0.2, 0.3] }] }] }), "on-lane");
    const things = [...figureParts(o.module), ...restingParts(o.module, o.state.world)];
    expect(things).toHaveLength(2);
    let least = Infinity;
    o.watch = (x) => { for (const p of companyParts(x.module, x.company)) for (const t of things) least = Math.min(least, nearest([p], t)); };
    goTo(o, { x: 34, z: 0 }, WALK());
    stand(o, 4);
    expect(least).toBeGreaterThanOrEqual(0);
    expect(o.wrong).toEqual([]);
    // And all of them came by.
    for (const w of o.company.walkers) expect(w.x).toBeGreaterThan(27);
  });

  it("hurries at 4 m/s when it is more than 2 m behind its place, until it is back in it", () => {
    const o = outing(walkLevel(), "on-lane");
    goTo(o, { x: 22, z: 0 }, RUN());
    tell(o, { companions: { ash: { doing: "waiting" } } });
    goTo(o, { x: 29, z: 0 }, RUN());
    tell(o, { companions: { ash: { doing: "following" } } });
    let fastest = 0;
    o.watch = (x) => (fastest = Math.max(fastest, walker(x, "ash").speed));
    stand(o, 0.4);
    expect(walker(o, "ash").hurries).toBe(true);
    stand(o, 3);
    expect(fastest).toBeGreaterThan(3.7);
    expect(fastest).toBeLessThanOrEqual(COMPANIONS.hurry * 1.02);
    expect(walker(o, "ash")).toMatchObject({ hurries: false, speed: 0 });
    expect(o.wrong).toEqual([]);
  });

  it("walks in from outside the frame once it is over 10 m away and has been out of the frame for 2 s", () => {
    const o = outing(walkLevel(DITCH), "on-lane");
    goTo(o, { x: 19.4, z: 0 }, RUN());
    jump(o, 2.6);
    const moved = new Map<Id, { from: number; seen: boolean; after: number }>();
    const out = new Map<Id, number>();
    const shows = (x: Outing, w: { id: Id; x: number; y: number; z: number }) => figureInFrame(cameraOf(x), w, FIVE.find((c) => c.id === w.id)!.height!);
    o.watch = (x) => {
      for (const w of x.company.walkers) {
        if (moved.has(w.id)) continue;
        if (w.x > 20) moved.set(w.id, { from: x.feet.x - w.x, seen: shows(x, w), after: out.get(w.id) ?? 0 });
        else out.set(w.id, Math.hypot(x.feet.x - w.x, w.z) > COMPANIONS.far && !shows(x, w) ? (out.get(w.id) ?? 0) + DT : 0);
      }
    };
    // While she is about, they stand at the ditch.
    goTo(o, { x: 27, z: 0 }, WALK());
    expect(moved.size).toBe(0);
    goTo(o, { x: 38, z: 0 }, WALK());
    stand(o, 6);
    expect([...moved.keys()].sort()).toEqual(FIVE.map((c) => c.id));
    for (const m of moved.values()) {
      expect(m.seen).toBe(false);
      expect(m.after).toBeGreaterThanOrEqual(COMPANIONS.lost - 0.05);
    }
    // Just outside.
    expect(Math.min(...[...moved.values()].map((m) => m.from))).toBeLessThan(10);
    expect(distances(o)[4]).toBeLessThan(5.6);
    expect(o.wrong).toEqual([]);
  });

  it("goes round by itself to where she squeezed through and it doesn't fit, one after another", () => {
    // A wall across the yard, open at its south end, with a gap at its north end that only she fits through.
    const o = outing(walkLevel({ shapes: [block("wall", [-6, -5.6], [-6, 5.5]), block("post", [-6, -5.6], [-8, -6.5])] }), "start");
    goTo(o, { x: 0, z: 6.6 }, WALK());
    goTo(o, { x: -8, z: 6.6 }, WALK());
    goTo(o, { x: -8, z: -6.25 }, WALK());
    stand(o, 3);
    goTo(o, { x: -3, z: -6.25 }, WALK());
    expect(o.feet.x).toBeGreaterThan(-3.2);
    stand(o, 14);
    expect(distances(o)[4]).toBeLessThan(6.2);
    expect(o.company.walkers.every((w) => w.x > -5.3)).toBe(true);
    expect(o.wrong).toEqual([]);
  });

  it.each([["just short of its far end", -8.8], ["beyond it", -11]])("don't stand in each other's way at the mouth of a long passage only she fits through, as she stops %s", (_, x) => {
    // Its first metre and a half has room for one of them, but not for two abreast.
    const walls = [block("north", [-9, 0], [-3, -0.3]), block("south", [-9, 0], [0.3, 3]), block("in-north", [0, 1.5], [-3, -0.45]), block("in-south", [0, 1.5], [0.45, 3])];
    const o = outing(walkLevel({ shapes: walls }), "start");
    goTo(o, { x: 3, z: 0 }, WALK());
    stand(o, 4);
    goTo(o, { x, z: 0 }, WALK());
    expect(o.feet.x).toBeLessThan(x + 0.7);
    stand(o, 14);
    expect(distances(o)[4]).toBeLessThan(6.2);
    expect(o.wrong).toEqual([]);
  });

  it("aren't put back along her way while they go round, out of the frame", () => {
    const walls = [block("north", [-9, 0], [-3, -0.3]), block("south", [-9, 0], [0.3, 3]), block("in-north", [0, 4], [-3, -0.45]), block("in-south", [0, 4], [0.45, 3])];
    const o = outing(walkLevel({ shapes: walls }), "start");
    goTo(o, { x: 5, z: 0 }, WALK());
    stand(o, 4);
    goTo(o, { x: -13.2, z: 0 }, RUN());
    stand(o, 14);
    expect(distances(o)[4]).toBeLessThan(6.2);
    expect(o.wrong).toEqual([]);
  });

  it("leaves one that was told to wait however far she goes", () => {
    const o = outing(walkLevel(), "on-lane");
    goTo(o, { x: 18, z: 0 }, RUN());
    stand(o, 2);
    tell(o, { companions: Object.fromEntries(FIVE.map((c) => [c.id, { doing: "waiting" as const }])) });
    const before = spots(o);
    goTo(o, { x: 39, z: 0 }, RUN());
    goTo(o, { x: 58, z: 0 }, RUN());
    stand(o, 5);
    for (const b of before) expect(Math.hypot(walker(o, b.id).x - b.x, walker(o, b.id).z - b.z)).toBeLessThan(0.1);
    // Told to come, they walk in from out of sight.
    tell(o, { companions: Object.fromEntries(FIVE.map((c) => [c.id, { doing: "following" as const }])) });
    stand(o, 9);
    expect(distances(o)[4]).toBeLessThan(5.6);
    expect(o.wrong).toEqual([]);
  });
});

describe("companions that only walk", () => {
  const WALKERS = { companions: FIVE.map((c) => ({ ...c, walks: true })) };

  it("never go faster than a brisk walk, however she runs, turns and pushes through them", () => {
    for (const at of ["on-lane", "start"]) {
      const o = outing(walkLevel(WALKERS), at);
      let fastest = 0;
      o.watch = (x) => (fastest = Math.max(fastest, ...x.company.walkers.map((w) => w.speed)));
      wander(o, 5, 8, at === "start" ? [-13, -1] : [16, 34], at === "start" ? [-7, 7] : [0, 0]);
      expect(fastest).toBeGreaterThan(COMPANIONS.brisk * 0.95);
      expect(fastest).toBeLessThanOrEqual(COMPANIONS.brisk * 1.1);
      expect(o.wrong).toEqual([]);
    }
  });

  it("walk at her pace when she walks, and fall behind when she runs", () => {
    const o = outing(walkLevel(WALKERS), "on-lane");
    goTo(o, { x: 22, z: 0 }, WALK());
    for (const w of o.company.walkers) expect(w.speed).toBeCloseTo(WALK(), 1);
    goTo(o, { x: 34, z: 0 }, RUN());
    for (const w of o.company.walkers) expect(w.speed).toBeCloseTo(COMPANIONS.brisk, 1);
    expect(distances(o)[0]).toBeGreaterThan(3);
    // Once she stops they come up to her by their own feet.
    stand(o, 6);
    expect(distances(o)[4]).toBeLessThan(5.6);
    expect(o.wrong).toEqual([]);
  });

  it("come in again from outside the frame after a long run, never seen to be put there", () => {
    const o = outing(walkLevel(WALKERS), "on-lane");
    const shows = (x: Outing, w: { id: Id; x: number; y: number; z: number }) => figureInFrame(cameraOf(x), w, FIVE.find((c) => c.id === w.id)!.height!);
    let last = new Map<Id, { x: number; y: number; z: number }>();
    let put = 0;
    o.watch = (x) => {
      for (const w of x.company.walkers) {
        const was = last.get(w.id);
        if (!was || Math.hypot(w.x - was.x, w.z - was.z) < 0.5) continue;
        put += 1;
        expect(shows(x, w)).toBe(false);
      }
      last = new Map(x.company.walkers.map((w) => [w.id, { x: w.x, y: w.y, z: w.z }]));
    };
    goTo(o, { x: 58, z: 0 }, RUN());
    stand(o, 10);
    expect(put).toBeGreaterThan(0);
    expect(distances(o)[4]).toBeLessThan(5.6);
    expect(o.wrong).toEqual([]);
  });

  it("come when they are told to and go to where they are to wait, walking", () => {
    const o = outing(walkLevel(WALKERS), "on-lane");
    tell(o, { companions: { ash: { doing: "away" }, birch: { doing: "waiting", place: { location: "lane", x: 24, z: -1 } } } });
    stand(o, 2);
    let fastest = 0;
    o.watch = (x) => (fastest = Math.max(fastest, ...x.company.walkers.map((w) => w.speed)));
    tell(o, { companions: { ash: { doing: "following", from: { location: "lane", x: 8, z: -1 } } } });
    stand(o, 14);
    expect(from(o, "birch", { x: 24, z: -1 })).toBeLessThan(0.15);
    expect(distances(o)[3]).toBeLessThan(5);
    expect(fastest).toBeLessThanOrEqual(COMPANIONS.brisk * 1.02);
    expect(o.wrong).toEqual([]);
  });
});

describe("leaving and coming back", () => {
  it("is gone when the level says so, and comes in where the level says, one at a time, leaving the door clear", () => {
    const o = outing(walkLevel(), "on-lane");
    goTo(o, { x: 25, z: 0 }, RUN());
    tell(o, { companions: Object.fromEntries(FIVE.map((c) => [c.id, { doing: "away" as const }])) });
    stand(o, 0.1);
    expect(o.company.walkers).toEqual([]);
    expect(companyParts(o.module, o.company)).toEqual([]);
    goTo(o, { x: 45, z: 0 }, RUN());
    const door = { location: "green", x: 44, z: -5 };
    tell(o, { companions: { ash: { doing: "following", from: door }, birch: { doing: "following", from: door } } });
    stand(o, 0.05);
    expect(o.company.walkers.map((w) => w.id)).toEqual(["ash"]);
    expect(Math.hypot(walker(o, "ash").x - 44, walker(o, "ash").z + 5)).toBeLessThan(0.2);
    stand(o, 5);
    expect(o.company.walkers.map((w) => w.id).sort()).toEqual(["ash", "birch"]);
    for (const w of o.company.walkers) expect(Math.hypot(w.x - 44, w.z + 5)).toBeGreaterThan(1);
    tell(o, { companions: { cedar: { doing: "waiting", from: door, place: { location: "green", x: 47, z: -3 } } } });
    stand(o, 5);
    expect(walker(o, "cedar").doing).toBe("waiting");
    expect(from(o, "cedar", { x: 47, z: -3 })).toBeLessThan(0.1);
    expect(o.wrong).toEqual([]);
  });

  it("never comes in, nor stands after a restore, where something solid is now", () => {
    // A wall where the level says it comes in and waits, as a doorway shut since.
    const o = outing(walkLevel({ shapes: [block("shut", [2, 4], [3, 5])] }));
    const there = { location: "yard", x: 3, z: 4 };
    tell(o, { companions: { ash: { doing: "away" }, birch: { doing: "away" } } });
    stand(o, 1);
    tell(o, { companions: { ash: { doing: "waiting", from: there }, birch: { doing: "following", from: there } } });
    stand(o, 12);
    expect(o.wrong).toEqual([]);
    expect(o.company.walkers).toHaveLength(5);
    const back = gather(o.module, o.state, { location: "yard", x: 0, z: 0 }, "start");
    const wall = worldTerrain(o.module, o.state.world).solids.filter((s) => s.id === "shut");
    expect(wall).toHaveLength(1);
    for (const p of companyParts(o.module, back)) expect(nearest([p], wall[0]!), p.id).toBeGreaterThanOrEqual(0);
    expect(back.walkers).toHaveLength(5);
  });

  it("walks in from out of sight when the level doesn't say where", () => {
    const o = outing(walkLevel(), "on-lane");
    tell(o, { companions: { ash: { doing: "away" } } });
    goTo(o, { x: 30, z: 0 }, RUN());
    tell(o, { companions: { ash: { doing: "following" } } });
    let first = true;
    o.watch = (x) => {
      const w = x.company.walkers.find((y) => y.id === "ash");
      if (!w || !first) return;
      first = false;
      expect(figureInFrame(cameraOf(x), w, 1.2)).toBe(false);
    };
    stand(o, 6);
    expect(first).toBe(false);
    expect(distances(o)[4]).toBeLessThan(5.6);
    expect(o.wrong).toEqual([]);
  });
});

describe("a restart", () => {
  it("stands everyone present beside her, once each, on clear ground off her lane, whichever checkpoint it is", () => {
    const module = walkLevel(DITCH);
    for (const c of module.checkpoints) {
      const o = outing(module, c.id);
      expect(o.company.walkers.map((w) => w.id).sort()).toEqual(FIVE.map((f) => f.id));
      const posts = companyParts(module, o.company);
      const all = [...elliParts(o.feet), ...posts];
      all.forEach((p, i) => all.slice(i + 1).forEach((q) => expect(nearest([p], q)).toBeGreaterThanOrEqual(0.05)));
      if (c.location === "lane") for (const w of o.company.walkers) expect(Math.abs(w.z)).toBeGreaterThanOrEqual(laneRoom() - 1e-6);
      expect(distances(o)[4]).toBeLessThan(6.5);
      stand(o, 1);
      expect(o.wrong).toEqual([]);
    }
  });

  it("brings back exactly those the checkpoint had, and where one waits", () => {
    const module = walkLevel();
    let s = started(module);
    const waits = { location: "lane", x: 18, z: -1 };
    s = applyOutcome(module, s, { companions: { ash: { doing: "waiting", place: waits }, birch: { doing: "away" }, cedar: { doing: "away" } } }, null, "word").state;
    s = reach(module, s, "on-lane").state;
    // Then everyone but one goes.
    const gone = applyOutcome(module, s, { companions: { ash: { doing: "away" }, dogwood: { doing: "away" } } }, null, "word").state;
    const back = returnToCheckpoint(gone).state;
    const saved = restoreSave(module, JSON.parse(JSON.stringify(snapshot(back))));
    if (!saved.ok) throw new Error(saved.message);
    for (const state of [back, saved.state]) {
      const company = gather(module, state, { location: "lane", x: 15, z: 0 }, "on-lane");
      expect(company.walkers.map((w) => w.id).sort()).toEqual(["ash", "dogwood", "elm"]);
      expect(company.walkers.find((w) => w.id === "ash")).toMatchObject({ x: 18, z: -1, doing: "waiting" });
      expect(company.coming).toEqual([]);
    }
  });
});
