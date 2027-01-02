// A level that opens as on a first visit, for `?bench&cold`. A browser keeps the shaders it has made, and finds
// one again by its text. So each shader's text gets a number of this load's own, too small to be seen.

import type { WebGPURenderer } from "three/webgpu";

/** What this needs of three's own. */
interface Backend {
  isWebGPUBackend?: boolean;
  createProgram(program: { code: string }): void;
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

/** Has `renderer` find no shader that was made before this load. */
export function forgetShaders(renderer: WebGPURenderer): void {
  const { backend } = renderer as unknown as { backend: Backend };
  if (!backend.isWebGPUBackend) return;
  const number = 1 + Math.floor(Math.random() * 1e6);
  const make = backend.createProgram;
  backend.createProgram = (program) => {
    program.code = renumbered(program.code, number);
    make.call(backend, program);
  };
}
