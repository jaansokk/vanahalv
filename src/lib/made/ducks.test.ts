// The flock of ducks (./things/ducks.ts): it keeps to its water in every state, no two of its ducks move
// alike, the raft is whole wherever a child can stand on it, and nothing jumps as one state goes over
// into another.
import { Euler, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { findThing, kindsOf, statesOf } from "./catalogue";
import { swarming, type Placing } from "./moving";

const flock = findThing("flock-of-ducks")!;
const swarm = flock.swarm!;
const KINDS = kindsOf(flock).length;
const DUCKS = Array.from({ length: 40 }, (_, d) => d);
/** A duck's pieces: a hen has the first three kinds, and a drake the others. */
const bodyOf = (d: number) => (d >> 1) * KINDS + (d % 2 ? 3 : 0);
const neckOf = (d: number) => (d >> 1) * KINDS + (d % 2 ? 6 : 1);
const piecesOf = (d: number) => (d % 2 ? [3, 4, 5, 6, 7] : [0, 1, 2]).map((k) => (d >> 1) * KINDS + k);

const CELL = 0.01;
/** What a hen's body and a drake's cover, seen from above, in cells of a centimetre: how far to either side, for each step from the breast to the tail. */
const HALF = [0, 3].map((kind) => {
  const { geometry } = kindsOf(flock)[kind]!;
  const [at, index] = [geometry.getAttribute("position"), geometry.getIndex()];
  const wide = new Map<number, number>();
  const corner = (n: number) => (index ? index.getX(n) : n);
  for (let n = 0; n < (index?.count ?? at.count); n += 3)
    for (const [a, b] of [[n, n + 1], [n + 1, n + 2], [n + 2, n]] as const) {
      const [p, q] = [corner(a), corner(b)];
      const steps = 1 + Math.ceil(Math.abs(at.getX(p) - at.getX(q)) / CELL);
      // Along each edge of each face.
      for (let k = 0; k <= steps; k++) {
        const x = Math.round((at.getX(p) + ((at.getX(q) - at.getX(p)) * k) / steps) / CELL);
        wide.set(x, Math.max(wide.get(x) ?? 0, Math.abs(at.getZ(p) + ((at.getZ(q) - at.getZ(p)) * k) / steps)));
      }
    }
  return wide;
});

interface Lies {
  x: number;
  z: number;
  yaw: number;
  half: Map<number, number>;
}
const lying = (d: number, state: string, t: number): Lies => {
  const { at, turn } = swarm.at(bodyOf(d), state, t);
  return { x: at[0], z: at[2], yaw: new Euler().setFromQuaternion(new Quaternion(...turn), "YXZ").y, half: HALF[d % 2]! };
};
/** Whether the point is over that duck's body. */
function under({ x, z, yaw, half }: Lies, px: number, pz: number): boolean {
  const [dx, dz] = [px - x, pz - z];
  if (dx * dx + dz * dz > 0.09) return false;
  const [along, across] = [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)];
  return Math.abs(across) < (half.get(Math.round(along / CELL)) ?? 0);
}
/** Every point of all bodies as they lie, seen from above: from and to along x and z. */
function reach(state: string, t: number) {
  const out = { x: [Infinity, -Infinity], z: [Infinity, -Infinity] };
  for (const d of DUCKS) {
    const { x, z, yaw, half } = lying(d, state, t);
    for (const [k, w] of half)
      for (const s of [-1, 1]) {
        const px = x + k * CELL * Math.cos(yaw) + s * w * Math.sin(yaw);
        const pz = z - k * CELL * Math.sin(yaw) + s * w * Math.cos(yaw);
        out.x = [Math.min(out.x[0]!, px), Math.max(out.x[1]!, px)];
        out.z = [Math.min(out.z[0]!, pz), Math.max(out.z[1]!, pz)];
      }
  }
  return out;
}
const every = (seconds: number, step: number) => Array.from({ length: Math.floor(seconds / step) + 1 }, (_, i) => i * step);
/** How alike two rows of numbers rise and fall, from -1 to 1. */
function alike(a: readonly number[], b: readonly number[]): number {
  const mean = (v: readonly number[]) => v.reduce((s, n) => s + n, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  const sum = (f: (i: number) => number) => a.reduce((s, _, i) => s + f(i), 0);
  return sum((i) => (a[i]! - ma) * (b[i]! - mb)) / Math.sqrt(sum((i) => (a[i]! - ma) ** 2) * sum((i) => (b[i]! - mb) ** 2));
}

describe("the flock of ducks", () => {
  it("keeps to its water in every state", () => {
    const water = { "in-reeds": { x: [-3, 1.1], z: [-2.7, 2.4] }, asleep: { x: [-3, 1.1], z: [-2.7, 2.4] }, closed: { x: [-1.3, 1.3], z: [-2.1, 2.1] }, swims: { x: [-1.3, 3.2], z: [-2.2, 2.2] } };
    expect(Object.keys(statesOf(flock)).sort()).toEqual(Object.keys(water).sort());
    for (const [state, { x, z }] of Object.entries(water))
      for (const t of every(30, 0.5)) {
        const r = reach(state, t);
        const says = `${state} at ${t} s`;
        expect(r.x[0], says).toBeGreaterThan(x[0]!);
        expect(r.x[1], says).toBeLessThan(x[1]!);
        expect(r.z[0], says).toBeGreaterThan(z[0]!);
        expect(r.z[1], says).toBeLessThan(z[1]!);
      }
  });

  it("has a few that don't fit in the raft, beside it as it waits and clear of both banks", () => {
    for (const t of every(30, 0.5)) {
      const beside = DUCKS.map((d) => lying(d, "closed", t)).filter((l) => Math.abs(l.z) > 1.15);
      expect(beside.length).toBeGreaterThanOrEqual(4);
      expect(beside.length).toBeLessThanOrEqual(7);
      for (const { x, z } of beside) {
        expect(Math.abs(x)).toBeLessThan(0.35);
        expect(Math.abs(z)).toBeGreaterThan(1.2);
        expect(Math.abs(z)).toBeLessThan(1.9);
      }
    }
  });

  it("moves no two ducks alike, and lines none of them up", () => {
    // Every tenth of a second, as strokes are quick.
    const times = every(20, 0.1);
    for (const state of ["closed", "swims"]) {
      const all = DUCKS.map((d) => times.map((t) => lying(d, state, t)));
      for (const a of DUCKS)
        for (const b of DUCKS.slice(0, a)) {
          const says = `${state}: ducks ${a} and ${b}`;
          expect(alike(all[a]!.map((l) => l.yaw), all[b]!.map((l) => l.yaw)), says).toBeLessThan(0.8);
          expect(Math.max(...times.map((_, i) => Math.abs(all[a]![i]!.yaw - all[b]![i]!.yaw))), says).toBeGreaterThan(0.05);
        }
    }
    // Side by side, their headings are up to some 20 degrees to either side, and no file or row of them is straight.
    const raft = DUCKS.map((d) => lying(d, "closed", 0)).filter((l) => Math.abs(l.z) < 1.15);
    const yaws = raft.map((l) => l.yaw);
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeGreaterThan(0.45);
    expect(Math.max(...yaws.map(Math.abs))).toBeLessThan(0.6);
    for (const k of ["x", "z"] as const) for (const a of raft) expect(raft.filter((b) => Math.abs(a[k] - b[k]) < 0.01).length, `in one line along ${k}`).toBeLessThanOrEqual(4);
  });

  it("is a raft without a hole wherever a child stands, with no neck up there", () => {
    const grid = every(1.5, 0.05).map((n) => n - 0.75);
    const round = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [0.08 * Math.cos((i * Math.PI) / 4), 0.08 * Math.sin((i * Math.PI) / 4)])] as [number, number][];
    for (const state of ["closed", "swims"])
      for (const t of every(30, 1.5)) {
        const ducks = DUCKS.map((d) => lying(d, state, t));
        let covered = 0;
        for (const x of grid)
          for (const z of grid) {
            const on = round.map(([dx, dz]) => ducks.some((l) => under(l, x + dx, z + dz)));
            if (on[0]) covered++;
            // A child's foot there is at least partly on a duck.
            expect(on.some(Boolean), `${state} at ${t} s: open water at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
          }
        expect(covered / grid.length ** 2, `${state} at ${t} s`).toBeGreaterThan(0.8);
        for (const d of DUCKS) {
          const { at, turn } = swarm.at(neckOf(d), state, t);
          const crown = new Vector3(-0.035, 0.21, 0).applyQuaternion(new Quaternion(...turn)).add(new Vector3(...at));
          if (Math.abs(crown.x) < 0.75 && Math.abs(crown.z) < 0.75) expect(crown.y, `${state} at ${t} s: duck ${d}`).toBeLessThan(0.22);
        }
      }
  });

  /** Every way from a state to the next that a level has them go: how far off the raft is then, and how it lies to where they were. */
  const WAYS = [
    ["in-reeds", "closed", [-1.22, 0, -4.5], 0],
    ["asleep", "closed", [-1.22, 0, 4.6], 0],
    ["closed", "asleep", [1.22, 0, -4.6], Math.PI],
    ["in-reeds", "closed", [0, 0, 0], 0],
    ["closed", "swims", [0, 0, 0], 0],
    ["swims", "closed", [0, 0, 0], 0],
    ["closed", "in-reeds", [0, 0, 0], 0],
  ] as const;
  const before = 9.4;
  /** A piece as it was in the last state, from where the flock lies now. */
  const left = (i: number, [state, , at, yaw]: (typeof WAYS)[number]): Placing => {
    const from = swarming(swarm, i, null, state, before, 1);
    const turned = new Quaternion().setFromEuler(new Euler(0, yaw, 0));
    return { ...from, at: from.at.applyQuaternion(turned).add(new Vector3(...at)), turn: from.turn.premultiply(turned) };
  };

  it("starts each state where it was in the last, and gets from one to the other without a jump", () => {
    const frame = 1 / 30;
    for (const way of WAYS) {
      const [was, is, at, yaw] = way;
      const takes = statesOf(flock)[is]!.seconds!;
      for (const d of DUCKS)
        for (const i of piecesOf(d)) {
          const from = left(i, way);
          const goes = (t: number) => swarming(swarm, i, from, is, t, takes, { state: was, seconds: before, at, yaw });
          let last = from;
          expect(goes(0).at.distanceTo(from.at)).toBeLessThan(1e-6);
          for (let n = 1; n * frame < takes + 1; n++) {
            const now = goes(n * frame);
            const says = `${was} to ${is}, piece ${i} at ${(n * frame).toFixed(2)} s`;
            expect(now.at.distanceTo(last.at), says).toBeLessThan(0.2);
            expect(now.turn.angleTo(last.turn), says).toBeLessThan(0.35);
            last = now;
          }
          // Once there, it is where the state has it.
          expect(goes(takes).at.distanceTo(new Vector3(...swarm.at(i, is, takes).at))).toBeLessThan(1e-6);
        }
    }
  });

  it("swims to the raft bill first, and hardly sideways", () => {
    const frame = 1 / 30;
    for (const way of WAYS.filter(([, is, at]) => is === "closed" && at[2] !== 0)) {
      const [was, is, at, yaw] = way;
      const takes = statesOf(flock)[is]!.seconds!;
      let [fastest, sideways, all] = [0, 0, 0];
      for (const d of DUCKS) {
        const from = left(bodyOf(d), way);
        const places = every(takes, frame).map((t) => swarming(swarm, bodyOf(d), from, is, t, takes, { state: was, seconds: before, at, yaw }));
        for (const [n, now] of places.slice(1).entries()) {
          const by = now.at.clone().sub(places[n]!.at).setY(0);
          const bill = new Vector3(-1, 0, 0).applyQuaternion(now.turn).setY(0).normalize();
          const ahead = by.dot(bill);
          const aside = by.clone().addScaledVector(bill, -ahead).length();
          const says = `${was}: duck ${d} at ${(n * frame).toFixed(2)} s`;
          // A drift at most, while it turns.
          expect(aside / frame, says).toBeLessThan(0.4);
          expect(-ahead / frame, says).toBeLessThan(0.4);
          fastest = Math.max(fastest, by.length() / frame);
          all += by.length();
          sideways += aside;
        }
      }
      expect(sideways / all).toBeLessThan(0.1);
      expect(fastest).toBeLessThan(2.8);
    }
  });

  it("begins in any state where that has it", () => {
    const frame = 1 / 30;
    // A state that is there from the start begins where `at` has it, and goes on from there.
    for (const state of Object.keys(statesOf(flock)))
      for (const d of DUCKS) {
        const [a, b] = [lying(d, state, 0), lying(d, state, frame)];
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.03);
        expect(swarming(swarm, bodyOf(d), null, state, 0, 1).at.toArray()).toEqual([...swarm.at(bodyOf(d), state, 0).at]);
      }
  });
});
