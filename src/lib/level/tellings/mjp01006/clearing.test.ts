// The clearing by the level's rules: the five at the bench whichever way Elli comes by it, the five
// asked to wait, the bench that takes whoever sits on it, the axe, the logs to try it on, and the two
// blows, in order and out of it.
import { describe, expect, it } from "vitest";
import type { LevelState, MomentDef, Place } from "@vanahalv/level";
import level from "../mjp01006.level";

import { play, simOn, stick } from "../../../traversal/testing";
import { gather } from "../../companions";
import { actOut, DT, goTo, outing, RUN, stand, WALK } from "../../companionsTesting";
import { worldTerrain } from "../../reach";
import { stepSeated, UPRIGHT } from "../../sitting";
import { interact, letGo } from "../../state";
import { BENCH, BLOCK, LOGS, STUMPS } from "./clearing";
import { caught, comes } from "./coming";
import { begin, does, offered, resumed } from "./playing";
import { COMPANIONS, FIVE } from "./six";
import { ROAD } from "./way";

const on = (x: number, z: number): Place => ({ location: "clearing", x, z });
const BY_THE_STUMPS = on(STUMPS.x, STUMPS.z + 1.2);
const BY_THE_BLOCK = on(BLOCK.x + 0.2, BLOCK.z + 0.9);
const BEFORE_IT = on(BENCH.x, BENCH.z + 0.75);
const [PAST_IT, TO_THE_VALLEY] = [on(112, 0.2), on(114.6, 0)];

const following = Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }]));
const START = begin(level, { solve: "pond-drained", companions: following, checkpoint: "to-the-clearing" });
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const state = (s: LevelState, id: string) => s.world.objects[id]!.state;
const asked = () => does(level, START, "ask-in-the-clearing", BY_THE_STUMPS);
const armed = (s: LevelState) => does(level, s, "take-the-axe", BY_THE_BLOCK);
const struck = () => does(level, armed(asked()), "strike-the-bench", BEFORE_IT);
const broken = () => does(level, struck(), "strike-it-again", BEFORE_IT);

const moment = (id: string): MomentDef => level.moments!.find((m) => m.id === id)!;
/** How long a moment lasts with everyone near, in seconds. */
const lasts = (id: string) => moment(id).beats.reduce((sum, b) => sum + b.seconds, 0);

