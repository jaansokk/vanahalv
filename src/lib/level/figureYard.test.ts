// The invented figure yard: each station measured against what it claims, the flat way from the
// start past the hut to the bell, and the door, the sack and the jar through the level's pure steps.
// Then what the four figures manage at each station, with each one's body in play: the blocks, the
// ledges and the pool driven by the traversal rules over the yard's own terrain with the toy physics
// of ../traversal/testing.ts, and the shelf and the bell by what Interact offers.
import { describe, expect, it } from "vitest";
import { FIGURES, statureOf, type FigureId } from "../figure";
import { ADULT, body, setBody, type Vec3 } from "../traversal/body";
import { NO_INTENT, type Intent } from "../traversal/intent";
import { CLIMB_TIME, DIVE_FROM, JUMP } from "../traversal/step";
import { groundBelow, roomFor, terrainOf, waterAt } from "../traversal/terrain";
import { keys, last, play, seconds, simOn, stick, type Sim } from "../traversal/testing";
import { BODY } from "./bodies";
import type { LevelState, ObjectDef, Place, ShapeDef, Spot, WorldState } from "./contract";
import { doorStates } from "./doors";
import yard from "./fixtures/figure-yard.level";
import { locationAt } from "./place";
import { worldTerrain } from "./reach";
import { interact, offerAt, startLevel } from "./state";
import { validateLevel } from "./validate";

/** What the stations claim, in metres: the blocks' and the ledges' tops, the rails' undersides and the pool's depths. */
const BLOCKS = [0.3, 0.45, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1];
const LEDGES = [2.4, 2.7, 3, 3.3, 3.6, 3.9];
const RAILS = [1.2, 1.45, 1.75];
const DEPTHS = [0.2, 0.5, 0.9, 1.3];
const cm = (metres: number) => Math.round(metres * 100);

const terrain = terrainOf(yard);
function shape(id: string): ShapeDef {
  const s = yard.shapes!.find((x) => x.id === id);
  if (!s) throw new Error(`The yard has no shape "${id}".`);
  return s;
}
const object = (id: string): ObjectDef => yard.objects!.find((o) => o.id === id)!;
const top = (b: { at: readonly number[]; size: readonly number[] }) => b.at[1]! + b.size[1]! / 2;
const bottom = (b: { at: readonly number[]; size: readonly number[] }) => b.at[1]! - b.size[1]! / 2;
/** A shape's ends along x (0) or z (2). */
const ends = (s: ShapeDef, axis: 0 | 2) => [s.at[axis] - s.size[axis] / 2, s.at[axis] + s.size[axis] / 2] as const;

function start(): LevelState {
  const started = startLevel(yard);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

/** How high the grown Elli's feet rise in a jump. */
const LEAP = JUMP ** 2 / (2 * 9.81);

// In the isometric view, the stick's directions for due north (-z), east and west on the ground, at a walk.
const NORTH = stick(0.633 * 0.6, 0.774 * 0.6);
const EAST = stick(0.774 * 0.6, -0.633 * 0.6);
const WEST = stick(-0.774 * 0.6, 0.633 * 0.6);
/** The ways she faces. */
const NORTHWARD = { x: 0, z: -1 };
const EASTWARD = { x: 1, z: 0 };

/** Whether the grown Elli's body fits standing at `p` among the shapes and the solid objects as `world` has them. */
const fits = (world: WorldState, p: Spot) => roomFor(worldTerrain(yard, world), { x: p.x - ADULT.radius, y: 0.05, z: p.z - ADULT.radius }, { x: p.x + ADULT.radius, y: ADULT.height, z: p.z + ADULT.radius });

/**
 * Whether `p` is flat, open ground for the grown Elli, whose body is the largest: in the yard, level
 * and dry under her middle and the rim of her feet, with room for her body among the shapes and the
 * solid objects, and clear of the figures.
 */
function open(world: WorldState, p: Spot): boolean {
  const t = worldTerrain(yard, world);
  const r = ADULT.radius;
  const under = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] as const;
  return (
    locationAt(yard.locations, p) === "yard" &&
    under.every(([dx, dz]) => groundBelow(t, p.x + dx, p.z + dz, 0.6) === 0 && waterAt(t, { x: p.x + dx, y: -0.05, z: p.z + dz }) === null) &&
    fits(world, p) &&
    yard.actors!.every((a) => Math.hypot(a.at.x - p.x, a.at.z - p.z) > BODY.figure + r)
  );
}

