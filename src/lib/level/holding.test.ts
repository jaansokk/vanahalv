// Two who carry what is too heavy for one, in an invented yard: they walk to it and wait for each other,
// have it by its grips wherever it goes, in heaves, on feet that step, and let go. And what of that a level
// can get wrong is refused.
import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { gather } from "./companions";
import { actOut, started, walkLevel } from "./companionsTesting";
import type { BeatDef, GripDef, HoldsDef, LevelModule, ObjectDef, Place } from "./contract";
import { alongWith, HEAVE, heaveAt, leanOf, lyingAt, pointOn, type Way } from "./gliding";
import { ELLI, graspOf, hasHold, HOLDS, measuredIn, type Holder, type HoldNow } from "./holding";
import { glidingIn, holdingIn, wayOf, type Staging } from "./moments";
import { validateLevel } from "./validate";

/** A beam on the ground, turned, with a grip to each long side of it, and others further along. */
const BEAM: ObjectDef = { id: "beam", name: "t", location: "yard", at: { x: 2, z: 4 }, yaw: 30, boxes: [{ at: [0, 0.15, 0], size: [2, 0.3, 0.4] }] };
const grip = (side: 1 | -1, x = 0): GripDef => ({ stand: [x, side * 0.5], yaw: side === 1 ? 180 : 0, l: [x - side * 0.17, 0.2, side * 0.2], r: [x + side * 0.17, 0.2, side * 0.2] });
const by = (x = 0): HoldsDef => ({ object: "beam", elli: grip(1, x), with: { ash: grip(-1, x) } });
const CARRY: BeatDef[] = [
  { seconds: 0.3, waits: 6, holds: by() },
  { seconds: 1 },
  { seconds: 1, glides: { beam: { to: { x: 2, y: 0.12, z: 4 }, heaves: 1, tilt: [4, 0] } } },
  { seconds: 2.4, glides: { beam: { to: { x: 0.8, y: 0.12, z: 4.6 }, heaves: 3 } } },
  { seconds: 1.2, holds: by(-0.5) },
  { seconds: 1, glides: { beam: { to: { x: 0.4, y: 0, z: 4.8 }, heaves: 1, tilt: [0, 0] } } },
  { seconds: 1, holds: null },
];
const level = (beats: BeatDef[] = CARRY, extra: Partial<LevelModule> = {}) => walkLevel({ objects: [BEAM], moments: [{ id: "it", beats }], companions: walkLevel().companions!.slice(0, 1), ...extra });
const at = (beat: number, seconds: number): Staging => ({ moment: "it", beat, at: seconds, ran: 0 });
const here: Place = { location: "yard", x: 0, z: 0 };
const m = level();
const { world } = started(m);
const holder = (st: Staging, who = ELLI): Holder | null => {
  const h = holdingIn(m, world, st, who);
  return h && hasHold(h) ? h : null;
};
/** Every frame of it, from the one in which they begin to take hold. */
const frames = CARRY.flatMap((b, beat) => (beat === 0 ? [] : Array.from({ length: Math.round(b.seconds * 60) }, (_, i) => at(beat, i / 60))));
/** One's own spot in the world. */
const inWorld = ({ place, yaw }: Holder, p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z).applyAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180).add(new Vector3(place.x, 0, place.z));

it("is in their hands as high over a floor as over the ground", () => {
  const raised = level(CARRY, { objects: [{ ...BEAM, at: { ...BEAM.at, y: 0.45 } }] });
  const low = holdingIn(m, world, at(1, 1), ELLI) as Holder;
  const high = holdingIn(raised, started(raised).world, at(1, 1), ELLI, 0.45) as Holder;
  for (const s of ["l", "r"] as const) expect(high.now.hands[s].palm.y).toBeCloseTo(low.now.hands[s].palm.y, 6);
});

