// Notices when the browser takes the graphics away from a canvas, as it does when its graphics process ends.
// Three leaves out a loss with the reason "destroyed", since its own letting go gives the same one, but so does
// Safari for every loss. So it is told by whether the canvas is still in the page, and not by the reason.

import type { WebGPURenderer } from "three/webgpu";

/** What draws it: a device of WebGPU, or a context of WebGL 2. */
interface Backend {
  device?: { lost: Promise<unknown> };
  gl?: { isContextLost(): boolean };
}

/** Calls `gone` once `renderer` has lost its graphics, also if it was before, until the function it returns is called. */
export function whenLost(renderer: WebGPURenderer, gone: () => void): () => void {
  const { device, gl } = renderer.backend as unknown as Backend;
  const canvas = renderer.domElement;
  let on = true;
  const lost = () => {
    if (on) gone();
  };
  void device?.lost.then(lost);
  canvas.addEventListener("webglcontextlost", lost);
  if (gl?.isContextLost()) lost();
  return () => {
    on = false;
    canvas.removeEventListener("webglcontextlost", lost);
  };
}
