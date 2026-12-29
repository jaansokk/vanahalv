// No highlight may blind, and no number the frame can't hold may reach the bloom, whatever is drawn.

import { ShaderChunk, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import { HIGHLIGHT, LAMPLIGHT, highlightAt, softened, teachHighlights } from "./highlights";

const pristine = () => ({ common: "common", normal_fragment_maps: "maps", lights_fragment_end: "end", opaque_fragment: "opaque" });

describe("how bright a highlight is", () => {
  it("leaves an ordinary one alone and never passes its most, even from the sharpest", () => {
    for (const l of [0, 0.1, 0.5, HIGHLIGHT.knee]) expect(highlightAt(l)).toBe(l);
    for (const l of [1, 5, 91, 5000, 1e9]) {
      expect(highlightAt(l)).toBeGreaterThan(HIGHLIGHT.knee);
      expect(highlightAt(l)).toBeLessThanOrEqual(HIGHLIGHT.most);
    }
  });

  it("grows smoothly, with no step or kink where the limit begins", () => {
    const { knee } = HIGHLIGHT;
    let last = 0;
    for (let l = 0.01; l < 12; l += 0.01) {
      expect(highlightAt(l)).toBeGreaterThan(last);
      last = highlightAt(l);
    }
    const slope = (l: number) => (highlightAt(l + 1e-5) - highlightAt(l)) / 1e-5;
    expect(slope(knee + 1e-6)).toBeCloseTo(slope(knee - 1e-4), 2);
  });
});

describe("how bright a lamp close by lights something", () => {
  it("is no brighter than white, however near the lamp, and as before further off", () => {
    expect(LAMPLIGHT.most).toBeLessThan(1);
    expect(softened(0.3, LAMPLIGHT)).toBe(0.3);
    // A nightgown 20 cm from a strong lamp, where three has it at some 75.
    expect(softened(75, LAMPLIGHT)).toBeLessThanOrEqual(LAMPLIGHT.most);
  });
});

describe("the limit in three's shaders", () => {
  it("is there once, however often it is taught", () => {
    const chunks: Record<string, string> = pristine();
    teachHighlights(chunks);
    const once = { ...chunks };
    teachHighlights(chunks);
    expect(chunks).toEqual(once);
    expect(chunks.lights_fragment_end).toContain("softHighlight( reflectedLight.directSpecular )");
    expect(chunks.opaque_fragment!.indexOf("soundLight( outgoingLight")).toBeLessThan(chunks.opaque_fragment!.indexOf("opaque"));
  });

  it.each(["standard", "physical", "lambert", "phong", "toon"] as const)("reaches a %s material, after its lights and before its colour is out", (kind) => {
    const { fragmentShader } = ShaderLib[kind]!;
    const at = ["common", "normal_fragment_maps", "lights_fragment_end", "opaque_fragment"].map((c) => fragmentShader.indexOf(`#include <${c}>`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(ShaderChunk.common).toContain("vec3 softHighlight(");
  });

  it("uses only what three's chunks give it there", () => {
    expect(ShaderChunk.lights_physical_pars_fragment).toContain("vec3 clearcoatSpecularDirect = vec3( 0.0 );");
    expect(ShaderChunk.opaque_fragment).toContain("gl_FragColor = vec4( outgoingLight, diffuseColor.a );");
  });
});
