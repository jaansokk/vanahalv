import type { WebGPURenderer } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { whenLost } from "./lost";

/** A canvas drawn by WebGPU, whose device goes when `lose` is called. */
function canvas(backend: object = {}) {
  let lose = () => {};
  const device = { lost: new Promise<unknown>((done) => (lose = () => done({ reason: "destroyed" }))) };
  const domElement = new EventTarget();
  return { renderer: { backend: { device, ...backend }, domElement } as unknown as WebGPURenderer, lose: () => lose(), domElement };
}
const soon = () => new Promise((done) => setTimeout(done));

describe("a canvas whose graphics are taken away", () => {
  it("is noticed, whatever the browser gives as the reason, also if it was before anybody looked", async () => {
    const [gone, before] = [vi.fn(), vi.fn()];
    const c = canvas();
    whenLost(c.renderer, gone);
    await soon();
    expect(gone).not.toHaveBeenCalled();
    c.lose();
    await soon();
    expect(gone).toHaveBeenCalledOnce();
    whenLost(c.renderer, before);
    await soon();
    expect(before).toHaveBeenCalledOnce();
  });

  it("isn't taken for one that goes from the page, whose graphics the game lets go itself", async () => {
    const gone = vi.fn();
    const c = canvas();
    whenLost(c.renderer, gone)();
    c.lose();
    c.domElement.dispatchEvent(new Event("webglcontextlost"));
    await soon();
    expect(gone).not.toHaveBeenCalled();
  });

  it("is noticed where WebGL 2 draws it too", () => {
    let lost = false;
    const c = canvas({ device: undefined, gl: { isContextLost: () => lost } });
    const [gone, later] = [vi.fn(), vi.fn()];
    whenLost(c.renderer, gone);
    expect(gone).not.toHaveBeenCalled();
    lost = true;
    c.domElement.dispatchEvent(new Event("webglcontextlost"));
    expect(gone).toHaveBeenCalledOnce();
    whenLost(c.renderer, later);
    expect(later).toHaveBeenCalledOnce();
  });
});
