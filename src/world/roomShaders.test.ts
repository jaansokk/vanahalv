// The rooms' light goes into three's own shaders: each place it is put must be there, once, in every lit material's.

import { ShaderChunk, ShaderLib } from "three";
import { describe, expect, it } from "vitest";
import type { Shining } from "../lib/level/roomLight";
import { PLACES, ROOMS, SOURCES, roomShaders, shine, uniforms } from "./roomShaders";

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
    // A room's existing light joins the sky's light after the maps, and three turns it into what is seen after that.
    expect(ShaderChunk.lights_fragment_end).toContain("RE_IndirectDiffuse( irradiance,");
  });

  it("keeps a place for every room's sources, and looks only at those of the room it lights", () => {
    const at = (id: string, room: number, x: number): Shining => ({ id, at: [x, 1, 0], colour: "#ffffff", strength: 2, reach: 5, room });
    shine([at("yard", -1, 9), at("a", 0, 1), at("b", 2, 2), at("c", 0, 3)]);
    const { uRoomSourceAt, uRoomSourceColour } = uniforms;
    const placed = () => uRoomSourceColour.value.flatMap((c, i) => (c.w > 0 ? [[Math.floor(i / SOURCES), uRoomSourceAt.value[i]!.x, c.x, c.w]] : []));
    expect(placed()).toEqual([[0, 1, 2, 5], [0, 3, 2, 5], [2, 2, 2, 5], [ROOMS, 9, 2, 5]]);
    // One that goes out leaves nothing behind.
    shine([at("c", 0, 3)]);
    expect(placed()).toEqual([[0, 3, 2, 5]]);
    shine([]);
    expect(placed()).toEqual([]);
    const { fragmentShader } = roomShaders(ShaderLib.standard!.vertexShader, ShaderLib.standard!.fragmentShader);
    expect(uRoomSourceAt.value).toHaveLength(PLACES);
    expect(fragmentShader).toContain(`uniform vec4 uRoomSourceColour[ ${PLACES} ];`);
    expect(fragmentShader).toContain(`int roomFirst = ( roomHere < 0.0 ? ${ROOMS} : int( roomHere ) ) * ${SOURCES};`);
    expect(fragmentShader).toContain(`for ( int i = 0; i < ${SOURCES}; i ++ )`);
  });

  it("keeps each source to what a pale thing can bear, before its turn from the light", () => {
    const { vertexShader, fragmentShader } = ShaderLib.standard!;
    const taught = roomShaders(vertexShader, fragmentShader).fragmentShader;
    expect(ShaderChunk.common).toContain("vec3 softLight( const in vec3 light, const in float knee, const in float most )");
    expect(taught.indexOf("vec3 facing = softLight(")).toBeGreaterThan(taught.indexOf("#include <common>"));
    expect(taught).toContain("reflectedLight.directDiffuse += facing * saturate( dot( roomNormal,");
  });

  it("adds a room's existing light to the sky's, in that room only", () => {
    const { vertexShader, fragmentShader } = ShaderLib.standard!;
    const taught = roomShaders(vertexShader, fragmentShader).fragmentShader;
    expect(taught).toContain("uniform vec3 uRoomExisting[ 8 ];");
    const floor = taught.indexOf("irradiance *= uRoomFloor;");
    expect(floor).toBeGreaterThan(taught.indexOf("if ( roomHere >= 0.0 )"));
    expect(taught.indexOf("irradiance += uRoomExisting[ int( roomHere ) ];")).toBeGreaterThan(floor);
  });
});
