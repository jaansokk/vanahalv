// The pond by the level's rules: all six at the water, the five asked to wait, the way round it alone,
// the beam, and the road lying there again.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { NO_INTENT } from "../../../traversal/intent";
import { ELLI } from "../../../traversal/body";
import { groundBelow } from "../../../traversal/terrain";
import { keys, play, simOn, untilHang } from "../../../traversal/testing";
import { worldTerrain } from "../../reach";
import { objective } from "../../state";
import { caught, comes, goes } from "./coming";
import { begin, does, offered, resumed } from "./playing";
import { POND, STUMP } from "./pond";
import { FIVE } from "./six";
import { SEAM } from "./way";

const on = (x: number, z: number): Place => ({ location: "pond", x, z });
const BY_THE_STUMP = on(STUMP.x, STUMP.z + 1.3);
const [AT_THE_WATER, BY_THE_GATE, UNDER_THE_BEAM] = [on(84.3, 0), on(85.9, -3.4), on(92.1, -4)];
/** Round the water by the side of the gate, and by the other. */
const ROUND = [[on(84.4, -3.2), on(85.2, -5.2), on(88.6, -5.2), on(91.4, -3.6), on(92.6, 0)], [on(84.4, 3), on(86, 4.4), on(88.2, 4.6), on(91, 3.6), on(92.6, 0)]];