/** The spots along the straight way from `a` to `b`, 5 cm apart. */
function along(a: Spot, b: Spot): Spot[] {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05);
  return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }));
}

const checkpoint = (id: string) => yard.checkpoints.find((c) => c.id === id)!;
const START = checkpoint(yard.start).at;
const BY_THE_HUT = checkpoint("by-the-hut").at;
/** Where she stands to ring the bell, and to open the hut's door. */
const BY_THE_BELL: Place = { location: "yard", x: 10.2, z: 0 };
const BY_THE_DOOR: Place = { location: "yard", x: 6.4, z: -3.2 };

describe("the figure yard", () => {
  it("is a valid level in English and Estonian: an isometric yard 24 m by 16 m with a hut in it", () => {
    const v = validateLevel(yard, { file: "figure-yard" });
    expect(v.problems).toEqual([]);
    expect(v.languages).toEqual(["en", "et"]);
    expect(v.endings).toEqual(["bell-rung"]);
    expect(yard.locations.map((l) => [l.id, l.kind, l.view])).toEqual([
      ["yard", "exterior", "iso"],
      ["hut", "interior", "iso"],
    ]);
    const { x, z } = yard.locations[0]!.area;
    expect([x[1] - x[0], z[1] - z[0]]).toEqual([24, 16]);
    // The Estonian is a model's draft with every key, unreviewed as the other fixtures' is.
    expect(Object.keys(yard.strings.et!).sort()).toEqual(Object.keys(yard.strings.en!).sort());
    expect(yard.review?.et?.status ?? "unreviewed").toBe("unreviewed");
    // Nothing from a tale: no passages at all.
    expect(yard.passages).toBeUndefined();
  });

  it("has blocks whose tops are 0.3 to 2.1 m up and ledges that go on to 3.9 m, each 1.4 m square, with edges to catch from 0.9 m", () => {
    for (const [name, heights] of [["block", BLOCKS], ["ledge", LEDGES]] as const) {
      for (const h of heights) {
        const b = shape(`${name}-${cm(h)}`);
        expect(top(b)).toBeCloseTo(h, 10);
        expect(bottom(b)).toBeCloseTo(0, 10);
        expect([b.size[0], b.size[2]]).toEqual([1.4, 1.4]);
        expect(b.grip).toBe(h >= 0.9 ? "ledge" : undefined);
      }
    }
    expect(new Set(terrain.grips.map((g) => g.shape))).toEqual(new Set([...BLOCKS.filter((h) => h >= 0.9).map((h) => `block-${cm(h)}`), ...LEDGES.map((h) => `ledge-${cm(h)}`)]));
    // Side by side: the blocks rise to the west along the north side, the ledges to the north along the west side.
    const steps = (ids: string[], axis: 0 | 2) => ids.slice(1).map((id, i) => shape(id).at[axis] - shape(ids[i]!).at[axis]);
    for (const d of steps(BLOCKS.map((h) => `block-${cm(h)}`), 0)) expect(d).toBeCloseTo(-1.4, 10);
    for (const d of steps(LEDGES.map((h) => `ledge-${cm(h)}`), 2)) expect(d).toBeCloseTo(-1.4, 10);
    // The wall behind each row is higher than the grown Elli's feet rise in a jump from its highest top.
    expect(top(shape("block-wall"))).toBeGreaterThan(BLOCKS.at(-1)! + LEAP);
    for (const id of ["ledge-wall-north", "ledge-wall-west"]) expect(top(shape(id))).toBeGreaterThan(LEDGES.at(-1)! + LEAP);
  });

  it("has rails whose undersides are 1.2, 1.45 and 1.75 m up, across a lane with room to walk round them", () => {
    const world = start().world;
    for (const h of RAILS) {
      const rail = shape(`rail-${cm(h)}`);
      expect(bottom(rail)).toBeCloseTo(h, 10);
      // Across the lane, from one post to the other, each post as high as the rail.
      const [north, south] = [shape(`rail-${cm(h)}-post-north`), shape(`rail-${cm(h)}-post-south`)];
      expect(south.at[2] - north.at[2]).toBeCloseTo(2, 10);
      expect(ends(rail, 2)[0]).toBeLessThanOrEqual(north.at[2]);
      expect(ends(rail, 2)[1]).toBeGreaterThanOrEqual(south.at[2]);
      for (const post of [north, south]) expect(top(post)).toBeGreaterThanOrEqual(top(rail));
      // Round it: the grown Elli walks by north of its post, on the open ground of the yard.
      for (const x of [rail.at[0] - 1, rail.at[0], rail.at[0] + 1]) expect(open(world, { x, z: ends(north, 2)[0] - ADULT.radius - 0.1 })).toBe(true);
    }
    // In order from the left, the lowest first.
    expect(RAILS.map((h) => shape(`rail-${cm(h)}`).at[0])).toEqual([-8, -6, -4]);
  });

  it("has a pool that deepens 0.2, 0.5, 0.9 and 1.3 m in steps from its west end, too shallow for anyone to dive", () => {
    expect(terrain.water.map((w) => w.id)).toEqual(["pool"]);
    // Its surface is level with the yard.
    expect(terrain.water[0]!.max.y).toBe(0);
    const steps = DEPTHS.map((d) => shape(`pool-step-${cm(d)}`));
    const depths = steps.map((s) => waterAt(terrain, { x: s.at[0], y: -0.05, z: s.at[2] })!.depth);
    depths.forEach((d, i) => expect(d).toBeCloseTo(DEPTHS[i]!, 10));
    // Each step is 1.4 m long, the next beginning where the last ends, from the west.
    steps.forEach((s, i) => expect(ends(s, 0)[0]).toBeCloseTo(3 + 1.4 * i, 10));
    // A dive needs 2 m for the grown Elli and less for a smaller figure: the pool is shallower than the smallest's.
    const smallest = Math.min(...FIGURES.map((f) => statureOf(f.id)));
    expect(Math.max(...depths)).toBeLessThan(DIVE_FROM * smallest);
  });

  it("has a hut with a door as the cottage's, a table at 0.75 m, a bench at 0.45 m and a shelf at 1.4 m with a jar on it", () => {
    // The leaf is 1 m by 2.05 m, in a doorway 1.1 m wide under a lintel at 2.1 m, in walls 2.4 m high.
    const leaf = object("hut-door").boxes![0]!;
    expect([leaf.size[0], leaf.size[1]]).toEqual([1, 2.05]);
    expect(bottom(shape("hut-south-lintel"))).toBeCloseTo(2.1, 10);
    expect(ends(shape("hut-south-b"), 0)[0] - ends(shape("hut-south-a"), 0)[1]).toBeCloseTo(1.1, 10);
    for (const id of ["hut-west", "hut-north", "hut-east", "hut-south-a", "hut-south-b", "hut-south-lintel"]) expect(top(shape(id))).toBeCloseTo(2.4, 10);
    expect(yard.locations.find((l) => l.id === "hut")!.doors).toEqual(["hut-door"]);
    // The furniture.
    expect(Math.max(...object("table").boxes!.map(top))).toBeCloseTo(0.75, 10);
    expect(top(shape("bench"))).toBeCloseTo(0.45, 10);
    expect(top(shape("shelf"))).toBeCloseTo(1.4, 10);
    // The jar stands on the shelf, and the sack on the ground of the yard.
    const world = start().world;
    const jar = world.objects.jar!.place as Place;
    expect(jar).toMatchObject({ location: "hut", y: 1.4 });
    expect(groundBelow(worldTerrain(yard, world), jar.x, jar.z, 1.45)).toBeCloseTo(1.4, 10);
    expect(world.objects.sack!.place).toEqual({ location: "yard", x: 8, z: -2.6 });
    expect(yard.objects!.filter((o) => o.carry).map((o) => o.id)).toEqual(["sack", "jar"]);
  });

  it("has a woman as tall as the grown Elli and a dog standing near the start", () => {
    const [woman, dog] = yard.actors!;
    expect([woman!.id, woman!.asset, dog!.id, dog!.asset]).toEqual(["woman", "library:human_woman_medieval", "dog", "library:animal_dog"]);
    expect(woman!.height).toBeCloseTo(ADULT.height, 10);
    expect(dog!.height).toBe(0.7);
    for (const a of yard.actors!) expect(Math.hypot(a.at.x - START.x, a.at.z - START.z)).toBeLessThan(3.5);
  });

  it("keeps the way from the start past the hut to the bell flat and open, with every station to one side", () => {
    const world = start().world;
    expect(yard.start).toBe("yard-start");
    expect(yard.checkpoints.map((c) => c.id)).toEqual(["yard-start", "by-the-hut"]);
    // Two straight legs over level, dry ground, with room for the grown Elli and so for every figure:
    // no block, ledge, rail, wall, door, figure or water on them.
    for (const [a, b] of [[START, BY_THE_HUT], [BY_THE_HUT, BY_THE_BELL]] as const) expect(along(a, b).filter((p) => !open(world, p))).toEqual([]);
    // Walking it saves by the hut.
    const reach = checkpoint("by-the-hut").reach!;
    expect(along(START, BY_THE_HUT).some((p) => p.x >= reach.x[0] && p.x <= reach.x[1] && p.z >= reach.z[0] && p.z <= reach.z[1])).toBe(true);
    // The check does tell a station from open ground.
    for (const p of [{ x: -4, z: -7.2 }, { x: -6, z: 5.8 }, { x: 5.1, z: 6.1 }, { x: 6.4, z: -4 }, { x: -7.2, z: 0.8 }]) expect(open(world, p)).toBe(false);
  });

  it("opens the hut's door with an ordinary interaction that leaves Elli outside, and lets her walk in", () => {
    const s = start();
    expect(doorStates(yard, s)).toEqual([{ id: "hut-door", room: "hut", shut: true, offered: ["open-hut-door"], closed: false }]);
    const doorway = { x: 6.4, z: -4 };
    expect(fits(s.world, doorway)).toBe(false);
    const offer = offerAt(yard, s, BY_THE_DOOR, { facing: NORTHWARD });
    expect(offer?.id).toBe("open-hut-door");
    expect(yard.interactions!.find((i) => i.id === "open-hut-door")!.consequential).toBeUndefined();
    const step = interact(yard, s, offer!.id, BY_THE_DOOR);
    expect(step.events).toEqual([]);
    expect(step.state.world.objects["hut-door"]).toMatchObject({ state: "open", yaw: 90 });
    // Nothing is saved, solved or ended by it, and she is where she stood.
    expect(step.state.checkpoint).toBe(s.checkpoint);
    expect(step.state.saved).toBe(s.saved);
    expect(step.state.world.solved).toEqual([]);
    expect(step.state.world.ending).toBeNull();
    expect(locationAt(yard.locations, BY_THE_DOOR)).toBe("yard");
    // Open, it offers nothing more, and the doorway and the room inside it have room for her.
    expect(offerAt(yard, step.state, BY_THE_DOOR, { facing: NORTHWARD })).toBeNull();
    for (const p of along(BY_THE_DOOR, { x: 6.4, z: -5.6 })) expect(fits(step.state.world, p)).toBe(true);
  });

  it("lets Elli carry the sack to the table and take it back, and set it down on the low block", () => {
    let s = start();
    const bySack: Place = { location: "yard", x: 8, z: -2 };
    expect(offerAt(yard, s, bySack, { facing: NORTHWARD })?.id).toBe("take:sack");
    s = interact(yard, s, "take:sack", bySack).state;
    expect(s.world.carrying).toBe("sack");
    // Before the table, Interact puts it on the table's top, and takes it back from there.
    const byTable: Place = { location: "hut", x: 7.5, z: -5.9 };
    const onto = offerAt(yard, s, byTable, { facing: NORTHWARD });
    expect(onto?.id).toBe("set-on-table");
    s = interact(yard, s, onto!.id, byTable).state;
    expect(s.world.carrying).toBeNull();
    expect(s.world.objects.sack!.place).toEqual({ location: "hut", x: 7.5, z: -6.6, y: 0.75 });
    expect(offerAt(yard, s, byTable, { facing: NORTHWARD })?.id).toBe("take:sack");
    s = interact(yard, s, "take:sack", byTable).state;
    expect(s.world.carrying).toBe("sack");
    // Before the lowest block, she puts it down on the block's top, where she can pick it up again.
    const low = shape("block-30");
    const byBlock: Place = { location: "yard", x: low.at[0], z: ends(low, 2)[1] + 0.4 };
    const down = offerAt(yard, s, byBlock, { facing: NORTHWARD });
    expect(down?.kind).toBe("put");
    expect(down!.place!.y).toBeCloseTo(0.3, 10);
    s = interact(yard, s, down!.id, byBlock, down!.place!).state;
    expect(s.world.carrying).toBeNull();
    expect(offerAt(yard, s, byBlock, { facing: NORTHWARD })?.id).toBe("take:sack");
  });

  it("ends at the bell, offered only while Elli faces it", () => {
    const s = start();
    expect(offerAt(yard, s, BY_THE_BELL, { facing: EASTWARD })?.id).toBe("ring-bell");
    expect(offerAt(yard, s, BY_THE_BELL, { facing: { x: -1, z: 0 } })).toBeNull();
    expect(yard.interactions!.find((i) => i.id === "ring-bell")!.consequential).toBe(true);
    const end = interact(yard, s, "ring-bell", BY_THE_BELL);
    expect(end.events).toContainEqual({ kind: "ended", ending: "bell-rung" });
    expect(end.state.world.ending).toBe("bell-rung");
  });
});