describe("a heavy thing's way", () => {
  const way: Way = { from: { x: 0, y: 0, z: 0 }, to: { x: 3, y: 0, z: 0, tilt: [6, 0] }, heaves: 3 };

  it("goes in heaves: it stands, gives, and stands again, and is where it was to come to", () => {
    for (const i of [0, 1, 2]) {
      expect(lyingAt(way, (i + HEAVE.gives - 0.01) / 3).x).toBeCloseTo(i, 6);
      expect(lyingAt(way, (i + HEAVE.stands + 0.01) / 3).x).toBeCloseTo(i + 1, 6);
      expect(heaveAt((i + 0.5) / 3, 3)).toEqual({ i, v: expect.closeTo(0.5, 6) });
    }
    const end = lyingAt(way, 1);
    expect([end.x, end.y, ...end.tilt!].map((v) => +v.toFixed(6))).toEqual([3, 0, 6, 0]);
  });

  it("dips and sways as it gives, to one side and then the other", () => {
    const mid = (i: number) => lyingAt(way, (i + (HEAVE.gives + HEAVE.stands) / 2) / 3);
    expect([0, 1, 2].map((i) => mid(i).y < -0.01)).toEqual([true, true, true]);
    expect([0, 1, 2].map((i) => Math.sign(mid(i).tilt![1]))).toEqual([1, -1, 1]);
  });

  it("tilts its own ends and sides however it is turned, with whatever lies on it", () => {
    for (const yaw of [0, 70, 180, 260]) {
      expect(pointOn({ x: 0, y: 1, z: 0, tilt: [10, 0] }, yaw, [1, 0, 0]).y).toBeCloseTo(1 - Math.sin((10 * Math.PI) / 180), 6);
      expect(pointOn({ x: 0, y: 1, z: 0, tilt: [0, 10] }, yaw, [0, 0, 1]).y).toBeCloseTo(1 - Math.sin((10 * Math.PI) / 180), 6);
      const [from, now] = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0.2, z: 3, tilt: [8, 3] as const }];
      expect(new Vector3().copy(alongWith(pointOn(from, yaw, [0.4, 0.1, 0.2]), from, now, yaw) as Vector3).distanceTo(pointOn(now, yaw, [0.4, 0.1, 0.2]) as Vector3)).toBeLessThan(1e-9);
    }
    expect(leanOf(undefined, 40).w).toBe(1);
  });

  it("is even without heaves, as a raft's, and has no tilt then", () => {
    expect(lyingAt({ ...way, heaves: undefined, to: { x: 3, y: 0, z: 0 } }, 0.5)).toEqual({ x: 1.5, y: 0, z: 0 });
  });
});

