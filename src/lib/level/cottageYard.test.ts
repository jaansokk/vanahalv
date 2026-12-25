// The invented cottage yard played through its pure steps: noticing which doors can be used, opening
// one without moving Elli, a shut door that blocks and an open one that doesn't, walking over a sill
// and back with the roof, the walls, the camera and the location agreeing at every step, pausing and
// turning back there, the carried sack, the changed door and the story's light unchanged by it, hiding
// behind the dresser and the bale, the blocked doorway, a room whose model can't be loaded, and
// restores and a resume on either side.
import { describe, expect, it } from "vitest";
import { ISO_OFFSET, SIDE_OFFSET } from "../controls";
import { ELLI } from "../traversal/body";
import { play, seconds, simOn, stick } from "../traversal/testing";
import { roomFor } from "../traversal/terrain";
import type { LevelState, Place, Spot } from "./contract";
import { closedOff, closedRooms, doorStates, heldShut, outsideOf, restartPlace, shownState, standable } from "./doors";
import yard from "./fixtures/cottage-yard.level";
import { lightAt } from "./light";
import { BODY, bodyOf, elliParts, nearest } from "./bodies";
import { caughtBy, freeRounds, moverAt, MOVERS, REACTION_S, restartRounds, roundsAt, stepRounds } from "./movers";
import { locate, locationAt } from "./place";
import { ROOM_LIGHT, glowShares, roomAt, roomsOf, shiningAt } from "./roomLight";
import { clearReach, reachPoint, stepToward, worldTerrain } from "./reach";
import { failAttempt, interact, offerAt, offers, restoreSave, returnToCheckpoint, snapshot, startLevel, type Offer } from "./state";
import { bandOf, hiddenIn, shotAt, shotPose } from "./turns";
import { validateLevel } from "./validate";

// These tests play Elli, whose body is the one in play.
const { height: HEIGHT, radius: RADIUS } = ELLI;

function start(choices: Record<string, string> = {}): LevelState {
  const started = startLevel(yard, choices);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}
const at = (x: number, z: number): Place => ({ location: locationAt(yard.locations, { x, z }) ?? "yard", x, z });
const FRONT_OUTSIDE = at(-8, -1.2);
const SOUTH = { x: 0, z: -1 };
const NORTH = { x: 0, z: 1 };
const ROOF = yard.shapes!.find((s) => s.id === "cottage-roof")!;
const BARN_ROOF = yard.shapes!.find((s) => s.id === "barn-roof")!;
const OVEN = new Set(["library:house_oven_stove"]);

/** Whether Elli's body fits standing at `p` among the shapes and the solid objects as `s` has them. */
const fits = (s: LevelState, p: Spot) => roomFor(worldTerrain(yard, s.world), { x: p.x - RADIUS, y: 0.05, z: p.z - RADIUS }, { x: p.x + RADIUS, y: HEIGHT, z: p.z + RADIUS });

function open(s: LevelState, door: string, from: Place, facing = SOUTH) {
  const o = offerAt(yard, s, from, { facing });
  expect(o?.id).toBe(`open-${door}`);
  return interact(yard, s, o!.id, from);
}

/** Walks Elli along `path` in steps of `step` metres, tracking her location as the runtime does. */
function walk(path: Spot[], location: string, step = 0.05) {
  const frames: { p: Spot; location: string; shot: ReturnType<typeof shotAt> }[] = [];
  let here = location;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
      here = locate(yard.locations, p, here);
      frames.push({ p, location: here, shot: shotAt(yard, here, p) });
    }
  }
  return frames;
}
/** How far the camera's shot is `room`'s: through a turn into it, as far as the turn has come, and else all or nothing. */
const into = (shot: ReturnType<typeof shotAt>, room: string) => (shot.turn ? (shot.places.to === room ? shot.blend : 1 - shot.blend) : shot.places.from === room ? 1 : 0);
const changes = (frames: { location: string }[]) => frames.filter((f, i) => i > 0 && f.location !== frames[i - 1]!.location).map((f) => f.location);