describe("the clearing", () => {
  it("shuts the bench on the five if they come by it, and gives them back to try again", () => {
    for (const [at, id] of [[PAST_IT, "six-at-the-bench"], [on(112, 2.8), "six-across-the-road"], [on(112.8, -1.4), "six-by-the-shed"]] as const) {
      const { state: s, happened } = comes(level, START, at);
      expect(happened).toEqual([id]);
      expect([s.checkpoint, state(s, "seat"), s.kept.restored]).toEqual(["to-the-clearing", "rest", 1]);
      expect(doing(s)).toEqual(FIVE.map(() => "following"));
    }
  });

  it("lets them be while they wait, until she walks on to the valley with the bench whole", () => {
    const s = asked();
    expect(s.checkpoint).toBe("by-the-stumps");
    expect(doing(s)).toEqual(FIVE.map(() => "waiting"));
    for (const at of [PAST_IT, BEFORE_IT, on(112.8, -1.4)]) expect(comes(level, s, at).happened).toEqual([]);
    const gone = comes(level, s, TO_THE_VALLEY);
    expect(gone.happened).toEqual(["past-the-whole-bench"]);
    // They are still asked to wait, and the bench still whole.
    expect([gone.state.checkpoint, state(gone.state, "seat")]).toEqual(["by-the-stumps", "rest"]);
    expect(doing(gone.state)).toEqual(FIVE.map(() => "waiting"));
    // With the axe in it once it is as whole for them.
    expect(comes(level, struck(), TO_THE_VALLEY).happened).toEqual(["past-the-whole-bench"]);
  });

  it("has the bench beside the road and in nobody's way", () => {
    expect(Math.abs(BENCH.z) - ROAD / 2).toBeGreaterThan(0.8);
    for (const s of [asked(), broken()]) {
      const w = simOn(worldTerrain(level, s.world), { x: 98, y: 0, z: 0 }, "iso", { x: 1, z: 0 });
      for (let i = 0; i < 600 && w.feet.x < 119; i++) play(w, stick(0.774, -0.633), 1);
      expect(w.feet.x).toBeGreaterThan(118.9);
    }
  });

  it("shuts on Elli if she sits down on it alone, asked or not", () => {
    for (const before of [START, asked()]) {
      const sat = does(level, before, "sit-on-the-bench", BEFORE_IT);
      expect(sat.kept.restored).toBe(1);
      expect(state(sat, "seat")).toBe("rest");
    }
  });

  it("offers the blow only with the axe in her hands, and once the five wait", () => {
    expect(offered(level, asked(), BEFORE_IT)).toBe("sit-on-the-bench");
    expect(offered(level, armed(asked()), BEFORE_IT)).toBe("strike-the-bench");
    // Taken first of all, it changes nothing: the five are still to be asked, with it in her hands.
    const s = armed(START);
    expect(offered(level, s, BEFORE_IT)).not.toBe("strike-the-bench");
    expect(caught(level, s, PAST_IT)).toBe(true);
    expect(offered(level, does(level, s, "ask-in-the-clearing", BY_THE_STUMPS), BEFORE_IT)).toBe("strike-the-bench");
  });

  it("splits a log on each stump with the axe, once, and only for trying it", () => {
    let s = armed(START);
    LOGS.forEach(({ x, z }, i) => {
      const at = on(x + 0.3, z + (z > 0 ? -0.6 : 0.6));
      expect(offered(level, START, at)).not.toBe(`split-log-${i + 1}`);
      s = does(level, s, `split-log-${i + 1}`, at);
      expect(state(s, `log-${i + 1}`)).toBe("split");
      expect(offered(level, s, at)).not.toBe(`split-log-${i + 1}`);
    });
    expect([s.world.solved, s.checkpoint, s.world.carrying]).toEqual([START.world.solved, "to-the-clearing", "axe"]);
  });

  it("cracks the bench at the first blow, and leaves old planks at the second", () => {
    const first = struck();
    expect([state(first, "seat"), first.checkpoint, first.world.carrying]).toEqual(["struck", "by-the-bench", "axe"]);
    expect(first.world.solved).not.toContain("bench-broken");
    // Closing the page between the blows, she has the axe still.
    expect(offered(level, resumed(level, first), BEFORE_IT)).toBe("strike-it-again");
    const s = broken();
    expect([state(s, "seat"), state(s, "axe-in-bench"), s.checkpoint]).toEqual(["split", "stuck", "past-the-bench"]);
    expect(s.world.solved).toContain("bench-broken");
    expect(s.world.carrying).toBeNull();
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
    // And nothing there takes or offers anything any more.
    for (const later of [s, resumed(level, s)]) for (const at of [BEFORE_IT, BY_THE_BLOCK, PAST_IT, TO_THE_VALLEY]) expect([caught(level, later, at), offered(level, later, at)], `${at.x}`).toEqual([false, null]);
  });

  it("never loses the axe: put down she can take it again, and dropped in water it lies where she can reach it", () => {
    const s = armed(asked());
    const down = interact(level, s, "put:axe", on(109, 1.4)).state;
    expect(down.world.carrying).toBeNull();
    const lies = down.world.objects.axe!.place as Place;
    expect(offered(level, down, lies)).toBe("take:axe");
    // Not from the block as well.
    expect(offered(level, down, BY_THE_BLOCK)).toBeNull();
    expect(offered(level, does(level, down, "take:axe", lies), BEFORE_IT)).toBe("strike-the-bench");
    const slipped = letGo(level, s).state;
    expect(state(slipped, "axe")).toBe("rest");
    expect(offered(level, slipped, slipped.world.objects.axe!.place as Place)).toBe("take:axe");
  });

  it("says nothing: no line is spoken or told in it", () => {
    for (const id of ["six-sit", "six-come-and-sit", "she-sits"]) expect(moment(id).beats.filter((b) => b.say !== undefined)).toEqual([]);
  });
});

