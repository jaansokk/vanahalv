// Small invented levels for the traversal tests, and a toy physics to drive the rules with.

import { defineLevel, type LevelModule, type Restriction, type ShapeDef, type View } from "../level/contract";
import { body, type Flat, type Vec3 } from "./body";
import { NO_INTENT, combine, keysIntent, type Intent, type Pace } from "./intent";
import { START, stepTraverse, surfaceRise, type Drive, type Traverse } from "./step";
import { groundBelow, roomFor, slopeAt, type Terrain } from "./terrain";

/** A level holding only `shapes`, enough for its terrain. */
export function levelWith(shapes: ShapeDef[], view: View = "iso"): LevelModule {
  return defineLevel({
    format: 1,
    id: "terrain-test",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Terrain" } },
    locations: [{ id: "here", name: "t", kind: "exterior", view, area: { x: [-20, 20], z: [-20, 20] } }],
    shapes,
    checkpoints: [{ id: "start", location: "here", at: { x: 0, z: 0 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
  });
}


/** A frame at 60 frames a second. */
export const DT = 1 / 60;

/** Elli on terrain, as the toy physics moves her, and every drive the rules asked for. */
export interface Sim {
  t: Terrain;
  view: View;
  feet: Vec3;
  v: Vec3;
  s: Traverse;
  facing: Flat;
  pace: Pace | null;
  safe: (feet: Vec3) => boolean;
  drives: Drive[];
  /**
   * How many frames a second the device draws, 60 unless it says otherwise. The physics keeps to its
   * own 60 steps, and the rules are told of at most a twentieth of a second a frame, as in the game.
   */
  fps?: number;
  /** What the thing she carries rules out. */
  prevents?: ReadonlySet<Restriction>;
  /** Whether her hands are full: she wades but doesn't swim. */
  laden?: boolean;
  /** Whether a basket hangs from her arm: she neither swims nor catches. */
  basket?: boolean;
  /** Whether something other than the player says what she does. */
  busy?: boolean;
  /** Whether something is to happen as she lands at `feet`. */
  lands?: (feet: Vec3) => boolean;
  /** Whether another character is in the way of her body, going from one place to the next. */
  blocked?: (from: Vec3, to: Vec3) => boolean;
  /** Whether she may leave her lane here, as where the camera turns. */
  across?: boolean;
}

/** Elli standing at `feet` on `t`, in `view`. */
export function simOn(t: Terrain, feet: Vec3, view: View = "iso", facing: Flat = { x: 1, z: 0 }): Sim {
  return { t, view, feet: { ...feet }, v: { x: 0, y: 0, z: 0 }, s: START, facing, pace: null, safe: () => true, drives: [] };
}

const groundAt = (w: Sim) => groundBelow(w.t, w.feet.x, w.feet.z, w.feet.y + 0.3);

/** Whether her body fits at `feet`, clear of every block but the slopes. */
const fits = (w: Sim, feet: Vec3) =>
  roomFor(w.t, { x: feet.x - body.radius, y: feet.y + 0.05, z: feet.z - body.radius }, { x: feet.x + body.radius, y: feet.y + body.height, z: feet.z + body.radius }, new Set(w.t.slopes.map((s) => s.id)));

/** One step of the physics: gravity, blocks that stop her sideways, and ground under her feet. */
function moveOn(w: Sim, gravity: number): void {
  w.v.y -= 9.81 * gravity * DT;
  const was = w.feet;
  const next = { x: was.x + w.v.x * DT, y: was.y + w.v.y * DT, z: was.z + w.v.z * DT };
  // A block stops her along whichever axes it is in the way of: the first move that fits.
  const tries = [
    next,
    { ...next, z: was.z },
    { ...next, x: was.x },
    { ...next, y: was.y },
    { ...was, y: next.y },
    { ...was, x: next.x },
    { ...was, z: next.z },
  ];
  w.feet = !fits(w, was) ? next : (tries.find((f) => fits(w, f)) ?? was);
  if (w.feet.y === was.y && next.y !== was.y) w.v.y = 0;
  if (w.feet.x === was.x) w.v.x = 0;
  if (w.feet.z === was.z) w.v.z = 0;
  const under = groundAt(w);
  if (w.feet.y < under) {
    w.feet.y = under;
    // Held up by a slope she goes on down it: she isn't stopped level, as on flat ground.
    const slope = slopeAt(w.t, w.feet, 0.01);
    w.v.y = Math.max(slope ? surfaceRise(slope, w.v) : 0, w.v.y);
  }
}

/**
 * Plays `frames` frames of `intent` with a toy stand-in for the physics: gravity, ground her feet
 * can't sink through, and blocks that stop her sideways. Slopes only hold her up.
 */
export function play(w: Sim, intent: Intent | ((i: number) => Intent), frames: number): Sim {
  const frame = 1 / (w.fps ?? 60);
  const steps = Math.max(1, Math.round(frame / DT));
  for (let i = 0; i < frames; i++) {
    const g = groundAt(w);
    const grounded = w.feet.y - g <= 0.03 && w.v.y <= 0.5;
    const it = typeof intent === "function" ? intent(i) : intent;
    const { state, drive } = stepTraverse(w.t, w.s, it, { feet: w.feet, velocity: w.v, grounded, view: w.view, across: w.across, pace: w.pace, facing: w.facing, prevents: w.prevents, laden: w.laden, basket: w.basket, busy: w.busy, lands: w.lands?.(w.feet), blocked: w.blocked }, w.safe, Math.min(frame, 1 / 20));
    w.s = state;
    w.drives.push(drive);
    if (drive.place) {
      w.feet = { ...drive.place };
      w.v = { x: drive.velocity.x, y: drive.velocity.y ?? 0, z: drive.velocity.z };
    } else {
      w.v = { x: drive.velocity.x, y: drive.velocity.y ?? w.v.y, z: w.view === "side" && !w.across ? 0 : drive.velocity.z };
      for (let step = 0; step < steps; step++) moveOn(w, drive.gravity);
    }
    const f = drive.face ?? (Math.hypot(w.v.x, w.v.z) > 0.01 ? { x: w.v.x / Math.hypot(w.v.x, w.v.z), z: w.v.z / Math.hypot(w.v.x, w.v.z) } : w.facing);
    w.facing = f;
  }
  return w;
}

export const keys = (...codes: string[]) => keysIntent(new Set(codes));
export const stick = (x: number, y: number, jump = false): Intent => combine(keys(), { x, y }, jump);
export const seconds = (s: number) => Math.round(s / DT);
export const last = (w: Sim) => w.drives.at(-1)!;

/** Plays `intent` until she hangs, at most `max` seconds, then lets her settle. */
export function untilHang(w: Sim, intent: Intent, max = 1.5): Sim {
  for (let i = 0; i < seconds(max) && w.s.mode.kind !== "hang"; i++) play(w, intent, 1);
  return play(w, NO_INTENT, seconds(0.3));
}

