// Playing a stretch of the level with everybody walking and the time running, for its tests.
import type { LevelState, Place, Spot } from "@vanahalv/level";
import level from "../mjp01007.level";
import { join, standsOf } from "../../companions";
import { actOut, DT, frame, outing, type Outing } from "../../companionsTesting";
import { locationAt } from "../../place";
import { arrivalAt, arrive, commitStaged, dueFor, interact, type Due, type Step } from "../../state";

/** Play from `state` with Elli `from` somewhere: everybody walks, the time runs, and what it brings about happens. */
export function plays(state: LevelState, from: Place) {
  const o: Outing = { ...outing(level, state.checkpoint, 16 / 9, state), feet: { x: from.x, y: from.y ?? 0, z: from.z } };
  const happened: { id: string; t: number }[] = [];
  let t = 0;
  let due: Due = {};
  const rail = () => o.state.world.objects.rail!.state;
  const takes = (step: Step): void => {
    const held = step.events.find((e) => e.kind === "staged")?.staged;
    if (!held) {
      o.state = step.state;
      o.company = join(o.company, step.events);
      return;
    }
    const end = actOut(level, step.state, join(o.company, step.events), held.moment, at(), DT);
    [o.company, o.feet] = [end.company, end.feet];
    t += end.seconds;
    takes(commitStaged(level, step.state, held, standsOf(level, end.company)));
  };
  const at = (): Place => ({ location: locationAt(level.locations, o.feet) ?? from.location, x: o.feet.x, z: o.feet.z, y: o.feet.y });
  /** One frame with her going that way, and what it brings about. */
  const frames = (vx: number, vz: number): void => {
    frame(o, vx, vz);
    t += DT;
    const stands = standsOf(level, o.company);
    due = dueFor(level, o.state, at(), true, due, DT, stands);
    const next = arrivalAt(level, o.state, at(), true, null, stands, due);
    if (!next) return;
    happened.push({ id: next.id, t });
    takes(arrive(level, o.state, next.id, at(), stands));
  };
  return {
    o,
    rail,
    happened,
    /** How long it has gone on, with all that was staged. */
    time: () => t,
    does: (id: string) => takes(interact(level, o.state, id, at(), undefined, standsOf(level, o.company))),
    /** So many seconds of it, or until something is so. */
    runs(seconds: number, until: () => boolean = () => false) {
      for (let ran = 0; ran < seconds - 1e-6 && !until(); ran += DT) frames(0, 0);
    },
    /** She goes straight to each of `way` in turn by her own steps, for `most` seconds to each at the longest, or until something is so. Whether she got there. */
    goes(way: readonly Spot[], speed: number, until: () => boolean = () => false, most = 6): boolean {
      return way.every((to) => {
        const far = () => Math.hypot(to.x - o.feet.x, to.z - o.feet.z);
        for (let ran = 0; ran < most && far() > 0.08 && !until(); ran += DT) {
          const pace = Math.min(speed, far() / DT) / far();
          frames((to.x - o.feet.x) * pace, (to.z - o.feet.z) * pace);
        }
        return far() <= 0.08 || until();
      });
    },
  };
}
