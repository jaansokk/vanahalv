// What is done to the picture after the scene is drawn: bloom for fire and moon, filmic tone mapping, a light
// grade, darker corners and grain. The sums are those of the `postprocessing` library, which drew it before and
// works by WebGL only, in its order and with the colours as it had them at each step.

import type { Camera, Scene } from "three";
import { HalfFloatType, NodeMaterial, NodeUpdateType, QuadMesh, RenderPipeline, RenderTarget, RendererUtils, Node, Vector2, type WebGPURenderer } from "three/webgpu";
import { HIGHLIGHT } from "../highlights";
import { nearFirst, seenFrom } from "./nearFirst";
import { ease, fn, soundLight, tsl, type N } from "./tsl";

const { Fn, agxToneMapping, dot, float, floor, fract, ivec2, length, luminance, max, min, mix, mod, pass, passTexture, sRGBTransferEOTF, sRGBTransferOETF, select, sin, step, texture, uniform, uv, vec2, vec3, vec4 } = tsl;

/** What the grade is now, eased with the light (../../lib/atmosphere.ts). */
export const grade = {
  bloom: uniform(0) as N,
  saturation: uniform(0) as N,
  contrast: uniform(0) as N,
  /** Seconds, for the grain. */
  time: uniform(0) as N,
};

/** What the last picture of the scene took, for the measuring mode. Three counts for each refresh of the screen, in which a phone may only have put a picture on the canvas. */
export const taken = { calls: 0, triangles: 0 };

const LEVELS = 8;
const RADIUS = 0.75;
const [THRESHOLD, SMOOTHING] = [0.85, 0.25];

const quad = new QuadMesh(new NodeMaterial());
const size = new Vector2();

/** The sides of one pixel of the picture that is read, and where round a point it is read, with what weight. */
const DOWN = [
  ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x!, y!, 0.125] as const),
  ...[[-2, 2], [0, 2], [2, 2], [-2, 0], [2, 0], [-2, -2], [0, -2], [2, -2], [0, 0]].map(([x, y]) => [x!, y!, 0.0555555] as const),
];
const UP = [[-1, 1, 1], [0, 1, 2], [1, 1, 1], [-1, 0, 2], [0, 0, 4], [1, 0, 2], [-1, -1, 1], [0, -1, 2], [1, -1, 1]].map(([x, y, w]) => [x!, y!, w! / 16] as const);

/** What of a pixel's light is bright enough to glow. */
const glowing = fn("glowing", "vec3", { light: "vec3" }, (light) => {
  const c: N = soundLight(light, HIGHLIGHT.frame).toVar();
  const l: N = (luminance(c) as N).toVar();
  return c.mul(ease(THRESHOLD, THRESHOLD + SMOOTHING, l).mul(l).clamp(0, 1));
});

/**
 * What glows in `picture`, at half its size: the mean of it in the four pixels that each of the half's covers.
 * It is picked out before the mean, as a spark of a pixel or two would be too dark to glow after it. `pixel` is
 * the size of one of the picture's pixels, and `own` of one of the half's.
 */
export const firstHalf = (picture: N, pixel: N, own: N): N =>
  (Fn(() => {
    const sum: N = vec3(0).toVar();
    const corner: N = floor((uv() as N).div(own)).mul(2).toVar();
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const at: N = corner.add(vec2(x, y)).toVar();
      // A picture of an odd size ends within the last four, and it is dark past its end.
      const inside = step(at.x.add(0.5).mul(pixel.x), 1).mul(step(at.y.add(0.5).mul(pixel.y), 1));
      sum.addAssign(glowing(picture.load(ivec2(at)).rgb).mul(inside));
    }
    return vec4(sum.div(4), 1);
  }) as N)();

const target = (name: string) => {
  const t = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  t.texture.name = name;
  return t;
};

/**
 * The bright parts of a picture, spread: halved in size eight times over, and brought back up through each size.
 * The bright parts are picked out as the first half is made, so no pass has to run over the whole picture, and
 * that one reads each of its pixels once.
 */
class Spread extends Node {
  private readonly downs = Array.from({ length: LEVELS }, (_, i) => target(`bloom down ${i}`));
  private readonly ups = Array.from({ length: LEVELS - 1 }, (_, i) => target(`bloom up ${i}`));
  private readonly steps: { material: NodeMaterial; into: RenderTarget; pixel: { value: Vector2 }; own: { value: Vector2 }; from: RenderTarget | null }[] = [];
  private readonly result: N;

