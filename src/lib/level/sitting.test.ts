// Sitting down in a staged moment: Elli comes to stand before the seat from wherever she is, never
// across it, turns her back to it and sits, and gets up again once it is over. A companion's figure
// steps to its seat and back, and sits only once it is there and turned.
import { describe, expect, it } from "vitest";
import { actOut, FIVE, started, walkLevel } from "./companionsTesting";
import { gather, stepCompany, type Company } from "./companions";
import type { LevelModule, Place, SeatDef } from "./contract";
import { seatIn, stage } from "./moments";
import { beforeSeat, doesSeated, eatsIn, EATS, seatedAt, SIT, stepEating, stepSeated, stepSitting, tableBefore, takenAlong, UPRIGHT, wayBeside, wayToSeat, type Eating, type Seated, type Sitting } from "./sitting";
import { body, type Vec3 } from "../traversal/body";
import { groundOf } from "./ground";

const DT = 1 / 60;
const BENCH = { id: "bench", at: [48, 0.225, -3], size: [2, 0.45, 0.3] } as const;
/** On the bench, off its middle, facing +z. */
const SEAT: SeatDef = { x: 47.6, y: 0.45, z: -2.85, yaw: 0 };
const m = walkLevel({
  shapes: [BENCH as never],
  moments: [
    {
      id: "all-sit",
      beats: [
        { seconds: 0.5, elli: { sit: SEAT } },
        { seconds: 3.5, walk: { ash: { x: 48.1, z: -2.4 } }, sit: { ash: { ...SEAT, x: 48.1 } }, elli: { sit: SEAT, eats: true } },
        { seconds: 1, elli: { face: { x: 48, z: 5 } } },
      ],
    },
    { id: "gets-up", beats: [{ seconds: 3, walk: { ash: { x: 48.1, z: -2.4 } }, sit: { ash: { ...SEAT, x: 48.1 } } }, { seconds: 1, walk: { ash: { x: 49, z: 0 } } }] },
  ],
});
const s = started(m);

/** Has Elli sit down from `from`, with nothing to stop her, and tells each place she walks through. */
function sitFrom(from: Vec3, way = wayToSeat(m, s, from, SEAT, [])) {
  let [now, feet, yaw, down, seconds]: [Sitting | null, Vec3, number, number, number] = [null, from, Math.PI, 0, 0];
  const trod: Vec3[] = [];
  const downs: number[] = [];
  for (; seconds < 12 && down < 1; seconds += DT) {
    const step = stepSitting(now, SEAT, feet, yaw, DT, way);
    now = step.next;
    if (step.velocity) feet = { x: feet.x + step.velocity.x * DT, y: 0, z: feet.z + step.velocity.z * DT };
    if (step.place) feet = step.place;
    if (step.face) yaw += (Math.atan2(step.face.x, step.face.z) - yaw) * 0.1;
    down = step.down;
    trod.push(feet);
    downs.push(down);
  }
  return { now, feet, trod, downs, seconds, yaw };
}