const START = begin(level, { solve: "the-five-come" }, { solve: "plan-heard", companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" }])), checkpoint: "to-the-pond" });
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const state = (s: LevelState, id: string) => s.world.objects[id]!.state;
const asked = () => does(level, START, "ask-at-the-pond", BY_THE_STUMP);
const drained = () => comes(level, asked(), { ...UNDER_THE_BEAM, y: 1 }, "pond-beam").state;

describe("the pond", () => {
  it("lets her walk out of the channel before its gate, on either side", () => {
    const terrain = worldTerrain(level, asked().world);
    for (const side of [-1, 1]) {
      let y = groundBelow(terrain, 86.65, -3.3, 0.5);
      expect(y).toBeLessThan(-0.2);
      for (let out = 0; out < 1; out += 0.02) {
        const now = groundBelow(terrain, 86.65 + side * out, -3.3, y + 0.5);
        expect(now - y, `${out.toFixed(2)} m out`).toBeLessThan(ELLI.radius);
        y = now;
      }
      expect(y).toBeCloseTo(0, 1);
    }
  });

  it("swallows all six, and gives them back to try again", () => {
    const { state: s, happened } = comes(level, START, AT_THE_WATER);
    expect(happened).toEqual(["six-at-the-pond"]);
    expect(s.kept.attempts["six-at-the-pond"]).toBe(1);
    expect(s.checkpoint).toBe("to-the-pond");
    expect(state(s, "six-pond")).toBe("full");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
  });

  it("can't be passed on either side with the five behind her", () => {
    for (const way of ROUND) expect(caught(level, START, way[0]!)).toBe(true);
  });

  it("has a stump to ask them by before any of it", () => {
    expect(offered(level, START, BY_THE_STUMP)).toBe("ask-at-the-pond");
    expect(caught(level, START, BY_THE_STUMP)).toBe(false);
    const s = asked();
    expect(doing(s)).toEqual(FIVE.map(() => "waiting"));
    expect(s.checkpoint).toBe("by-the-stump");
    expect(objective(level, s)).toBe("pond-drained");
    expect(offered(level, s, BY_THE_STUMP)).toBeNull();
    expect(doing(resumed(level, s))).toEqual(FIVE.map(() => "waiting"));
  });

  it("lets Elli round it alone, with its eyes open, on either side", () => {
    for (const way of ROUND) {
      const s = goes(level, asked(), ...way);
      expect(s.kept.restored).toBe(0);
      expect(state(s, "six-pond")).toBe("watching");
    }
  });

  it("takes her if she wades in, and she is back by the stump with the five still waiting", () => {
    const { state: s, happened } = comes(level, asked(), on(POND.x - 1.6, 0));
    expect(happened).toContain("into-the-water");
    expect(s.checkpoint).toBe("by-the-stump");
    expect(s.world.solved).toContain("pond-asked");
    expect(state(s, "six-pond")).toBe("full");
  });

  it("doesn't let her leave the five behind with it", () => {
    const { state: s, happened } = comes(level, asked(), on(95.6, 0));
    expect(happened).toEqual(["on-without-them"]);
    expect(s.checkpoint).toBe("by-the-stump");
    expect(doing(s)).toEqual(FIVE.map(() => "waiting"));
  });

  it("has a gate too heavy for her hands, before and after", () => {
    expect(offered(level, START, BY_THE_GATE)).toBeNull();
    const s = does(level, asked(), "lift-the-gate", BY_THE_GATE);
    expect([state(s, "sluice"), state(s, "six-pond")]).toEqual(["shut", "full"]);
    expect(offered(level, s, BY_THE_GATE)).toBe("lift-the-gate");
    expect(offered(level, drained(), BY_THE_GATE)).toBeNull();
  });

  it("has a beam she catches by jumping under it, and that does nothing to her when she misses", () => {
    const under = (x: number) => simOn(worldTerrain(level, asked().world), { x, y: 0, z: UNDER_THE_BEAM.z }, "iso", { x: 0, z: -1 });
    for (const x of [91.5, 92.1, 92.7]) {
      const w = under(x);
      play(w, keys("Space"), 1);
      untilHang(w, NO_INTENT);
      expect(w.s.mode, `${x}`).toMatchObject({ kind: "hang", hold: { shape: "pond-beam" } });
      expect(caught(level, asked(), on(x, UNDER_THE_BEAM.z))).toBe(false);
    }
  });

  it("runs dry once she hangs from it: the five come, and nothing here takes anyone again", () => {
    const { state: s, happened } = comes(level, asked(), { ...UNDER_THE_BEAM, y: 1 }, "pond-beam");
    expect(happened.at(-1)).toBe("beam-pulled");
    expect([state(s, "sluice"), state(s, "six-pond")]).toEqual(["lifted", "dry"]);
    expect(s.checkpoint).toBe("past-the-pond");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
    for (const at of [AT_THE_WATER, on(POND.x, 0), on(POND.x, -1.4), on(95.6, 0), ...ROUND.flat()]) expect(caught(level, s, at), `${at.x}, ${at.z}`).toBe(false);
    const later = resumed(level, s);
    expect([state(later, "sluice"), state(later, "six-pond")]).toEqual(["lifted", "dry"]);
  });

  it("can't be drained before the five are asked to wait", () => {
    expect(comes(level, START, { ...UNDER_THE_BEAM, y: 1 }, "pond-beam").happened).not.toContain("beam-pulled");
  });

  it("has firm ground under the whole way on, and round the water, with nothing to fall through", () => {
    const [before, after] = [worldTerrain(level, asked().world), worldTerrain(level, drained().world)];
    for (let x = SEAM.pond + 0.1; x < SEAM.brow; x += 0.1) for (const z of [-1.1, 0, 1.1]) expect(groundBelow(after, x, z, 0.1), `${x.toFixed(1)}, ${z}`).toBeGreaterThan(-0.7);
    for (const way of ROUND) way.slice(1).forEach((to, i) => {
      const from = way[i]!;
      for (let t = 0; t <= 1; t += 0.05) expect(groundBelow(before, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, 0.1), `${to.x}, ${to.z}`).toBeGreaterThan(-0.1);
    });
  });

  it("is flat and clear at both ends, for what comes before and after", () => {
    const terrain = worldTerrain(level, START.world);
    for (const x of [SEAM.pond + 0.5, SEAM.clearing - 0.5]) for (const z of [-4.5, -2, 0, 2, 4.5]) {
      const w = simOn(terrain, { x, y: 0, z }, "iso", { x: 1, z: 0 });
      play(w, NO_INTENT, 5);
      expect(w.feet.y, `${x}, ${z}`).toBeCloseTo(0, 2);
    }
  });
});
