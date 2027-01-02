// Against three's own count of what is made, which ./sideBySide.ts reaches into, and a browser that is made up.

// @ts-expect-error Three has no types for its own parts.
import Pipelines from "three/src/renderers/common/Pipelines.js";
// @ts-expect-error The same.
import BindingUtils from "three/src/renderers/webgpu/utils/WebGPUBindingUtils.js";
import type { WebGPURenderer } from "three/webgpu";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Helpers, sideBySide, type Recipe } from "./sideBySide";

const soon = () => new Promise((done) => setTimeout(done));

/** A page whose chip makes what it is asked for once `finish` is called. */
function page(name: string, log: string[]) {
  const asked: (() => void)[] = [];
  let lose = () => {};
  const chip = {
    lost: new Promise<void>((done) => (lose = done)),
    features: new Set<string>(),
    createShaderModule: ({ code }: { code: string }) => code,
    createBindGroupLayout: ({ entries }: { entries: unknown }) => entries,
    createPipelineLayout: ({ bindGroupLayouts }: { bindGroupLayouts: unknown[] }) => bindGroupLayouts,
    createRenderPipeline: (of: { vertex: { module: unknown }; fragment?: { module: unknown }; layout: unknown }) => {
      if (of.vertex.module === "broken") throw new TypeError("It can't be made");
      log.push(`${name} ${String(of.vertex.module)} ${String(of.fragment?.module)} ${JSON.stringify(of.layout)}`);
    },
    createRenderPipelineAsync: () => Promise.resolve({}),
    pushErrorScope: () => {},
    popErrorScope: () => new Promise<null>((done) => asked.push(() => done(null))),
    destroy: () => void log.push(`${name} gone`),
  };
  return { chip, lose: () => lose(), finish: () => asked.splice(0).forEach((done) => done()), gpu: { requestAdapter: () => Promise.resolve({ requestDevice: () => Promise.resolve(chip) }) }, close: () => void log.push(`${name} closed`) };
}
const recipe = (text: string): Recipe => ({ asked: { layout: null, vertex: { module: null }, fragment: { module: null }, multisample: {} }, vertex: text, fragment: `${text} too`, reads: [["a light"]] });