describe("Elli sitting down", () => {
  it.each([
    ["from before it", { x: 47.9, y: 0, z: -1.5 }],
    ["from beside it", { x: 46.4, y: 0, z: -3 }],
    ["from behind it", { x: 48.1, y: 0, z: -3.6 }],
  ])("comes to stand before the seat and sits, %s, never over it", (_, from) => {
    const { feet, trod, downs, seconds, yaw } = sitFrom(from);
    const spot = beforeSeat(SEAT);
    expect(Math.hypot(feet.x - spot.x, feet.z - spot.z)).toBeLessThan(1e-6);
    expect(Math.abs(yaw)).toBeLessThan(0.3);
    expect(seconds).toBeLessThan(6.5);
    for (const p of trod) expect(Math.abs(p.x - 48) < 1.1 && Math.abs(p.z + 3) < 0.25, `${p.x} ${p.z}`).toBe(false);
    trod.reduce((a, b) => (expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.03), b));
    downs.reduce((a, b) => (expect(b - a).toBeGreaterThanOrEqual(0), expect(b - a).toBeLessThan(0.03), b));
  });

  it("goes clear of someone in the way, but not a long way about", () => {
    const from = { x: 47.6, y: 0, z: 0 };
    const post = (x: number, z: number) => ({ id: "p", x, z, r: 0.3, y0: 0, y1: 1.2 });
    const near = (way: readonly { x: number; z: number }[], x: number, z: number) => {
      let least = Infinity;
      [from, ...way].reduce((a, b) => {
        for (let u = 0; u <= 1; u += 0.05) least = Math.min(least, Math.hypot(a.x + (b.x - a.x) * u - x, a.z + (b.z - a.z) * u - z));
        return b;
      });
      return least;
    };
    expect(near(wayToSeat(m, s, from, SEAT, [post(47.6, -1.2)]), 47.6, -1.2)).toBeGreaterThan(0.45);
    // A row of them right across the green.
    const row = Array.from({ length: 30 }, (_, i) => post(40 + i * 0.6, -1.2));
    expect(wayToSeat(m, s, from, SEAT, row)).toEqual(wayToSeat(m, s, from, SEAT, []));
  });

  it("finds the way to a stool pulled up to a table, where she doesn't fit between the two", () => {
    // Set down wherever, against the steps that a way is looked for on.
    for (const off of [0, 0.05, 0.1, 0.15, 0.2, 0.25]) {
      const [x, z] = [48 + off, -3 + off];
      const table = walkLevel({ shapes: [{ id: "table", at: [x, 0.4, z + 0.87], size: [1.5, 0.8, 0.8] }, { id: "stool", at: [x, 0.21, z - 0.17], size: [0.4, 0.42, 0.4] }] });
      const way = wayToSeat(table, started(table), { x, y: 0, z: z + 2 }, { x, y: 0.42, z, yaw: 0 }, []);
      expect(way.length).toBeGreaterThan(1);
      // Round the table's end to the stool's side, and not to the table's far side.
      expect(way.at(-1)!.z).toBeLessThan(z + 0.47);
    }
  });

  it("sits down from where she is when something keeps her from the seat, and gets up again when it is over", () => {
    let [now, down, seconds]: [Sitting | null, number, number] = [null, 0, 0];
    const stuck = { x: 47.6, y: 0, z: -1.8 };
    for (; seconds < 20 && down < 1; seconds += DT) ({ next: now, down } = stepSitting(now, SEAT, stuck, 0, DT));
    expect(seconds).toBeLessThan(SIT.walk + SIT.s + 0.1);
    let last = down;
    for (seconds = 0; now && seconds < 5; seconds += DT) {
      const step = stepSitting(now, null, stuck, 0, DT);
      expect(step.down).toBeLessThanOrEqual(last);
      // She stays where she stood before it.
      if (step.place) expect(step.place).toEqual(stuck);
      ({ next: now, down: last } = step);
    }
    expect([now, last]).toEqual([null, 0]);
    expect(seconds).toBeLessThan(SIT.s + 0.1);
    expect(stepSitting(null, null, stuck, 0, DT)).toMatchObject({ next: null, velocity: null, place: null, down: 0 });
  });

  it("steps out beside her stool once she is up, from where she is wedged between it and the table", () => {
    const stool: SeatDef = { x: 48, y: 0.42, z: -3, yaw: 0 };
    const table = walkLevel({ shapes: [{ id: "table", at: [48.3, 0.4, -2.13], size: [1.5, 0.8, 0.8] }, { id: "stool", at: [48, 0.21, -3.17], size: [0.4, 0.42, 0.4] }] });
    const at = started(table);
    const out = wayBeside(table, at, stool, 0, []);
    expect(out.length).toBeGreaterThan(0);
    const spot = beforeSeat(stool);
    /** Up from the stool and on, and where that leaves her. */
    const up = (way: typeof out) => {
      let [now, feet, seconds]: [Sitting | null, Vec3, number] = [{ seat: stool, way: [], walked: 0, from: { x: spot.x, y: 0, z: spot.z }, t: SIT.s }, { x: spot.x, y: 0, z: spot.z }, 0];
      for (; now && seconds < 6; seconds += DT) {
        const step = stepSitting(now, null, feet, 0, DT, [], way);
        now = step.next;
        if (step.place) feet = step.place;
        if (step.velocity) feet = { x: feet.x + step.velocity.x * DT, y: 0, z: feet.z + step.velocity.z * DT };
      }
      return { feet, seconds };
    };
    const { feet, seconds } = up(out);
    expect(seconds).toBeLessThan(SIT.s + SIT.asideS);
    expect(Math.hypot(feet.x - out.at(-1)!.x, feet.z - out.at(-1)!.z)).toBeLessThan(0.1);
    expect(groundOf(table, at, body.height).room(feet.x, feet.z, 0)).not.toBeNull();
    // Beside the stool, and not far.
    expect(Math.abs(feet.x - stool.x)).toBeGreaterThan(0.38);
    expect(Math.hypot(feet.x - spot.x, feet.z - spot.z)).toBeLessThan(1.2);
    // Not if the player walks her off by then, nor from a seat with room before it.
    expect(up([]).feet).toMatchObject({ x: spot.x, z: spot.z });
    expect(wayBeside(m, s, SEAT, 0, [])).toEqual([]);
  });

  it("sits down from where she is when what glides takes her along before she is there", () => {
    const from = { x: SEAT.x + 0.6, y: 0, z: SEAT.z + 0.9 };
    const walking = stepSitting(null, SEAT, from, 0, DT).next;
    expect(walking!.from).toBeNull();
    let now = takenAlong(walking, from);
    let place: Vec3 | null = null;
    for (let t = 0; t < SIT.s + DT; t += DT) ({ next: now, place } = stepSitting(now, SEAT, from, 0, DT));
    expect(now!.t).toBeCloseTo(SIT.s);
    expect(place!.x).toBeCloseTo(beforeSeat(SEAT).x);
    expect(place!.z).toBeCloseTo(beforeSeat(SEAT).z);
    // One who sits, or has no seat, goes on as before.
    expect(takenAlong(now, { x: 9, y: 0, z: 9 })).toBe(now);
    expect(takenAlong(null, from)).toBeNull();
  });

  it("is given her seat by a beat, and keeps it through those after it", () => {
    const at = (beat: number) => seatIn(m, { moment: "all-sit", beat, at: 0, ran: 0 });
    expect([at(0), at(1), at(2)]).toEqual([SEAT, SEAT, SEAT]);
    expect(seatIn(m, { moment: "gets-up", beat: 1, at: 0, ran: 0 })).toBeNull();
  });
});

