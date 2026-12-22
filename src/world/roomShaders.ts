import { Vector3, Vector4 } from "three";
import { ROOM_LIGHT } from "../lib/level/roomLight";

// The rooms' light in three's shaders, and the uniforms every material taught it shares. See RoomLight.tsx.

export const ROOMS = ROOM_LIGHT.rooms;
export const SOURCES = ROOM_LIGHT.most;

/** Shared by every material taught, so one change each frame reaches them all. */
export const uniforms = {
  uRoomMin: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  uRoomMax: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  uRoomCount: { value: 0 },
  uRoomFloor: { value: ROOM_LIGHT.floor },
  /** Each room's existing light, as the sky's light is measured: none unless the player has no way to light it. */
  uRoomExisting: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  uRoomSourceAt: { value: Array.from({ length: SOURCES }, () => new Vector4(0, 0, 0, -1)) },
  uRoomSourceColour: { value: Array.from({ length: SOURCES }, () => new Vector4()) },
};

const VERTEX_COMMON = /* glsl */ `
varying vec3 vRoomWorld;`;

// After project_vertex, as worldpos_vertex does it, which three only compiles for some materials.
const VERTEX_WORLD = /* glsl */ `
{
  vec4 roomWorld = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    roomWorld = batchingMatrix * roomWorld;
  #endif
  #ifdef USE_INSTANCING
    roomWorld = instanceMatrix * roomWorld;
  #endif
  vRoomWorld = ( modelMatrix * roomWorld ).xyz;
}`;

const FRAGMENT_COMMON = /* glsl */ `
varying vec3 vRoomWorld;
uniform vec3 uRoomMin[ ${ROOMS} ];
uniform vec3 uRoomMax[ ${ROOMS} ];
uniform int uRoomCount;
uniform float uRoomFloor;
uniform vec3 uRoomExisting[ ${ROOMS} ];
uniform vec4 uRoomSourceAt[ ${SOURCES} ];
uniform vec4 uRoomSourceColour[ ${SOURCES} ];
// As roomAt in roomLight.ts.
float roomIndexAt( vec3 p ) {
  for ( int i = 0; i < ${ROOMS}; i ++ ) {
    if ( i >= uRoomCount ) break;
    if ( all( greaterThanEqual( p, uRoomMin[ i ] ) ) && all( lessThan( p, uRoomMax[ i ] ) ) ) return float( i );
  }
  return -1.0;
}`;

// After lights_fragment_maps: the sun's and the sky's light are summed by then, and no other light
// has been added in a level's scene. A room's existing light joins the sky's, as light from no one
// place, before three turns it into what is seen.
const FRAGMENT_LIGHT = /* glsl */ `
{
  float roomHere = roomIndexAt( vRoomWorld );
  if ( roomHere >= 0.0 ) {
    reflectedLight.directDiffuse *= uRoomFloor;
    reflectedLight.directSpecular *= uRoomFloor;
    #if defined( RE_IndirectDiffuse )
      irradiance *= uRoomFloor;
      irradiance += uRoomExisting[ int( roomHere ) ];
    #endif
    #if defined( RE_IndirectSpecular )
      radiance *= uRoomFloor;
    #endif
  }
  vec3 roomNormal = inverseTransformDirection( geometryNormal, viewMatrix );
  for ( int i = 0; i < ${SOURCES}; i ++ ) {
    vec4 c = uRoomSourceColour[ i ];
    vec4 at = uRoomSourceAt[ i ];
    if ( c.w <= 0.0 || abs( at.w - roomHere ) > 0.5 ) continue;
    vec3 toLight = at.xyz - vRoomWorld;
    float d = length( toLight );
    float lit = getDistanceAttenuation( d, c.w, 2.0 ) * saturate( dot( roomNormal, toLight / max( d, 1e-4 ) ) );
    reflectedLight.directDiffuse += c.rgb * lit * BRDF_Lambert( material.diffuseColor );
  }
}`;

/** A lit material's shaders, taught the rooms' light: three's own chunks, each followed by the rooms' part. */
export function roomShaders(vertexShader: string, fragmentShader: string): { vertexShader: string; fragmentShader: string } {
  return {
    vertexShader: vertexShader
      .replace("#include <common>", `#include <common>${VERTEX_COMMON}`)
      .replace("#include <project_vertex>", `#include <project_vertex>${VERTEX_WORLD}`),
    fragmentShader: fragmentShader
      .replace("#include <common>", `#include <common>${FRAGMENT_COMMON}`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>${FRAGMENT_LIGHT}`),
  };
}
