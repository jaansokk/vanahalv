import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { findThing, poseOf, statesOf, THINGS } from "./catalogue";
import { changeOf, during, placing, type Placing } from "./moving";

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