// On her own bones it is in ../workPose.test.ts.
describe("Elli eating as she sits", () => {
  it("does while a beat says so, and no longer", () => {
    const at = (beat: number) => eatsIn(m, { moment: "all-sit", beat, at: 0, ran: 0 });
    expect([at(0), at(1), at(2)]).toEqual([false, true, false]);
  });

  it("finds the table before her, whichever way she sits, and none where there is none", () => {
    for (const [yaw, dx, dz] of [[0, 0, 1], [90, 1, 0], [180, 0, -1]] as const) {
      const table = walkLevel({ shapes: [{ id: "table", at: [48 + dx * 0.6, 0.7, -3 + dz * 0.6], size: [0.8, 0.1, 0.8] }] });
      const seat = { x: 48, y: 0.42, z: -3, yaw };
      const edge = tableBefore(table, started(table).world, seat)!;
      expect(Math.abs((edge.x - 48) * dx + (edge.z + 3) * dz - 0.2)).toBeLessThan(0.015);
      expect(edge.y).toBeCloseTo(0.75);
      expect(tableBefore(table, started(table).world, { ...seat, yaw: yaw + 180 })).toBeNull();
    }
  });

  it("comes into it and out of it over half a second", () => {
    let now: Eating | null = null;
    let last = 0;
    for (let t = 0; t < 3; t += DT) {
      now = stepEating(now, t < 2, DT);
      expect(Math.abs((now?.weight ?? 0) - last)).toBeLessThanOrEqual(DT / EATS.eases + 1e-9);
      last = now?.weight ?? 0;
      if (t > EATS.eases && t < 1.9) expect(last).toBe(1);
      if (t > 2.6) expect(now).toBeNull();
    }
  });

  it("begins and ends as she only sits, her hands on her lap, which take turns in between", () => {
    const sits = seatedAt(SEAT, 0, 1);
    const begins = seatedAt(SEAT, 0, 1, { t: 0.4, weight: 0 });
    for (const s of ["l", "r"] as const) {
      for (const k of ["x", "y", "z"] as const) expect(begins.hands[s].wrist[k]).toBeCloseTo(sits.hands[s].wrist[k]);
      expect(begins.hands[s].mouth!.by).toBe(0);
    }
    expect(begins).toMatchObject({ lean: sits.lean, back: sits.back, down: sits.down });
    expect(begins.nod).toBeCloseTo(0);
    // Her hands take turns.
    const by = (t: number) => (["r", "l"] as const).map((s) => seatedAt(SEAT, 0, 1, { t, weight: 1 }).hands[s].mouth!.by);
    expect(by(EATS.round * 0.48)).toEqual([1, 0]);
    expect(by(EATS.round * 0.98)).toEqual([0, 1]);
  });
});

