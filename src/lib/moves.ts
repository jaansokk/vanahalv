// How a library figure's own clips show it going: its idle, its walk and its run, crossfaded as it
// goes, each played at the pace it goes at, so its feet keep up with the ground. Pure three.js, so it
// can be tested without a renderer.

import { LoopRepeat, type AnimationAction, type AnimationClip, type AnimationMixer, type Object3D } from "three";
import { playedAt, type FigureClips } from "./clips";
import { SPEED } from "./locomotion";
import { paced } from "./traversal/body";

/** Below this speed, in m/s, a figure stands. */
export const STANDS = 0.15;
/** How long one clip takes to give way to another, in seconds. */
const CROSSFADE = 0.2;

/** What a figure does now: how fast it goes, how far it is into a leap's pose, from 0 to 1, and for an animal whether its clip carries it along. */
export interface Going {
  speed: number;
  leaps?: number;
  how: { walks: boolean };
}

export type Moves = (going: Going) => void;

/**
 * Plays a figure's clips as it goes, or gives null where it has none to go with. An `animal` stands
 * while its clip doesn't carry it, however it is stepped along, and any other figure by its speed.
 */
export function clipMoves(mixer: AnimationMixer, clips: readonly AnimationClip[], model: Object3D, figure: FigureClips, animal: boolean): Moves | null {
  if (!figure.walk && !figure.run) return null;
  const action = (name: string | undefined | null): AnimationAction | null => {
    const c = clips.find((x) => x.name === name);
    const a = c ? (mixer.existingAction(c, model) ?? mixer.clipAction(c, model)) : null;
    a?.setLoop(LoopRepeat, Infinity);
    return a;
  };
  const actions = { idle: action(figure.idle), walk: action(figure.walk?.name), run: action(figure.run?.name) };
  const middle = paced((SPEED.walk + SPEED.run) / 2);
  let now: keyof typeof actions | null = null;
  return ({ speed, leaps = 0, how }) => {
    const next = (animal ? !how.walks : speed < STANDS) ? "idle" : speed > middle ? "run" : "walk";
    const to = actions[next];
    const from = now && actions[now];
    const first = now === null;
    now = next;
    if (first) to?.play();
    else if (to !== from) {
      to?.reset().play();
      if (to && from) to.crossFadeFrom(from, CROSSFADE, false);
      // What has no idle, such as a beetle, stands as its model does.
      else if (from) from.fadeOut(CROSSFADE);
      else to?.fadeIn(CROSSFADE);
    }
    if (!to) return;
    const going = figure[next === "idle" ? "walk" : next]!;
    // What stands in the clip it goes in, such as a fish, keeps it going slowly, and wings beat as they do.
    if (next === "idle") to.setEffectiveTimeScale(to === actions.walk && going.pace !== null ? 0.6 : 1);
    else to.setEffectiveTimeScale(leaps > 0.5 ? 0.15 : playedAt(going, speed));
  };
}
