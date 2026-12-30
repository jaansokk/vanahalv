// The front door of the pale house, as it is drawn swinging: each time it moves nobody stands in its
// way, wherever Elli and the boy were as it began, and the old woman always gets out to her berries.
import { describe, expect, it } from "vitest";
import { Euler, Quaternion, Vector3 } from "three";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01100.level";
import { findThing, statesOf } from "../../../made/catalogue";
import { changeOf, during, placing, type Change, type Placing } from "../../../made/moving";
import { body, type Vec3 } from "../../../traversal/body";
import type { Solid } from "../../../traversal/terrain";
import { BODY, elliParts, nearest } from "../../bodies";
import { companyParts, freeAt, gather, join, standsOf, type Company } from "../../companions";
import { actOut, DT, frame, goTo, outing, RUN, stand, walker, WALK, type Outing } from "../../companionsTesting";
import { groundOf } from "../../ground";
import { stagedState } from "../../moments";
import { does, together } from "../../playTesting";
import { arrivalAt, arrive, commitStaged, interact, type LevelEvent, type Step } from "../../state";
import { AT_HER_BERRIES, OUT } from "./house";
import { STANDS, through } from "./through";
import { by } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const clearing = (x: number, z: number): Place => ({ location: "clearing", ...by(x, z) });

// ---- The door as it is drawn: its leaf goes from state to state as ../../../../world/made/Made.tsx takes it.

const THING = findThing("bread-house-door")!;
const DOOR = level.objects!.find((o) => o.id === "house-door")!;
const ease = (u: number) => u * u * (3 - 2 * u);
const poseOf = (state: string) => statesOf(THING)[state]?.parts?.leaf ?? null;

class Leaf {
  private now: Placing;
  private change: (Change & { t: number; takes: number }) | null = null;
  constructor(private state: string) {
    this.now = placing(poseOf(state));
  }
  /** The leaf `dt` seconds on, with the door in `state`, as a box in the level, or null while it is still. */
  step(state: string, dt: number): Solid | null {
    if (state !== this.state) {
      this.change = { ...changeOf(this.now, poseOf(this.state), poseOf(state)), t: 0, takes: statesOf(THING)[state]!.seconds! };
      this.state = state;
    }
    if (!this.change) return null;
    this.change.t += dt;
    const u = Math.min(1, this.change.t / this.change.takes);
    this.now = during(this.change, ease(u));
    if (u === 1) this.change = null;
    // 1.1 m wide, about the middle of its foot, with its lock and its straps.
    const turn = new Quaternion().setFromEuler(new Euler(0, (DOOR.yaw! * Math.PI) / 180, 0));
    const p = this.now.at.clone().applyQuaternion(turn).add(new Vector3(DOOR.at.x, 0, DOOR.at.z));
    const all = turn.multiply(this.now.turn);
    return { id: "leaf", center: { x: p.x, y: 1, z: p.z }, half: { x: 0.55, y: 0.98, z: 0.06 }, rx: 0, rz: 0, ry: 2 * Math.atan2(all.y, all.w) };
  }
}

const doorIn = (s: LevelState) => s.world.objects["house-door"]!.state;

/** How near the swinging leaf comes to anybody in a moment, and who it is, with where everybody ends. */
function swings(state: LevelState, company: Company, moment: string, her: Place) {
  const leaf = new Leaf(doorIn(state));
  let near = { who: "", gap: Infinity };
  const end = actOut(level, state, company, moment, her, DT, (c, st, feet) => {
    const box = leaf.step(doorIn(stagedState(level, state, st)), DT);
    if (!box) return;
    // Somebody who has faded away is no longer there to be gone through.
    const shown = new Set(c.walkers.filter((w) => w.shown > 0.05).map((w) => w.id));
    for (const p of [...elliParts(feet), ...companyParts(level, c).filter((x) => shown.has(x.id))]) if (nearest([p], box) < near.gap) near = { who: p.id, gap: nearest([p], box) };
  });
  return { ...end, near };
}

