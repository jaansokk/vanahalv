// Moving along what Elli hangs from, played over small invented terrain with the toy physics of
// ./testing.ts, as Elli herself: which way a push means, ends, corners, what is in her way, her hands
// full, where she can't pull up, and how her hands take turns.
import { describe, expect, it } from "vitest";
import { BODY, elliParts, heldUp, type Part } from "../level/bodies";
import type { ShapeDef, View } from "../level/contract";
import { body, paced, sized, type Vec3 } from "./body";
import { END_MARGIN, HANG_GAP } from "./catch";
import { NO_INTENT, type Intent } from "./intent";
import { HANDOVER, SHUFFLE, SWAY, askOf, handsAlong, pointAlong, swayAlong } from "./shuffle";
import { HANG_SETTLE, SURE, TURNED, whileHeld, type Hanging } from "./step";
import { terrainOf } from "./terrain";
import { DT, keys, last, levelWith, play, seconds, simOn, stick, untilHang, type Sim } from "./testing";

const FLOOR: ShapeDef = { id: "floor", at: [0, -0.25, 0], size: [40, 0.5, 40] };
/** A block 4 m by 3 m, its top 2.4 m up: x -2 to 2, z -3 to 0. */
const BLOCK: ShapeDef = { id: "block", at: [0, 1.2, -1.5], size: [4, 2.4, 3], grip: "ledge" };
/** A bough along x, 4 m long, its axis 2.3 m up, over z = 0. */
const BOUGH: ShapeDef = { id: "bough", at: [0, 2.3, 0], size: [4, 0.2, 0.3], grip: "branch" };

const END = sized(END_MARGIN);
const OUT = body.radius + HANG_GAP;
const FACE_NORTH = { x: 0, z: -1 };
const mode = (w: Sim) => w.s.mode as Hanging;

/** Elli hanging where a jump straight up at `x`, `z` brings her, facing north. */
function hung(shapes: ShapeDef[], at: { x: number; z: number }, view: View = "iso", facing = FACE_NORTH): Sim {
  const w = play(simOn(terrainOf(levelWith([FLOOR, ...shapes], view)), { ...at, y: 0 }, view, facing), keys("Space"), 1);
  untilHang(w, NO_INTENT);
  if (w.s.mode.kind !== "hang") throw new Error("She doesn't hang.");
  return w;
}

/** The stick pushed fully along the ground direction `x`, `z` as the isometric view draws it. */
const drawn = (x: number, z: number, push = 1): Intent => stick(push * (0.774 * x - 0.633 * z), push * (-0.633 * x - 0.774 * z));