/** Plays `rule` as the figure `id`, with her body in play as the switch puts it, and puts the grown Elli's back. */
function playing<T>(id: FigureId, rule: () => T): T {
  setBody(statureOf(id));
  try {
    return rule();
  } finally {
    setBody(1);
  }
}
const EVERYONE = FIGURES.map((f) => f.id);

/**
 * Jumps at a face from a standing start against it, holding `toward`, and says how she gets onto its
 * top, `top` metres up: by a hop, by a catch and a pull-up, or not at all.
 */
function getsUp(feet: Vec3, toward: Intent, top: number): "hop" | "catch" | null {
  const w = simOn(terrain, feet, "iso");
  play(w, { ...toward, jump: true }, 1);
  for (let i = 0; i < seconds(1.6) && w.s.mode.kind !== "hang"; i++) {
    play(w, toward, 1);
    // Landed: on the top, or back on the ground.
    if (w.s.mode.kind === "ground") return Math.abs(w.feet.y - top) < 0.05 ? "hop" : null;
  }
  if (w.s.mode.kind !== "hang") return null;
  play(w, NO_INTENT, seconds(0.3));
  play(w, keys("KeyW"), seconds(CLIMB_TIME) + 5);
  return Math.abs(w.feet.y - top) < 0.05 ? "catch" : null;
}

