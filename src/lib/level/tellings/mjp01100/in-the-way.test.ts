// Elli stands on the very spot where the boy is to come: at the wall of bread, and before the low door
// with his gold. It goes on all the same, without her having to guess that she is in his way.
import { describe, expect, it } from "vitest";
import type { LevelState, Spot } from "@vanahalv/level";
import level from "../mjp01100.level";
import { join, standsOf } from "../../companions";
import { actOut, DT, frame, outing, RUN, walker, WALK, type Outing } from "../../companionsTesting";
import { locationAt } from "../../place";
import { arrivalAt, arrive, commitStaged, dueFor, interact, type Due, type Step } from "../../state";
import { STANDS, through } from "./through";
import { by } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const off = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Play from `state` at its checkpoint: everybody walks, the time runs, and what it brings about happens. */
function plays(state: LevelState) {
  const o: Outing = outing(level, state.checkpoint, 1.6, state);
  const happened: string[] = [];
  /** How long she was held in moments, and how far she went in them. */
  const held = { seconds: 0, far: 0 };
  let due: Due = {};
  const here = () => ({ location: locationAt(level.locations, o.feet)!, x: o.feet.x, y: o.feet.y, z: o.feet.z });
  const takes = (step: Step): void => {
    const staged = step.events.find((e) => e.kind === "staged")?.staged;
    o.state = step.state;
    o.company = join(o.company, step.events);
    if (!staged) return;
    const end = actOut(level, o.state, o.company, staged.moment, here(), DT);
    held.seconds += end.seconds;
    held.far += off(end.feet, o.feet);
    [o.company, o.feet] = [end.company, end.feet];
    takes(commitStaged(level, o.state, staged, standsOf(level, end.company)));
  };
  const goes = (vx: number, vz: number) => {
    frame(o, vx, vz);
    const stands = standsOf(level, o.company);
    due = dueFor(level, o.state, here(), true, due, DT, stands);
    const next = arrivalAt(level, o.state, here(), true, null, stands, due);
    if (!next) return;
    happened.push(next.id);
    takes(arrive(level, o.state, next.id, here(), stands));
  };
  return {
    o,
    happened,
    held,
    boy: () => walker(o, "boy"),
    does: (id: string) => takes(interact(level, o.state, id, here(), undefined, standsOf(level, o.company))),
    /** She stands for so many seconds, or until something is so. How long that was. */
    stands(seconds: number, until: () => boolean = () => false): number {
      let t = 0;
      for (; t < seconds && !until(); t += DT) goes(0, 0);
      return t;
    },
    /** She goes straight to each of `spots`, or as near as she gets. */
    walks(speed: number, ...spots: readonly Spot[]) {
      for (const to of spots) {
        for (let t = off(o.feet, to) / speed + 2; t > 0 && off(o.feet, to) > speed * DT; t -= DT) {
          const d = off(o.feet, to);
          goes(((to.x - o.feet.x) / d) * speed, ((to.z - o.feet.z) / d) * speed);
        }
      }
    },
  };
}

