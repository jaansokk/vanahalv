// The invented mist causeway played through its rules: five pickers follow Elli from the yard onto
// the causeway, wait at the flag and come on again; a jump that falls short brings her back with all
// five; as she lands beyond the gap they leap after her and are lost, all at once and saved so; and
// at the bell two come back, and then three. Every restore brings back exactly those present.
import { describe, expect, it } from "vitest";
import { figureInFrame, gather, join, standsOf, stepCompany } from "./companions";
import { actOut, cameraOf, frame, goTo, outing, RUN, stand, type Outing } from "./companionsTesting";
import type { Id, LevelState, Place } from "./contract";
import causeway from "./fixtures/mist-causeway.level";
import { arrivalAt, arrive, commitStaged, failAttempt, interact, objective, offerAt, restoreSave, returnToCheckpoint, snapshot, startLevel, type Step } from "./state";
import { validateLevel } from "./validate";
import { worldTerrain } from "./reach";
import { standing } from "../traversal/step";
import { keys, play as playSim, simOn } from "../traversal/testing";

const PICKERS = ["fern", "heath", "moss", "reed", "sedge"];
const MARKER: Place = { location: "causeway", x: 11.3, z: 0 };
const LANDING: Place = { location: "causeway", x: 18.4, z: 0 };
const BELL: Place = { location: "green", x: 37, z: -1 };

function start(): LevelState {
  const s = startLevel(causeway);
  if (!s.ok) throw new Error(s.message);
  return s.state;
}
const present = (s: LevelState): Id[] => Object.entries(s.world.companions!).filter(([, c]) => c.doing !== "away").map(([id]) => id).sort();
/** Who stands by Elli after a restore of `s`, by a return to the checkpoint and by a reload. */
function restored(s: LevelState): Id[] {
  const reloaded = restoreSave(causeway, JSON.parse(JSON.stringify(snapshot(s))));
  if (!reloaded.ok) throw new Error(reloaded.message);
  const lists = [returnToCheckpoint(s).state, reloaded.state].map((back) => {
    const c = causeway.checkpoints.find((x) => x.id === back.checkpoint)!;
    const company = gather(causeway, back, { location: c.location, ...c.at }, c.id);
    expect(company.coming).toEqual([]);
    return company.walkers.map((w) => w.id).sort();
  });
  expect(lists[0]).toEqual(lists[1]);
  return lists[0]!;
}
const stagedIn = (step: Step) => {
  const e = step.events.find((x) => x.kind === "staged");
  if (e?.kind !== "staged") throw new Error("nothing staged");
  return e.staged;
};
/** Acts on what `o` is offered at `at`, as the player would. */
const act = (o: Outing, id: Id, at: Place) => {
  expect(offerAt(causeway, o.state, at)?.id).toBe(id);
  const step = interact(causeway, o.state, id, at, undefined, standsOf(causeway, o.company));
  o.state = step.state;
  o.company = join(o.company, step.events);
  return step;
};