/** How the figure in play gets onto the block `h` metres high, from the ground south of it. */
const upBlock = (h: number) => getsUp({ x: shape(`block-${cm(h)}`).at[0], y: 0, z: ends(shape(`block-${cm(h)}`), 2)[1] + body.radius + 0.05 }, NORTH, h);
/** And onto the ledge `h` metres high, from the ground east of it. */
const upLedge = (h: number) => getsUp({ x: ends(shape(`ledge-${cm(h)}`), 0)[1] + body.radius + 0.05, y: 0, z: shape(`ledge-${cm(h)}`).at[2] }, WEST, h);

/** Walks the figure in play into the pool from its west end, and gives how she moves at the middle of each step. */
function wadeIn(): { poses: string[]; w: Sim } {
  const w = simOn(terrain, { x: 2.6, y: 0, z: 6.1 }, "iso");
  const poses = DEPTHS.map((d) => {
    const middle = shape(`pool-step-${cm(d)}`).at[0];
    for (let i = 0; i < seconds(8) && w.feet.x < middle; i++) play(w, EAST, 1);
    return last(w).pose;
  });
  return { poses, w };
}

/** Heads back west out of the pool, hopping wherever a step stops her, and stands. */
function climbOut(w: Sim): Sim {
  for (let i = 0; i < seconds(40) && w.feet.x > 2.6; i++) {
    const x = w.feet.x;
    play(w, WEST, 1);
    if (w.feet.x > x - 1e-4 && (w.s.mode.kind === "ground" || w.s.mode.kind === "swim")) play(w, { ...WEST, jump: true }, 1);
  }
  // The last hop may still be in the air: time to come down.
  return play(w, NO_INTENT, seconds(1.5));
}