describe("moving along a hold", () => {
  it("goes both ways along a ledge in the isometric view, at 0.4 m a second, and stays when let go", () => {
    for (const [right, left] of [
      [keys("KeyD"), keys("KeyA")],
      [stick(1, 0), stick(-1, 0)],
      [drawn(1, 0), drawn(-1, 0)],
    ] as const) {
      const w = hung([BLOCK], { x: 0, z: 0.3 });
      play(w, right, seconds(1));
      expect(w.feet.x).toBeCloseTo(paced(SHUFFLE), 1);
      expect(w.feet.z).toBeCloseTo(OUT, 5);
      expect(last(w)).toMatchObject({ pose: "hang", gravity: 0, solid: false, canMove: true, canClimb: true });
      const at = w.feet.x;
      play(w, NO_INTENT, seconds(1));
      expect(w.feet.x).toBe(at);
      play(w, left, seconds(1));
      expect(w.feet.x).toBeCloseTo(0, 1);
      expect(w.s.mode.kind).toBe("hang");
    }
    expect(paced(SHUFFLE)).toBeCloseTo(0.4, 2);
  });

  it("creeps with a slight push of the stick, and goes no faster with Shift", () => {
    const slow = play(hung([BLOCK], { x: 0, z: 0.3 }), stick(0.2, 0), seconds(1));
    const fast = play(hung([BLOCK], { x: 0, z: 0.3 }), keys("KeyD", "ShiftLeft"), seconds(1));
    expect(slow.feet.x).toBeGreaterThan(0.1);
    expect(slow.feet.x).toBeLessThan(0.25);
    expect(fast.feet.x).toBeCloseTo(paced(SHUFFLE), 1);
  });

  it("goes along a branch in both views, facing it, and stops at each end", () => {
    for (const view of ["iso", "side"] as const) {
      const w = hung([BOUGH], { x: 0, z: 0 }, view, { x: 1, z: 0 });
      // In the isometric view she faces across it either way; in the side view, away from the camera.
      if (view === "side") expect(w.facing.z).toBe(-1);
      play(w, view === "side" ? keys("KeyD") : drawn(1, 0), seconds(6));
      expect(w.feet.x).toBeCloseTo(2 - END, 5);
      expect(w.feet.z).toBeCloseTo(0, 5);
      play(w, NO_INTENT, 2);
      play(w, keys("KeyA"), seconds(1));
      expect(w.feet.x).toBeLessThan(2 - END - 0.3);
      play(w, view === "side" ? keys("KeyA") : drawn(-1, 0), seconds(10));
      expect(w.feet.x).toBeCloseTo(-2 + END, 5);
      expect(w.s.mode.kind).toBe("hang");
    }
  });

  it("carries on along a hold in the direction held as she caught it", () => {
    const w = play(simOn(terrainOf(levelWith([FLOOR, BOUGH], "side")), { x: -1.5, y: 0, z: 0 }, "side"), keys("KeyD", "Space"), 1);
    play(w, keys("KeyD"), seconds(2.5));
    expect(w.s.mode.kind).toBe("hang");
    const caught = w.drives.findIndex((d) => d.pose === "hang");
    const places = w.drives.slice(caught).map((d) => d.place!.x);
    // Still while the catch settles, then on.
    expect(places[Math.floor(HANG_SETTLE / DT) - 2]).toBe(places[0]);
    expect(places.at(-1)! - places[0]!).toBeGreaterThan(0.4);
  });

  it("can't go along what runs across the lane in the side view, where up and down work as ever", () => {
    const across: ShapeDef = { id: "across", at: [0, 2.3, 0], size: [0.3, 0.2, 4], grip: "branch" };
    const w = hung([across], { x: 0, z: 0 }, "side", { x: 1, z: 0 });
    expect(last(w).canMove).toBe(false);
    play(w, keys("KeyD"), seconds(1));
    expect(w.feet.x).toBeCloseTo(0, 5);
    // With the way she ran still held, as before.
    play(w, keys("KeyD", "KeyS"), 1);
    expect(w.s.mode.kind).toBe("air");
  });

  it("stops short of something solid in her way, and goes on once it is gone", () => {
    const post: ShapeDef = { id: "post", at: [1.2, 1.5, 0.3], size: [0.2, 3, 0.2] };
    const w = hung([BLOCK, post], { x: 0, z: 0.3 });
    const open = terrainOf(levelWith([FLOOR, BLOCK]));
    play(w, keys("KeyD"), seconds(4));
    expect(w.feet.x).toBeLessThan(1.1 - body.radius + 1e-6);
    expect(w.feet.x).toBeGreaterThan(1.1 - body.radius - 0.03);
    expect(mode(w).pace).toBe(0);
    // As a gate that opens: the terrain is read afresh each frame.
    w.t = open;
    play(w, keys("KeyD"), seconds(1));
    expect(w.feet.x).toBeGreaterThan(1.2);
    // And one that comes into her way as she hangs stops her again.
    const back: ShapeDef = { id: "back", at: [0.4, 1.5, 0.3], size: [0.2, 3, 0.2] };
    w.t = terrainOf(levelWith([FLOOR, BLOCK, back]));
    play(w, NO_INTENT, 2);
    play(w, keys("KeyA"), seconds(4));
    expect(w.feet.x).toBeGreaterThan(0.5 + body.radius - 1e-6);
  });

  it("stops where a slab lies on the edge, and passes under a roof with room for her hands", () => {
    const slab: ShapeDef = { id: "slab", at: [1.5, 2.45, -1.5], size: [1, 0.1, 3] };
    const roof: ShapeDef = { id: "roof", at: [1.5, 2.8, -1.5], size: [1, 0.1, 4] };
    expect(play(hung([BLOCK, slab], { x: 0, z: 0.3 }), keys("KeyD"), seconds(4)).feet.x).toBeLessThan(1);
    const under = play(hung([BLOCK, roof], { x: 0, z: 0.3 }), keys("KeyD"), seconds(4));
    expect(under.feet.x).toBeGreaterThan(1.3);
    // She can climb before the roof, and not under it.
    expect(under.drives.find((d) => d.pose === "hang")).toMatchObject({ canClimb: true });
    expect(last(under)).toMatchObject({ canClimb: false, canMove: true });
  });

  it("stops short of another character in her way, passes over a low one, and can always move off", () => {
    const figure = (x: number, tall: number): Part => ({ id: "figure", x, z: 0, r: BODY.figure, y0: 0, y1: tall });
    const past = (way: Part[], from = -1.2) => {
      const w = hung([BOUGH], { x: from, z: 0 });
      w.blocked = (now, next) => heldUp(elliParts(now), elliParts(next), way) !== null;
      return w;
    };
    const stopped = play(past([figure(0.6, 1.6)]), keys("KeyD"), seconds(6));
    expect(stopped.feet.x).toBeCloseTo(0.6 - BODY.figure - BODY.gap - body.radius, 1);
    expect(mode(stopped).pace).toBe(0);
    expect(play(stopped, keys("KeyA"), seconds(1)).feet.x).toBeLessThan(-0.2);
    // Her feet hang 0.9 m up.
    expect(play(past([figure(0.6, 0.4)]), keys("KeyD"), seconds(8)).feet.x).toBeCloseTo(2 - END, 2);
    // One that came up against her holds her only from going into it.
    const against = past([figure(-1, 1.6)]);
    expect(play(against, keys("KeyD"), seconds(1)).feet.x).toBeCloseTo(-1.2, 2);
    expect(play(against, keys("KeyA"), seconds(0.5)).feet.x).toBeLessThan(-1.3);
  });

  it("comes down to hang full length where the ground falls away, and no block under her lifts her", () => {
    // An edge 1.2 m above a bank she stands on, over a drop past x = 0.5.
    const low: ShapeDef[] = [
      { id: "bank", at: [-4.5, 0, 0], size: [10, 1, 8] },
      { id: "wall", at: [0, 0.85, -1.5], size: [8, 1.7, 3], grip: "ledge" },
    ];
    const w = play(simOn(terrainOf(levelWith([{ ...FLOOR, at: [0, -2.25, 0] }, ...low])), { x: -0.5, y: 0.5, z: 0.3 }, "iso", FACE_NORTH), keys("Space"), 1);
    untilHang(w, NO_INTENT);
    expect(w.feet.y).toBeCloseTo(0.53, 2);
    const from = w.drives.length;
    play(w, keys("KeyD"), seconds(4));
    expect(w.feet.y).toBeCloseTo(1.7 - sized(2), 2);
    const ys = w.drives.slice(from).map((d) => d.place!.y);
    for (let i = 1; i < ys.length; i++) expect(Math.abs(ys[i]! - ys[i - 1]!)).toBeLessThan(0.03);
    // Back again, the bank is in her way.
    play(w, NO_INTENT, 2);
    play(w, keys("KeyA"), seconds(4));
    expect(w.feet.x).toBeGreaterThan(0.5);
  });
});