describe("those who carry it", () => {
  it("go to it, take hold, go over to another grip, and let go", () => {
    const how = (beat: number, seconds: number) => graspOf(CARRY.slice(0, beat + 1), seconds, "ash")?.how ?? null;
    expect([how(0, 0.2), how(1, 0), how(3, 1), how(4, 0.5), how(5, 0), how(6, 0.1), how(6, HOLDS.lets + 0.01)]).toEqual(["goes", "has", "has", "changes", "has", "lets", null]);
    expect(graspOf(CARRY.slice(0, 2), 0.5, "elm")).toBeNull();
  });

  it("walk to their places, and the beat waits for both of them, and no longer", () => {
    const s = started(m);
    const seen: Record<string, number> = {};
    const end = actOut(m, s, gather(m, s, here, "start"), "it", here, 1 / 60, (c, st, feet) => {
      if (st.beat !== 1 || "elli" in seen) return;
      const [hers, his] = [holder(st)!.place, holder(st, "ash")!.place];
      const ash = c.walkers.find((w) => w.id === "ash")!;
      seen.elli = Math.hypot(feet.x - hers.x, feet.z - hers.z);
      seen.ash = Math.hypot(ash.x - his.x, ash.z - his.z);
    });
    expect(seen.elli).toBeLessThan(HOLDS.there + 0.02);
    expect(seen.ash).toBeLessThan(0.15);
    const least = CARRY.reduce((sum, b) => sum + b.seconds, 0);
    expect(end.seconds).toBeGreaterThan(least + 1);
    expect(end.seconds).toBeLessThan(least + 5.5);
    // Nothing of it stays with them.
    expect([end.company.walkers[0]!.holds, end.company.walkers[0]!.tilt]).toEqual([undefined, undefined]);
    // And each is where it was let go.
    const last = holder(at(6, 0), "ash")!.place;
    expect(Math.hypot(end.company.walkers[0]!.x - last.x, end.company.walkers[0]!.z - last.z)).toBeLessThan(0.01);
  });

  it("have let go once it is over, also where no beat says so", () => {
    const cut = level(CARRY.slice(0, 3));
    const s = started(cut);
    let held = false;
    const end = actOut(cut, s, gather(cut, s, here, "start"), "it", here, 1 / 60, (c) => (held ||= c.walkers[0]!.holds !== undefined));
    expect([held, end.company.walkers[0]!.holds]).toEqual([true, undefined]);
  });

  it("have their hands on it all the while, however it lies", () => {
    for (const st of frames) {
      if (st.beat === 4 || st.beat === 6) continue;
      const lies = glidingIn(m, world, st).beam ?? { x: 2, y: 0, z: 4 };
      const holds = by(st.beat > 4 ? -0.5 : 0);
      for (const [who, g] of [[ELLI, holds.elli!], ["ash", holds.with!.ash!]] as const) {
        const h = holder(st, who)!;
        for (const s of ["l", "r"] as const) expect(inWorld(h, h.now.hands[s].palm).distanceTo(pointOn(lies, 30, g[s]) as Vector3)).toBeLessThan(1e-6);
      }
    }
  });

  it("step with it: a foot stands still on the ground but while it is lifted", () => {
    for (const who of [ELLI, "ash"]) {
      const was: Record<string, { p: Vector3; up: number }> = {};
      let steps = 0;
      for (const st of frames) {
        const h = holder(st, who);
        if (!h) continue;
        for (const s of ["l", "r"] as const) {
          const p = inWorld(h, h.now.feet[s]);
          const before = was[s];
          if (before && before.up < 1e-6 && p.y < 1e-6) expect(Math.hypot(p.x - before.p.x, p.z - before.p.z)).toBeLessThan(0.002);
          if (before && before.up < 1e-6 && p.y >= 1e-6) steps++;
          was[s] = { p, up: p.y };
        }
      }
      // Two in each heave that takes it along, and some to the other grip.
      expect(steps).toBeGreaterThanOrEqual(10);
    }
  });

  it("never jump, from the first frame to the last", () => {
    for (const who of [ELLI, "ash"]) {
      let was: { h: Holder; st: Staging } | null = null;
      for (const st of frames) {
        const h = holder(st, who);
        if (h && was) {
          expect(Math.hypot(h.place.x - was.h.place.x, h.place.z - was.h.place.z)).toBeLessThan(2.5 / 60);
          expect(Math.abs(h.now.lean - was.h.now.lean)).toBeLessThan(0.1);
          for (const s of ["l", "r"] as const) expect([st, inWorld(h, h.now.hands[s].palm).distanceTo(inWorld(was.h, was.h.now.hands[s].palm)) < 5 / 60]).toEqual([st, true]);
        }
        was = h && { h, st };
      }
    }
  });

  it("strain at it before it gives, and throw their weight the way it goes", () => {
    const [still, strains] = [holder(at(3, 0))!.now, holder(at(3, 0.8 * HEAVE.gives))!.now];
    expect(strains.lean).toBeGreaterThan(still.lean + 0.1);
    // Across from each other, the way it goes is to the left of one and to the right of the other.
    expect(Math.sign(strains.aside)).toBe(-Math.sign(holder(at(3, 0.8 * HEAVE.gives), "ash")!.now.aside));
    expect(wayOf(m, world, at(3, 0), "beam")).toMatchObject({ from: { x: 2 }, to: { x: 0.8, tilt: [4, 0] }, heaves: 3 });
  });

  it("are measured by a body's own size where it is drawn larger or smaller than it is", () => {
    const now: HoldNow = holder(at(1, 1), "ash")!.now;
    const half = measuredIn(now, 0.5);
    expect([half.hands.l.palm.y, half.feet.l.x, half.lean]).toEqual([now.hands.l.palm.y * 2, now.feet.l.x * 2, now.lean]);
  });
});

