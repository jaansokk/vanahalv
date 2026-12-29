// Times play frame by frame while it runs, and the drawing of one picture over and over.

import { addAfterEffect, addEffect, type RootState } from "@react-three/fiber";
import type { WebGLRenderer } from "three";
import type { Frame } from "../../lib/bench/figures";
import { drawing } from "../drawing";

/** What the frame under way has taken so far. The physics' share is added by `Steps`. */
export const tally = { drawing: 0, physics: 0, steps: 0 };

/** Play stopped while it was being timed, as when the menu opens or the page is hidden. */
export class Stopped extends Error {}

/** How long play may go without a frame before it counts as stopped, in ms. */
const STOPPED_AFTER = 4000;

/** Has the picture drawn without its last touches: no bloom, grading, vignette or grain. */
export const bare = { on: false };

/** Times what the composer does in each frame until the function it returns is called. */
export function timeDrawing(state: () => RootState): () => void {
  const { composer } = drawing;
  if (!composer) return () => {};
  const render = composer.render;
  composer.render = (delta?: number) => {
    const from = performance.now();
    if (bare.on) {
      const { gl, scene, camera } = state();
      gl.setRenderTarget(null);
      gl.render(scene, camera);
    } else render.call(composer, delta);
    tally.drawing += performance.now() - from;
  };
  return () => {
    composer.render = render;
  };
}

/** Watches play for at least `ms` and `least` frames. `after` runs at the end of each. */
export function watch(ms: number, least: number, after?: () => void): Promise<Frame[]> {
  return new Promise((resolve, reject) => {
    const frames: Frame[] = [];
    const began = performance.now();
    let shown: number | null = null;
    let from = 0;
    let code = 0;
    let seen = began;
    const start = () => {
      from = performance.now();
      // What the frame before took counts with the gap to this one, which it caused.
      if (shown !== null) frames.push({ gap: from - shown, code, ...tally });
      shown = from;
      seen = from;
      Object.assign(tally, { drawing: 0, physics: 0, steps: 0 });
      if (frames.length >= least && from - began >= ms) end(() => resolve(frames));
    };
    const done = () => {
      code = performance.now() - from;
      after?.();
    };
    const offs = [addEffect(start), addAfterEffect(done)];
    const guard = window.setInterval(() => {
      if (document.hidden || performance.now() - seen > STOPPED_AFTER) end(() => reject(new Stopped()));
    }, 250);
    function end(then: () => void) {
      for (const off of offs) off();
      window.clearInterval(guard);
      then();
    }
  });
}

/** Times how long the graphics chip goes on after the last drawing call of a frame, one frame at a time, to within a few ms. */
export function finishing(gl: WebGLRenderer): { after: () => void; times: number[] } {
  const context = gl.getContext() as WebGL2RenderingContext;
  const times: number[] = [];
  let busy = false;
  return {
    times,
    after() {
      if (busy) return;
      const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) return;
      busy = true;
      context.flush();
      const from = performance.now();
      const look = () => {
        const over = performance.now() - from;
        if (context.getSyncParameter(fence, context.SYNC_STATUS) === context.SIGNALED) times.push(over);
        else if (over < STOPPED_AFTER) return void window.setTimeout(look, 1);
        context.deleteSync(fence);
        busy = false;
      };
      window.setTimeout(look, 1);
    },
  };
}

const pixel = new Uint8Array(4);

/** Waits until the graphics chip has done all it was given. Reading a pixel back can't be answered before that. */
function settle(gl: WebGLRenderer): void {
  const context = gl.getContext() as WebGL2RenderingContext;
  context.bindFramebuffer(context.FRAMEBUFFER, null);
  context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
  gl.resetState();
}

/** Milliseconds a frame for `count` frames back to back, with nothing waiting for the screen: `whole` frames with the game's code, or the drawing alone. */
export function burst(state: () => RootState, count: number, whole: boolean): number {
  const { gl, advance } = state();
  const draw = () => {
    if (whole) advance(performance.now(), false);
    else drawing.composer?.render(1 / 60);
  };
  draw();
  settle(gl);
  const from = performance.now();
  for (let i = 0; i < count; i++) draw();
  settle(gl);
  return (performance.now() - from) / count;
}
