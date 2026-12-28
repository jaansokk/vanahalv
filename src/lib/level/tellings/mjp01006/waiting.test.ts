// Asked to wait, the five go to their places and stand still there, however they stood when Elli asked.
// One who can't get to his place stands where he has got to, and nobody pushes another to and fro.
import { describe, expect, it } from "vitest";
import type { LevelContext, Outcome } from "@vanahalv/level";
import level from "../mjp01006.level";
import { frame, goTo, outing, RUN, stand, WALK, walker, DT } from "../../companionsTesting";
import { applyOutcome } from "../../state";
import { FIVE } from "./six";
import { through } from "./through";

const steps = through(level);
const following = Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }]));

/** The state as the scene of checkpoint `id` begins, with all five going with her. */
function comingTo(id: string) {
  const place = (c: string) => level.checkpoints.find((x) => x.id === c)!.location;
  const { state } = steps.find((s) => place(s.state.checkpoint) === place(id))!;
  return { ...state, checkpoint: id, world: { ...state.world, companions: following } };
}

describe("the five, asked to wait", () => {
  it.each([
    ["ask-at-the-pond", "to-the-pond", { x: 80.5, z: 0 }],
    ["ask-in-the-clearing", "to-the-clearing", { x: 106.6, z: 0.4 }],
    ["ask-by-the-bench", "to-the-clearing", { x: 109.6, z: 0.6 }],
  ] as const)("come to stand and stay so: %s", { timeout: 120_000 }, (ask, from, at) => {
    const told = level.interactions!.find((i) => i.id === ask)!.act!({} as LevelContext) as Outcome;
    let n = 7;
    const draw = () => (n = (n * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (let k = 0; k < 14; k++) {
      const o = outing(level, from, 1.6, comingTo(from));
      for (let j = 0; j < 3; j++) goTo(o, { x: at.x + (draw() - 0.5) * 7, z: at.z + (draw() - 0.5) * 4 }, draw() < 0.5 ? RUN() : WALK(), 0.4);
      goTo(o, { x: at.x + (draw() - 0.5) * 2, z: at.z + 0.6 + draw() * 0.8 }, WALK(), 0.6);
      stand(o, draw() * 2);
      o.state = applyOutcome(level, o.state, told, null, ask).state;
      /** How far each goes and turns in `seconds`, all of it together. */
      const watched = (seconds: number) => {
        const sum = new Map(FIVE.map((id) => [id, { went: 0, turned: 0 }]));
        for (let i = 0; i < seconds / DT; i++) {
          const was = new Map(FIVE.map((id) => [id, walker(o, id)]));
          frame(o, 0, 0);
          for (const id of FIVE) {
            const [a, b, s] = [was.get(id)!, walker(o, id), sum.get(id)!];
            s.went += Math.hypot(b.x - a.x, b.z - a.z);
            s.turned += Math.abs(((b.yaw - a.yaw + 540) % 360) - 180);
          }
        }
        return [...sum.values()];
      };
      // Turned to and fro all the while, one turns ten times as much.
      expect(Math.max(...watched(12).map((s) => s.turned))).toBeLessThan(1500);
      for (const s of watched(5)) {
        expect(s.went).toBeLessThan(0.02);
        expect(s.turned).toBeLessThan(15);
      }
      expect(o.wrong).toEqual([]);
    }
  });
});