describe("a ledge's corners", () => {
  it("goes all the way round a block in the isometric view, both ways, with the direction held, without turning back", () => {
    for (const [intent, way] of [
      [keys("KeyD"), 1],
      [keys("KeyA"), -1],
      [drawn(1, 0), 1],
      [drawn(-1, 0), -1],
    ] as const) {
      const w = hung([BLOCK], { x: 0, z: 0.3 });
      const from = w.drives.length;
      play(w, intent, seconds(42));
      const run = w.drives.slice(from);
      const sides = run.map((d) => (Math.abs(d.face!.x) > 0.999 ? (d.face!.x < 0 ? "E" : "W") : Math.abs(d.face!.z) > 0.999 ? (d.face!.z < 0 ? "S" : "N") : null)).filter((s) => s !== null);
      const order = sides.filter((s, i) => s !== sides[i - 1]).join("");
      expect(order.startsWith(way > 0 ? "SENWS" : "SWNES")).toBe(true);
      // Never out of reach of the block, never into it, and never a leap.
      for (let i = 1; i < run.length; i++) {
        const p = run[i]!.place!;
        const q = run[i - 1]!.place!;
        const dx = Math.max(-2 - p.x, 0, p.x - 2);
        const dz = Math.max(-3 - p.z, 0, p.z);
        expect(Math.hypot(dx, dz)).toBeCloseTo(OUT, 5);
        expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(paced(SHUFFLE) * DT + 1e-5);
      }
    }
  });

  it("can stop on a corner, turn back, pull up and drop from there", () => {
    const corner = () => {
      const w = hung([BLOCK], { x: 1.7, z: 0.3 });
      for (let i = 0; i < seconds(3) && !(mode(w).hold.facing.x < -0.4); i++) play(w, keys("KeyD"), 1);
      return play(w, NO_INTENT, 5);
    };
    const w = corner();
    expect(mode(w).hold.facing.x).toBeLessThan(-0.4);
    expect(mode(w).hold.facing.z).toBeLessThan(-0.4);
    play(w, keys("KeyA"), seconds(2));
    expect(w.feet.x).toBeLessThan(1.6);
    expect(w.feet.z).toBeCloseTo(OUT, 5);
    const up = play(corner(), keys("Space"), seconds(1));
    expect(up.s.mode.kind).toBe("ground");
    expect(up.feet.y).toBeCloseTo(2.4, 1);
    expect(play(corner(), keys("KeyS"), seconds(1.5)).feet.y).toBeCloseTo(0, 1);
  });

  it("is the end where another block stands against it", () => {
    const next: ShapeDef = { id: "next", at: [3, 1.2, -1.5], size: [2, 2.4, 3], grip: "ledge" };
    const w = play(hung([BLOCK, next], { x: 1, z: 0.3 }), keys("KeyD"), seconds(4));
    expect(w.feet.x).toBeCloseTo(2 - END, 5);
    expect(w.feet.z).toBeCloseTo(OUT, 5);
    expect(mode(w).hold).toMatchObject({ shape: "block", facing: { z: -1 } });
  });
});

