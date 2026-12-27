// The clearing by the level's rules: all six at the bench, the five asked to wait, the bench that grows,
// the axe and the two blows, in order and out of it.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";

import { play, simOn, stick } from "../../../traversal/testing";
import { worldTerrain } from "../../reach";
import { interact, letGo } from "../../state";
import { BENCH, BLOCK, STUMPS } from "./clearing";
import { caught, comes, goes } from "./coming";
import { begin, does, offered, resumed } from "./playing";
import { FIVE } from "./six";

const on = (x: number, z: number): Place => ({ location: "clearing", x, z });
const BY_THE_STUMPS = on(STUMPS.x, STUMPS.z + 1.4);
const BY_THE_BLOCK = on(BLOCK.x + 0.2, BLOCK.z + 0.9);
const [IN_SIGHT, BEFORE_IT, PAST_IT] = [on(111.4, 0.3), on(BENCH.x - 1, 0.1), on(117.5, 0)];

const following = Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }]));
const START = begin(level, { solve: "pond-drained", companions: following, checkpoint: "to-the-clearing" });
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const state = (s: LevelState, id: string) => s.world.objects[id]!.state;
const asked = () => does(level, START, "ask-in-the-clearing", BY_THE_STUMPS);
const seen = () => goes(level, asked(), IN_SIGHT);
const armed = (s: LevelState) => does(level, s, "take-the-axe", BY_THE_BLOCK);
const reared = () => does(level, armed(seen()), "strike-the-bench", BEFORE_IT);
const broken = () => does(level, reared(), "strike-it-again", BEFORE_IT);

describe("the clearing", () => {
  it("shuts all six in the bench, and gives them back to try again", () => {
    const { state: s, happened } = comes(level, START, on(112.2, 0));
    expect(happened).toEqual(["six-at-the-bench"]);
    expect(s.checkpoint).toBe("to-the-clearing");
    expect(state(s, "seat")).toBe("five");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
  });

  it("has room for five on the bench, and for six when she looks again alone", () => {
    const s = seen();
    expect(state(asked(), "seat")).toBe("five");
    expect(state(s, "seat")).toBe("six");
    expect(s.checkpoint).toBe("by-the-bench");
    expect(doing(s)).toEqual(FIVE.map(() => "waiting"));
    // It grows once, and is as long when she comes back.
    expect(comes(level, s, IN_SIGHT).happened).toEqual([]);
    expect(state(resumed(level, s), "seat")).toBe("six");
  });

  it("shuts on Elli if she sits, or climbs over it", () => {
    const sat = does(level, seen(), "sit-on-the-bench", BEFORE_IT);
    expect(sat.kept.attempts["sit-on-the-bench"]).toBe(1);
    expect([sat.checkpoint, state(sat, "seat")]).toEqual(["by-the-bench", "six"]);
    for (const s of [seen(), armed(seen()), reared()]) for (const z of [-1.2, 0, 1.2]) expect(caught(level, s, on(BENCH.x + 0.3, z))).toBe(true);
  });

  it("keeps the axe she took when the bench shuts on her, or has it in the block again", () => {
    const s = comes(level, armed(seen()), on(BENCH.x + 0.3, 0)).state;
    expect(s.world.carrying === "axe" || offered(level, s, BY_THE_BLOCK) === "take-the-axe").toBe(true);
  });

  it("offers the blow only with the axe in her hands, and the axe before anything else is asked", () => {
    expect(offered(level, seen(), BEFORE_IT)).toBe("sit-on-the-bench");
    expect(offered(level, armed(seen()), BEFORE_IT)).toBe("strike-the-bench");
    // Taken first of all, it changes nothing: the five are still to be asked, with it in her hands.
    const s = armed(START);
    expect(caught(level, s, on(112.2, 0))).toBe(true);
    expect(offered(level, s, BY_THE_STUMPS)).toBe("ask-in-the-clearing");
    expect(offered(level, goes(level, does(level, s, "ask-in-the-clearing", BY_THE_STUMPS), IN_SIGHT), BEFORE_IT)).toBe("strike-the-bench");
  });

  it("rears at the first blow, with its eyes open, and falls in two at the second", () => {
    const first = reared();
    expect([state(first, "seat"), first.checkpoint, first.world.carrying]).toEqual(["reared", "by-the-bench", "axe"]);
    expect(first.world.solved).not.toContain("bench-broken");
    // Closing the page between the blows, she has the axe still.
    expect(offered(level, resumed(level, first), BEFORE_IT)).toBe("strike-it-again");
    const s = broken();
    expect([state(s, "seat"), state(s, "axe-in-bench"), s.checkpoint]).toEqual(["split", "left", "past-the-bench"]);
    expect(s.world.solved).toContain("bench-broken");
    expect(s.world.carrying).toBeNull();
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
  });

  it("opens the gap for good, with nothing left to pick up or to be caught by", () => {
    for (const s of [broken(), resumed(level, broken())]) {
      for (const at of [BEFORE_IT, on(BENCH.x, 0), PAST_IT]) expect([caught(level, s, at), offered(level, s, at)], `${at.x}`).toEqual([false, null]);
      expect(offered(level, s, BY_THE_BLOCK)).toBeNull();
      // Six of them walk through it, one behind another.
      const w = simOn(worldTerrain(level, s.world), { ...BEFORE_IT, y: 0 }, "iso", { x: 1, z: 0 });
      for (let i = 0; i < 240 && w.feet.x < PAST_IT.x; i++) play(w, stick(0.774, -0.633), 1);
      expect(w.feet.x).toBeGreaterThan(PAST_IT.x - 0.1);
    }
  });

  it("never loses the axe: put down she can take it again, and dropped in water it lies where she can reach it", () => {
    const s = armed(seen());
    const down = interact(level, s, "put:axe", on(105, 0.6)).state;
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
});
