// Has the shaders of a world made side by side while it opens, and not one after another. Three asks the chip
// for each as it first draws something with it, and all that is drawn after it waits. While a world opens
// nobody sees it, so three leaves out what isn't made yet and goes on. Not for play: see ./README.md.

import type { WebGPURenderer } from "three/webgpu";

/** What a browser is asked for to have a shader made: with what, and how it is drawn. */
interface Asked {
  layout: unknown;
  vertex: { module: unknown };
  fragment?: { module: unknown };
  multisample: object;
}
/** The chip, as one page has it. */
interface Chip {
  features: ReadonlySet<string>;
  createShaderModule(of: { code: string }): unknown;
  createBindGroupLayout(of: { entries: unknown }): unknown;
  createPipelineLayout(of: { bindGroupLayouts: unknown[] }): unknown;
  createRenderPipeline(of: Asked): unknown;
  createRenderPipelineAsync(of: Asked): Promise<unknown>;
  pushErrorScope(filter: string): void;
  popErrorScope(): Promise<{ message: string } | null>;
  destroy(): void;
  /** Resolves once it can't be used any more. */
  lost: Promise<unknown>;
}
interface Gpu {
  requestAdapter(): Promise<{ requestDevice(of: { requiredFeatures: string[] }): Promise<Chip> } | null>;
}
/** What three has of a thing that it draws, and the part of three that hands it to the chip. */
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

/** All that it takes to make a shader in any page: its two texts, what they read, and how it is drawn. */
export interface Recipe {
  asked: Asked;
  vertex: string;
  fragment: string;
  reads: unknown[];
}

/**
 * How many hidden pages make shaders for Safari. On a Mac with eight cores the 98 of "Room for six" took 21 s one
 * after another, 11 s with two, 7.4 with three, 5.8 with four and no less with six.
 */
const HELPERS = 4;
/** How many each has in hand, so that it goes on while this page is at work. */
const IN_HAND = 2;
/** How long one may take to be there, or to make a shader, in ms, before this page does without. */
const PATIENCE = { hired: 3000, made: 20_000 };

/** What `promise` brings, or null if it fails or takes longer than `ms`. */
const within = <T>(ms: number, promise: Promise<T>): Promise<T | null> =>
  new Promise((done) => {
    const late = setTimeout(() => done(null), ms);
    promise.then(done, () => done(null)).finally(() => clearTimeout(late));
  });

/** Whether the browser is Safari's engine, as every browser on an iPhone is. Others make shaders side by side themselves. */
export const needsHelpers = (): boolean => navigator.vendor.startsWith("Apple");

/** A page of its own, never seen, with the chip as it has it. */
function hiddenPage(): { gpu: Gpu | undefined; close(): void } {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  document.body.append(frame);
  return { gpu: (frame.contentWindow?.navigator as { gpu?: Gpu } | undefined)?.gpu, close: () => frame.remove() };
}

/**
 * Safari makes the shaders of one page one after another, also those it is asked to make aside. But those of
 * several pages it makes side by side, and what it has made once it finds again for whoever asks for the same.
 * So a few hidden pages make them first, and then this one has each at once.
 */
export class Helpers {
  private readonly due: { recipe: Recipe; done: () => void }[] = [];
  private readonly pages: { close(): void }[] = [];
  private readonly chips = new Set<Chip>();
  /** Each as many times as it could take one more in hand. */
  private free: Chip[] = [];
  private coming: number;
  private gone = false;

  constructor(features: ReadonlySet<string>, count = HELPERS, open: () => { gpu: Gpu | undefined; close(): void } = hiddenPage) {
    this.coming = count;
    for (let i = 0; i < count; i++) {
      const page = open();
      this.pages.push(page);
      const hired = Promise.resolve(page.gpu?.requestAdapter()).then((a) => a?.requestDevice({ requiredFeatures: [...features] }) ?? null);
      void within(PATIENCE.hired, hired).then((chip) => {
        this.coming--;
        if (chip && !this.gone) {
          this.chips.add(chip);
          void chip.lost.then(() => {
            this.letGo(chip);
            this.handOut();
          });
          for (let n = 0; n < IN_HAND; n++) this.free.push(chip);
        } else hired.then((late) => late?.destroy(), () => {});
        this.handOut();
      });
    }
  }

  /** Resolves once one of them has made it, or none can. */
  make(recipe: Recipe): Promise<void> {
    return new Promise((done) => {
      this.due.push({ recipe, done });
      this.handOut();
    });
  }

