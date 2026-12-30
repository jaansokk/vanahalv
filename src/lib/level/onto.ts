// Elli getting up onto something low in a staged moment (./contract.ts `BeatDef.elli` `onto`), as from the
// water onto what floats beside her: one short hop to the nearest place on it, with nothing in between to
// stop her, where walking she would only push against its side. Pure, so it can be tested. See ./README.md,
// Staged moments.

import { body, type Vec3 } from "../traversal/body";
import type { Area } from "./contract";

/** Trial values, in metres and seconds. */
export const ONTO = Object.freeze({
  /** How long the hop takes, and how far it goes up over the higher of its ends. */
  s: 0.55,
  up: 0.12,
  /** How far in from the edge she comes down, beyond half her width, and how nearly she stands on it already. */
  in: 0.05,
  level: 0.05,
});

/** What she gets onto: its top, from edge to edge, and how high that is. */
export interface Onto {
  area: Area;
  y: number;
}

/** Elli on her way onto it. */
export interface Hop {
  from: Vec3;
  to: Vec3;
  t: number;
}

/** Her hop onto it from `feet`, or null where she stands well on it already. */
export function hopOnto({ area, y }: Onto, feet: Vec3): Hop | null {
  const inside = ([from, to]: readonly [number, number], v: number) => {
    const edge = Math.min((to - from) / 2, body.radius + ONTO.in);
    return Math.min(to - edge, Math.max(from + edge, v));
  };
  const on = (v: number, [from, to]: readonly [number, number]) => v >= from && v <= to;
  if (Math.abs(feet.y - y) < ONTO.level && on(feet.x, area.x) && on(feet.z, area.z)) return null;
  return { from: { ...feet }, to: { x: inside(area.x, feet.x), y, z: inside(area.z, feet.z) }, t: 0 };
}

/** One frame of it: where she is now, the way she goes, and what is left of it, null once she is there. */
export function stepHop(hop: Hop, dt: number): { next: Hop | null; place: Vec3; face: { x: number; z: number } | null } {
  const t = Math.min(ONTO.s, hop.t + dt);
  const u = t / ONTO.s;
  const { from, to } = hop;
  // Up fast and over, and down onto it.
  const top = Math.max(from.y, to.y) + ONTO.up;
  const y = u < 0.5 ? from.y + (top - from.y) * (1 - (1 - 2 * u) ** 2) : to.y + (top - to.y) * (1 - (2 * u - 1) ** 2);
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  return { next: t < ONTO.s ? { ...hop, t } : null, place: { x: from.x + dx * u, y, z: from.z + dz * u }, face: Math.hypot(dx, dz) > 0.05 ? { x: dx, z: dz } : null };
}