describe("the cottage yard", () => {
  it("is valid, with its rooms, doors, sills and the model the bake-house needs", () => {
    const v = validateLevel(yard, { file: "cottage-yard" });
    expect(v.problems).toEqual([]);
    expect(yard.locations.filter((l) => l.doors).map((l) => [l.id, l.doors])).toEqual([
      ["cottage", ["front-door", "side-door", "back-door"]],
      ["bake-house", ["bake-house-door"]],
      ["barn", ["barn-door", "barn-back-door"]],
    ]);
    expect(yard.turns!.map((t) => t.id)).toEqual(["front-sill", "side-sill", "bake-house-sill", "barn-sill"]);
  });

  it("offers to open a usable shut door, nothing for an open one or the barred one, and a door's interactions aren't consequential", () => {
    const s = start();
    expect(doorStates(yard, s)).toEqual([
      { id: "front-door", room: "cottage", shut: true, offered: ["open-front-door"], closed: false },
      { id: "side-door", room: "cottage", shut: false, offered: [], closed: false },
      { id: "back-door", room: "cottage", shut: true, offered: [], closed: false },
      { id: "bake-house-door", room: "bake-house", shut: true, offered: ["open-bake-house-door"], closed: false },
      { id: "barn-door", room: "barn", shut: true, offered: ["open-barn-door"], closed: false },
      { id: "barn-back-door", room: "barn", shut: false, offered: [], closed: false },
    ]);
    // Before the front door and before the barred back door.
    expect(offerAt(yard, s, FRONT_OUTSIDE, { facing: SOUTH })?.id).toBe("open-front-door");
    expect(offerAt(yard, s, at(-8, -8.9), { facing: NORTH })).toBeNull();
    // Nothing on offer anywhere is the back door's, so Elli never glances at it either.
    expect(offers(yard, s).some((o) => o.object === "back-door")).toBe(false);
    for (const i of yard.interactions!.filter((x) => "object" in x.target && x.target.object.endsWith("door"))) expect(i.consequential).toBeUndefined();
  });

  it("opens a door with Interact and leaves Elli on her side, with nothing saved, solved, ended or spent", () => {
    const s = start();
    const step = open(s, "front-door", FRONT_OUTSIDE);
    expect(step.events).toEqual([]);
    expect(step.state.world.objects["front-door"]).toMatchObject({ state: "open", yaw: 90 });
    expect(step.state.checkpoint).toBe(s.checkpoint);
    expect(step.state.world.solved).toEqual([]);
    expect(step.state.world.ending).toBeNull();
    expect(locationAt(yard.locations, FRONT_OUTSIDE)).toBe("yard");
    // Once open, it offers nothing more.
    expect(offerAt(yard, step.state, FRONT_OUTSIDE, { facing: SOUTH })).toBeNull();
  });

  it("blocks her body and her reach through a shut door, and lets both through an open one", () => {
    const s = start();
    const doorway = { x: -8, z: -2 };
    const inside = reachPoint({ x: -8, z: -3.2 });
    const feet = { x: -8, y: 0, z: -1.2 };
    expect(fits(s, doorway)).toBe(false);
    expect(clearReach(worldTerrain(yard, s.world), feet, inside)).toBe(false);
    const opened = open(s, "front-door", FRONT_OUTSIDE).state;
    expect(fits(opened, doorway)).toBe(true);
    expect(clearReach(worldTerrain(yard, opened.world), feet, inside)).toBe(true);
    // The barred back door never opens, and the side door stands open from the start.
    expect(fits(s, { x: -8, z: -8 })).toBe(false);
    expect(fits(s, { x: -4, z: -5 })).toBe(true);
  });

  it("holds her at a shut door however she moves, and lets her through an open one walking or jumping", () => {
    // Straight north in the iso view, through the front door's doorway at x = -8.
    const north = (jump = false) => stick(0.633, 0.774, jump);
    const hops = (i: number) => north(i % seconds(0.9) < 3);
    const s = start();
    const opened = open(s, "front-door", FRONT_OUTSIDE).state;
    const from = { x: -8, y: 0, z: -0.9 };
    for (const [intent, jumps] of [[north(), false], [hops, true]] as const) {
      const w = simOn(worldTerrain(yard, s.world), from, "iso", NORTH);
      const modes = new Set<string>();
      for (let i = 0; i < seconds(2.5); i++) {
        play(w, typeof intent === "function" ? intent(i) : intent, 1);
        modes.add(w.s.mode.kind);
      }
      // Up against the leaf and its handle, in the doorway at z = -2, and no further.
      expect(w.feet.z).toBeLessThan(-1.5);
      expect(w.feet.z).toBeGreaterThan(-2 + 0.04 + RADIUS - 0.05);
      expect(w.drives.some((d) => d.jumped)).toBe(jumps);
      // Never catching the leaf's top or the lintel, so never climbing over.
      expect(modes.has("hang") || modes.has("climb")).toBe(false);
      const through = play(simOn(worldTerrain(yard, opened.world), from, "iso", NORTH), intent, seconds(2.5));
      expect(through.feet.z).toBeLessThan(-3.5);
      expect(Math.abs(through.feet.x + 8)).toBeLessThan(0.3);
    }
  });

  it("over the sill, comes closer at the same angle and field of view as the room takes over the shot, and the location changes once", () => {
    const frames = walk([{ x: -8, z: -1 }, { x: -8, z: -4.2 }], "yard");
    expect(changes(frames)).toEqual(["cottage"]);
    const entered = frames.findIndex((f) => f.location === "cottage");
    expect(frames[entered]!.p.z).toBeCloseTo(-2.5, 5);
    let last = { hidden: -1, distance: Infinity };
    for (const f of frames) {
      const hidden = hiddenIn(f.shot, ROOF.hiddenFrom);
      // What sets the roof's fade going is how far the camera has come in: one measure for both.
      expect(hidden).toBeCloseTo(into(f.shot, "cottage"), 10);
      const pose = shotPose(f.shot, { x: f.p.x, y: 0.9, z: f.p.z });
      const d = { x: pose.position.x - pose.target.x, y: pose.position.y - pose.target.y, z: pose.position.z - pose.target.z };
      const distance = Math.hypot(d.x, d.y, d.z);
      expect(pose.fov).toBe(34);
      // The same sightline as the yard's, nearer.
      const full = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.y - 0.6, ISO_OFFSET.z);
      expect(d.x / distance).toBeCloseTo(ISO_OFFSET.x / full, 6);
      expect(d.y / distance).toBeCloseTo((ISO_OFFSET.y - 0.6) / full, 6);
      expect(hidden).toBeGreaterThanOrEqual(last.hidden);
      expect(distance).toBeLessThanOrEqual(last.distance + 1e-9);
      last = { hidden, distance };
    }
    expect(last.hidden).toBe(1);
    expect(last.distance).toBeCloseTo(Math.hypot(ISO_OFFSET.x, ISO_OFFSET.y - 0.6, ISO_OFFSET.z) * 0.75, 6);
  });

  it("holds still where Elli pauses on the sill, and turns back the same way without entering", () => {
    const there = walk([{ x: -8, z: -1 }, { x: -8, z: -2.4 }], "yard");
    const paused = there.at(-1)!;
    // Standing still: the same shot every frame.
    expect(shotAt(yard, paused.location, paused.p)).toEqual(paused.shot);
    const back = walk([paused.p, { x: -8, z: -1 }], paused.location);
    expect(changes([...there, ...back])).toEqual([]);
    expect(back.at(-1)!.shot.blend).toBe(0);
    // Turning back and forth by a hand's breadth across the half-metre mark moves her in once.
    let here = "yard";
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      const next = locate(yard.locations, { x: -8, z: -2.5 + (i % 2 ? 0.04 : -0.04) }, here);
      if (next !== here) seen.push(next);
      here = next;
    }
    expect(seen).toEqual(["cottage"]);
  });

  it("walks out through the side door and back in through the front, the camera and roof returning as she leaves", () => {
    const out = walk([{ x: -6.5, z: -5 }, { x: -2.5, z: -5 }], "cottage");
    expect(changes(out)).toEqual(["yard"]);
    expect(hiddenIn(out.at(-1)!.shot, ROOF.hiddenFrom)).toBe(0);
    expect(out.at(-1)!.shot.from.distance).toBe(1);
    const back = walk([{ x: -2.5, z: -1 }, { x: -8, z: -1 }, { x: -8, z: -4 }], "yard");
    expect(changes(back)).toEqual(["cottage"]);
  });

  it("in the side view, comes closer over the barn's sill on the lane, never pushing Elli across it", () => {
    const frames = walk([{ x: 14, z: 0 }, { x: 19, z: 0 }], "lane");
    expect(changes(frames)).toEqual(["barn"]);
    for (const f of frames) {
      expect(bandOf(f.shot)).toEqual({ center: 0, half: 0 });
      expect(hiddenIn(f.shot, BARN_ROOF.hiddenFrom)).toBeCloseTo(into(f.shot, "barn"), 10);
      const pose = shotPose(f.shot, { x: f.p.x, y: 0.9, z: 0 });
      expect(pose.fov).toBe(38);
      expect(pose.target.z).toBe(0);
    }
    const last = frames.at(-1)!.shot;
    expect(last.to.distance).toBe(0.8);
    const side = Math.hypot(SIDE_OFFSET.x, SIDE_OFFSET.y - 1.2, SIDE_OFFSET.z);
    const pose = shotPose(last, { x: 19, y: 0.9, z: 0 });
    expect(Math.hypot(pose.position.x - pose.target.x, pose.position.y - pose.target.y, pose.position.z - pose.target.z)).toBeCloseTo(side * 0.8, 6);
  });

  it("keeps the sack, the open door and the story's light across the sill, shading only the room", () => {
    let s = open(start(), "front-door", FRONT_OUTSIDE).state;
    // Bank the fire, a story event: the day moves on, and the playthrough saves by the hearth.
    const hearth = at(-10.4, -3.1);
    const bank = offerAt(yard, s, hearth, { facing: { x: -1, z: 0 } });
    expect(bank?.id).toBe("bank-fire");
    s = interact(yard, s, "bank-fire", hearth).state;
    expect(s.checkpoint).toBe("by-the-hearth");
    const nook = at(-6, -7.4);
    s = interact(yard, s, "take:sack", nook).state;
    expect(s.world.carrying).toBe("sack");
    const inside = lightAt(yard, s, at(-8, -3.5));
    const outside = lightAt(yard, s, at(-8, -1));
    expect(inside.time).toBe(outside.time);
    expect(inside.time).not.toBe("daytime");
    // No shade over the room: what is in it is lit by what shines in it, the banked hearth glowing low.
    expect([inside.dim, outside.dim]).toEqual([0, 0]);
    const lit = shiningAt(yard, s, inside.time, { x: -8, y: 0, z: -3.5 });
    expect(lit.find((l) => l.id === "hearth-fire")?.strength).toBeCloseTo(8 * 0.2);
    // Its fire, and the window that shows it in the yard, glow low with it, not out.
    expect(glowShares(yard, s, inside.time)["hearth-fire"]).toBeCloseTo(0.2);
    const glowing = (id: string) => [...(yard.shapes ?? []), ...(yard.objects ?? []).flatMap((o) => o.boxes ?? [])].filter((b) => b.glowsWith === id).length;
    expect([glowing("hearth-fire"), glowing("oven-fire"), glowing("lantern-light")]).toEqual([2, 1, 1]);
    // The room's own, all four of them: the hearth, the window, the doorway she came in by and the side door, which stands open.
    const cottage = roomAt(roomsOf(yard), -8, 1, -3.5);
    const own = lit.filter((l) => l.room === cottage);
    expect(own.map((l) => l.id)).toEqual(["hearth-fire", "window-light", "front-doorway", "side-doorway"]);
    expect(own.length).toBeLessThanOrEqual(ROOM_LIGHT.most);
    // The bake-house's oven and the barn's lantern shine on meanwhile, as anything that can be seen from here does.
    const others = lit.filter((l) => l.room !== cottage).map((l) => l.id);
    expect(others).toEqual(["oven-fire", "lantern-light", "barn-back-doorway"]);
    // Walking leaves the playthrough as it was: what she carries, the door and the story stay.
    const before = JSON.stringify(s);
    walk([{ x: -8, z: -3.5 }, { x: -8, z: -1 }, { x: -8, z: -3.5 }], "cottage");
    expect(JSON.stringify(s)).toBe(before);
  });

  it("lets Elli hide from the housekeeper behind the dresser, and from the farmhand behind the bale", () => {
    let s = open(start(), "front-door", FRONT_OUTSIDE).state;
    // Before the fire is banked the housekeeper minds the fire, not Elli, though she stands a metre from her.
    const t = REACTION_S + 3;
    const she = moverAt(yard.movers![0]!, "yard-start", t);
    const housekeeperAt = { location: "cottage", x: she.x, z: she.z + 1 };
    expect(caughtBy(yard, s, housekeeperAt, freeRounds(yard, "yard-start", t))).toBeNull();
    s = interact(yard, s, "bank-fire", at(-10.4, -3.1)).state;
    expect(caughtBy(yard, s, housekeeperAt, freeRounds(yard, "yard-start", t))?.by).toBe("housekeeper");
    // In the nook she is out of sight, within the housekeeper's reach as she passes the dresser.
    for (let sec = REACTION_S; sec < REACTION_S + 14; sec += 0.25) expect(caughtBy(yard, s, at(-6.1, -7.4), freeRounds(yard, "by-the-hearth", sec))).toBeNull();
    // The farmhand minds Elli only while she carries the sack, and not behind the bale.
    s = interact(yard, s, "take:sack", at(-6, -7.4)).state;
    const farmhandStart = { location: "barn", x: 24.4, z: 0 };
    expect(caughtBy(yard, s, farmhandStart, freeRounds(yard, "in-the-barn", REACTION_S))?.by).toBe("farmhand");
    expect(caughtBy(yard, s, at(21.3, 0), freeRounds(yard, "in-the-barn", REACTION_S + 3))).toBeNull();
    const dropped = { ...s, world: { ...s.world, carrying: null } };
    expect(caughtBy(yard, dropped, farmhandStart, freeRounds(yard, "in-the-barn", REACTION_S))).toBeNull();
  });

  it("has the housekeeper stop short of Elli in her way, in the room and just inside the side door, and turn back rather than hold her there", () => {
    const s = open(start(), "front-door", FRONT_OUTSIDE).state;
    const housekeeper = yard.movers!.find((m) => m.id === "housekeeper")!;
    for (const her of [at(-8, -5.4), at(-5.2, -5.25)]) {
      const body = elliParts({ x: her.x, y: 0, z: her.z });
      let r = restartRounds(yard, "by-the-hearth");
      let least = Infinity;
      let waited = 0;
      for (let i = 0; i < 60 * 20; i++) {
        r = stepRounds(yard, r, 1 / 60, s.world, body);
        const spot = roundsAt(yard, r).housekeeper!;
        least = Math.min(least, nearest(bodyOf("housekeeper", housekeeper.boxes, spot, spot.yaw), body[0]!));
        waited = Math.max(waited, r.going.housekeeper!.waited);
      }
      // Never into her, and held up by her at least once, never for longer than her patience.
      expect(least).toBeGreaterThan(0);
      expect(least).toBeLessThan(BODY.gap + 0.05);
      expect(waited).toBeGreaterThan(0.5);
      expect(waited).toBeLessThanOrEqual(MOVERS.patience);
    }
  });

  it("stops Elli at the barn's blocked back doorway without moving her out", () => {
    const s = start();
    expect(s.world.objects["barn-back-door"]?.state).toBe("open");
    expect(fits(s, { x: 25.9, z: 0 })).toBe(true);
    expect(fits(s, { x: 26.2, z: 0 })).toBe(false);
    const frames = walk([{ x: 24, z: 0 }, { x: 25.97, z: 0 }], "barn");
    expect(changes(frames)).toEqual([]);
    expect(frames.every((f) => f.shot.turn === null && f.shot.to.distance === 0.8)).toBe(true);
  });

  it("closes the bake-house when its oven can't be loaded: its door held shut, offering nothing, and Elli put outside it", () => {
    const closed = closedRooms(yard, OVEN);
    expect([...closed]).toEqual(["bake-house"]);
    let s = start();
    const before = offerAt(yard, s, at(2, -4.7), { facing: SOUTH });
    expect(before?.id).toBe("open-bake-house-door");
    expect(closedOff(yard, before!, closed)).toBe(true);
    expect(offerAt(yard, shownState(yard, s, closed), at(2, -4.7), { facing: SOUTH, withheld: (o) => closedOff(yard, o, closed) })).toBeNull();
    // A door opened before stays shut while its room is closed, and the playthrough keeps it open.
    s = open(s, "bake-house-door", at(2, -4.7)).state;
    const shown = heldShut(yard, s.world, closed);
    expect(shown.objects["bake-house-door"]).toMatchObject({ state: "shut", yaw: 0 });
    expect(s.world.objects["bake-house-door"]?.state).toBe("open");
    expect(fits(s, { x: 2, z: -5.5 })).toBe(true);
    expect(roomFor(worldTerrain(yard, shown), { x: 2 - RADIUS, y: 0.05, z: -5.5 - RADIUS }, { x: 2 + RADIUS, y: HEIGHT, z: -5.5 + RADIUS })).toBe(false);
    expect(doorStates(yard, s, closed).find((d) => d.id === "bake-house-door")).toEqual({ id: "bake-house-door", room: "bake-house", shut: true, offered: [], closed: true });
    // A restore or a resume inside puts her outside its door, on ground she can stand on; elsewhere as saved.
    const outside = outsideOf(yard, "bake-house")!;
    expect(outside).toMatchObject({ location: "yard", x: 2 });
    expect(outside.z).toBeCloseTo(-5.5 + 1.03, 6);
    expect(standable(yard, outside)).toBe(true);
    expect(restartPlace(yard, "in-the-bake-house", closed)).toEqual(outside);
    expect(restartPlace(yard, "in-the-bake-house", new Set())).toEqual({ location: "bake-house", x: 1, z: -7.3 });
    expect(restartPlace(yard, "by-the-hearth", closed)).toEqual({ location: "cottage", x: -10.2, z: -3 });
    // The other rooms play on.
    expect(doorStates(yard, s, closed).filter((d) => d.closed).map((d) => d.id)).toEqual(["bake-house-door"]);
  });

  it("lets Elli pick up again what she put down by a closed room's door", () => {
    const closed = closedRooms(yard, OVEN);
    const withheld = (o: Offer) => closedOff(yard, o, closed);
    let s = start();
    s = interact(yard, s, "take:sack", at(-5.6, -7.1)).state;
    const by = at(2, -5.1);
    const down = offerAt(yard, shownState(yard, s, closed), by, { facing: SOUTH, withheld });
    expect(down?.kind).toBe("put");
    s = interact(yard, s, down!.id, by, down!.place!).state;
    const place = s.world.objects.sack!.place as Place;
    expect(place.location).toBe("yard");
    // Within the room's margin, half a metre outside its wall.
    expect(place.z).toBeLessThan(-5);
    expect(offerAt(yard, shownState(yard, s, closed), by, { facing: SOUTH, withheld })?.id).toBe("take:sack");
  });

  it("never steps Elli through a door she opens, even to a handle set inside it", () => {
    // The step towards what she reaches for crosses the world as it stood: the shut door stops it.
    const feet = { x: -8, y: 0, z: -1.6 };
    const inside = { x: -8, z: -2.75 };
    const s = start();
    const opened = open(s, "front-door", FRONT_OUTSIDE).state;
    expect(stepToward(yard, worldTerrain(yard, s.world), feet, inside, () => true)).toBeNull();
    // Read after opening, the same step would have taken her onto the sill.
    expect(stepToward(yard, worldTerrain(yard, opened.world), feet, inside, () => true)!.z).toBeLessThan(-1.9);
    // From further off, the step towards the door's own handle still brings her to it, in the yard.
    const to = stepToward(yard, worldTerrain(yard, s.world), { x: -8, y: 0, z: -0.9 }, { x: -8, z: -2 }, () => true)!;
    expect(to.z).toBeGreaterThan(-1.9);
    expect(locationAt(yard.locations, to)).toBe("yard");
  });

  it("refuses a door's outcome that would end, save, fail or spend, and applies the rest", () => {
    const greedy = {
      ...yard,
      interactions: yard.interactions!.map((i) =>
        i.id === "open-front-door" ? { ...i, act: () => ({ say: "open-door", objects: { "front-door": { state: "open" }, sack: { place: { location: "yard", x: 0, z: 0 } } }, checkpoint: "on-the-lane", end: "sack-hung" }) } : i,
      ),
    } as typeof yard;
    const started = startLevel(greedy);
    if (!started.ok) throw new Error(started.message);
    const step = interact(greedy, started.state, "open-front-door", FRONT_OUTSIDE);
    expect(step.state.world.objects["front-door"]?.state).toBe("open");
    expect(step.state.world.objects.sack).toEqual(started.state.world.objects.sack);
    expect(step.state.world.ending).toBeNull();
    expect(step.state.checkpoint).toBe(started.state.checkpoint);
    expect(step.events.map((e) => e.kind)).toEqual(["said", "error"]);
    expect(step.events.at(-1)).toMatchObject({ message: expect.stringMatching(/can't end the level, save, change anything but doors/) });
  });

  it("restores and resumes on a settled side, with the doors as saved", () => {
    let s = open(start(), "front-door", FRONT_OUTSIDE).state;
    s = interact(yard, s, "bank-fire", at(-10.4, -3.1)).state;
    // Caught inside: back by the hearth, inside, with the front door open as it was saved.
    const caught = failAttempt(s, "housekeeper", "housekeeper-sees", { as: "capture", module: yard }).state;
    expect(caught.checkpoint).toBe("by-the-hearth");
    expect(caught.world.objects["front-door"]?.state).toBe("open");
    const inside = restartPlace(yard, caught.checkpoint, new Set());
    expect(shotAt(yard, inside.location, inside)).toMatchObject({ turn: null, blend: 0, places: { from: "cottage", to: "cottage" } });
    expect(hiddenIn(shotAt(yard, inside.location, inside), ROOF.hiddenFrom)).toBe(1);
    // A save made inside resumes inside, the door open.
    const resumed = restoreSave(yard, JSON.parse(JSON.stringify(snapshot(caught))));
    expect(resumed.ok && resumed.state.world.objects["front-door"]?.state).toBe("open");
    // Outside: the start, with the roof shown.
    const back = returnToCheckpoint(start()).state;
    const yardStart = restartPlace(yard, back.checkpoint, new Set());
    expect(hiddenIn(shotAt(yard, yardStart.location, yardStart), ROOF.hiddenFrom)).toBe(0);
  });
});
