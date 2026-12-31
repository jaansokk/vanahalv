import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { findThing, layersOf, poseOf, statesOf, THINGS } from "./catalogue";
import { changeOf, during, openAt, placing, stirred, swarming, under, type Placing } from "./moving";
import type { Swarm } from "./contract";

/** How far apart two placings put the corners of a box about the origin, at most. */
function apart(a: Placing, b: Placing): number {
  let most = 0;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const corner = new Vector3(x, y, z);
    const at = (p: Placing) => corner.clone().multiply(p.scale).applyQuaternion(p.turn).add(p.at);
    most = Math.max(most, at(a).distanceTo(at(b)));
  }
  return most;
}

const part = (thing: string, name: string) => {
  const t = findThing(thing)!;
  return (state: string) => poseOf(t, state, name);
};

describe("a change of state", () => {
  it("starts where every part is and ends exactly where the new state has it, from any state to any", () => {
    for (const t of THINGS) {
      const states = Object.keys(statesOf(t));
      for (const name of new Set(states.flatMap((s) => Object.keys(statesOf(t)[s]!.parts ?? {}))))
        for (const a of states)
          for (const b of states) {
            if (a === b) continue;
            const [from, to] = [poseOf(t, a, name), poseOf(t, b, name)];
            const change = changeOf(placing(from), from, to);
            const says = `${t.id} ${name}, ${a} to ${b}`;
            expect(during(change, 1).shown, says).toBe(placing(to).shown);
            if (!to?.hidden) expect(apart(during(change, 1), placing(to)), says).toBeLessThan(1e-9);
            if (!to?.hidden) expect(apart(during(change, 0.99999), placing(to)), says).toBeLessThan(1e-3);
            if (!from?.hidden) expect(apart(during(change, 0), placing(from)), says).toBeLessThan(1e-9);
          }
    }
  });

  it("puts the gatepost on the ground when it is pulled out after coming loose", () => {
    const pose = part("gatepost", "post");
    const end = during(changeOf(placing(pose("loose")), pose("loose"), pose("pulled")), 1);
    expect(apart(end, placing(pose("pulled")))).toBeLessThan(1e-9);
  });

  it("brings in a fire on its hearth, and puts it out there", () => {
    const pose = part("manor-kitchen", "flames");
    const lit = placing(pose("lit"));
    expect(lit.at.length()).toBeGreaterThan(1);
    const comes = changeOf(placing(pose("shut")), pose("shut"), pose("lit"));
    const goes = changeOf(lit, pose("lit"), pose("shut"));
    for (const u of [0, 0.3, 0.9]) {
      expect(during(comes, u)).toMatchObject({ shown: true });
      expect(apart(during(comes, u), lit)).toBeLessThan(1e-9);
      expect(during(goes, u)).toMatchObject({ shown: true });
      expect(apart(during(goes, u), lit)).toBeLessThan(1e-9);
    }
    expect(during(goes, 1).shown).toBe(false);
  });

  it("goes to a place its hidden pose says, as soup sinks", () => {
    const pose = part("clay-bowl", "soup");
    const goes = changeOf(placing(pose("soup")), pose("soup"), pose("empty"));
    expect(during(goes, 0.5).at.y).toBeCloseTo(pose("empty")!.at![1] / 2, 6);
    expect(during(goes, 0.5).shown).toBe(true);
    const comes = changeOf(placing(pose("empty")), pose("empty"), pose("soup"));
    expect(during(comes, 0).at.y).toBeCloseTo(pose("empty")!.at![1], 6);
  });

  it("goes on from where a part has come to when the state changes again on the way", () => {
    const pose = part("tall-box", "lid");
    const opening = changeOf(placing(pose("shut")), pose("shut"), pose("open"));
    const halfway = during(opening, 0.5);
    const shutting = changeOf(halfway, pose("open"), pose("shut"));
    expect(apart(during(shutting, 0), halfway)).toBeLessThan(1e-9);
    expect(apart(during(shutting, 1), placing(pose("shut")))).toBeLessThan(1e-9);
  });

  it("turns a part about its own point on the way, so a hinge stays where it is", () => {
    const hinge = new Vector3(0.5, 1, 0);
    const pose = { turn: [0, 0, Math.PI / 2] as const, about: [0.5, 1, 0] as const };
    const p = during(changeOf(placing(null), null, pose), 0.4);
    expect(hinge.clone().applyQuaternion(p.turn).add(p.at).distanceTo(hinge)).toBeLessThan(1e-9);
    expect(p.turn.angleTo(new Quaternion())).toBeCloseTo((Math.PI / 2) * 0.4, 6);
  });
});

describe("eyes that blink", () => {
  const every = 4;
  const shut = Array.from({ length: 6000 }, (_, i) => i / 100).filter((t) => openAt(t, every, 0.3) < 0.5);

  it("are open but for a moment, about as often as they say and never at even times", () => {
    const blinks = shut.filter((t, i) => i === 0 || t - shut[i - 1]! > 0.02);
    expect(Math.abs(blinks.length - 60 / every)).toBeLessThanOrEqual(1);
    expect(shut.length / 6000).toBeLessThan(0.05);
    const between = blinks.slice(1).map((t, i) => t - blinks[i]!);
    expect(Math.max(...between) - Math.min(...between)).toBeGreaterThan(1);
  });

  it("are drawn down where they are, and stay so while the rest of the pair stirs", () => {
    const pose = { about: [0, 0.8, 0] } as const;
    const p = stirred(placing(pose), pose, { every: 3, blink: every, on: 0.3 }, shut[2]!);
    expect(p.scale.y).toBeLessThan(0.5);
    expect(p.scale.x).toBe(1);
    // The point between them doesn't move.
    expect(new Vector3(0, 0.8, 0).multiply(p.scale).applyQuaternion(p.turn).add(p.at).y).toBeCloseTo(0.8);
  });
});