describe("the figures in the figure yard", () => {
  it("has every figure onto every block, a taller one hopping onto more of them before she has to catch", () => {
    const highestHop = (id: FigureId) =>
      playing(id, () => {
        const ways = BLOCKS.map(upBlock);
        expect(ways).not.toContain(null);
        // Hops first, then catches: none hopped onto above one she had to catch.
        expect(ways.join(" ")).toMatch(/^(hop ?)+(catch ?)*$/);
        return BLOCKS[ways.lastIndexOf("hop")]!;
      });
    // The grown Elli's feet rise 1.6 m, so she hops onto the 1.5 m block and catches the two above it.
    expect(highestHop("adult")).toBe(1.5);
    // The six-year-old's rise 1.1 m: she hops onto the 0.9 m block, and catches from 1.2 m.
    expect(highestHop("child-6")).toBe(0.9);
    // And between them, the taller the figure, the higher she hops.
    const hops = [...EVERYONE].sort((a, b) => statureOf(b) - statureOf(a)).map(highestHop);
    expect(hops).toEqual([...hops].sort((a, b) => b - a));
  });

  it("finds each figure's highest ledge: 3.6 m for the grown Elli, 3 m at ten, 2.7 m at eight and 2.4 m at six", () => {
    const highest: Record<FigureId, number> = { adult: 3.6, "child-10": 3, "child-8": 2.7, "child-6": 2.4 };
    for (const id of EVERYONE) {
      // She catches and climbs every ledge up to hers, and none above it: the highest is beyond them all.
      const ways = playing(id, () => LEDGES.map(upLedge));
      expect(ways).toEqual(LEDGES.map((h) => (h <= highest[id] ? "catch" : null)));
    }
  });

  it("passes each figure under the rails she is shorter than, and stops her at the others", () => {
    const under = (id: FigureId) =>
      playing(id, () => RAILS.filter((h) => roomFor(terrain, { x: shape(`rail-${cm(h)}`).at[0] - body.radius, y: 0.05, z: 5.8 - body.radius }, { x: shape(`rail-${cm(h)}`).at[0] + body.radius, y: body.height, z: 5.8 + body.radius })));
    expect(under("adult")).toEqual([1.75]);
    expect(under("child-10")).toEqual([1.45, 1.75]);
    expect(under("child-8")).toEqual([1.45, 1.75]);
    expect(under("child-6")).toEqual(RAILS);
    // Walking the lane from its west end: the six-year-old comes out past the last rail, and the grown Elli stops at the first.
    const walked = (id: FigureId) => playing(id, () => play(simOn(terrain, { x: -9.2, y: 0, z: 5.8 }, "iso"), EAST, seconds(8)).feet.x);
    expect(walked("child-6")).toBeGreaterThan(-3.5);
    expect(walked("adult")).toBeLessThan(-8 - ADULT.radius);
  });

  it("has the grown Elli wade where the six-year-old swims, and everyone back out by the shallow end", () => {
    // The grown Elli walks the first step, wades the next two and swims only the last.
    expect(playing("adult", () => wadeIn().poses)).toEqual(["stand", "wade", "wade", "swim"]);
    // The six-year-old wades from the first, and swims from the third.
    expect(playing("child-6", () => wadeIn().poses)).toEqual(["wade", "wade", "swim", "swim"]);
    for (const id of EVERYONE) {
      playing(id, () => {
        const { poses, w } = wadeIn();
        expect(poses.at(-1)).toBe("swim");
        expect(last(w).canDive).toBe(false);
        // No bank of the pool has an edge to catch, so nothing says to climb out by one.
        expect(w.drives.some((d) => d.canClimb)).toBe(false);
        climbOut(w);
        expect(w.s.mode.kind).toBe("ground");
        expect(w.feet.y).toBeCloseTo(0, 5);
        expect(w.feet.x).toBeLessThan(3);
      });
    }
  });

  it("has the grown Elli take the jar from the floor, and the six-year-old only from the bench", () => {
    const s = start();
    const floor: Place = { location: "hut", x: 5.7, z: -6.7 };
    const bench: Place = { location: "hut", x: 5.1, z: -6.9, y: 0.45 };
    const takes = (at: Place) => offerAt(yard, s, at, { facing: NORTHWARD })?.id === "take:jar";
    expect(playing("adult", () => takes(floor))).toBe(true);
    expect(playing("child-6", () => takes(floor))).toBe(false);
    for (const id of EVERYONE) {
      playing(id, () => {
        // On the bench there is room for her under the roof and before the shelf, and the jar is in her reach.
        expect(roomFor(worldTerrain(yard, s.world), { x: bench.x - body.radius, y: 0.5, z: bench.z - body.radius }, { x: bench.x + body.radius, y: 0.45 + body.height, z: bench.z + body.radius })).toBe(true);
        expect(takes(bench)).toBe(true);
        // With the jar in hand, the same reach puts it back.
        const held = interact(yard, s, "take:jar", bench).state;
        expect(offerAt(yard, held, bench, { facing: NORTHWARD })?.id).toBe("shelve-jar");
        expect(interact(yard, held, "shelve-jar", bench).state.world.objects.jar).toEqual(s.world.objects.jar);
      });
    }
  });

  it("has the six-year-old lift the sack and the jar onto the blocks up to her chest, and the grown Elli only onto the lowest", () => {
    const s = start();
    const withSack = interact(yard, s, "take:sack", { location: "yard", x: 8, z: -2 }).state;
    const withJar = interact(yard, s, "take:jar", { location: "hut", x: 5.1, z: -6.9, y: 0.45 }).state;
    /** The blocks she sets what she carries on, standing before each and facing it. */
    const onto = (carrying: LevelState) =>
      BLOCKS.filter((h) => {
        const block = shape(`block-${cm(h)}`);
        const down = offerAt(yard, carrying, { location: "yard", x: block.at[0], z: ends(block, 2)[1] + 0.4 }, { facing: NORTHWARD });
        expect(down?.kind).toBe("put");
        // On its top, or else at her feet.
        expect([h, 0]).toContain(+(down!.place!.y ?? 0).toFixed(10));
        return down!.place!.y !== undefined;
      });
    // The grown Elli lifts a thing 0.35 m, as she always has; the six-year-old to her chest, 0.8 m.
    for (const carrying of [withSack, withJar]) {
      expect(playing("adult", () => onto(carrying))).toEqual([0.3]);
      expect(playing("child-6", () => onto(carrying))).toEqual([0.3, 0.45, 0.6]);
    }
    // And she takes it back from where she put it.
    playing("child-6", () => {
      const block = shape("block-60");
      const by: Place = { location: "yard", x: block.at[0], z: ends(block, 2)[1] + 0.4 };
      const down = offerAt(yard, withJar, by, { facing: NORTHWARD })!;
      const put = interact(yard, withJar, down.id, by, down.place!).state;
      expect(offerAt(yard, put, by, { facing: NORTHWARD })?.id).toBe("take:jar");
    });
  });

  it("has the door's handle, the table's top and the bell in every figure's reach from the ground", () => {
    const s = start();
    const carrying = interact(yard, s, "take:sack", { location: "yard", x: 8, z: -2 }).state;
    for (const id of EVERYONE) {
      playing(id, () => {
        expect(offerAt(yard, s, { ...BY_THE_DOOR, z: -3.5 }, { facing: NORTHWARD })?.id).toBe("open-hut-door");
        expect(offerAt(yard, carrying, { location: "hut", x: 7.5, z: -5.9 }, { facing: NORTHWARD })?.id).toBe("set-on-table");
        expect(offerAt(yard, s, BY_THE_BELL, { facing: EASTWARD })?.id).toBe("ring-bell");
      });
    }
  });
});
