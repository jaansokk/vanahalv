// The glitter goes into three's own shaders: each place it is put must be there, once, and it must
// keep what the water's material was already taught.

import { MeshStandardMaterial, ShaderChunk, ShaderLib, type WebGLProgramParametersWithUniforms } from "three";
import { describe, expect, it } from "vitest";
import { presetFor } from "../lib/atmosphere";
import { clearness, glitterShaders, glitters } from "./water";

describe("the glitter on open water", () => {
  it("is whole under a low sun and the moon, and hardly there under a grey day", () => {
    const at = (time: "sunrise" | "daytime" | "sunset" | "evening" | "night") => {
      const p = presetFor({ time, weather: "fog" }, null);
      return clearness(p.keyIntensity, p.hemiIntensity);
    };
    for (const time of ["sunrise", "sunset", "evening", "night"] as const) expect(at(time)).toBeGreaterThan(0.95);
    expect(at("daytime")).toBeLessThan(0.2);
  });

  const { vertexShader, fragmentShader } = ShaderLib.standard!;

  it("is put after the lights, in place of three's own highlight", () => {
    for (const anchor of ["#include <common>", "#include <project_vertex>"]) expect(vertexShader.split(anchor)).toHaveLength(2);
    for (const anchor of ["#include <common>", "#include <clipping_planes_fragment>", "#include <lights_fragment_end>"]) expect(fragmentShader.split(anchor)).toHaveLength(2);
    const taught = glitterShaders(vertexShader, fragmentShader);
    expect(taught.vertexShader).toContain("vGlitter = ( modelMatrix");
    expect(taught.fragmentShader.indexOf("reflectedLight.directSpecular = vec3( 0.0 );")).toBeGreaterThan(taught.fragmentShader.indexOf("#include <lights_fragment_end>"));
  });

  it("uses only what three's chunks give it there", () => {
    expect(ShaderChunk.common).toContain("vec3 inverseTransformDirection(");
    expect(ShaderChunk.lights_pars_begin).toContain("uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];");
    expect(ShaderChunk.lights_fragment_begin).toContain("vec3 geometryNormal = normal;");
  });

  it("keeps what the material was taught before, and shares no program with one that lacks it", () => {
    const m = new MeshStandardMaterial();
    const seen: string[] = [];
    m.onBeforeCompile = () => void seen.push("before");
    m.customProgramCacheKey = () => "land-water";
    glitters(m);
    const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(shader, undefined as never);
    expect(seen).toEqual(["before"]);
    expect(shader.uniforms.uGlitterTime).toBeDefined();
    expect(shader.fragmentShader).toContain("gSlope");
    expect(m.customProgramCacheKey()).toBe("land-water|glitter");
    expect(shader.fragmentShader).not.toContain("uGlitterSky");
  });

  it("gives back the sky where it is asked to, by what the path is drawn with", () => {
    expect(fragmentShader.split("#include <emissivemap_fragment>")).toHaveLength(2);
    const taught = glitterShaders(vertexShader, fragmentShader, 1).fragmentShader;
    expect(taught.indexOf("vec2 gHere;")).toBeLessThan(taught.indexOf("float gGlance("));
    // The ripples cost the most, so they are worked out once, before anything drawn with them.
    expect(taught.split("gSlope( vGlitter.xz )")).toHaveLength(2);
    expect(taught.indexOf("gHere = gSlope(")).toBeLessThan(taught.indexOf("#include <map_fragment>"));
    expect(taught.indexOf("totalEmissiveRadiance += 1.0000 * uGlitterSky")).toBeGreaterThan(taught.indexOf("#include <normal_fragment_maps>"));
    expect(glitters(new MeshStandardMaterial(), 1).customProgramCacheKey()).not.toBe(glitters(new MeshStandardMaterial()).customProgramCacheKey());
  });
});