describe("Elli in the boy's place at the wall of bread", () => {
  const HIS = by(3.45, 0.5);
  /** She has run ahead to so far from his place, and has eaten of her own side of the wall from there or not, as he comes up. */
  const ahead = (dx: number, dz: number, eats = false) => {
    const play = plays(at("over-the-lake"));
    play.walks(RUN(), by(6, 0), { x: HIS.x + dx, z: HIS.z + dz });
    if (eats) play.does("break-off-a-piece");
    play.stands(15, () => off(play.boy(), HIS) < 1.3);
    return play;
  };
  const eats = (play: ReturnType<typeof plays>) => play.happened.includes("the-boy-eats-the-house");

  it.each([[0, 0], [0.1, 0.1], [-0.1, 0.1], [-0.1, 0.3], [0.3, 0], [0.1, -0.3]] as const)("makes room for him after a moment, and he bites the wall: %s, %s from it", (dx, dz) => {
    const play = ahead(dx, dz);
    expect(play.stands(10, () => eats(play))).toBeLessThan(3);
    expect(play.happened).toEqual(["the-boy-sees-the-house", "she-makes-room-at-the-wall", "the-boy-eats-the-house"]);
    expect(play.held.seconds).toBeLessThan(2.5);
    play.stands(1);
    expect(off(play.boy(), HIS)).toBeLessThan(0.1);
    expect([play.boy().does, play.o.state.world.objects["boys-hole"]!.state]).toEqual(["eat", "torn"]);
    expect(play.o.wrong).toEqual([]);
  });

  it("has the old woman come out to them by that, if she has eaten there herself", () => {
    const play = ahead(0, 0, true);
    play.stands(3, () => eats(play));
    play.stands(0.1);
    expect(play.happened.slice(1)).toEqual(["she-makes-room-at-the-wall", "the-boy-eats-the-house", "both-eat-the-house"]);
    expect(play.o.state.world.solved).toContain("walls-torn");
  });

  it("makes room too if she steps there just as he comes", () => {
    const play = ahead(0.15, -0.85);
    play.walks(WALK(), HIS);
    expect(play.stands(10, () => eats(play))).toBeLessThan(3);
    expect(off(play.boy(), HIS)).toBeLessThan(0.25);
    expect(play.o.wrong).toEqual([]);
  });

  it.each([[0.15, -0.85], [0, -0.55], [0.5, 0], [0.6, -0.1], [0, 0.5], [1.5, 0.5]] as const)("stays where she is if he can get there: %s, %s from it", (dx, dz) => {
    const play = ahead(dx, dz);
    const { x, z } = play.o.feet;
    play.stands(5);
    expect(play.happened).toEqual(["the-boy-sees-the-house", "the-boy-eats-the-house"]);
    expect(play.o.feet).toMatchObject({ x, z });
  });
});

describe("Elli before the low door, as the boy comes out with his gold", () => {
  const OUT = by(-1.5, -0.7);
  /** They have both been at the gold, and she has gone out again to so far from where he is to come. */
  const out = (dx: number, dz: number) => {
    const play = plays(at("the-gold-is-open"));
    play.walks(WALK(), by(-1.5, -1.6), by(-1.4, -2.2));
    play.stands(8, () => play.happened.includes("he-fills-his-hat"));
    play.does("fill-the-basket");
    play.stands(1);
    play.walks(WALK(), by(-1.5, -1.5), { x: OUT.x + dx, z: OUT.z + dz });
    return play;
  };
  const comes = (play: ReturnType<typeof plays>) => play.happened.includes("he-comes-with-the-gold");
  const room = (play: ReturnType<typeof plays>) => locationAt(level.locations, play.boy()) === "room";

  it.each([["right where he is to come", 0, 0], ["a little to a side", 0.3, 0], ["in the doorway", 0, -0.4]] as const)("has him behind her, and he goes with her from there: %s", (_, dx, dz) => {
    const play = out(dx, dz);
    const { x, z } = play.o.feet;
    expect(play.stands(10, () => comes(play))).toBeLessThan(3);
    play.stands(2);
    expect([play.o.feet.x, play.o.feet.z, play.held.seconds]).toEqual([x, z, 0]);
    // A step is enough for him to come along, and then out after her to the door.
    play.walks(WALK(), by(-0.9, -0.5));
    for (const [x, z] of [STANDS.byTheStick, STANDS.atTheDoor]) play.walks(WALK(), { x, z });
    play.stands(2);
    expect(room(play)).toBe(true);
    expect(off(play.boy(), play.o.feet)).toBeLessThan(1.4);
    expect(play.o.state.world.objects.hat!.state).toBe("in-his-hands");
    expect(play.o.wrong).toEqual([]);
  });

  it.each([[0.9, 0.2], [0.6, 0], [0, 0.6], [1.5, 0.6]] as const)("has him come out into the room first if she leaves him the way: %s, %s from there", (dx, dz) => {
    const play = out(dx, dz);
    play.stands(5, () => comes(play));
    expect([comes(play), room(play)]).toEqual([true, true]);
  });

  it("has him go with her too if she steps back just as he comes", () => {
    const play = out(0.4, 0.3);
    expect(comes(play)).toBe(false);
    play.walks(WALK(), OUT);
    expect(play.stands(10, () => comes(play))).toBeLessThan(3);
    expect(play.o.wrong).toEqual([]);
  });
});