const staged = (step: Step) => step.events.find((e): e is Extract<LevelEvent, { kind: "staged" }> => e.kind === "staged")!.staged;
/** Goes on from a moment that has been played, with everyone where it left them. */
function goesOn(state: LevelState, held: ReturnType<typeof staged>, end: { company: Company; feet: Vec3 }): Outing {
  const next = commitStaged(level, state, held, standsOf(level, end.company));
  return { ...outing(level, state.checkpoint, 1.6, next.state), feet: end.feet, company: join(end.company, next.events) };
}

const before = at("over-the-lake");
const [BOYS] = level.arrivals!.filter((a) => a.id === "the-boy-sees-the-house").map((a) => a.act({} as never).companions!.boy!.place!);
const bitten: LevelState = { ...before, world: { ...before.world, arrived: [...(before.world.arrived ?? []), "the-boy-sees-the-house", "the-boy-eats-the-house"], facts: { ...before.world.facts, bites: 1 }, companions: { ...before.world.companions, boy: { doing: "waiting", place: BOYS! } } } };

/** Everybody as she comes out to them, with Elli at `her` and the boy so far beside his place, or null where one of them can't stand there. */
function atTheWall(her: Place, [dx, dz]: readonly [number, number]) {
  const boy = { location: "clearing", x: BOYS!.x + dx, z: BOYS!.z + dz };
  const [hers, his] = [groundOf(level, bitten, body.height), groundOf(level, bitten, 1.3)];
  const feet = { x: her.x, y: 0, z: her.z };
  if (hers.foot(her.x, her.z, 0) === null || hers.gap(her.x, her.z, 0) < body.radius - BODY.figure) return null;
  if (!freeAt(his, { ...boy, y: 0 }, 1.3, elliParts(feet))) return null;
  const c = gather(level, bitten, her, bitten.checkpoint);
  const company: Company = { ...c, coming: [], walkers: c.walkers.map((w) => (w.id === "boy" ? { ...w, x: boy.x, z: boy.z, y: 0, to: BOYS! } : w)) };
  const stands = standsOf(level, company);
  const a = arrivalAt(level, bitten, her, true, null, stands);
  return a?.id === "both-eat-the-house" ? { company, held: staged(arrive(level, bitten, a.id, her, stands)) } : null;
}

/** Where she may stand as they are heard at the door: the step, the door's swing, the wall with the bites, the far side of the door, and further off. */
const HER_PLACES = [3.2, 3.55, 3.9, 4.4, 5.2, 6.3].flatMap((x) => [-1.2, -0.35, 0.1, 0.5, 0.9, 1.3, 1.6, 2, 2.4, 2.9, 3.3, 3.7, 4.4].map((z) => [x, z] as const));
const HIS = [[0, 0], [0.55, 0.05], [0.3, 0.5], [0.05, 0.57], [0.1, -0.55], [0.4, -0.4]] as const;

/** How far the old woman is from her berries. */
const fromHerBerries = (o: Outing) => Math.hypot(walker(o, "old-woman").x - AT_HER_BERRIES.x, walker(o, "old-woman").z - AT_HER_BERRIES.z);

describe("the boy, on his way to the wall", () => {
  it("comes up to it wherever Elli stands at hers, from as far off as he was when he saw the house", () => {
    const short: string[] = [];
    for (const from of [[4.6, 1.3], [2.6, 0.9]] as const) {
      for (const x of [0.35, 0.5, 0.65]) {
        for (const z of [0.05, -0.08, -0.2, -0.35, -0.6]) {
          const his = { ...BOYS! };
          const o = outing(level, "on-the-far-bank", 1.6, { ...before, world: { ...before.world, companions: { ...before.world.companions, boy: { doing: "waiting", place: his } } } });
          o.feet = { ...by(OUT.x + x, z), y: 0 };
          o.company = { ...o.company, coming: [], walkers: o.company.walkers.map((w) => (w.id === "boy" ? { ...w, ...by(OUT.x + from[0], from[1]), y: 0, to: his, stands: undefined, tries: undefined } : w)) };
          stand(o, 7);
          const w = walker(o, "boy");
          const off = Math.hypot(w.x - his.x, w.z - his.z);
          // As the old woman's coming out asks of him.
          if (off > 0.55) short.push(`Elli at ${x}, ${z}, he from ${from[0]}: ${off.toFixed(2)} m short`);
        }
      }
    }
    expect(short).toEqual([]);
  });
});