describe("a part that stirs", () => {
  const pose = { at: [1, 0, 0], turn: [0, 0.5, 0], about: [0, 1, 0.2] } as const;
  const rest = placing(pose);

  it("goes to either side of its place and comes back to it", () => {
    const stir = { every: 2, at: [0, 0.1, 0] } as const;
    expect(apart(stirred(rest, pose, stir, 0), rest)).toBeLessThan(1e-9);
    expect(stirred(rest, pose, stir, 0.5).at.y - rest.at.y).toBeCloseTo(0.1);
    expect(stirred(rest, pose, stir, 1.5).at.y - rest.at.y).toBeCloseTo(-0.1);
    expect(apart(stirred(rest, pose, stir, 2), rest)).toBeLessThan(1e-9);
  });

  it("turns and swells about its pose's own point", () => {
    const point = (p: Placing) => new Vector3(0, 1, 0.2).multiply(p.scale).applyQuaternion(p.turn).add(p.at);
    const p = stirred(rest, pose, { every: 1, turn: [0.2, 0, 0.1], swell: 0.05 }, 0.25);
    expect(point(p).distanceTo(point(rest))).toBeLessThan(1e-9);
    expect(p.turn.angleTo(rest.turn)).toBeGreaterThan(0.15);
    expect(p.scale.x).toBeCloseTo(1.05);
  });

  it("starts further on when it is told to, and gently when it has only begun", () => {
    const stir = { every: 4, at: [0.2, 0, 0], on: 0.25 } as const;
    expect(stirred(rest, pose, stir, 0).at.x - rest.at.x).toBeCloseTo(0.2);
    expect(stirred(rest, pose, stir, 0, 0.5).at.x - rest.at.x).toBeCloseTo(0.1);
    expect(apart(stirred(rest, pose, stir, 0, 0), rest)).toBeLessThan(1e-9);
  });

  it("is a part of its asset, moves a little, and never shows what its state hides", () => {
    for (const t of THINGS.filter((t) => Object.values(statesOf(t)).some((s) => s.stirs))) {
      const parts = new Set(layersOf(t).map((l) => l.part));
      for (const [state, { stirs = {} }] of Object.entries(statesOf(t))) {
        for (const [name, stir] of Object.entries(stirs)) {
          const says = `${t.id} ${state} ${name}`;
          expect(parts.has(name), says).toBe(true);
          expect(stir.every, says).toBeGreaterThan(0.15);
          const [p, at] = [poseOf(t, state, name), placing(poseOf(t, state, name))];
          for (let s = 0; s < stir.every; s += stir.every / 8) {
            const moved = stirred(at, p, stir, s);
            expect(moved.shown, says).toBe(at.shown);
            expect(moved.at.distanceTo(at.at), says).toBeLessThan(0.35);
          }
        }
      }
    }
  });
});

describe("a part with a way of its own", () => {
  const change = { ...changeOf(placing(null), null, { at: [2, 0, 0] }), goes: (u: number) => ({ at: [2 * u, Math.sin(u * Math.PI), 0] as const }) };
  it("goes that way, by the time gone, and ends where the state has it", () => {
    expect(under(change, 0.25).at.x).toBeCloseTo(0.5);
    expect(under(change, 0.5).at.y).toBeCloseTo(1);
    expect(under(change, 1).at.toArray()).toEqual([2, 0, 0]);
  });
  it("goes straight there, easing, without one", () => {
    expect(under({ ...change, goes: undefined }, 0.25).at.toArray()).toEqual([2 * 0.15625, 0, 0]);
    expect(under({ ...change, goes: () => null }, 0.5).at.toArray()).toEqual([1, 0, 0]);
  });
});

describe("a swarm of pieces", () => {
  const swarm: Swarm = { kinds: () => [], count: 2, shownIn: ["out"], at: (i, state, seconds) => ({ at: state === "out" ? [i, seconds, 0] : [0, 0, 0], turn: [0, 0, 0, 1], size: state === "out" ? 1 : 0.5 }) };
  const inside = swarming(swarm, 1, null, "in", 5, 1);

  it("starts where each piece was, and is where the state has it once that has come", () => {
    expect(swarming(swarm, 1, inside, "out", 0, 2).at.toArray()).toEqual([0, 0, 0]);
    expect(swarming(swarm, 1, inside, "out", 1, 2).scale.x).toBeCloseTo(0.75);
    // It goes on from there, as long as the state lasts.
    expect(swarming(swarm, 1, inside, "out", 2, 2).at.toArray()).toEqual([1, 2, 0]);
    expect(swarming(swarm, 1, inside, "out", 7, 2).at.toArray()).toEqual([1, 7, 0]);
  });

  it("lets each piece come in its own time", () => {
    const late: Swarm = { ...swarm, comes: (i, _state, u) => (i === 0 ? 1 : Math.max(0, 2 * u - 1)) };
    expect(swarming(late, 1, inside, "out", 0.9, 2).at.toArray()).toEqual([0, 0, 0]);
    expect(swarming(late, 0, inside, "out", 0.9, 2).at.toArray()).toEqual([0, 0.9, 0]);
  });
});