describe("what a level can get wrong", () => {
  const codes = (l: LevelModule) => {
    const v = validateLevel(l);
    return v.ok ? [] : v.problems.map((p) => [p.code, p.path]);
  };
  const path = (beat: number) => `moments[0].beats[${beat}]`;
  /** `CARRY` with one beat changed. */
  const wrong = (beat: number, change: unknown) => codes(level(CARRY.map((b, i) => (i === beat ? { ...b, ...(change as BeatDef) } : b))));

  it("is nothing in one that is right", () => expect(codes(m)).toEqual([]));

  it("is a thing, or somebody, that the level doesn't have, or who has no hands for it", () => {
    expect(wrong(0, { holds: { ...by(), object: "log" } })).toContainEqual(["unknown-reference", `${path(0)}.holds.object`]);
    expect(wrong(0, { holds: { object: "beam", elli: grip(1), with: { oak: grip(-1) } } })).toContainEqual(["unknown-reference", `${path(0)}.holds.with.oak`]);
    const library = level(CARRY, { companions: [{ id: "ash", name: "t", asset: "library:human_farmer" }] });
    expect(codes(library)).toContainEqual(["bad-moment", `${path(0)}.holds.with.ash`]);
  });

  it("is nobody holding it, or a grip that isn't one", () => {
    expect(wrong(0, { holds: { object: "beam" } })).toContainEqual(["malformed", `${path(0)}.holds`]);
    expect(wrong(0, { holds: { object: "beam", elli: { ...grip(1), l: [0, 0.2] } } })).toContainEqual(["malformed", `${path(0)}.holds.elli`]);
  });

  it("is a grip out of their arms' reach, or too high to bend down to", () => {
    expect(wrong(0, { holds: { ...by(), elli: { ...grip(1), stand: [0, 1.2] } } })).toEqual([["bad-geometry", `${path(0)}.holds.elli.l`], ["bad-geometry", `${path(0)}.holds.elli.r`]]);
    expect(wrong(0, { holds: { ...by(), with: { ash: { ...grip(-1), l: [0.17, 0.9, -0.2] } } } })).toEqual([["bad-geometry", `${path(0)}.holds.with.ash.l`]]);
  });

  it("is a thing that goes before they have hold of it, or while they go over to another grip", () => {
    const glides = { beam: { to: { x: 2, z: 4.2 } } };
    expect(wrong(0, { glides })).toEqual([["bad-moment", `${path(0)}.glides.beam`]]);
    expect(wrong(1, { glides })).toEqual([["bad-moment", `${path(1)}.glides.beam`]]);
    expect(wrong(1, { seconds: 0.4 })).toEqual([["bad-moment", `${path(2)}.glides.beam`]]);
    expect(wrong(4, { glides })).toEqual([["bad-moment", `${path(4)}.glides.beam`]]);
    // One that nobody has to let go of goes as it likes.
    expect(wrong(6, { glides })).toEqual([]);
  });

  it("is one who walks off, or whom something else has, with their hands on it", () => {
    expect(wrong(1, { walk: { ash: { x: 1, z: 1 } } })).toEqual([["bad-moment", `${path(1)}.walk`]]);
    expect(wrong(1, { vanish: ["ash"] })).toEqual([["bad-moment", `${path(1)}.vanish`]]);
    expect(wrong(1, { elli: { leaves: { x: [0, 1], z: [0, 1] } } })).toContainEqual(["bad-moment", `${path(1)}.elli`]);
  });

  it("is a heave that isn't whole, a tilt that tips it over, and a part it doesn't have", () => {
    const to = { x: 2, z: 4 };
    expect(wrong(2, { glides: { beam: { to, heaves: 1.5 } } })).toEqual([["malformed", `${path(2)}.glides.beam.heaves`]]);
    expect(wrong(2, { glides: { beam: { to, tilt: [80, 0] } } })).toEqual([["bad-geometry", `${path(2)}.glides.beam.tilt`]]);
    expect(wrong(2, { glides: { beam: { to, part: "lid" } } })).toEqual([["unknown-reference", `${path(2)}.glides.beam.part`]]);
  });
});
