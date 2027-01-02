// Has the shaders of a world made side by side while it opens, and not one after another. Three asks the chip
// for each as it first draws something with it, and the chip's next work waits for that. While a world opens
// nothing is seen yet, so three may leave out what isn't made yet, and go on.

import type { WebGPURenderer } from "three/webgpu";

/** What is asked of the browser for a shader that the chip can draw with. Three uses the same one again for the next. */
interface Asked {
  label?: string;
  layout: unknown;
  vertex: { module: unknown };
  fragment?: { module: unknown };
  multisample: object;
}
interface Chip {
  features: ReadonlySet<string>;
  createShaderModule(of: { code: string }): unknown;
  createBindGroupLayout(of: { entries: unknown }): unknown;
  createPipelineLayout(of: { bindGroupLayouts: unknown[] }): unknown;
  createRenderPipeline(of: Asked): unknown;
  createRenderPipelineAsync(of: Asked): Promise<unknown>;
  pushErrorScope(filter: string): void;
  popErrorScope(): Promise<unknown>;
  destroy(): void;
}
/** What three draws one thing with. */
interface Drawn {
  pipeline: { vertexProgram: { code: string }; fragmentProgram: { code: string } };
  getBindings(): unknown[];
}
interface Backend {
  isWebGPUBackend?: boolean;
  device: Chip;
  bindingUtils: { _createLayoutEntries(of: unknown): unknown };
  createRenderPipeline(drawn: Drawn, promises: Promise<unknown>[] | null): void;
}

/** A shader as it can be made on any chip: its text, and what it reads, beside how it is drawn. */
interface Recipe {
  asked: Asked;
  vertex: string;
  fragment: string;
  reads: unknown[];
}

/** How many hidden pages make shaders for Safari, and how many each is given at once, so that none waits while this page is at work. */
const HELPERS = 4;
const AT_ONCE = 2;

/**
 * Safari makes the shaders of a page one after another, also those it is asked to make aside. But those of
 * several pages it makes side by side, and it keeps what it made for whoever asks for the same. So a few
 * hidden pages ask first, and this one is given them ready.
 */
class Helpers {
  private readonly frames: HTMLIFrameElement[] = [];
  private readonly chips: Chip[] = [];
  private readonly due: { recipe: Recipe; done: () => void }[] = [];
  private gone = false;

  constructor(features: ReadonlySet<string>) {
    for (let i = 0; i < HELPERS; i++) void this.hire(features);
  }

  /** Resolves once one of them has made it, or can't. */
  make(recipe: Recipe): Promise<void> {
    return new Promise((done) => {
      this.due.push({ recipe, done });
      for (const chip of this.chips) void this.work(chip);
    });
  }

  private readonly busy = new Map<Chip, number>();

  private async hire(features: ReadonlySet<string>): Promise<void> {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "";
    document.body.append(frame);
    this.frames.push(frame);
    const gpu = (frame.contentWindow as unknown as { navigator: { gpu?: { requestAdapter(): Promise<{ requestDevice(of: object): Promise<Chip> } | null> } } }).navigator.gpu;
    const adapter = await gpu?.requestAdapter();
    const chip = await adapter?.requestDevice({ requiredFeatures: [...features] });
    if (!chip) return;
    if (this.gone) return chip.destroy();
    this.chips.push(chip);
    for (let i = 0; i < AT_ONCE; i++) void this.work(chip);
  }

  private async work(chip: Chip): Promise<void> {
    const busy = this.busy.get(chip) ?? 0;
    if (busy >= AT_ONCE) return;
    this.busy.set(chip, busy + 1);
    for (let next; !this.gone && (next = this.due.shift()); ) {
      const { asked, vertex, fragment, reads } = next.recipe;
      chip.pushErrorScope("validation");
      chip.createRenderPipeline({
        ...asked,
        layout: chip.createPipelineLayout({ bindGroupLayouts: reads.map((entries) => chip.createBindGroupLayout({ entries })) }),
        vertex: { ...asked.vertex, module: chip.createShaderModule({ code: vertex }) },
        ...(asked.fragment ? { fragment: { ...asked.fragment, module: chip.createShaderModule({ code: fragment }) } } : {}),
      });
      await chip.popErrorScope();
      next.done();
    }
    this.busy.set(chip, this.busy.get(chip)! - 1);
  }

  dismiss(): void {
    this.gone = true;
    for (const { done } of this.due.splice(0)) done();
    for (const chip of this.chips) chip.destroy();
    for (const frame of this.frames) frame.remove();
  }
}

export interface SideBySide {
  /** Whether all that was asked for so far is made. */
  all(): boolean;
  /** From now on each is made as it is needed again. */
  end(): void;
}

/** Has what `renderer` needs from now on made side by side. What isn't made yet isn't drawn. */
export function sideBySide(renderer: WebGPURenderer): SideBySide {
  const backend = (renderer as unknown as { backend: Backend }).backend;
  let waiting = 0;
  if (!backend.isWebGPUBackend) return { all: () => true, end() {} };
  const { device } = backend;
  const helpers = navigator.vendor.startsWith("Apple") ? new Helpers(device.features) : null;
  const { createRenderPipeline } = backend;
  const now = device.createRenderPipelineAsync;
  backend.createRenderPipeline = (drawn, promises) => {
    const made: Promise<unknown>[] = promises ?? [];
    device.createRenderPipelineAsync = (of) => {
      const asked = { ...of, multisample: { ...of.multisample } };
      if (!helpers) return now.call(device, asked);
      const recipe = { asked, vertex: drawn.pipeline.vertexProgram.code, fragment: drawn.pipeline.fragmentProgram.code, reads: drawn.getBindings().map((b) => backend.bindingUtils._createLayoutEntries(b)) };
      return helpers.make(recipe).then(() => now.call(device, asked));
    };
    try {
      createRenderPipeline.call(backend, drawn, made);
    } finally {
      device.createRenderPipelineAsync = now;
    }
    if (promises) return;
    for (const p of made) {
      waiting++;
      void p.finally(() => waiting--);
    }
  };
  return {
    all: () => waiting === 0,
    end() {
      backend.createRenderPipeline = createRenderPipeline;
      helpers?.dismiss();
    },
  };
}
