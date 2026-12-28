// Elli and a sweep in a staged moment: how she steps up to one that is held, stoops to it and hauls,
// always with both hands on it and clear of the end that slaps about, and how one that has caught her
// winds round her, lifts her and brings her to its root, without a jump from frame to frame.
import { describe, expect, it } from "vitest";
import { sized } from "../traversal/body";
import type { LevelModule, SweepDef } from "./contract";
import { HAUL, TAKE, coilAt, haulIn, haulPose, haulSpot, holdAt, inTakenHand, stepHaul, strain, takenIn, takenPlace, takenPose, type Hauling, type Taken } from "./grapple";
import type { Staging } from "./moments";
import { shouldersAt } from "./work";

const DEG = Math.PI / 180;
const DT = 1 / 60;
const ROPE: SweepDef = { id: "rope", name: "t", location: "yard", root: { x: 1, y: 0.35, z: -2 }, length: 3.3, from: 160, to: 20, whip: true, catches: { fail: true, stage: "caught" } };

const module = {
  sweeps: [ROPE],
  moments: [
    { id: "pull", beats: [{ seconds: 1, elli: { haul: { sweep: "rope" } } }, { seconds: 1 }, { seconds: 1, elli: { haul: { sweep: "rope", hard: true } } }, { seconds: 1, elli: { haul: null } }] },
    { id: "caught", beats: [{ seconds: 0.5 }, { seconds: 1.5, elli: { taken: "rope" } }, { seconds: 2 }] },
  ],
} as unknown as LevelModule;
const inBeat = (moment: string, beat: number): Staging => ({ moment, beat, at: 0, ran: 0 });
const far = (a: { x: number; y?: number; z: number }, b: { x: number; y?: number; z: number }) => Math.hypot(a.x - b.x, (a.y ?? 0) - (b.y ?? 0), a.z - b.z);

describe("hauling at a sweep", () => {
  it("goes on from the beat that says so until one that lets go, and counts each pull", () => {
    expect([0, 1, 2, 3].map((b) => haulIn(module, inBeat("pull", b)))).toEqual([{ sweep: "rope", hard: false, pulls: 1 }, { sweep: "rope", hard: false, pulls: 1 }, { sweep: "rope", hard: true, pulls: 2 }, null]);
    expect(haulIn(module, inBeat("caught", 0))).toBeNull();
  });

  it("stands her some way from the wall, towards the middle of its arc, facing the root", () => {
    for (const angle of [20, 45, 90, 135, 160]) {
      const { stand, face } = haulSpot(ROPE, angle);
      const out = { x: stand.x - ROPE.root.x, z: stand.z - ROPE.root.z };
      expect(Math.hypot(out.x, out.z)).toBeCloseTo(HAUL.stand, 6);
      expect(face.x * out.x + face.z * out.z).toBeCloseTo(-HAUL.stand, 6);
      // Not on the line it lies in, unless that is the middle: she would stand in the end that slaps about.
      const way = Math.atan2(out.x, out.z) / DEG;
      expect(Math.abs(way - 90)).toBeLessThanOrEqual(Math.abs(angle - 90));
      expect(Math.abs(way - angle)).toBeLessThanOrEqual(HAUL.round + 1e-6);
    }
  });

  const { stand, face } = haulSpot(ROPE, 140);
  const ask = { sweep: "rope", hard: false, pulls: 1, stand, face };
  const turned = Math.atan2(face.x, face.z);

  /** She hauls for `seconds` from `feet` on, walking and turning as she is told. */
  function hauls(seconds: number, asks: (t: number) => typeof ask | null, feet = { x: stand.x + 0.8, y: 0, z: stand.z + 0.3 }) {
    let [h, yaw]: [Hauling | null, number] = [null, turned + 1.5];
    const frames = [];
    for (let t = 0; t < seconds; t += DT) {
      const step = stepHaul(h, asks(t), feet, yaw, DT);
      h = step.next;
      if (step.velocity) feet = { ...feet, x: feet.x + step.velocity.x * DT, z: feet.z + step.velocity.z * DT };
      if (step.face) yaw += Math.max(-6 * DT, Math.min(6 * DT, Math.atan2(Math.sin(turned - yaw), Math.cos(turned - yaw))));
      frames.push({ t, h, feet, yaw, pose: step.pose });
    }
    return frames;
  }

  it("walks her there first, and has her take hold within the time she may walk", () => {
    const frames = hauls(6, () => ask);
    const first = frames.find((f) => f.pose)!;
    expect(first.t).toBeLessThan(HAUL.walk + 0.2);
    expect(far(first.feet, stand)).toBeLessThan(0.05);
    // From where she can't get there she takes hold where she is, and the moment goes on.
    let h: Hauling | null = null;
    for (let t = 0; t < HAUL.walk + 0.5; t += DT) h = stepHaul(h, ask, { x: 9, y: 0, z: 9 }, 0, DT).next;
    expect(h!.held).not.toBeNull();
  });

  it("holds it in both hands before her, up from the ground, her arms never longer than they are", () => {
    for (const hard of [false, true]) {
      const held = hauls(7, () => ({ ...ask, hard })).filter((f) => f.pose && f.h!.held! > HAUL.stoop + HAUL.rise);
      for (const { h, pose, feet, yaw } of held) {
        const { l, r } = pose!.hands;
        expect(far(l.wrist, r.wrist)).toBeLessThan(sized(0.26));
        const [z, y] = shouldersAt(pose!.down, pose!.back, pose!.lean);
        for (const { wrist } of [l, r]) expect(Math.hypot(wrist.y - y, wrist.z - z)).toBeLessThan(sized(0.53));
        const at = holdAt(pose!, h!, feet, yaw);
        expect(at.share).toBeCloseTo(1, 5);
        expect(at.y).toBeGreaterThan(0.25);
        // Before her, however far back she leans.
        for (const { wrist } of [l, r]) expect(wrist.z - z).toBeGreaterThan(sized(0.2));
      }
    }
  });

  it("leans back with all her weight at each pull, and further when she pulls with all her strength", () => {
    const most = (hard: boolean) => Math.min(...hauls(6, () => ({ ...ask, hard })).map((f) => f.pose?.lean ?? 0));
    expect(most(false)).toBeLessThan(HAUL.pulls.lean * 0.95);
    expect(most(true)).toBeLessThan(HAUL.hard.lean * 0.9);
    // One pull, and then she only leans on it. With all her strength it goes on and on.
    const strains = (hard: boolean) => hauls(8, () => ({ ...ask, hard })).filter((f) => f.t > 6).map((f) => strain(f.h!));
    expect(Math.max(...strains(false))).toBe(0);
    expect(Math.min(...strains(true))).toBeGreaterThan(0.1);
  });

  it("moves without a jump from frame to frame, and lets go at the end", () => {
    const frames = hauls(6, (t) => (t < 4.5 ? { ...ask, hard: true } : null));
    const posed = frames.filter((f) => f.pose);
    for (let i = 1; i < posed.length; i++) {
      const [a, b] = [posed[i - 1]!.pose!, posed[i]!.pose!];
      expect(far(a.hands.l.wrist, b.hands.l.wrist)).toBeLessThan(0.05);
      expect(Math.abs(a.weight - b.weight)).toBeLessThan(0.12);
      expect(Math.abs(a.lean - b.lean)).toBeLessThan(0.09);
    }
    expect(posed.at(-1)!.t).toBeLessThan(4.5 + HAUL.lets + 0.05);
    expect(frames.at(-1)!.h).toBeNull();
  });

  it("comes down to where it lies before she comes up with it", () => {
    const h: Hauling = { now: { sweep: "rope", hard: false, pulls: 1 }, stand, face, walked: 0, held: HAUL.stoop, pull: 0, gone: 0 };
    const low = haulPose(h);
    expect(low.hands.l.wrist.y).toBeLessThan(0.25);
    expect(haulPose({ ...h, held: HAUL.stoop + HAUL.rise }).hands.l.wrist.y).toBeGreaterThan(low.hands.l.wrist.y + 0.15);
  });
});