describe("the hidden pages that make shaders for Safari", () => {
  it("make several at once, each with two in hand, and the next as soon as one is made", async () => {
    const log: string[] = [];
    const pages = [page("one", log), page("two", log)];
    let n = 0;
    const helpers = new Helpers(new Set(), 2, () => pages[n++]!);
    const made: string[] = [];
    for (const text of ["a", "b", "c", "d", "e"]) void helpers.make(recipe(text)).then(() => made.push(text));
    await soon();
    expect(log).toEqual(['one a a too [["a light"]]', 'one b b too [["a light"]]', 'two c c too [["a light"]]', 'two d d too [["a light"]]']);
    expect(made).toEqual([]);
    pages[1]!.finish();
    await soon();
    expect(made).toEqual(["c", "d"]);
    expect(log.at(-1)).toMatch(/^two e/);
    helpers.dismiss();
    expect(log.slice(-4)).toEqual(["one gone", "two gone", "one closed", "two closed"]);
  });

  it("leave it to the page itself where there are none, or one can't", async () => {
    const without = new Helpers(new Set(), 2, () => ({ gpu: undefined, close: () => {} }));
    await without.make(recipe("a"));
    const log: string[] = [];
    const one = page("one", log);
    const helpers = new Helpers(new Set(), 1, () => one);
    const made = helpers.make(recipe("broken"));
    await soon();
    one.finish();
    await made;
    // Nor is one asked again that couldn't.
    await helpers.make(recipe("b"));
    expect(log).toEqual(["one gone"]);
  });

  it("are given none any more once their chip is lost", async () => {
    const log: string[] = [];
    const pages = [page("one", log), page("two", log)];
    let n = 0;
    const helpers = new Helpers(new Set(), 2, () => pages[n++]!);
    await soon();
    pages[0]!.lose();
    await soon();
    const made = Promise.all(["a", "b"].map((text) => helpers.make(recipe(text))));
    expect(log.map((l) => l.slice(0, 5))).toEqual(["one g", "two a", "two b"]);
    // With none left, the page makes its own, and what the last one had in hand.
    pages[1]!.lose();
    await helpers.make(recipe("c"));
    await made;
  });

  it("aren't waited for for ever, and only once", async () => {
    vi.useFakeTimers();
    const log: string[] = [];
    const helpers = new Helpers(new Set(), 1, () => page("one", log));
    const made: string[] = [];
    for (const text of ["a", "b", "c", "d"]) void helpers.make(recipe(text)).then(() => made.push(text));
    await vi.advanceTimersByTimeAsync(19_000);
    expect(made).toEqual([]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(made.sort()).toEqual(["a", "b", "c", "d"]);
    expect(log.at(-1)).toBe("one gone");
    vi.useRealTimers();
  });

  it("hold nothing up once they are dismissed", async () => {
    const helpers = new Helpers(new Set(), 1, () => page("one", []));
    const made = helpers.make(recipe("a"));
    helpers.dismiss();
    await made;
    await helpers.make(recipe("b"));
  });
});

describe("a world that opens", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("counts what is still being made, draws nothing with it, and lets play make its own again", async () => {
    vi.stubGlobal("navigator", { vendor: "Google Inc." });
    const nothing = () => {};
    const data = new Map<unknown, { pipeline?: unknown }>();
    const of = (key: unknown) => data.get(key) ?? data.set(key, {}).get(key)!;
    let finish = nothing;
    const calls: string[] = [];
    const device = { features: new Set<string>(), createRenderPipelineAsync: () => new Promise((done) => (finish = () => done("made aside"))) };
    const backend = {
      isWebGPUBackend: true, device, get: of, createProgram: nothing, needsRenderUpdate: () => false, getRenderCacheKey: () => "",
      createRenderPipeline(o: { pipeline: unknown }, promises: Promise<unknown>[] | null) {
        calls.push(promises ? "aside" : "at once");
        if (promises) promises.push(device.createRenderPipelineAsync().then((p) => void (of(o.pipeline).pipeline = p)));
        else of(o.pipeline).pipeline = "made at once";
      },
    };
    const pipelines = new Pipelines(backend, {}, { createProgram: nothing });
    const thing = (name: string) => ({ material: { name }, getNodeBuilderState: () => ({ vertexShader: name, fragmentShader: name }), getBindings: () => [] });
    const making = sideBySide({ backend } as unknown as WebGPURenderer);
    const [fire, lake] = [thing("fire"), thing("lake")];
    pipelines.updateForRender(fire);
    expect([making.all(), pipelines.isReady(fire)]).toEqual([false, false]);
    finish();
    await soon();
    expect([making.all(), pipelines.isReady(fire)]).toEqual([true, true]);
    making.end();
    pipelines.updateForRender(lake);
    expect([calls, pipelines.isReady(lake)]).toEqual([["aside", "at once"], true]);
  });

  it("has each made in Safari's hidden pages first, and by itself where there are none", async () => {
    vi.stubGlobal("navigator", { vendor: "Apple Computer, Inc." });
    const gone = vi.fn();
    vi.stubGlobal("document", { createElement: () => ({ contentWindow: { navigator: {} }, remove: gone }), body: { append: () => {} } });
    const made: unknown[] = [];
    let wrong: { message: string } | null = null;
    const device = {
      features: new Set<string>(), pushErrorScope: () => {}, popErrorScope: () => Promise.resolve(wrong),
      createRenderPipeline: (of: { label: string }) => (made.push(of.label), of.label), createRenderPipelineAsync: () => Promise.reject(new Error("not aside")),
    };
    const shared = { label: "", multisample: {} };
    const told: unknown[] = [];
    const backend = {
      isWebGPUBackend: true, device, bindingUtils: { _createLayoutEntries: () => [] },
      createRenderPipeline(drawn: { label: string }, promises: Promise<unknown>[]) {
        // As three does it, in one object for all.
        shared.label = drawn.label;
        promises.push((device.createRenderPipelineAsync as (of: unknown) => Promise<unknown>)(shared).then((p) => told.push(p), (e: Error) => told.push(e.message)));
        shared.label = "";
      },
    };
    const making = sideBySide({ backend } as unknown as WebGPURenderer);
    const thing = (label: string) => ({ label, pipeline: { vertexProgram: { code: "" }, fragmentProgram: { code: "" } }, getBindings: () => [] });
    for (const label of ["fire", "lake"]) backend.createRenderPipeline(thing(label), null as unknown as Promise<unknown>[]);
    expect([making.all(), made]).toEqual([false, []]);
    await soon();
    await soon();
    expect([making.all(), made, told]).toEqual([true, ["fire", "lake"], ["fire", "lake"]]);
    // Three, which makes one that can't be made known and leaves it out, has to be told here.
    wrong = { message: "it can't be made" };
    backend.createRenderPipeline(thing("broken"), null as unknown as Promise<unknown>[]);
    await soon();
    await soon();
    expect([making.all(), told.at(-1)]).toEqual([true, "it can't be made"]);
    making.end();
    expect(gone).toHaveBeenCalledTimes(4);
  });

  it("is told by three what a shader reads", () => {
    expect((BindingUtils as { prototype: object }).prototype).toHaveProperty("_createLayoutEntries");
  });

  it("leaves in place what has been put before it since, as the measuring mode is", () => {
    vi.stubGlobal("navigator", { vendor: "Google Inc." });
    const calls: unknown[] = [];
    const backend = { isWebGPUBackend: true, device: { features: new Set() }, createRenderPipeline: (drawn: unknown, promises: unknown) => void calls.push([drawn, promises]) };
    const making = sideBySide({ backend } as unknown as WebGPURenderer);
    const make = backend.createRenderPipeline;
    const names: unknown[] = [];
    backend.createRenderPipeline = (drawn, promises) => {
      names.push(drawn);
      make(drawn, promises);
    };
    making.end();
    backend.createRenderPipeline("lake", null);
    expect([names, calls]).toEqual([["lake"], [["lake", null]]]);
  });

  it("has nothing to do with WebGL", () => {
    const backend = { createRenderPipeline: () => {} };
    const was = backend.createRenderPipeline;
    const making = sideBySide({ backend } as unknown as WebGPURenderer);
    expect([making.all(), backend.createRenderPipeline === was]).toEqual([true, true]);
    making.end();
  });
});