describe("the old woman coming out to them", () => {
  it("has the door swing clear of Elli and the boy, wherever they stand, and gets out to her berries", { timeout: 120_000 }, () => {
    const wrong: string[] = [];
    let [tried, moved] = [0, 0];
    HER_PLACES.forEach(([x, z], i) => {
      const [her, off] = [clearing(x, z), HIS[i % HIS.length]!];
      const begins = atTheWall(her, off) ?? atTheWall(her, HIS[0]);
      if (!begins) return;
      tried++;
      const end = swings(bitten, begins.company, begins.held.moment, her);
      const went = Math.hypot(end.feet.x - her.x, end.feet.z - her.z);
      if (went > 0.01) moved++;
      const say = (what: string) => wrong.push(`Elli at ${x}, ${z}, the boy ${off}: ${what}`);
      if (end.near.gap < 0.12) say(`the door comes ${end.near.gap.toFixed(2)} m near ${end.near.who}`);
      if (went > 2.2) say(`she goes ${went.toFixed(2)} m`);
      const o = goesOn(bitten, begins.held, end);
      stand(o, 5);
      // Unless Elli stands right there.
      if (fromHerBerries(o) > 0.1 && Math.hypot(o.feet.x - AT_HER_BERRIES.x, o.feet.z - AT_HER_BERRIES.z) > 0.8) say(`the old woman is ${fromHerBerries(o).toFixed(2)} m from her berries`);
      if (o.wrong.length > 0) say(o.wrong[0]!);
    });
    expect(wrong).toEqual([]);
    expect(tried).toBeGreaterThan(60);
    expect(moved).toBeGreaterThan(20);
  });

  it("leaves Elli where she stands clear already, at her own hole in the wall and before the door", () => {
    for (const [x, z] of [STANDS.atTheWall.map((v, i) => v - [by(0, 0).x, by(0, 0).z][i]!) as [number, number], [4.6, 1.6], [3.6, 3.7]] as const) {
      const begins = atTheWall(clearing(x, z), [0, 0])!;
      const end = swings(bitten, begins.company, begins.held.moment, clearing(x, z));
      expect(end.feet).toMatchObject({ x: by(x, z).x, z: by(x, z).z });
    }
  });
});

