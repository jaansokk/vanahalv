// Keeps shaders that nothing is drawn with for a while. Three throws one away with the last thing that was, and
// has to make it again when the next one comes, as the camp's would be on each way back to it.

import { BufferGeometry, Float32BufferAttribute, Mesh } from "three";
import type { WebGPURenderer } from "three/webgpu";
import { Lit } from "./lit";

/** What three counts the uses of. */
interface Counted {
  usedTimes: number;
}
interface Pipeline extends Counted {
  vertexProgram?: Counted;
  fragmentProgram?: Counted;
}
/** Where three has them: made, on the chip, and written out, for the next thing that is drawn in the same way. */
interface Made {
  _pipelines: { caches: Map<string, Pipeline> };
  _nodes: { nodeBuilderCache: Map<number, Counted> };
}

const kept = new WeakSet<Counted>();

/** Has every shader that there is now kept for as long as the page lives, by counting one use more of each than there are. */
export function keepShaders(renderer: WebGPURenderer): void {
  const { _pipelines, _nodes } = renderer as unknown as Made;
  const keep = (used: Counted | undefined) => {
    if (!used || kept.has(used)) return;
    kept.add(used);
    used.usedTimes++;
  };
  for (const pipeline of _pipelines.caches.values()) [pipeline, pipeline.vertexProgram, pipeline.fragmentProgram].forEach(keep);
  _nodes.nodeBuilderCache.forEach(keep);
}

/**
 * A thing of no size to be in the first picture of the page, and only there. A shader lists what it reads of the
 * lights and the fog by age. Three makes those numbers with the first lit thing it draws, and for the shadows of a
 * light that shines all round makes its own anew for each. So only in that first shader are the shadows' not the
 * last, and it would have to be made again on the way back to the camp.
 */
export function goesFirst(): Mesh {
  const geometry = new BufferGeometry();
  for (const name of ["position", "normal"]) geometry.setAttribute(name, new Float32BufferAttribute(new Float32Array(9), 3));
  return Object.assign(new Mesh(geometry, new Lit()), { receiveShadow: true, frustumCulled: false, renderOrder: -1000 });
}
