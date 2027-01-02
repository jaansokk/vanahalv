// The renderer of every canvas in the game: WebGPU, or WebGL 2 by the same shaders where a browser lacks it.

import type { WebGLRenderer } from "three";
import { WebGPURenderer } from "three/webgpu";
import { noGraphics } from "../../lost";
import { teachLit } from "./lit";

const drawnBy = (antialias: boolean) => async ({ canvas }: { canvas: unknown }): Promise<WebGLRenderer> => {
  const renderer = new WebGPURenderer({
    canvas: canvas as HTMLCanvasElement,
    antialias,
    alpha: false,
    powerPreference: "high-performance",
    forceWebGL: new URLSearchParams(window.location.search).has("webgl"),
  });
  teachLit(renderer);
  try {
    await renderer.init();
  } catch (e) {
    noGraphics();
    throw e;
  }
  // React Three Fiber's types know three's older renderer only.
  return renderer as unknown as WebGLRenderer;
};

/**
 * For a canvas's `gl`. The canvas itself is opaque and has no smooth edges of its own: the scene's picture is
 * smoothed instead (./finish.ts). `?webgl` draws by WebGL 2 in a browser that has both, to compare them.
 */
export const gpu = drawnBy(false);

/** For a canvas without `Effects`, which shows the scene as it is drawn and smooths its edges itself. */
export const plainGpu = drawnBy(true);