describe("a ledge beside the lane in a side view", () => {
  /** A wall behind the lane, facing the camera, its face 0.3 m from it. */
  const WALL: ShapeDef = { id: "wall", at: [0, 1.2, -1.3], size: [4, 2.4, 2], grip: "ledge" };

  it("is caught by a jump beside it, and she goes along it on her lane, to its ends", () => {
    const w = hung([WALL], { x: 0, z: 0 }, "side", { x: 1, z: 0 });
    expect(w.facing.z).toBe(-1);
    expect(last(w)).toMatchObject({ canMove: true, canClimb: false });
    play(w, keys("KeyD"), seconds(6));
    expect(w.feet.x).toBeCloseTo(2 - END, 5);
    play(w, stick(-1, 0), seconds(12));
    expect(w.feet.x).toBeCloseTo(-2 + END, 5);
    expect(w.drives.filter((d) => d.place).every((d) => Math.abs(d.place!.z) < 1e-9)).toBe(true);
    // Its top is off the lane, so there is no pulling up onto it.
    play(w, keys("KeyW"), 5);
    expect(w.s.mode.kind).toBe("hang");
    expect(last(play(w, NO_INTENT, 1)).refused).toBeNull();
    expect(w.drives.some((d) => d.refused === "room")).toBe(true);
    expect(play(w, keys("KeyS"), seconds(1.5)).feet.y).toBeCloseTo(0, 1);
  });

  it("isn't caught from too far off the lane, behind it, or with something between", () => {
    const jump = (shapes: ShapeDef[]) => {
      const w = play(simOn(terrainOf(levelWith([FLOOR, ...shapes], "side")), { x: 0, y: 0, z: 0 }, "side"), keys("Space"), 1);
      return play(w, NO_INTENT, seconds(1.5)).drives.some((d) => d.pose === "hang");
    };
    expect(jump([WALL])).toBe(true);
    expect(jump([{ ...WALL, at: [0, 1.2, -1.6] }])).toBe(false);
    expect(jump([{ ...WALL, at: [0, 1.2, 1.3] }])).toBe(false);
    expect(jump([WALL, { id: "rail", at: [0, 2.3, -0.25], size: [4, 0.3, 0.04] }])).toBe(false);
  });
});

