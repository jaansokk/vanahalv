// Playing a stretch of the level with everybody walking and the time running, for its tests.
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { join, standsOf } from "../../companions";
import { actOut, DT, frame, outing, type Outing } from "../../companionsTesting";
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
  const at = (): Place => ({ location: from.location, x: o.feet.x, z: o.feet.z, y: o.feet.y });
  return {
    o,
    rail,
    happened,
    /** How long it has gone on, with all that was staged. */
    time: () => t,
    does: (id: string) => takes(interact(level, o.state, id, at(), undefined, standsOf(level, o.company))),
    /** So many seconds of it, or until something is so. */
    runs(seconds: number, until: () => boolean = () => false) {
      for (let ran = 0; ran < seconds - 1e-6 && !until(); ran += DT) {
        frame(o, 0, 0);
        t += DT;
        const stands = standsOf(level, o.company);
        due = dueFor(level, o.state, at(), true, due, DT, stands);
        const next = arrivalAt(level, o.state, at(), true, null, stands, due);
        if (!next) continue;
        happened.push({ id: next.id, t });
        takes(arrive(level, o.state, next.id, at(), stands));
      }
    },
  };
}