  constructor(private readonly picture: N) {
    super("vec4");
    (this as N).updateBeforeType = NodeUpdateType.FRAME;
    this.result = passTexture(this, this.ups[0]!.texture);
  }

  private step(into: RenderTarget, from: RenderTarget | null, read: (pixel: N, own: N) => N): void {
    const [pixel, own]: N[] = [uniform(new Vector2()), uniform(new Vector2())];
    const material = new NodeMaterial();
    material.fragmentNode = read(pixel, own);
    this.steps.push({ material, into, pixel, own, from });
  }

  override setup(): N {
    if (this.steps.length === 0) {
      this.step(this.downs[0]!, null, (pixel, own) => firstHalf(this.picture, pixel, own));
      this.downs.slice(1).forEach((into, i) => {
        const from = this.downs[i]!;
        const source: N = texture(from.texture);
        this.step(into, from, (pixel) =>
          (Fn(() => {
            const sum: N = vec3(0).toVar();
            for (const [x, y, w] of DOWN) {
              const at: N = (uv() as N).add(pixel.mul(vec2(x, y))).toVar();
              const inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1));
              sum.addAssign(source.sample(at).rgb.mul(inside).mul(w));
            }
            return vec4(sum, 1);
          }) as N)(),
        );
      });
      for (let i = LEVELS - 2; i >= 0; i--) {
        const from = i === LEVELS - 2 ? this.downs[LEVELS - 1]! : this.ups[i + 1]!;
        const source: N = texture(from.texture);
        const same: N = texture(this.downs[i]!.texture);
        this.step(this.ups[i]!, from, (pixel, own) =>
          (Fn(() => {
            const sum: N = vec3(0).toVar();
            for (const [x, y, w] of UP) sum.addAssign(source.sample((uv() as N).add(pixel.mul(vec2(x, y)))).rgb.mul(w));
            const at: N = vec3(0).toVar();
            // The first half was made with no softness, which it gets here, or the glow would be hard and restless close to what is small.
            if (i === 0) for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) at.addAssign(same.sample((uv() as N).add(own.mul(vec2(x, y)))).rgb.div(4));
            else at.assign(same.rgb);
            return vec4(mix(at, sum, float(RADIUS)) as N, 1);
          }) as N)(),
        );
      }
    }
    return this.result;
  }

  override updateBefore({ renderer }: N): undefined {
    const state = (RendererUtils as N).resetRendererState(renderer);
    renderer.getDrawingBufferSize(size);
    let [w, h] = [size.width, size.height];
    const first: [number, number] = [w, h];
    this.downs.forEach((t, i) => {
      [w, h] = [Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))];
      t.setSize(w, h);
      this.ups[i]?.setSize(w, h);
    });
    for (const { material, into, pixel, own, from } of this.steps) {
      pixel.value.set(1 / (from?.width ?? first[0]), 1 / (from?.height ?? first[1]));
      own.value.set(1 / into.width, 1 / into.height);
      renderer.setRenderTarget(into);
      quad.material = material;
      quad.render(renderer);
    }
    (RendererUtils as N).restoreRendererState(renderer, state);
  }

  override dispose(): void {
    super.dispose();
    for (const t of [...this.downs, ...this.ups]) t.dispose();
    for (const { material } of this.steps) material.dispose();
  }
}

/** The picture as it was lit, made ready for the screen: `colour` is the scene's own, and `spread` its bloom. */
const graded = Fn(([colour, spread]: N) => {
  const c: N = soundLight(colour, HIGHLIGHT.frame).add(spread.mul(grade.bloom)).toVar();
  c.assign(agxToneMapping(c, float(1)));
  // Saturation, by how far each colour is from their mean.
  const off: N = dot(c, vec3(1 / 3)).sub(c).toVar();
  const s: N = grade.saturation;
  c.assign(min(c.add(off.mul(select(s.greaterThan(0), float(1).sub(float(1).div(float(1.001).sub(s))), s.negate()))), vec3(1)));
  // Contrast, about the middle of what is seen.
  const k: N = grade.contrast;
  const seen: N = (sRGBTransferOETF(max(c, vec3(0))) as N).sub(0.5).toVar();
  c.assign(sRGBTransferEOTF(max(seen.mul(select(k.greaterThan(0), float(1).div(float(1).sub(k)), k.add(1))).add(0.5), vec3(0))));
  const [offset, darkness] = [0.22, 0.7];
  c.mulAssign(ease(0.8, offset * 0.799, length((uv() as N).sub(0.5)).mul(darkness + offset)));
  const grain: N = fract(sin(mod(dot((uv() as N).mul(grade.time.add(1)), vec2(12.9898, 78.233)), Math.PI)).mul(43758.5453)).toVar();
  const laid = mix(c.mul(grain).mul(2), float(1).sub(float(1).sub(grain).mul(2).mul(float(1).sub(c))), step(0.5, c));
  c.assign(mix(c, laid, 0.07));
  return vec4(sRGBTransferOETF(c.clamp(0, 1)), 1);
}) as N;