describe("what a push means as she hangs", () => {
  it("never pulls her up or drops her for a push along the edge as it is drawn", () => {
    for (const facing of [{ x: 0, z: -1 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 1, z: 0 }]) {
      const right = { x: -facing.z, z: facing.x };
      expect(askOf(drawn(right.x, right.z), "iso", facing, true)).toBe("right");
      expect(askOf(drawn(-right.x, -right.z), "iso", facing, true)).toBe("left");
      expect(askOf(stick(0, 1), "iso", facing, true)).toBe("up");
      expect(askOf(stick(0, -1), "iso", facing, true)).toBe("down");
    }
    // Straight right on screen is to her right on the two sides the camera sees.
    for (const facing of [{ x: 0, z: -1 }, { x: -1, z: 0 }]) expect(askOf(keys("KeyD"), "iso", facing, true)).toBe("right");
    // Away from the hold is no way to ask for a drop, unless it is straight down.
    expect(askOf(drawn(0, 1), "iso", FACE_NORTH, true)).toBeNull();
    // In over the edge asks for the top.
    expect(askOf(drawn(0, -1), "iso", FACE_NORTH, true)).toBe("up");
  });

  it("follows an edge with two keys pressed a moment apart, and let go a moment apart", () => {
    // Down first, then right: a slant along the block's south side.
    const w = hung([BLOCK], { x: 0, z: 0.3 });
    play(w, keys("KeyS"), 2);
    play(w, keys("KeyS", "KeyD"), seconds(1));
    play(w, keys("KeyS"), 8);
    play(w, NO_INTENT, 5);
    expect(w.s.mode.kind).toBe("hang");
    expect(w.feet.x).toBeGreaterThan(0.3);
    // Up first, then left, the other way.
    play(w, keys("KeyW"), 2);
    play(w, keys("KeyW", "KeyA"), seconds(1));
    play(w, keys("KeyW"), 8);
    play(w, NO_INTENT, 5);
    expect(w.s.mode.kind).toBe("hang");
    expect(w.feet.x).toBeLessThan(0.1);
  });

  it("doesn't drop her for two keys away from the hold, whichever lands first", () => {
    // The pair that points away from each side the camera sees.
    const sides: [Sim, Intent, Intent][] = [1, 2, 3].flatMap(() => [
      [hung([BLOCK], { x: 0, z: 0.3 }), keys("KeyS"), keys("KeyS", "KeyA")],
      [hung([BLOCK], { x: 0, z: 0.3 }), keys("KeyA"), keys("KeyS", "KeyA")],
      [hung([BLOCK], { x: 2.3, z: -1.5 }, "iso", { x: -1, z: 0 }), keys("KeyS"), keys("KeyS", "KeyD")],
      [hung([BLOCK], { x: 2.3, z: -1.5 }, "iso", { x: -1, z: 0 }), keys("KeyD"), keys("KeyS", "KeyD")],
    ]);
    sides.forEach(([w, first, both], i) => {
      play(w, first, 1 + Math.floor(i / 4));
      play(w, both, seconds(0.5));
      expect(w.s.mode.kind).toBe("hang");
    });
  });

  it("turns up or down from a push to a side, without letting go first, once it is held there a moment", () => {
    const at = { x: 0, z: 0.3 };
    /** The stick rolled from the right to `to` degrees over a fifth of a second. */
    const rolled = (to: number) => (i: number) => stick(Math.cos((Math.min(1, i / 12) * to * Math.PI) / 180), Math.sin((Math.min(1, i / 12) * to * Math.PI) / 180));
    for (const [shape, view, spot] of [[BLOCK, "iso", at], [BOUGH, "iso", { x: 0, z: 0 }], [BOUGH, "side", { x: 0, z: 0 }]] as const) {
      for (const [to, kind] of [[-90, "air"], [90, "climb"]] as const) {
        const w = play(hung([shape], spot, view), stick(1, 0), seconds(0.5));
        expect(w.feet.x).toBeGreaterThan(0.1);
        const from = w.drives.length;
        play(w, rolled(to), 12);
        expect(w.s.mode.kind).toBe("hang");
        play(w, stick(0, Math.sign(to)), seconds(TURNED) + 2);
        expect(w.s.mode.kind === "climb" || w.drives.slice(from).some((d) => d.pose === "climb") ? "climb" : w.s.mode.kind).toBe(kind);
      }
      // Passing through straight down on the way to the other side, she stays.
      const w = play(hung([shape], spot, view), stick(1, 0), seconds(0.5));
      play(w, rolled(-180), 12);
      expect(play(w, stick(-1, 0), seconds(0.5)).s.mode.kind).toBe("hang");
    }
    // The same on the keys, D held until after S goes down.
    const w = play(hung([BOUGH], { x: 0, z: 0 }, "side"), keys("KeyD"), seconds(0.5));
    play(w, keys("KeyD", "KeyS"), 6);
    expect(play(w, keys("KeyS"), seconds(TURNED) + 2).s.mode.kind).toBe("air");
  });

  it("pulls her up for a push in over the edge, on the sides that face away from the camera too", () => {
    const w = hung([BLOCK], { x: 0, z: -3.3 }, "iso", { x: 0, z: 1 });
    play(w, keys("KeyS"), 2);
    play(w, keys("KeyS", "KeyA"), seconds(TURNED) + 2);
    expect(w.s.mode.kind).toBe("climb");
    const pushed = play(hung([BLOCK], { x: 0, z: -3.3 }, "iso", { x: 0, z: 1 }), drawn(0, 1), seconds(TURNED) + 2);
    expect(pushed.s.mode.kind).toBe("climb");
  });

  it("takes a push up or down held through the catch for no press, until it is let go", () => {
    for (const held of [keys("KeyS"), keys("KeyW"), stick(0, 1), drawn(0, -1)]) {
      const w = play(simOn(terrainOf(levelWith([FLOOR, BLOCK])), { x: 0, y: 0, z: 0.3 }, "iso", FACE_NORTH), keys("Space"), 1);
      untilHang(w, NO_INTENT);
      const caught = w.s.mode as Hanging;
      expect(caught.kind).toBe("hang");
      // As if the direction had been held since before.
      w.s = { ...w.s, held: { jump: false, up: held.y > 0.5, down: held.y < -0.5 }, mode: { ...caught, time: 0, want: undefined } };
      expect(play(w, held, seconds(1.5)).s.mode.kind).toBe("hang");
      play(w, NO_INTENT, 3);
      expect(play(w, held, seconds(TURNED) + 2).s.mode.kind).not.toBe("hang");
    }
  });

  it("acts on up or down alone, held or tapped, and on Jump at once", () => {
    const held = play(hung([BLOCK], { x: 0, z: 0.3 }), keys("KeyS"), Math.ceil(SURE / DT) + 2);
    expect(held.s.mode.kind).toBe("air");
    const tapped = play(hung([BLOCK], { x: 0, z: 0.3 }), keys("KeyW"), 1);
    play(tapped, NO_INTENT, 1);
    expect(tapped.s.mode.kind).toBe("climb");
    const jumped = play(hung([BLOCK], { x: 0, z: 0.3 }), keys("KeyD", "Space"), 1);
    expect(jumped.s.mode.kind).toBe("climb");
    expect(play(hung([BLOCK], { x: 0, z: 0.3 }), stick(0, -1), 1).s.mode.kind).toBe("air");
  });

  it("takes nothing held through a staged moment for a new press", () => {
    const w = hung([BLOCK], { x: 0, z: 0.3 });
    w.s = whileHeld(w.s, keys("KeyS"));
    play(w, keys("KeyS"), seconds(0.5));
    expect(w.s.mode.kind).toBe("hang");
  });
});

