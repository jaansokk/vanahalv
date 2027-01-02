import { describe, expect, it } from "vitest";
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

  it("gives the chip the same one for every shader of a load, and leaves three its own text", () => {
    const code = "\toutput.color = a;\n\treturn output;";
    const made: string[] = [];
    const backend = { isWebGPUBackend: true, device: { createShaderModule: (of: { code: string }) => void made.push(of.code) } };
    const renderer = { backend } as unknown as WebGPURenderer;
    const text = forgetShaders(renderer);
    // As React does on the dev server.
    forgetShaders(renderer);
    const of = { code, label: "fragment" };
    backend.device.createShaderModule(of);
    backend.device.createShaderModule(of);
    expect(of.code).toBe(code);
    // The hidden pages are given it too (../gpu/sideBySide.ts).
    expect(made).toEqual([text(code), text(code)]);
    expect(made[0]).not.toBe(code);
  });

  it("leaves WebGL alone", () => {
    expect(forgetShaders({ backend: {} } as unknown as WebGPURenderer)("a text")).toBe("a text");
  });
});