/** What three changes in itself as it draws, beside what its `saveRendererAndSceneState` knows of. */
export const WITHIN = ["_callDepth", "_currentRenderContext", "_currentRenderObjectFunction", "_handleObjectFunction", "_currentRenderBundle", "contextNode"] as const;

/** Draws a scene and finishes the picture of it, out of sight, and puts what is finished on the canvas. */
export class Finish {
  private readonly seen: N;
  private readonly spread: Spread;
  private readonly pipeline: RenderPipeline;
  private readonly out = target("finished picture");
  private readonly showing: RenderPipeline;
  /** How three and the scene stood before the picture under way. */
  private readonly before: N = {};

  constructor(private readonly renderer: WebGPURenderer, private readonly scene: Scene, private readonly camera: Camera) {
    renderer.setOpaqueSort(nearFirst as Parameters<WebGPURenderer["setOpaqueSort"]>[0]);
    this.seen = pass(scene, camera, { samples: 4 });
    const colour: N = this.seen.getTextureNode("output");
    this.spread = new Spread(colour);
    this.pipeline = new RenderPipeline(renderer, graded(colour.rgb, (this.spread as N).rgb));
    this.pipeline.outputColorTransform = false;
    this.showing = new RenderPipeline(renderer, texture(this.out.texture) as N);
    this.showing.outputColorTransform = false;
  }

  /** Hands the chip a picture of the scene as it stands, to be drawn out of sight. */
  draw(): void {
    const { renderer, camera } = this;
    seenFrom(camera);
    renderer.getDrawingBufferSize(size);
    this.out.setSize(size.width, size.height);
    // The scene is drawn once in each of the renderer's frames, which only its own loop moves on.
    (renderer as N)._nodes.nodeFrame.update();
    renderer.setRenderTarget(this.out);
    const { render } = renderer.info;
    const [calls, triangles] = [render.drawCalls, render.triangles];
    try {
      this.render(this.pipeline);
    } finally {
      renderer.setRenderTarget(null);
    }
    Object.assign(taken, { calls: render.drawCalls - calls, triangles: render.triangles - triangles });
  }

  /**
   * Has three draw. It changes itself and the scene as it goes, and puts them back at the end. An error on the way
   * would leave them so, and every picture after it would be black.
   */
  private render(pipeline: RenderPipeline): void {
    const { scene, before } = this;
    const renderer = this.renderer as N;
    const { saveRendererAndSceneState, restoreRendererAndSceneState } = RendererUtils as N;
    saveRendererAndSceneState(renderer, scene, before);
    before.moves = scene.matrixWorldAutoUpdate;
    for (const k of WITHIN) before[k] = renderer[k];
    try {
      pipeline.render();
    } catch (e) {
      restoreRendererAndSceneState(renderer, scene, before);
      scene.matrixWorldAutoUpdate = before.moves;
      for (const k of WITHIN) renderer[k] = before[k];
      throw e;
    }
  }

  /** Puts the last picture drawn on the canvas. */
  show(): void {
    this.render(this.showing);
  }

  /** Draws and shows it at once, where nothing waits for the chip to finish. */
  now(): void {
    this.draw();
    this.show();
  }

  dispose(): void {
    this.pipeline.dispose();
    this.showing.dispose();
    this.seen.dispose();
    this.spread.dispose();
    this.out.dispose();
  }
}

/** Resolves once the chip has drawn all it was given by now. */
export function drawn(renderer: WebGPURenderer): Promise<unknown> {
  const { device, gl } = renderer.backend as N;
  if (device) return device.queue.onSubmittedWorkDone();
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise<void>((done) => {
    const ask = () => {
      // An error gives null, and nothing would come of asking again.
      if (!gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED) return void setTimeout(ask, 2);
      gl.deleteSync(fence);
      done();
    };
    setTimeout(ask, 2);
  });
}