describe("with her hands full", () => {
  it("hangs, pulls up and drops, but stays put along the hold, refused once a press", () => {
    const laden = () => Object.assign(hung([BLOCK], { x: 0, z: 0.3 }), { laden: true });
    const w = laden();
    const from = w.drives.length;
    play(w, keys("KeyD"), seconds(1));
    play(w, NO_INTENT, 5);
    play(w, keys("KeyA"), seconds(1));
    expect(w.feet.x).toBeCloseTo(0, 5);
    expect(w.drives.slice(from).filter((d) => d.refused === "along")).toHaveLength(2);
    expect(last(w)).toMatchObject({ canMove: false, canClimb: true });
    expect(play(w, keys("Space"), 1).s.mode.kind).toBe("climb");
    expect(play(laden(), keys("KeyS"), seconds(0.2)).s.mode.kind).toBe("air");
  });
});

describe("her hands along a hold", () => {
  it("take turns: one stays planted while the other moves, the one she goes towards first", () => {
    const stride = sized(HANDOVER.stride);
    const n = 200;
    const steps = Array.from({ length: n + 1 }, (_, i) => (i / n) * stride);
    const world = (gone: number, side: "l" | "r") => gone + handsAlong(gone, 1)[side].along;
    for (let i = 1; i <= n; i++) {
      const [a, b] = [steps[i - 1]!, steps[i]! - 1e-9];
      const l = Math.abs(world(b, "l") - world(a, "l"));
      const r = Math.abs(world(b, "r") - world(a, "r"));
      // Never both at once, and a hand on the hold doesn't slide.
      expect(Math.min(l, r)).toBeLessThan(1e-6);
      const at = handsAlong(b, 1);
      expect(Math.min(at.l.up, at.r.up)).toBeLessThan(1e-6);
    }
    // To her right, her right hand first; back to her left, her left.
    expect(handsAlong(stride * 0.25, 1).r.up).toBeGreaterThan(0.03);
    expect(handsAlong(-stride * 0.25, -1).l.up).toBeGreaterThan(0.03);
    // Both are on the hold about half the time, as on film.
    expect(steps.filter((g) => handsAlong(g, 1).r.up + handsAlong(g, 1).l.up < 1e-6).length / steps.length).toBeCloseTo(0.52, 1);
    // A whole stride on, each is back beside its shoulder, as far along as she has come.
    expect(world(stride - 1e-9, "l")).toBeCloseTo(stride, 5);
    expect(world(stride - 1e-9, "r")).toBeCloseTo(stride, 5);
    // Stopped, neither is in the air.
    expect(handsAlong(stride * 0.25, 0).r.up).toBe(0);
  });

  it("carry her chest ahead and leave her hips and feet behind, most as the hand behind lets go, the same both ways", () => {
    const stride = sized(HANDOVER.stride);
    const drop = sized(SWAY.drop);
    const at = (u: number) => swayAlong(u * stride, 1);
    for (let u = 0; u < 1; u += 0.01) {
      const s = at(u);
      // Her chest, below her hands, is ahead of their middle, and her feet hang back.
      expect(s.along + drop * s.lean).toBeGreaterThan(0);
      expect(s.lean).toBeLessThan(0);
      expect(s.legs).toBeLessThan(0);
      const back = swayAlong(-u * stride, -1);
      expect(back.along).toBeCloseTo(-s.along);
      expect(back.lean).toBeCloseTo(-s.lean);
      expect(back.legs).toBeCloseTo(-s.legs);
    }
    // 4 degrees as the leading hand goes, 10 as the other follows.
    expect(at(HANDOVER.trail[0]).lean).toBeLessThan(2 * at(HANDOVER.lead[0]).lean);
    // She never goes back on herself: her chest gets on all through a turn.
    const chest = (u: number) => u * stride + at(u).along + drop * at(u).lean;
    for (let u = 0; u < 1; u += 0.01) expect(chest(u + 0.01)).toBeGreaterThan(chest(u));
    expect(Object.values(swayAlong(0.1, 0)).every((v) => Math.abs(v) === 0)).toBe(true);
  });

  it("come down on the edge while her body swings round a corner, wherever in their turn she comes to it", () => {
    for (let i = 0; i < 8; i++) {
      const w = hung([BLOCK], { x: 1 + i * 0.05, z: 0.3 });
      let turning = 0;
      for (let k = 0; k < seconds(5); k++) {
        play(w, keys("KeyD"), 1);
        const m = mode(w);
        turning = Math.abs(m.hold.facing.x * m.hold.facing.z) > 1e-6 ? turning + 1 : 0;
        const { l, r } = handsAlong(m.gone, m.stir);
        // A quarter of a second into the turn, both are down, or as good as.
        if (turning > 15) expect(Math.max(l.up, r.up)).toBeLessThan(0.006);
      }
      expect(mode(w).hold.facing.x).toBeCloseTo(-1);
    }
  });

  it("stay on the edge, one on each side of a corner as her body swings round it", () => {
    const w = hung([BLOCK], { x: 1.7, z: 0.3 });
    for (let i = 0; i < seconds(3) && !(mode(w).hold.facing.x < -0.6); i++) play(w, keys("KeyD"), 1);
    const { hold } = mode(w);
    const at = (offset: number): Vec3 => pointAlong(w.t, hold, offset, "iso");
    expect(at(0)).toMatchObject({ x: 2, z: 0 });
    expect(at(0.1).x).toBeCloseTo(2);
    expect(at(0.1).z).toBeCloseTo(-0.1);
    expect(at(-0.1).x).toBeCloseTo(1.9);
    expect(at(-0.1).z).toBeCloseTo(0);
  });

  it("never reach past the end of a bough or of a ledge beside the lane", () => {
    const w = play(hung([BOUGH], { x: 0, z: 0 }, "side", { x: 1, z: 0 }), keys("KeyD"), seconds(6));
    expect(pointAlong(w.t, mode(w).hold, 0.5, "side").x).toBeCloseTo(2);
  });
});