  private handOut(): void {
    const none = this.gone || (this.coming === 0 && this.chips.size === 0);
    while (this.due.length > 0 && (none || this.free.length > 0)) {
      const { recipe, done } = this.due.shift()!;
      if (none) {
        done();
        continue;
      }
      const chip = this.free.shift()!;
      // One whose chip is lost meanwhile may never say so of what it has in hand.
      void within(PATIENCE.made, Promise.race([this.makeOn(chip, recipe), chip.lost.then(() => null)])).then((made) => {
        done();
        if (made && this.chips.has(chip)) this.free.push(chip);
        else this.letGo(chip);
        this.handOut();
      });
    }
  }

  /** One that couldn't, or took too long, isn't asked again: the others would wait for it each time. */
  private letGo(chip: Chip): void {
    if (this.chips.delete(chip)) chip.destroy();
    this.free = this.free.filter((c) => c !== chip);
  }

  private async makeOn(chip: Chip, { asked, vertex, fragment, reads }: Recipe): Promise<true> {
    // What goes wrong here goes wrong in this page too, which reports it.
    chip.pushErrorScope("validation");
    try {
      chip.createRenderPipeline({
        ...asked,
        layout: chip.createPipelineLayout({ bindGroupLayouts: reads.map((entries) => chip.createBindGroupLayout({ entries })) }),
        vertex: { ...asked.vertex, module: chip.createShaderModule({ code: vertex }) },
        ...(asked.fragment ? { fragment: { ...asked.fragment, module: chip.createShaderModule({ code: fragment }) } } : {}),
      });
    } finally {
      await chip.popErrorScope();
    }
    return true;
  }

  dismiss(): void {
    this.gone = true;
    this.handOut();
    for (const chip of [...this.chips]) this.letGo(chip);
    for (const page of this.pages) page.close();
  }
}

/** What the measuring mode may ask for (../bench/mode.tsx). */
export interface Asking {
  /** How many hidden pages make them in Safari. */
  pages?: number;
  /** The text that the chip is given for the one that three has. */
  text?: (code: string) => string;
}

export interface SideBySide {
  /** Whether all that was asked for so far is made. */
  all(): boolean;
  /** From now on each is made as it is needed again, as play needs it. */
  end(): void;
}

/**
 * Has every shader that `renderer` needs from now on made side by side, in Safari by hidden pages. A thing isn't
 * drawn until its own is made.
 */
export function sideBySide(renderer: WebGPURenderer, { pages = HELPERS, text = (code) => code }: Asking = {}): SideBySide {
  const { backend } = renderer as unknown as { backend: Backend };
  if (!backend.isWebGPUBackend) return { all: () => true, end() {} };
  const { device, createRenderPipeline } = backend;
  const { createRenderPipelineAsync } = device;
  const helpers = needsHelpers() ? new Helpers(device.features, pages) : null;
  let waiting = 0;
  let over = false;
  const aside: Backend["createRenderPipeline"] = (drawn, promises) => {
    if (over) return createRenderPipeline.call(backend, drawn, promises);
    const made: Promise<unknown>[] = promises ?? [];
    device.createRenderPipelineAsync = (of) => {
      if (!helpers) return createRenderPipelineAsync.call(device, of);
      // Three writes the next one into the same object.
      const asked = { ...of, multisample: { ...of.multisample } };
      const { vertexProgram, fragmentProgram } = drawn.pipeline;
      const reads = drawn.getBindings().map((b) => backend.bindingUtils._createLayoutEntries(b));
      return helpers.make({ asked, vertex: text(vertexProgram.code), fragment: text(fragmentProgram.code), reads }).then(async () => {
        // Three has stopped listening for what is wrong with it by now, and would draw with one that can't be.
        device.pushErrorScope("validation");
        let wrong: Promise<{ message: string } | null>;
        let made: unknown;
        try {
          // Found again at once. Asked for aside, one of many sometimes never came where the helpers had failed.
          made = device.createRenderPipeline(asked);
        } finally {
          wrong = device.popErrorScope();
        }
        const error = await wrong;
        if (error) throw new Error(error.message);
        return made;
      });
    };
    try {
      createRenderPipeline.call(backend, drawn, made);
    } finally {
      device.createRenderPipelineAsync = createRenderPipelineAsync;
    }
    if (promises) return;
    waiting += made.length;
    for (const p of made) void p.finally(() => waiting--);
  };
  backend.createRenderPipeline = aside;
  return {
    all: () => waiting === 0,
    end() {
      over = true;
      // The measuring mode may have put itself before this one since, and goes on.
      if (backend.createRenderPipeline === aside) backend.createRenderPipeline = createRenderPipeline;
      helpers?.dismiss();
    },
  };
}
