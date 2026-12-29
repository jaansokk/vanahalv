// One place's run: play as it is, then each change in turn with play as it is between them.

import type { RootState } from "@react-three/fiber";
import { middle, stretchOf, type Pair, type PlaceResult, type Tried } from "../../lib/bench/figures";
import { changesFor } from "./changes";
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

export async function measure(state: () => RootState, say: (doing: Doing) => void, about: Pick<PlaceResult, "place" | "view" | "opened">): Promise<PlaceResult> {
  if (state().frameloop !== "always" || document.hidden) throw new Stopped();
  const untime = timeDrawing(state);
  const { changes, stop } = changesFor(state);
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
    const picture = `${gl.domElement.width} × ${gl.domElement.height} at a pixel ratio of ${state().viewport.dpr}`;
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
    stop();
    untime();
  }
}
