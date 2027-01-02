// Against three's own count of who uses a shader, which ./keep.ts reaches into.

// @ts-expect-error Three has no types for its own parts.
import Pipelines from "three/src/renderers/common/Pipelines.js";
import type { WebGPURenderer } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { keepShaders } from "./keep";

describe("the shaders that are kept", () => {
  const nothing = () => {};
  const made: string[] = [];
  const backend = { createProgram: nothing, destroyProgram: nothing, destroyPipeline: nothing, needsRenderUpdate: () => false, getRenderCacheKey: () => "", createRenderPipeline: (o: { material: { name: string } }) => void made.push(o.material.name) };
  const pipelines = new Pipelines(backend, {}, { createProgram: nothing, destroyProgram: nothing });
  const nodeBuilderCache = new Map([[1, { usedTimes: 1 }]]);
  const renderer = { _pipelines: pipelines, _nodes: { nodeBuilderCache } } as unknown as WebGPURenderer;
  /** Draws something with a shader of its own for its first picture, and takes it away. */
  const comesAndGoes = (name: string, meanwhile = nothing) => {
    const drawn = { material: { name }, getNodeBuilderState: () => ({ vertexShader: `${name} points`, fragmentShader: `${name} colours` }) };
    pipelines.getForRender(drawn);
    meanwhile();
    pipelines.delete(drawn);
  };

  it("are there for what comes back, however often they were kept, and the others are thrown away", () => {
    const keep = () => keepShaders(renderer);
    comesAndGoes("fire", () => [1, 2].forEach(keep));
    comesAndGoes("lake");
    for (const name of ["fire", "lake", "fire"]) comesAndGoes(name);
    expect(made).toEqual(["fire", "lake", "lake"]);
    // What is written out for it is counted in the same way.
    expect(nodeBuilderCache.get(1)).toEqual({ usedTimes: 2 });
  });
});
