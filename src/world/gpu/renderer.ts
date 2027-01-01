// The renderer of every canvas in the game: WebGPU, or WebGL 2 by the same shaders where a browser lacks it.

import type { WebGLRenderer } from "three";
import { WebGPURenderer } from "three/webgpu";
import { teachLit } from "./lit";

/**
 * For a canvas's `gl`. The canvas itself is opaque and has no smooth edges of its own: the scene's picture is
 * smoothed instead (./finish.ts). `?webgl` draws by WebGL 2 in a browser that has both, to compare them.
 */
export async function gpu({ canvas }: { canvas: unknown }): Promise<WebGLRenderer> {
  const renderer = new WebGPURenderer({
    canvas: canvas as HTMLCanvasElement,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
    forceWebGL: new URLSearchParams(window.location.search).has("webgl"),
  });
  teachLit(renderer);
  await renderer.init();
  // React Three Fiber's types know three's older renderer only.
  return renderer as unknown as WebGLRenderer;
}