describe("a companion sitting down", () => {
  const here: Place = { location: "green", x: 48, z: 0 };
  const ash = (c: Company) => c.walkers.find((w) => w.id === "ash")!;
  const height = FIVE[0]!.height!;
  const act = (id: string, module: LevelModule = m) => {
    let seated: Seated = UPRIGHT;
    const seen: { seated: Seated; x: number; z: number }[] = [];
    const done = actOut(module, s, gather(module, s, here, "on-green"), id, here, DT, (c) => {
      const w = ash(c);
      seated = stepSeated(seated, w, height, 0.45, DT);
      seen.push({ seated, x: w.x + seated.off.x, z: w.z + seated.off.z });
    });
    return { ...done, seated, seen };
  };

  it("steps back to its seat once it has walked there, and sits on, also after the moment, until play goes on", () => {
    const { company, seated, seen } = act("all-sit");
    expect(ash(company).sit).toEqual({ ...SEAT, x: 48.1 });
    expect(seated.sits).toBe(true);
    const last = seen.at(-1)!;
    // Its place is just before the edge, its hips behind it (../figures/moves.ts `sitting`).
    expect(last.x).toBeCloseTo(48.1);
    expect(last.z - SEAT.z).toBeGreaterThan(0.05);
    expect(last.z - SEAT.z).toBeLessThan(0.2);
    seen.reduce((a, b) => (expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.05), b));
    // For everyone else it stands before the bench, clear of it.
    expect(ash(company).z).toBeGreaterThan(-2.55);
    // Play goes on: it stands up, and is where it stood.
    const on = stepCompany(m, company, DT, { state: s, elli: { feet: { x: 48, y: 0, z: 0 }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true });
    expect(ash(on).sit).toBeUndefined();
    let up = seated;
    for (let i = 0; i < 90; i++) up = stepSeated(up, { ...ash(on), sit: undefined }, height, 0.45, DT);
    expect(up).toBe(UPRIGHT);
  });

  it("gets up when a later beat has it walk", () => {
    const { company, seen } = act("gets-up");
    expect(seen.some((x) => x.seated.sits)).toBe(true);
    expect(seen.at(-1)!.seated.sits).toBe(false);
    expect(ash(company).sit).toBeUndefined();
    // Straight back where it stood before it walks on: it is never drawn across what stands by the seat.
    const steps = seen.map(({ x, z, seated }) => ({ off: Math.hypot(seated.off.x, seated.off.z), stands: { x: x - seated.off.x, z: z - seated.off.z } }));
    const up = seen.findIndex((_, i) => i > 0 && seen[i - 1]!.seated.sits && !seen[i]!.seated.sits);
    const back = steps.findIndex((p, i) => i > up && p.off === 0);
    expect(back).toBeGreaterThan(up + 10);
    for (const p of steps.slice(up, back)) expect(Math.hypot(p.stands.x - steps[up]!.stands.x, p.stands.z - steps[up]!.stands.z)).toBeLessThan(0.03);
    expect(Math.hypot(steps.at(-1)!.stands.x - steps[up]!.stands.x, steps.at(-1)!.stands.z - steps[up]!.stands.z)).toBeGreaterThan(0.3);
  });

  it("is on its seat at once where it is put there, as when a level opens", () => {
    const w = { x: 48.1, y: 0, z: SEAT.z + 0.8, yaw: SEAT.yaw, sit: { ...SEAT, x: 48.1 } };
    const put = stepSeated(UPRIGHT, w, height, 0.45, Infinity);
    expect(put).toMatchObject({ sits: true, speed: 0 });
    expect(put.off).toEqual(stepSeated(UPRIGHT, w, height, 0.45, 60).off);
  });

  it("does what is done on a seat only once it sits there, and on it nothing else", () => {
    const seats = (does: string) => does === "eat-sitting";
    expect([doesSeated(false, "eat-sitting", seats), doesSeated(true, "eat-sitting", seats)]).toEqual(["stand", "eat-sitting"]);
    expect([doesSeated(false, "beckon", seats), doesSeated(true, "beckon", seats)]).toEqual(["beckon", "sit"]);
    expect([doesSeated(false, null, seats), doesSeated(true, null, seats)]).toEqual(["stand", "sit"]);
  });

  it("stands again, with nothing left over, when the level starts again from a checkpoint", () => {
    act("all-sit");
    expect(ash(gather(m, s, here, "on-green")).sit).toBeUndefined();
    expect(ash(stage(m, s, gather(m, s, here, "on-green"), "all-sit")!.company).sit).toBeUndefined();
  });
});

describe("sitting with a basket on her left arm", () => {
  const TABLE = { x: SEAT.x, y: 0.75, z: SEAT.z + 0.45 };
  const at = (t: number, basket?: boolean) => seatedAt(SEAT, 0, 1, { t, weight: Math.min(1, t / EATS.eases) }, TABLE, basket);

  it("hangs it beside her, her hand on her lap, and changes nothing without one", () => {
    expect(seatedAt(SEAT, 0, 1, null, null, true).bears).toEqual({ rests: 1 });
    for (let t = 0; t < EATS.round; t += 0.1) expect(at(t, false)).toEqual(at(t));
    expect(at(1).bears).toBeUndefined();
  });

  it("eats with her right hand alone, a little sooner again than it would come round", () => {
    let [left, right] = [0, 0];
    for (let t = 0; t < EATS.round; t += DT) {
      const { l, r } = at(t, true).hands;
      left = Math.max(left, l.mouth!.by);
      right = Math.max(right, r.mouth!.by);
    }
    expect([left, right]).toEqual([0, 1]);
    expect(EATS.alone).toBeLessThan(EATS.round);
  });
});
