import { Color, Vector3, Vector4 } from "three";
import { ROOM_LIGHT, type Shining } from "../lib/level/roomLight";

// What the rooms' light is now, for every lit material (./gpu/lit.ts) to light by. See RoomLight.tsx.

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