describe("the mist causeway", () => {
  it("is valid, and starts with all five by Elli", () => {
    expect(validateLevel(causeway, { file: "mist-causeway" }).problems).toEqual([]);
    expect(present(start())).toEqual(PICKERS);
    expect(restored(start())).toEqual(PICKERS);
  });

  it("has the five follow her out of the yard, wait at the raised flag, and come on when it is lowered", () => {
    const o = outing(causeway);
    for (const to of [{ x: -1, z: 0 }, { x: 11.3, z: 0 }]) expect(goTo(o, to, RUN())).toBeLessThan(0.1);
    stand(o, 2);
    expect(o.company.walkers.every((w) => w.x < 11 && w.x > 5.5)).toBe(true);
    act(o, "raise-flag", MARKER);
    const waits = o.company.walkers.map((w) => w.x);
    goTo(o, { x: 14.8, z: 0 }, RUN());
    stand(o, 2);
    o.company.walkers.forEach((w, i) => expect(w.x).toBeCloseTo(waits[i]!, 1));
    goTo(o, { x: 11.3, z: 0 }, RUN());
    act(o, "lower-flag", MARKER);
    goTo(o, { x: 14.8, z: 0 }, RUN());
    stand(o, 3);
    expect(Math.min(...o.company.walkers.map((w) => w.x))).toBeGreaterThan(9);
    expect(o.wrong).toEqual([]);
  });

  it("brings her back with all five waiting where they waited when a jump falls short", () => {
    const o = outing(causeway, "on-the-causeway");
    act(o, "raise-flag", MARKER);
    const s = failAttempt(o.state, "gap", "gap-fail", { encounter: "across", module: causeway }).state;
    expect(s.checkpoint).toBe("by-the-marker");
    expect(restored(s)).toEqual(PICKERS);
    const company = gather(causeway, s, MARKER, "by-the-marker");
    for (const w of company.walkers) expect(w).toMatchObject({ doing: "waiting", x: s.world.companions![w.id]!.place!.x });
  });

  it("loses all five at once as she lands, whether or not they waited, and never again", () => {
    for (const flag of [true, false]) {
      const o = outing(causeway, "on-the-causeway");
      if (flag) act(o, "raise-flag", MARKER);
      // Over the gap she hasn't landed yet.
      expect(arrivalAt(causeway, o.state, { ...LANDING, y: 0.5 }, false)).toBeNull();
      expect(arrivalAt(causeway, o.state, LANDING, true)?.id).toBe("over-the-gap");
      const step = arrive(causeway, o.state, "over-the-gap", LANDING);
      expect(present(step.state)).toEqual(PICKERS);
      expect(restored(step.state)).toEqual(PICKERS);
      const acted = actOut(causeway, o.state, o.company, "into-the-mist", LANDING);
      expect(acted.seconds).toBeCloseTo(3.4, 1);
      expect(acted.company.walkers).toEqual([]);
      const after = commitStaged(causeway, step.state, stagedIn(step)).state;
      expect(after.checkpoint).toBe("far-bank");
      expect(objective(causeway, after)).toBe("gathered");
      expect(present(after)).toEqual([]);
      expect(restored(after)).toEqual([]);
      expect(arrivalAt(causeway, after, LANDING, true)).toBeNull();
    }
  });

  it("loses them as she lands beyond the gap, even if she jumps on at once", () => {
    const s = start();
    for (const presses of [[0, 55, 110], [0, 52, 104], [0]]) {
      const w = simOn(worldTerrain(causeway, s.world), { x: 15.3, y: 0, z: 0 }, "side");
      const place = (feet: { x: number; y: number; z: number }): Place => ({ location: "causeway", ...feet });
      w.lands = (feet) => arrivalAt(causeway, s, place(feet), true) !== null;
      let arrived = false;
      playSim(w, keys("KeyD", "ShiftLeft"), 1);
      for (let i = 0; i < 160 && !arrived; i++) {
        playSim(w, presses.includes(i) ? keys("KeyD", "ShiftLeft", "Space") : keys("KeyD", "ShiftLeft"), 1);
        arrived = standing(w.s) && arrivalAt(causeway, s, place(w.feet), true) !== null;
      }
      expect(arrived, `jumps at frames ${presses.join(", ")}`).toBe(true);
    }
  });

  it("has all five leap into the mist without a stop in the air, whatever order they come in", () => {
    const orders = new Set<string>();
    for (const [flag, way] of [
      [false, [[-1, 0], [12.5, 0]]],
      [true, [[-1, 0], [11.3, 0]]],
      // Back and forth where the yard narrows, so they come onto the causeway in another order.
      [false, [[-1, 0], [3, 1.2], [1, -1.5], [3.5, -1], [-0.5, 1.5], [5.5, 0], [2, 0], [6.8, 0], [1, 1.2], [9.6, 0], [6, 0], [12.5, 0]]],
    ] as [boolean, [number, number][]][]) {
      const o = outing(causeway);
      for (const [x, z] of way) expect(goTo(o, { x, z: o.feet.x > 7 && x > 5 ? 0 : z }, RUN(), 1), `to ${x}, ${z}`).toBeLessThan(0.2);
      if (flag) act(o, "raise-flag", MARKER);
      goTo(o, { x: 15.2, z: 0 }, RUN());
      // Over the gap, while those who follow run on to its edge.
      for (let i = 0; i < 2.8 / (RUN() / 60); i++) frame(o, RUN(), 0, false);
      expect(o.feet.x).toBeGreaterThan(17.6);
      orders.add([...o.company.walkers].sort((a, b) => b.x - a.x).map((w) => w.id).join(" "));
      let was = new Map<Id, number>();
      let least = Infinity;
      let most = 0;
      const at: Place = { location: "causeway", x: o.feet.x, z: 0 };
      const staged = stagedIn(arrive(causeway, o.state, "over-the-gap", at));
      actOut(causeway, o.state, o.company, staged.moment, at, 1 / 60, (c, st) => {
        if (st.beat === 1) for (const w of c.walkers) if (was.has(w.id) && st.at > 1 / 60) (least = Math.min(least, w.x - was.get(w.id)!)), (most = Math.max(most, w.x - was.get(w.id)!));
        was = new Map(c.walkers.map((w) => [w.id, w.x]));
        // The middle of the leap, whole still: all over the gap, or nearly.
        if (st.beat !== 1 || Math.abs(st.at - 0.55) >= 1 / 120) return;
        for (const w of c.walkers) expect(w.x, w.id).toBeGreaterThan(14.3);
        // An upright phone frames the first of them.
        const phone = cameraOf({ ...o, aspect: 375 / 812 });
        expect(c.walkers.some((w) => figureInFrame(phone, w, 1.6))).toBe(true);
      });
      expect(least).toBeCloseTo(2.6 / 1.1 / 60, 3);
      expect(most).toBeCloseTo(2.6 / 1.1 / 60, 3);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("brings back two at the bell and then three, saves each, and ends with everyone", () => {
    const o = outing(causeway, "by-the-bell");
    o.state = commitStaged(causeway, o.state, stagedIn(arrive(causeway, o.state, "over-the-gap", LANDING))).state;
    o.company = gather(causeway, o.state, BELL, "by-the-bell");
    expect(o.company.walkers).toEqual([]);
    expect(offerAt(causeway, o.state, { location: "green", x: 44.8, z: 0 })).toBeNull();

    const first = act(o, "ring", BELL);
    expect(present(first.state)).toEqual([]);
    const acted = actOut(causeway, o.state, o.company, "two-come", BELL);
    const two = commitStaged(causeway, o.state, stagedIn(first), standsOf(causeway, acted.company));
    o.state = two.state;
    o.company = join(acted.company, two.events);
    expect(present(o.state)).toEqual(["fern", "reed"]);
    expect(restored(o.state)).toEqual(["fern", "reed"]);

    act(o, "ring", BELL);
    expect(present(o.state)).toEqual(PICKERS);
    expect(restored(o.state)).toEqual(PICKERS);
    const around = { state: o.state, elli: { feet: { x: BELL.x, y: 0, z: BELL.z }, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true };
    for (let i = 0; i < 600; i++) o.company = stepCompany(causeway, o.company, 1 / 60, around);
    expect(o.company.walkers.map((w) => w.id).sort()).toEqual(PICKERS);

    const home = interact(causeway, o.state, "go-home", { location: "green", x: 44.8, z: 0 });
    expect(home.state.world.ending).toBe("home");
  });
});
