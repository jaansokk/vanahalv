// A level that opens as on a first visit, for `?bench&cold`. A browser keeps the shaders it has made, and finds
// one again by its text. So each shader's text gets a number of this load's own, too small to be seen. Only the
// chip is given that text: three finds its own shaders again by the one that it wrote.

import type { WebGPURenderer } from "three/webgpu";

/** What this needs of three's own. */
interface Backend {
  isWebGPUBackend?: boolean;
  device: { createShaderModule(of: { code: string }): unknown };
}

/** Puts `line` before the last time that `code` gives its result back, if it `has` what the line changes. */
function before(code: string, back: string, has: string, line: string): string {
  const at = code.lastIndexOf(back);
  return at > 0 && code.includes(has) ? `${code.slice(0, at)}${line}\n\t${code.slice(at)}` : code;
}

/** The text of a shader as three writes it, with `number` in it. */
export function renumbered(code: string, number: number): string {
  const coloured = before(code, "return output;", "output.color", `output.color.x = output.color.x + ${number}e-12;`);
  return before(coloured, "return varyings;", "varyings.builtinClipSpace", `varyings.builtinClipSpace.x = varyings.builtinClipSpace.x + ${number}e-14;`);
}

/** By renderer: React sets a world up twice on the dev server, and a text that is changed twice is another one. */
const changed = new WeakMap<object, (code: string) => string>();

/** Has `renderer` find no shader that was made before this load. Gives the text that its chip gets for one of three's. */
export function forgetShaders(renderer: WebGPURenderer): (code: string) => string {
  const { backend } = renderer as unknown as { backend: Backend };
  if (!backend.isWebGPUBackend) return (code) => code;
  const before = changed.get(backend);
  if (before) return before;
  const number = 1 + Math.floor(Math.random() * 1e6);
  const text = (code: string) => renumbered(code, number);
  changed.set(backend, text);
  const { device } = backend;
  const make = device.createShaderModule;
  // Three writes the next one into the same object.
  device.createShaderModule = (of) => make.call(device, { ...of, code: text(of.code) });
  return text;
}
