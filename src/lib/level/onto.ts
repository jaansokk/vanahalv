// Elli getting up onto something low in a staged moment (./contract.ts `BeatDef.elli` `onto`), as from the
// water onto what floats beside her, or for a press on what she can't reach from the ground (`InteractionDef.onto`): one short hop to the nearest place on it, with nothing in between to
// stop her, where walking she would only push against its side. Pure, so it can be tested. See ./README.md,
// Staged moments.

import { body, type Flat, type Vec3 } from "../traversal/body";
import type { Area } from "./contract";
import { wayRound, type Ground } from "./ground";

/** Trial values, in metres and seconds. */
export const ONTO = Object.freeze({
  /** How long the hop takes, and how far it goes up over the higher of its ends. */
  s: 0.55,
  up: 0.12,
  /** How long she takes to come up from her landing before she sets to what she got up there for. */
  lands: 0.3,
  /** How far in from the edge she comes down, beyond half her width, and how nearly she stands on it already. */
  in: 0.05,
  level: 0.05,
  /** From how far off its top's edge she hops for a press: from further she walks up to it first. */
  beside: 0.65,
  /** How near where she is to stand for a press counts as there. */
  stands: 0.12,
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

/** Her hop onto it for what she is to do there at `at`: to where on it she has that `arm` ahead of her, or as near as there is room. Null where she stands on it already. */
export function upTo(onto: Onto, feet: Vec3, at: { x: number; z: number }, arm: number): Hop | null {
  const far = Math.hypot(feet.x - at.x, feet.z - at.z) || 1;
  const spot = { x: at.x + ((feet.x - at.x) * arm) / far, y: feet.y, z: at.z + ((feet.z - at.z) * arm) / far };
  const hop = hopOnto(onto, feet) && hopOnto(onto, { ...spot, y: onto.y + 1 });
  return hop && { ...hop, from: { ...feet } };
}

/** The corners she walks round on `ground` from `feet` to where she hops up onto it, none where she is near enough already. Null with no way there, or none that keeps to where `passable` allows. */
export function wayUpTo({ area }: Onto, ground: Ground, feet: Vec3, passable: (p: Vec3) => boolean): readonly Flat[] | null {
  const middle = { x: (area.x[0] + area.x[1]) / 2, z: (area.z[0] + area.z[1]) / 2 };
  const near = Math.min(area.x[1] - area.x[0], area.z[1] - area.z[0]) / 2 + ONTO.beside;
  return Math.hypot(feet.x - middle.x, feet.z - middle.z) <= near + 0.1 ? [] : wayRound(ground, feet, middle, passable, near);
}

/** The corners she walks round on `ground` from `feet` to `to`, where she is to stand for a press, none where she stands there. Null with no way there. */
export function wayToStand(to: Flat, ground: Ground, feet: Vec3, passable: (p: Vec3) => boolean): readonly Flat[] | null {
  if (Math.hypot(feet.x - to.x, feet.z - to.z) <= ONTO.stands) return [];
  // The last of it on her own, as she fits nearer to a wall than a way is looked for.
  const way = wayRound(ground, feet, to, passable, 0.4);
  return way && [...way, { x: to.x, z: to.z }];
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
