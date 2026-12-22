// The rooms' light goes into three's own shaders: each place it is put must be there, once, in every lit material's.

import { ShaderChunk, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import { roomShaders } from "./roomShaders";

describe("the rooms' light in three's shaders", () => {
  it.each(["standard", "physical", "lambert", "phong", "toon"] as const)("is taught to a %s material", (kind) => {
    const { vertexShader, fragmentShader } = ShaderLib[kind]!;
    for (const anchor of ["#include <common>", "#include <project_vertex>"]) expect(vertexShader.split(anchor)).toHaveLength(2);
    for (const anchor of ["#include <common>", "#include <lights_fragment_maps>"]) expect(fragmentShader.split(anchor)).toHaveLength(2);
    const taught = roomShaders(vertexShader, fragmentShader);
    expect(taught.vertexShader).toContain("vRoomWorld = ( modelMatrix * roomWorld ).xyz;");
    expect(taught.fragmentShader.indexOf("float roomIndexAt")).toBeGreaterThan(taught.fragmentShader.indexOf("#include <common>"));
    expect(taught.fragmentShader.indexOf("roomIndexAt( vRoomWorld )")).toBeGreaterThan(taught.fragmentShader.indexOf("#include <lights_fragment_maps>"));
  });

  it("uses only what three's chunks give it there", () => {
    expect(ShaderChunk.common).toContain("vec3 BRDF_Lambert(");
    expect(ShaderChunk.common).toContain("vec3 inverseTransformDirection(");
    expect(ShaderChunk.lights_pars_begin).toContain("float getDistanceAttenuation(");
    expect(ShaderChunk.lights_fragment_begin).toContain("vec3 geometryNormal = normal;");
    expect(ShaderChunk.lights_fragment_begin).toContain("vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );");
  });
});