describe("the door falling shut behind them", () => {
  const torn = at("the-walls-are-torn");

  /** Has both of them come in, however Elli goes, and the door fall shut. */
  const comeIn = (o: Outing) => {
    const here: Place = { location: "room", x: o.feet.x, z: o.feet.z };
    const stands = standsOf(level, o.company);
    const a = arrivalAt(level, o.state, here, true, null, stands);
    if (a?.id !== "both-inside") return null;
    const held = staged(arrive(level, o.state, a.id, here, stands));
    const end = swings(o.state, o.company, held.moment, here);
    return { end, after: goesOn(o.state, held, end) };
  };

  it.each([
    ["walks", WALK, 1.6],
    ["runs", RUN, 1.6],
    ["runs along the one side of the doorway", RUN, 1.35],
    ["runs along the other", RUN, 1.85],
  ] as const)("goes clear of both as she %s in, and has the old woman picking outside before the first dish", (_, pace, z) => {
    for (const stops of [1.55, 1, 0.2]) {
      const o = outing(level, "by-the-house", 1.6, torn);
      goTo(o, by(4, z), pace());
      let came = null;
      for (let i = 0; i < 400 && !came; i++) {
        const left = o.feet.x - by(stops, 0).x;
        frame(o, left > 0.02 ? -pace() : 0, 0);
        came = comeIn(o);
      }
      expect(came!.end.near.gap, came!.end.near.who).toBeGreaterThan(0.12);
      expect(fromHerBerries(came!.after)).toBeLessThan(0.1);
      stand(came!.after, 1);
      expect(walker(came!.after, "old-woman").does).toBe("pick");
      expect(came!.after.wrong).toEqual([]);
    }
  });

  it("finds the old woman at her berries, even had she been held up on the step or in the room", () => {
    for (const p of [by(2, 1.6), by(3.65, 1.6), by(3.65, 2.48), by(1.2, 0.2), by(4.5, 2.8), by(3.6, 0.3), by(5, 5)]) {
      const o = outing(level, "by-the-house", 1.6, torn);
      const at = (w: { id: string }) => (w.id === "old-woman" ? { x: p.x, z: p.z, y: 0, stands: { x: p.x, z: p.z } } : w.id === "boy" ? by(2.65, 1.6) : {});
      const [x, z] = p.x < by(1.5, 0).x ? STANDS.beyondTheTable : STANDS.inTheRoom;
      const came = comeIn({ ...o, feet: { x, y: 0, z }, company: { ...o.company, walkers: o.company.walkers.map((w) => ({ ...w, ...at(w) })) } })!;
      expect(fromHerBerries(came.after)).toBeLessThan(0.1);
      // They eat, and she is out there all the while.
      const table: Place = { location: "room", x: STANDS.atTheTable[0], z: STANDS.atTheTable[1] };
      const people = standsOf(level, came.after.company);
      const eats = staged(interact(level, came.after.state, "empty-the-bowl", table, undefined, people));
      actOut(level, came.after.state, came.after.company, eats.moment, table, DT, (c) => expect(c.walkers.find((w) => w.id === "old-woman")!.x).toBeGreaterThan(by(OUT.x + 2, 0).x));
    }
  });

  it("goes clear of them outside at night, though Elli runs straight back", () => {
    const open = at("the-way-out");
    for (const back of [false, true]) for (const pace of [WALK, RUN]) for (const to of [[9, 1.6], [6, 8], [6, -5]] as const) {
      const o = outing(level, "by-the-low-door", 1.6, { ...open, world: { ...open.world, companions: { ...open.world.companions, boy: { doing: "following" } } } });
      for (const p of [STANDS.byTheStick, STANDS.atTheDoor]) goTo(o, { x: p[0], z: p[1] }, pace(), 4);
      goTo(o, by(2.2, 1.6), pace());
      goTo(o, by(4, 1.6), pace());
      const leaf = new Leaf("open");
      let [shut, least] = [0, Infinity];
      for (let i = 0; i < 1500 && shut < 90; i++) {
        const here: Place = { location: "clearing", x: o.feet.x, z: o.feet.z };
        const falls = shut > 0 || arrivalAt(level, o.state, here, true, null, standsOf(level, o.company))?.id === "both-outside";
        if (falls) shut++;
        const goal = falls && back ? by(3.6, 1.6) : by(to[0], to[1]);
        const d = Math.hypot(goal.x - o.feet.x, goal.z - o.feet.z);
        const v = d < 0.1 ? 0 : (falls && back ? RUN() : pace()) / d;
        frame(o, (goal.x - o.feet.x) * v, (goal.z - o.feet.z) * v);
        const box = leaf.step(falls ? "shut" : "open", DT);
        if (box) for (const p of [...elliParts(o.feet), ...companyParts(level, o.company)]) least = Math.min(least, nearest([p], box));
      }
      expect(shut).toBe(90);
      expect(least).toBeGreaterThan(0.1);
    }
  });
});

describe("the door opening while they are in", () => {
  it.each([
    ["give-the-finger", "the-bowl-is-empty", STANDS.atTheDoor],
    ["eat-the-pie", "the-bone-is-shown", STANDS.byThePlate],
  ] as const)("goes through neither the old woman nor the witch: %s", (id, step, [x, z]) => {
    const [state, her] = [at(step), { location: "room", x, z }];
    const held = staged(interact(level, state, id, her, undefined, together(state, her)));
    const { near } = swings(state, gather(level, state, her, state.checkpoint), held.moment, her);
    expect(near.gap, near.who).toBeGreaterThan(0.1);
  });

  it("opens to Elli's hand away from her and the boy", () => {
    const s = at("the-way-out");
    const shut = { ...s, world: { ...s.world, objects: { ...s.world.objects, "house-door": { ...s.world.objects["house-door"]!, state: "shut" } } } };
    // As far into the doorway as the shut door lets her.
    const her = { location: "room", ...by(2.55, 1.6) };
    expect(does(level, shut, "open-the-house-door", her).world.objects["house-door"]!.state).toBe("open");
    const leaf = new Leaf("shut");
    for (let i = 0; i < 90; i++) {
      const box = leaf.step("open", DT);
      if (box) expect(nearest(elliParts({ ...her, y: 0 }), box)).toBeGreaterThan(0);
    }
  });
});
