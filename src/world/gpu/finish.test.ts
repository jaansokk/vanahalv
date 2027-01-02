import { PerspectiveCamera, Scene, Texture } from "three";
import { NodeMaterial, WebGPURenderer } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { built, complaints } from "./building";
import { Finish, WITHIN, firstHalf } from "./finish";
import { tsl } from "./tsl";

describe("the glow of what is bright", () => {
  it("is picked out of each pixel of the picture by itself, in one read, before any mean is taken", () => {
    const size = tsl.uniform(tsl.vec2(1, 1));
    const material = new NodeMaterial();
    material.fragmentNode = firstHalf(tsl.texture(new Texture()), size, size);
    const { fragment } = built(material);
    expect(complaints).toEqual([]);
    const main = fragment.slice(fragment.indexOf("fn main("));
    expect(main.match(/textureLoad\(/g)).toHaveLength(4);
    expect(main.match(/glowing\(/g)).toHaveLength(4);
    expect(fragment).not.toContain("textureSample");
  });
});

describe("a picture that fails halfway", () => {
  it("leaves three and the scene as they were before it, so that the next one can be drawn", () => {
    const renderer = new WebGPURenderer({ canvas: { style: {}, width: 8, height: 8 } as unknown as HTMLCanvasElement });
    const own = renderer as unknown as Record<string, unknown> & { _nodes: unknown };
    own._nodes = { nodeFrame: { update: vi.fn() } };
    const scene = new Scene();
    const finish = new Finish(renderer, scene, new PerspectiveCamera());
    const stands = () => ({ ...Object.fromEntries(WITHIN.map((k) => [k, own[k]])), target: renderer.getRenderTarget(), by: renderer.getRenderObjectFunction(), space: renderer.outputColorSpace, moves: scene.matrixWorldAutoUpdate, all: scene.overrideMaterial });
    const was = stands();
    // By these names three has them: another version may call them otherwise.
    for (const k of WITHIN) expect(own, k).toHaveProperty(k);
    const { pipeline } = finish as unknown as { pipeline: { render: () => void } };
    pipeline.render = () => {
      // As in the middle of a shadow.
      for (const k of WITHIN) own[k] = "amid it";
      renderer.setRenderObjectFunction(() => {});
      renderer.outputColorSpace = "srgb-linear";
      scene.matrixWorldAutoUpdate = false;
      scene.overrideMaterial = new NodeMaterial();
      throw new Error("no more ink");
    };
    expect(() => finish.draw()).toThrow("no more ink");
    expect(stands()).toEqual(was);
  });
});