describe("being caught by a sweep", () => {
  it("lasts from the beat that says so to the end of the moment", () => {
    expect([0, 1, 2].map((b) => takenIn(module, inBeat("caught", b)))).toEqual([null, { sweep: "rope", seconds: 3.5 }, { sweep: "rope", seconds: 3.5 }]);
    expect(takenIn(module, inBeat("pull", 1))).toBeNull();
  });

  const from = { x: 3.2, y: 0.06, z: -1 };
  const taken = (u: number, side: 1 | -1 = 1): Taken => ({ sweep: "rope", u, seconds: 4, from, side });
  const every = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

  it("lifts her off the ground and drags her to its root, facing the room she is taken from", () => {
    const places = every(120).map((u) => takenPlace(ROPE, taken(u)));
    expect(places[0]!.feet).toMatchObject({ x: from.x, z: from.z });
    expect(Math.max(...places.map((p) => p.feet.y))).toBeGreaterThan(from.y + TAKE.lift * 0.9);
    expect(far({ ...places.at(-1)!.feet, y: 0 }, { ...ROPE.root, y: 0 })).toBeCloseTo(TAKE.near, 2);
    const out = Math.atan2(from.x - ROPE.root.x, from.z - ROPE.root.z);
    for (const p of places) expect(Math.abs(p.yaw - out)).toBeLessThan(0.3);
    places.slice(1).forEach((p, i) => expect(far(p.feet, places[i]!.feet)).toBeLessThan(0.12));
    // One who stands nearer than that isn't pushed out again.
    const near = { ...taken(1), from: { x: 1.2, y: 0, z: -2 } };
    expect(far({ ...takenPlace(ROPE, near).feet, y: 0 }, { ...ROPE.root, y: 0 })).toBeCloseTo(0.2, 6);
  });

  it("winds round and round her from its root, wherever she is, and never through the ground", () => {
    for (const side of [1, -1] as const)
      for (const u of every(20)) {
        const t = taken(u, side);
        const { feet } = takenPlace(ROPE, t);
        const spine = every(240).map((k) => coilAt(ROPE, t, k, 0.13, 0.35));
        expect(far(spine[0]!, ROPE.root)).toBeLessThan(0.02);
        for (const p of spine) expect(p.y).toBeGreaterThan(0.02);
        // One body, from its first point to its last.
        spine.slice(1).forEach((p, i) => expect(far(p, spine[i]!)).toBeLessThan(0.12));
        if (u < TAKE.winds[1]) continue;
        let turned = 0;
        for (let i = 1; i < spine.length; i++) {
          const [a, b] = [spine[i - 1]!, spine[i]!].map((p) => Math.atan2(p.x - feet.x, p.z - feet.z)) as [number, number];
          turned += Math.atan2(Math.sin(b - a), Math.cos(b - a));
        }
        expect(Math.abs(turned)).toBeGreaterThan(TAKE.turns * 2 * Math.PI * 0.85);
        expect(Math.sign(turned)).toBe(Math.sign(Math.abs(turned) * -side));
      }
  });

  it("keeps what she carries in her hand", () => {
    for (const u of every(30)) {
      const { feet, yaw } = takenPlace(ROPE, taken(u));
      const pose = takenPose(taken(u));
      const at = inTakenHand(pose, feet, yaw);
      expect(far(at, feet)).toBeLessThan(1.3);
      expect(at.y).toBeGreaterThan(feet.y + 0.3);
    }
  });
});
