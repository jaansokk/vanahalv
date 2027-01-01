import { Color, Vector3, Vector4 } from "three";
import { ROOM_LIGHT, type Shining } from "../lib/level/roomLight";
import { LAMPLIGHT } from "./highlights";

// The rooms' light in three's shaders, and the uniforms every material taught it shares. See RoomLight.tsx.

export const ROOMS = ROOM_LIGHT.rooms;
/** The sources a room has places for, and the places in all: each room's in turn, then those outside every room. */
export const SOURCES = ROOM_LIGHT.most;
export const PLACES = (ROOMS + 1) * SOURCES;

/** Shared by every material taught, so one change each frame reaches them all. */
export const uniforms = {
  uRoomMin: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  uRoomMax: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  uRoomCount: { value: 0 },
  uRoomFloor: { value: ROOM_LIGHT.floor },
  /** Each room's existing light, as the sky's light is measured: none unless the player has no way to light it. */
  uRoomExisting: { value: Array.from({ length: ROOMS }, () => new Vector3()) },
  uRoomSourceAt: { value: Array.from({ length: PLACES }, () => new Vector3()) },
  /** Each source's colour by its strength, and its reach: 0 where no source shines. */
  uRoomSourceColour: { value: Array.from({ length: PLACES }, () => new Vector4()) },
};

const colour = new Color();

/**
 * Puts the sources shining now each in a place of its own room's, so that every room keeps its light
 * at once, and what is drawn looks only at the few in its room however many the level has.
 */
export function shine(shining: readonly Shining[]): void {
  const { uRoomSourceAt: at, uRoomSourceColour: colours } = uniforms;
  for (const c of colours.value) c.set(0, 0, 0, 0);
  for (const s of shining) {
    const first = (s.room < 0 ? ROOMS : s.room) * SOURCES;
    const place = colours.value.findIndex((c, i) => i >= first && i < first + SOURCES && c.w === 0);
    if (place < 0) continue;
    colour.set(s.colour).multiplyScalar(s.strength);
    at.value[place]!.set(...s.at);
    colours.value[place]!.set(colour.r, colour.g, colour.b, s.reach);
  }
}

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
uniform vec3 uRoomSourceAt[ ${PLACES} ];
uniform vec4 uRoomSourceColour[ ${PLACES} ];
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
  // Only this room's own sources, or those outside every room.
  int roomFirst = ( roomHere < 0.0 ? ${ROOMS} : int( roomHere ) ) * ${SOURCES};
  for ( int i = 0; i < ${SOURCES}; i ++ ) {
    vec4 c = uRoomSourceColour[ roomFirst + i ];
    if ( c.w <= 0.0 ) continue;
    vec3 toLight = uRoomSourceAt[ roomFirst + i ] - vRoomWorld;
    float d = length( toLight );
    // Kept to what a pale thing can bear close by, before its turn from the light, so that its folds still show.
    vec3 facing = softLight( c.rgb * getDistanceAttenuation( d, c.w, 2.0 ) * BRDF_Lambert( material.diffuseColor ), ${LAMPLIGHT.knee.toFixed(2)}, ${LAMPLIGHT.most.toFixed(2)} );
    reflectedLight.directDiffuse += facing * saturate( dot( roomNormal, toLight / max( d, 1e-4 ) ) );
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
