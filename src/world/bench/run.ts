// The two runs: each change in turn at one place, and the plans one after another for minutes on end.

import type { RootState } from "@react-three/fiber";
import { middle, stretchOf, type Pair, type PlaceResult, type Tried } from "../../lib/bench/figures";
import { HELD, PLANS, held, rates, type Timed } from "../../lib/bench/plans";
import { codeSpeed } from "../../lib/bench/speed";
import { changesFor, type Changes } from "./changes";
import { Stopped, burst, finishing, timeDrawing, watch } from "./watch";

/** How long play is left to settle after a change, and watched, in ms, and the fewest frames that will do. */
const SETTLE_MS = 400;
const WATCH_MS = 2000;
const WATCH_FRAMES = 20;
/** How long play as it is is watched on its own. */
const PLAY_MS = 4000;
/** How many frames run back to back at a time, and how many times. */
const BURST = 8;
const TIMES = 3;

export interface Doing {
  step: number;
  of: number;
  label: string;
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** How long each plan is played, in stretches of this long, and how long the graphics chip rests before each. */
const PLAN_MS = 60_000;
export const EACH_MS = 10_000;
export const REST_MS = 30_000;
/** How long the page's own beat is counted, at the end of a rest. */
const BEAT_MS = 2000;

/** What is timed, and what can be changed in it. */
export interface Stage extends Changes {
  state: () => RootState;
}

export function stageOf(state: () => RootState): Stage {
  const untime = timeDrawing(state);
  const changes = changesFor(state);
  return {
    ...changes,
    state,
    stop() {
      changes.stop();
      untime();
    },
  };
}

const pictureNow = ({ state }: Stage) => {
  const { gl, viewport } = state();
  return `${gl.domElement.width} × ${gl.domElement.height} at a pixel ratio of ${viewport.dpr}`;
};

const playing = ({ state }: Stage) => state().frameloop === "always" && !document.hidden;

/** How many times a second the browser lets the page draw, whether or not it does. */
function beat(ms: number): Promise<number> {
  return new Promise((resolve) => {
    const at: number[] = [];
    const next = (now: number) => {
      at.push(now);
      // The middle gap, so that the page being out of sight for a while doesn't count.
      if (now - at[0]! >= ms) resolve(1000 / middle(at.slice(1).map((t, i) => t - at[i]!)));
      else window.requestAnimationFrame(next);
    };
    window.requestAnimationFrame(next);
  });
}

/** Leaves the last picture standing for `ms`, so the graphics chip has nothing to do. Gives the page's own beat by then. */
async function rest({ state }: Stage, ms: number): Promise<number> {
  try {
    // The page may be drawn anew meanwhile, which starts the canvas again.
    for (const until = performance.now() + ms - BEAT_MS; performance.now() < until; await wait(200)) {
      if (state().frameloop !== "never") state().setFrameloop("never");
    }
    return await beat(BEAT_MS);
  } finally {
    state().setFrameloop("always");
  }
}

/** Plays each plan for minutes on end after a rest, and notes the frames a second as they go. */
export async function timePlans(stage: Stage, say: (doing: Doing) => void): Promise<Timed[]> {
  if (!playing(stage)) throw new Stopped();
  const timed: Timed[] = [];
  try {
    // Each plan draws once first, so making its programs isn't in its time.
    for (const plan of PLANS) {
      stage.only(plan.changes);
      await wait(0);
      burst(stage.state, 1, false);
    }
    for (const [i, plan] of PLANS.entries()) {
      const about = { step: i + 1, of: PLANS.length, label: plan.label };
      say({ ...about, label: `${plan.label}, resting first` });
      stage.only(plan.changes);
      await wait(0);
      burst(stage.state, 1, false);
      const free = await rest(stage, REST_MS);
      say({ ...about, label: held(free) ? `${plan.label}. ${HELD}` : plan.label });
      let at = 0;
      const beats = (await watch(PLAN_MS + EACH_MS / 10, 2)).map((f) => ({ at: (at += f.gap), gap: f.gap }));
      timed.push({ plan, picture: pictureNow(stage), rates: rates(beats, EACH_MS), free, code: codeSpeed(() => performance.now()) });
    }
    return timed;
  } finally {
    stage.only([]);
  }
}

/** Times play as it is, then each change in turn with play as it is between them. */
export async function measure(stage: Stage, say: (doing: Doing) => void, about: Pick<PlaceResult, "place" | "view" | "opened">): Promise<PlaceResult> {
  if (!playing(stage)) throw new Stopped();
  const { state, changes } = stage;
  stage.only([]);
  const of = changes.length + 2;
  const alone = () => middle(Array.from({ length: TIMES }, () => burst(state, BURST, false)));
  const pair = async (): Promise<Pair> => {
    await wait(SETTLE_MS);
    const play = stretchOf(await watch(WATCH_MS, WATCH_FRAMES)).gap;
    return { play, alone: alone() };
  };
  let on: (typeof changes)[number] | null = null;
  try {
    say({ step: 1, of, label: "getting ready" });
    // Each change draws once first, so making its programs doesn't count as its cost.
    for (const change of changes) {
      on = change;
      change.set(true);
      await wait(0);
      burst(state, 1, false);
      change.set(false);
      on = null;
      burst(state, 1, false);
      await wait(0);
    }
    say({ step: 2, of, label: "play as it is" });
    await wait(SETTLE_MS * 2);
    const { gl } = state();
    const picture = pictureNow(stage);
    const play = stretchOf(await watch(PLAY_MS, WATCH_FRAMES * 2));
    const finish = finishing(gl);
    await watch(WATCH_MS, WATCH_FRAMES, finish.after);
    const whole = middle(Array.from({ length: TIMES }, () => burst(state, BURST, true)));
    let before = await pair();
    const first = before.alone;
    const tried: Tried[] = [];
    for (const [i, change] of changes.entries()) {
      say({ step: i + 3, of, label: change.label });
      on = change;
      change.set(true);
      const changed = await pair();
      const nothing = change.found?.() === false ? "none found here" : change.held?.() === false ? "undone by play while it was timed" : null;
      change.set(false);
      on = null;
      const after = await pair();
      tried.push({ id: change.id, label: change.label, with: changed, before, after, ...(nothing ? { void: nothing } : {}) });
      before = after;
    }
    return { ...about, picture, play, finish: finish.times.length > 0 ? middle(finish.times) : null, whole, alone: first, tried };
  } finally {
    on?.set(false);
  }
}