describe("the bench that takes the five", () => {
  const heights = Object.fromEntries(COMPANIONS.map((c) => [c.id, c.height!]));
  /** She goes by it at `speed` through `legs`, with the five behind her or asked to wait and `rests` seconds to walk there, until it happens. When each of them sat down for good, in seconds. */
  const sits = (legs: readonly (readonly [number, number])[], speed: number, wait = false, rests = 0) => {
    const o = outing(level, "to-the-clearing");
    o.state = START;
    o.company = gather(level, START, on(99.6, 0), "to-the-clearing");
    if (wait) {
      goTo(o, { x: 104, z: 0 }, speed);
      o.state = does(level, o.state, "ask-in-the-clearing", { location: "clearing", ...o.feet });
      stand(o, rests);
    }
    let staged: string | undefined;
    for (const [x, z] of legs) {
      for (let k = 0; k < 900 && !staged && Math.hypot(x - o.feet.x, z - o.feet.z) > 0.1; k++) {
        goTo(o, { x, z }, speed, -Math.hypot(x - o.feet.x, z - o.feet.z) / speed + DT * 1.01);
        const arrival = level.arrivals!.find((a) => a.id === comes(level, o.state, { location: "clearing", ...o.feet }).happened[0]);
        const does = arrival?.act({ ...o.state, solved: (id: string) => o.state.world.solved.includes(id) } as never);
        staged = does?.stage;
      }
    }
    if (!staged) throw new Error(`nothing happened by ${o.feet.x}, ${o.feet.z}`);
    const now = Object.fromEntries(FIVE.map((id) => [id, { seated: UPRIGHT, since: Infinity }]));
    let t = 0;
    // When the bench first came to show each of its states: it waits for those still on their way.
    const showed: Record<string, number> = {};
    const { beats } = moment(staged);
    const { seconds } = actOut(level, o.state, o.company, staged, { location: "clearing", ...o.feet }, DT, (c, st) => {
      t += DT;
      showed[beats[Math.min(st.beat, beats.length - 1)]!.objects!.seat!.state] ??= t;
      // Until they are gone.
      if (showed.shuts !== undefined) return;
      for (const w of c.walkers) {
        const one = now[w.id]!;
        one.seated = stepSeated(one.seated, w, heights[w.id]!, 0.45, DT);
        if (!one.seated.sits) one.since = Infinity;
        else if (one.since === Infinity) one.since = t;
      }
    });
    return { staged, seconds, last: Math.max(...FIVE.map((id) => now[id]!.since)), when: (s: string) => showed[s]! };
  };

  const WAYS: readonly (readonly [says: string, speed: number, legs: readonly (readonly [number, number])[]])[] = [
    ["walks along the road", WALK(), [[114, 0.3]]],
    ["runs along the road", RUN(), [[114, 0.3]]],
    ["walks by the shed", WALK(), [[103.5, 0], [105.5, -1.6], [110, -1.4], [114, -0.8]]],
    ["runs along the far side", RUN(), [[104, 3], [114, 3.1]]],
  ];
  it.each(WAYS)("has them all on the bench before it breaks, when she %s", (_says, speed, legs) => {
    const { last, when } = sits(legs, speed);
    expect(last).toBeLessThan(when("cracks") + 0.1);
  }, 60_000);

  it("has them all on it, asked to wait and left, before it opens its mouth round them", () => {
    const by = [[108, 0.5], [116, 0]] as const;
    const left = sits(by, WALK(), true, 8);
    expect(left.staged).toBe("six-come-and-sit");
    expect(left.last).toBeLessThan(left.when("cracks"));
    // Even if she runs straight on once she has asked them.
    const ran = sits(by, RUN(), true);
    expect(ran.last).toBeLessThan(ran.when("gapes") + 0.3);
  }, 60_000);

  it("is one moment of some ten seconds, and with Elli alone of four", () => {
    expect(lasts("six-sit")).toBeGreaterThan(8);
    expect(lasts("six-sit")).toBeLessThan(10);
    expect(lasts("six-come-and-sit")).toBeLessThan(10.7);
    expect(lasts("she-sits")).toBeGreaterThan(3);
    expect(lasts("she-sits")).toBeLessThan(5);
  });

  it("makes them vanish only behind its teeth", () => {
    for (const id of ["six-sit", "six-come-and-sit"]) {
      const gone = moment(id).beats.filter((b) => b.vanish);
      expect(gone.map((b) => [b.vanish, b.objects?.seat?.state])).toEqual([[FIVE, "shuts"]]);
      // Over its second half (./companions.ts), and it takes 0.3 s to shut.
      expect(gone[0]!.seconds / 2).toBeGreaterThan(0.3);
    }
  });
});
