import { describe, expect, it, vi } from "vitest";
import { MeshStandardNodeMaterial, type WebGPURenderer } from "three/webgpu";
import { built } from "../gpu/building";
import { forgetShaders, renumbered } from "./cold";

describe("a level that opens as on a first visit", () => {
  it("has a number of its own in each text that three writes", () => {
    const { vertex, fragment } = built(new MeshStandardNodeMaterial());
    for (const text of [vertex, fragment]) {
      expect(renumbered(text, 41)).not.toBe(text);
      expect(renumbered(text, 41)).not.toBe(renumbered(text, 42));
    }
  });

  it("gives every shader of a load the same one, before the chip has it", () => {
    const code = "\toutput.color = a;\n\treturn output;";
    const made: string[] = [];
    const backend = { isWebGPUBackend: true, createProgram: (p: { code: string }) => void made.push(p.code) };
    forgetShaders({ backend } as unknown as WebGPURenderer);
    const programs = [{ code }, { code }];
    for (const p of programs) backend.createProgram(p);
    expect(made[0]).not.toBe(code);
    expect(made[0]).toBe(made[1]);
    // The hidden pages read it from here (../gpu/sideBySide.ts).
    expect(programs[0]!.code).toBe(made[0]);
  });

  it("leaves WebGL alone", () => {
    const createProgram = vi.fn();
    const backend = { createProgram };
    forgetShaders({ backend } as unknown as WebGPURenderer);
    expect(backend.createProgram).toBe(createProgram);
  });
});
