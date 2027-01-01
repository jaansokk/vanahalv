// What is done to the picture after the scene is drawn: bloom for fire and moon, filmic tone mapping, a light
// grade, darker corners and grain. The sums are those of the `postprocessing` library, which drew it before and
// works by WebGL only, in its order and with the colours as it had them at each step.

import type { Camera, Scene } from "three";
import { HalfFloatType, NodeMaterial, NodeUpdateType, QuadMesh, RenderPipeline, RenderTarget, RendererUtils, Node, Vector2, type WebGPURenderer } from "three/webgpu";
import { HIGHLIGHT } from "../highlights";
import { ease, soundLight, tsl, type N } from "./tsl";

const { Fn, agxToneMapping, dot, float, fract, length, luminance, max, min, mix, mod, pass, passTexture, sRGBTransferEOTF, sRGBTransferOETF, select, sin, step, texture, uniform, uv, vec2, vec3, vec4 } = tsl;

/** What the grade is now, eased with the light (../../lib/atmosphere.ts). */
export const grade = {
  bloom: uniform(0) as N,
  saturation: uniform(0) as N,
  contrast: uniform(0) as N,
  /** Seconds, for the grain. */
  time: uniform(0) as N,
};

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

const target = (name: string) => {
  const t = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  t.texture.name = name;
  return t;
};

/**
 * The bright parts of a picture, spread: halved in size eight times over, and brought back up through each size.
 * The bright parts are picked out as the first half is made, so no pass has to run over the whole picture.
 */
class Spread extends Node {
  private readonly downs = Array.from({ length: LEVELS }, (_, i) => target(`bloom down ${i}`));
  private readonly ups = Array.from({ length: LEVELS - 1 }, (_, i) => target(`bloom up ${i}`));
  private readonly steps: { material: NodeMaterial; into: RenderTarget; pixel: { value: Vector2 }; from: RenderTarget | null }[] = [];
  private readonly result: N;

  constructor(private readonly picture: N) {
    super("vec4");
    (this as N).updateBeforeType = NodeUpdateType.FRAME;
    this.result = passTexture(this, this.ups[0]!.texture);
  }

  private step(into: RenderTarget, from: RenderTarget | null, read: (pixel: N) => N): void {
    const pixel: N = uniform(new Vector2());
    const material = new NodeMaterial();
    material.fragmentNode = read(pixel);
    this.steps.push({ material, into, pixel, from });
  }

  override setup(): N {
    if (this.steps.length === 0) {
      this.downs.forEach((into, i) => {
        const from = i === 0 ? null : this.downs[i - 1]!;
        const source: N = from ? texture(from.texture) : this.picture;
        this.step(into, from, (pixel) =>
          (Fn(() => {
            const sum: N = vec3(0).toVar();
            for (const [x, y, w] of DOWN) {
              const at: N = (uv() as N).add(pixel.mul(vec2(x, y))).toVar();
              const inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1));
              let c: N = source.sample(at).rgb;
              if (!from) {
                c = soundLight(c, HIGHLIGHT.frame).toVar();
                const l: N = (luminance(c) as N).toVar();
                c = c.mul(ease(THRESHOLD, THRESHOLD + SMOOTHING, l).mul(l).clamp(0, 1));
              }
              sum.addAssign(c.mul(inside).mul(w));
            }
            return vec4(sum, 1);
          }) as N)(),
        );
      });
      for (let i = LEVELS - 2; i >= 0; i--) {
        const from = i === LEVELS - 2 ? this.downs[LEVELS - 1]! : this.ups[i + 1]!;
        const source: N = texture(from.texture);
        this.step(this.ups[i]!, from, (pixel) =>
          (Fn(() => {
            const sum: N = vec3(0).toVar();
            for (const [x, y, w] of UP) sum.addAssign(source.sample((uv() as N).add(pixel.mul(vec2(x, y)))).rgb.mul(w));
            return vec4(mix((texture(this.downs[i]!.texture) as N).rgb, sum, float(RADIUS)) as N, 1);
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
    for (const { material, into, pixel, from } of this.steps) {
      pixel.value.set(1 / (from?.width ?? first[0]), 1 / (from?.height ?? first[1]));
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
  const glow: N = spread.mul(grade.bloom).toVar();
  const c: N = soundLight(colour, HIGHLIGHT.frame).toVar();
  c.assign(c.add(glow).sub(min(c.mul(glow), vec3(1))));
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

/** With `?bench&late` a picture is written out only as it is handed over, to measure what writing it ahead saves. */
const late = (): boolean => __BENCH__ && new URLSearchParams(window.location.search).has("late");

/** Draws a scene and finishes the picture of it, out of sight, and puts what is finished on the canvas. */
export class Finish {
  private readonly seen: N;
  private readonly spread: Spread;
  private readonly pipeline: RenderPipeline;
  private readonly out = target("finished picture");
  private readonly showing: RenderPipeline;
  /** What is written and not handed over yet. */
  private readonly held: unknown[] = [];
  private resized = false;
  private readonly ahead: boolean;

  constructor(private readonly renderer: WebGPURenderer, scene: Scene, camera: Camera) {
    this.ahead = Boolean((renderer.backend as N).device) && !late();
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
    const { renderer } = this;
    renderer.getDrawingBufferSize(size);
    this.resized = this.out.width !== size.width || this.out.height !== size.height;
    this.out.setSize(size.width, size.height);
    // The scene is drawn once in each of the renderer's frames, which only its own loop moves on.
    (renderer as N)._nodes.nodeFrame.update();
    renderer.setRenderTarget(this.out);
    this.pipeline.render();
    renderer.setRenderTarget(null);
  }

  /**
   * Writes out a picture of the scene as it stands and keeps it back, so that the chip isn't held up by it: in a
   * level it takes some ms. WebGL has no way to keep it back, so there it is drawn when it is handed over.
   */
  write(): void {
    if (!this.ahead) return;
    const { queue } = (this.renderer.backend as N).device;
    this.held.length = 0;
    // Three hands over each pass as it is written. This takes its place in the meantime.
    queue.submit = (commands: Iterable<unknown>) => void this.held.push(...commands);
    try {
      this.draw();
    } finally {
      // The browser's own is there again once this one is gone.
      delete queue.submit;
    }
  }

  /** Hands the chip what was written. */
  hand(): void {
    if (!this.ahead) return this.draw();
    (this.renderer.backend as N).device.queue.submit(this.held);
    this.held.length = 0;
  }

  /** Puts the last finished picture on the canvas. */
  show(): void {
    // One written since for another size has taken its place, as when a phone is turned.
    if (this.resized) return void (this.resized = false);
    this.showing.render();
  }

  /** Draws and shows it at once, where nothing waits for the chip to finish. */
  now(): void {
    this.draw();
    this.resized = false;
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
      if (!gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return void setTimeout(ask, 2);
      gl.deleteSync(fence);
      done();
    };
    setTimeout(ask, 2);
  });
}
