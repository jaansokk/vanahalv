// Elli setting down the basket that hangs from her arm (./contract.ts `BasketDef`), and taking it up
// again: which state that leaves it in, how she goes to do it in a staged moment (`BeatDef.basket`), and
// how it goes between her arm and where it stands. She stretches that arm out to it, and its hoop slides
// down to her hand, or back up to her elbow. ./work.ts has her body for it, and ../../world/hangOnArm.ts
// draws the basket. Pure, so it can be tested. See ./README.md, A basket on her arm.

import { paced, type Flat, type Vec3 } from "../traversal/body";
import type { Post } from "./bodies";
import type { LevelModule, LevelState, ObjectState, Spot, WorldState } from "./contract";
import { MOVE, STEP_SPEED, type Gesture, type Handover } from "./gesture";
import type { Staging } from "./moments";
import { HANGS, basketNow, hoopOf } from "./onArm";
import { locationAt } from "./place";
import { wayTo } from "./sitting";

/** Trial values, in metres and seconds, and `turned` in radians. */
export const SETS = Object.freeze({
  /** How far from where she stands for it the basket may stand: her arm's length, as she leans to it. */
  far: 0.5,
  /** How near she steps up to it for a press: the grown Elli's, `sized`. */
  arm: 0.63,
  /** How long a beat lasts at most until she has done it, beyond its `seconds`, and how long of that she walks before she does it from where she is. */
  waits: 6,
  walk: 4.5,
  /** How nearly she faces it before she stretches out her arm. */
  turned: 0.3,
});

/** The basket `was`, once she has set it `down` there, or taken it up. As it was where the level doesn't say how it then is. */
export function basketAfter(module: LevelModule, was: ObjectState, down?: Spot & { yaw?: number }): ObjectState {
  const { hung = [], stands = {} } = module.basket ?? {};
  if (!down) {
    const state = hung.find((s) => stands[s] === was.state);
    return state === undefined ? was : { ...was, state };
  }
  const state = stands[was.state];
  if (state === undefined) return was;
  const { yaw = 0, x, y, z } = down;
  const location = locationAt(module.locations, down) ?? (typeof was.place === "object" ? was.place.location : module.locations[0]!.id);
  return { state, yaw, place: { location, x, z, ...(y === undefined ? {} : { y }) } };
}

/** The middle of the handle of the basket that stands at `at`, where her hand takes it. */
const handleOf = (at: Vec3, height: number): Vec3 => ({ x: at.x, y: at.y + height - HANGS.hoop / 2, z: at.z });

/** What changes between her arm and where it stands from one world to the next, and where its handle is then, or null where nothing does. */
export function basketHanded(module: LevelModule, before: WorldState, after: WorldState): { hands: Handover; at: Vec3 } | null {
  const [had, has] = [basketNow(module, before), basketNow(module, after)];
  if (!module.basket || (had === null) === (has === null)) return null;
  const o = (had ? after : before).objects[module.basket.object];
  if (!o || typeof o.place !== "object") return null;
  const thing = { x: o.place.x, y: o.place.y ?? 0, z: o.place.z };
  const { object, state } = (had ?? has)!;
  return { hands: { way: had ? "put" : "take", thing, yaw: (o.yaw * Math.PI) / 180, basket: true }, at: handleOf(thing, hoopOf(object, state).height) };
}

/** Elli on her way to set her basket down, or take it up, in a beat: the corners still before her, how long she has walked, and whether her hand has done it. */
export interface Setting {
  stand: Flat;
  way: readonly Flat[];
  walked: number;
  hands: Handover;
  at: Vec3;
  done: boolean;
}

/** What the beat a moment is in has her do with her basket, as it begins with her feet at `feet`, or null. `shown` is the world as the moment shows it. */
export function setsIn(module: LevelModule, state: LevelState, shown: WorldState, { moment, beat }: Staging, feet: Vec3, others: readonly Post[]): Setting | null {
  const asks = module.moments?.find((m) => m.id === moment)?.beats[beat]?.basket;
  const was = asks && module.basket && shown.objects[module.basket.object];
  if (!asks || !was) return null;
  const handed = basketHanded(module, shown, { ...shown, objects: { ...shown.objects, [module.basket!.object]: basketAfter(module, was, asks.down) } });
  return handed && { stand: asks.stand, way: wayTo(module, state, feet, asks.stand, others), walked: 0, ...handed, done: false };
}

/**
 * One frame of it, her feet at `feet` and facing `yaw`, in radians: she walks to where she stands for it, turns
 * to it, and `reaches` out once she faces it. From then on her gesture goes on by itself.
 */
export function stepSetting(now: Setting, feet: Vec3, yaw: number, dt: number): { next: Setting; velocity: Flat; face: Flat | null; reaches: boolean } {
  const still = { x: 0, z: 0 };
  const way = now.way.length > 0 && Math.hypot(now.way[0]!.x - feet.x, now.way[0]!.z - feet.z) < 0.15 ? now.way.slice(1) : now.way;
  const to = way[0] ?? now.stand;
  const [dx, dz] = [to.x - feet.x, to.z - feet.z];
  const d = Math.hypot(dx, dz);
  const next = { ...now, way, walked: now.walked + dt };
  if ((way.length > 0 || d >= 0.03) && next.walked < SETS.walk) {
    const speed = Math.min(paced(STEP_SPEED), d / Math.max(dt, 1e-3));
    return { next, velocity: { x: (dx / d) * speed, z: (dz / d) * speed }, face: null, reaches: false };
  }
  const face = { x: now.at.x - feet.x, z: now.at.z - feet.z };
  const off = Math.atan2(face.x, face.z) - yaw;
  const turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < SETS.turned || next.walked >= SETS.walk + 1;
  return { next, velocity: still, face, reaches: turned };
}

const ease = (u: number) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};

/**
 * How far she is with it, each from 0 to 1: her left `hand` on its handle, how high `over` where it stands
 * that still has it, how far she has drawn it `back` to her from there, how far she has let go, `open`, how
 * far its hoop has `slid` from her elbow down to her hand, and how far it `rests` where it stands.
 */
export interface Handing {
  hand: number;
  over: number;
  back: number;
  open: number;
  slid: number;
  rests: number;
}

/** `u` of the way from hanging on her arm to where it stands: up before her, clear of any table's edge, then out over the place, and down on it. It slides along her arm from `slides` on, while that is up. */
const between = (u: number, slides: number): Handing => ({ hand: ease(u / 0.4), over: 1 - ease((u - 0.7) / 0.3), back: 1 - ease((u - 0.42) / 0.38), open: 0, slid: ease((u - slides) / 0.42), rests: ease((u - 0.75) / 0.25) });

/** How far she is with it in `g`, or null where that is something else. The basket is on its way before her hand has set it down, or after it has taken it. */
export function handing(g: Gesture | null): Handing | null {
  if (g?.kind !== "reach" || !g.hands?.basket) return null;
  const { s, contact } = g.hands.way === "put" ? MOVE.sets : MOVE.takes;
  const [before, after] = [g.t / contact, (g.t - contact) / (s - contact)];
  if (g.hands.way === "put") return before < 1 ? between(before, 0.2) : { hand: 1 - ease((after - 0.1) / 0.9), over: 0, back: ease(after / 0.7), open: ease(after / 0.3), slid: 1, rests: 1 };
  return before < 1 ? { hand: ease(before / 0.8), over: 0, back: 0, open: 1 - ease((before - 0.6) / 0.4), slid: 1, rests: 1 } : between(1 - after, 0.4);
}
