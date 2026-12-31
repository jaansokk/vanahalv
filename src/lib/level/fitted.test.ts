// The invented fixtures fitted to Elli, a child of six: every interaction, in every fixture, is
// offered to her from ground she can stand on, swim over or dive through, and every thing to pick
// up from where she stands, since she picks nothing up while she swims, with room to spare. It runs
// the reach rules Interact runs
// (./state.ts `offerAt`) over each target from every spot around it. It does not walk the level, so
// whether she gets to those spots is each fixture's own test, and play's.
import { afterEach, describe, expect, it } from "vitest";
import { ADULT, ELLI, body, paced, setBody, sized, type Vec3 } from "../traversal/body";
import { CATCH_HIGH } from "../traversal/catch";
import { DIVE_FROM, FLOAT, JUMP, SWIM_FROM } from "../traversal/step";
import { roomFor, topAt, waterAt, type Terrain } from "../traversal/terrain";
import type { Id, LevelModule, LevelState, Place } from "./contract";
import animalMeadow from "./fixtures/animal-meadow.level";
import cottageYard from "./fixtures/cottage-yard.level";
import encounterTrail from "./fixtures/encounter-trail.level";
import ferryLanding from "./fixtures/ferry-landing.level";
import figureYard from "./fixtures/figure-yard.level";
import frozenLane from "./fixtures/frozen-lane.level";
import guidedWood from "./fixtures/guided-wood.level";
import hangCrossing from "./fixtures/hang-crossing.level";
import lanternBearer from "./fixtures/lantern-bearer.level";
import madeYard from "./fixtures/made-yard.level";
import mistCauseway from "./fixtures/mist-causeway.level";
import practiceYard from "./fixtures/practice-yard.level";
import starter from "./fixtures/starter.level";
import sluiceCrossing from "./fixtures/sluice-crossing.level";
import traversalCourse from "./fixtures/traversal-course.level";
import workYard from "./fixtures/work-yard.level";
import { DEFAULT_REACH, groundDistance, locationAt } from "./place";
import { FACE_CONE, REACH_HIGH, REACH_LIFT, clearReach, reachOf, reachPoint, tiptoeGain, worldTerrain } from "./reach";
import { hazardAt, interact, startLevel, targetPlace } from "./state";

afterEach(() => setBody(ELLI.scale));

/**
 * The room to spare a target must be offered with. Along a side lane, where she only walks one
 * line: from a stretch of it at least `lane` metres long. In a wider area: from at least `area`
 * square metres of ground. And everywhere with `height` metres of her reach left above it.
 */
const MARGIN = { lane: 0.3, area: 0.1, height: 0.05 } as const;
/** How finely the ground round a target is tried. */
const GRID = 0.05;

/**
 * The fixtures, each with the steps of its own that clear the way to a target before it is tried: at
 * the ferry landing the landing post's hook stands behind the wicket until she opens it.
 */
const FIXTURES: readonly { module: LevelModule; first?: readonly { id: Id; at: Place }[] }[] = [
  { module: figureYard },
  { module: practiceYard },
  { module: ferryLanding, first: [{ id: "open-wicket", at: { location: "landing", x: 18.2, z: 0 } }] },
  { module: cottageYard },
  { module: animalMeadow },
  { module: traversalCourse },
  { module: hangCrossing },
  { module: encounterTrail },
  { module: sluiceCrossing },
  { module: guidedWood },
  { module: mistCauseway },
  { module: madeYard },
  { module: workYard },
  { module: lanternBearer },
  { module: frozenLane },
  { module: starter },
];

/** Something Interact may be asked for: an interaction, or a thing to pick up. */
interface Target {
  id: string;
  place: Place;
  reach: number;
  consequential: boolean;
  own: Id | null;
  /** Whether it is a thing to pick up, which she does only on her feet. */
  take: boolean;
}

function targetsOf(module: LevelModule, state: LevelState): Target[] {
  const list: Target[] = [];
  for (const i of module.interactions ?? []) {
    const place = targetPlace(module, state.world, i.target);
    if (place) list.push({ id: i.id, place, reach: i.reach ?? DEFAULT_REACH, consequential: i.consequential === true, own: "object" in i.target ? i.target.object : null, take: false });
  }
  for (const o of module.objects ?? []) {
    const place = state.world.objects[o.id]?.place;
    if (o.carry && place && typeof place === "object") list.push({ id: `take:${o.id}`, place, reach: DEFAULT_REACH, consequential: false, own: o.id, take: true });
  }
  return list;
}

/** Where she can have her feet at `x`, `z`: standing on each top with room for her, or afloat, or under water where she can dive. */
function footings(module: LevelModule, state: LevelState, terrain: Terrain, x: number, z: number, side: boolean): { feet: Vec3; standing: boolean }[] {
  const r = body.radius * 0.95;
  const slopes = new Set(terrain.slopes.map((s) => s.id));
  const list: { feet: Vec3; standing: boolean }[] = [];
  for (const s of terrain.solids) {
    const y = topAt(s, x, z);
    if (y === null) continue;
    if (!roomFor(terrain, { x: x - r, y: y + 0.06, z: z - r }, { x: x + r, y: y + body.height, z: z + r }, new Set([s.id, ...slopes]))) continue;
    if (hazardAt(module, state, { x, y, z }) !== null) continue;
    const water = waterAt(terrain, { x, y: y + 0.01, z });
    if (!water || water.depth < sized(SWIM_FROM)) {
      list.push({ feet: { x, y, z }, standing: true });
      continue;
    }
    const afloat = water.surface - sized(FLOAT);
    list.push({ feet: { x, y: afloat, z }, standing: false });
    if (side && water.depth >= sized(DIVE_FROM)) for (let h = y; h < afloat; h += 0.1) list.push({ feet: { x, y: h, z }, standing: false });
  }
  return list;
}

/**
 * Whether `target` is in her reach from `feet`, with `MARGIN.height` to spare, facing it where it asks
 * to be faced. Afloat or under water, nothing is hers to pick up.
 */
function reaches(terrain: Terrain, target: Target, feet: Vec3, standing: boolean, side: boolean): boolean {
  if (target.take && !standing) return false;
  const d = groundDistance(target.place, feet);
  if (d > reachOf(target.reach)) return false;
  // On a lane she faces along it, and a consequential target must lie within the cone of the way she faces.
  if (side && target.consequential && d >= 0.05 && Math.abs(target.place.x - feet.x) / d < Math.cos((FACE_CONE * Math.PI) / 180)) return false;
  const point = reachPoint(target.place);
  // With room to spare above it: her reach, on her toes where she stands, less the margin.
  if (point.y - feet.y > sized(REACH_HIGH) + (standing ? tiptoeGain() : 0) - MARGIN.height) return false;
  return clearReach(terrain, feet, point, new Set(target.own ? [target.own] : []), standing);
}

/**
 * Whether `target` is offered to her from ground enough to come upon it: a stretch of a lane as long
 * as `enough.lane` metres, or `enough.area` square metres elsewhere. It stops looking once there is.
 */
function offered(module: LevelModule, state: LevelState, terrain: Terrain, target: Target, enough: { lane: number; area: number } = MARGIN): boolean {
  const reach = reachOf(target.reach);
  const lanes = module.locations.filter((l) => l.view === "side");
  const steps = Math.ceil(reach / GRID);
  let cells = 0;
  for (const lane of lanes) {
    let run = 0;
    for (let i = -steps; i <= steps; i++) {
      const x = target.place.x + i * GRID;
      const z = lane.lane ?? 0;
      const here = locationAt(module.locations, { x, z }) === lane.id && footings(module, state, terrain, x, z, true).some((f) => reaches(terrain, target, f.feet, f.standing, true));
      run = here ? run + 1 : 0;
      if (run * GRID >= enough.lane) return true;
    }
  }
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      const x = target.place.x + i * GRID;
      const z = target.place.z + j * GRID;
      const location = module.locations.find((l) => l.id === locationAt(module.locations, { x, z }));
      if (!location || location.view === "side") continue;
      if (footings(module, state, terrain, x, z, false).some((f) => reaches(terrain, target, f.feet, f.standing, false)) && ++cells * GRID * GRID >= enough.area) return true;
    }
  }
  return false;
}

/** The fixture's playthrough with its first steps taken. */
function prepared(f: (typeof FIXTURES)[number]): LevelState {
  const started = startLevel(f.module);
  if (!started.ok) throw new Error(started.message);
  let state = started.state;
  for (const step of f.first ?? []) state = interact(f.module, state, step.id, step.at).state;
  return state;
}

type Fixture = (typeof FIXTURES)[number];

/**
 * The targets of `fixtures` that aren't offered to her with room to spare, as `level target`. `scale`
 * puts a body of another size in play for the check, as the grown Elli's, to tell what the check tells.
 */
function unfitted(fixtures: readonly Fixture[] = FIXTURES, scale = ELLI.scale): string[] {
  setBody(scale);
  const short: string[] = [];
  for (const f of fixtures) {
    const state = prepared(f);
    const terrain = worldTerrain(f.module, state.world);
    for (const target of targetsOf(f.module, state)) {
      if (!offered(f.module, state, terrain, target)) short.push(`${f.module.id} ${target.id}`);
    }
  }
  setBody(ELLI.scale);
  return short;
}

describe("the fixtures, fitted to Elli", () => {
  it("covers all sixteen invented fixtures", () => {
    expect(FIXTURES.map((f) => f.module.id).sort()).toEqual(["animal-meadow", "cottage-yard", "encounter-trail", "ferry-landing", "figure-yard", "frozen-lane", "guided-wood", "hang-crossing", "lantern-bearer", "made-yard", "mist-causeway", "practice-yard", "sluice-crossing", "starter", "traversal-course", "work-yard"]);
  });

  it("offers her every interaction and every thing to pick up, with room to spare", () => {
    expect(body).toEqual(ELLI);
    expect(unfitted()).toEqual([]);
  });

  it("tells a level written for the grown Elli's reach from one fitted to hers", () => {
    // The traversal course as it was: its signs 1.2 m and its finish post 0.9 m off the lane.
    const off = (id: string, z: number) => (o: NonNullable<LevelModule["objects"]>[number]) => (o.id === id ? { ...o, at: { ...o.at, z }, solidIn: undefined } : o);
    const course: LevelModule = { ...traversalCourse, objects: traversalCourse.objects!.map(off("pond-sign", -1.2)).map(off("bank-sign", -1.2)).map(off("finish-post", -0.9)) };
    expect(unfitted([{ module: course }])).toEqual(["traversal-course read-pond-sign", "traversal-course read-bank-sign", "traversal-course finish"]);
    // A body the grown Elli's size was offered each of them from one spot only.
    expect(unfitted([{ module: course }], ADULT.scale)).toEqual(["traversal-course read-pond-sign", "traversal-course read-bank-sign", "traversal-course finish"]);
    // The ferry landing with its hook where it was, 1.6 m up: beyond her toes, within the reach of a body the grown Elli's size.
    const high = (i: NonNullable<LevelModule["interactions"]>[number]) => (i.id === "hang-landing" && "place" in i.target ? { ...i, target: { place: { ...i.target.place, y: 1.6 } } } : i);
    const landing: Fixture = { ...FIXTURES.find((f) => f.module === ferryLanding)!, module: { ...ferryLanding, interactions: ferryLanding.interactions!.map(high) } };
    expect(unfitted([landing])).toEqual(["ferry-landing hang-landing"]);
    expect(unfitted([landing], ADULT.scale)).toEqual([]);
  });

  it("has her on her toes for the ferry landing's hook and its carved beam, which she can't reach flat-footed", () => {
    const state = prepared(FIXTURES.find((f) => f.module === ferryLanding)!);
    const terrain = worldTerrain(ferryLanding, state.world);
    const target = (id: string) => targetsOf(ferryLanding, state).find((t) => t.id === id)!;
    for (const [id, feet] of [
      ["hang-landing", { x: 18.9, y: 0, z: 0 }],
      ["read-beam", { x: -9.8, y: 0, z: -6 }],
    ] as const) {
      const point = reachPoint(target(id).place);
      // Above her flat-footed reach, 1.52 m, and within what her toes add, to 1.65 m.
      expect(point.y).toBeGreaterThan(sized(REACH_HIGH));
      expect(point.y).toBeLessThanOrEqual(sized(REACH_HIGH) + tiptoeGain() - MARGIN.height);
      expect(clearReach(terrain, feet, point, new Set(), false)).toBe(false);
      expect(clearReach(terrain, feet, point, new Set(), true)).toBe(true);
    }
    // Both are well under the grown Elli's flat-footed reach, 2.2 m, as they were when they were higher.
    for (const id of ["hang-landing", "read-beam"]) expect(reachPoint(target(id).place).y).toBeLessThan(REACH_HIGH);
  });

  it("hangs the practice yard's bell and the cottage's sack within her flat-footed reach", () => {
    for (const [module, id] of [[practiceYard, "hang-bell"], [cottageYard, "hang-sack"]] as const) {
      const place = targetPlace(module, prepared({ module }).world, module.interactions!.find((i) => i.id === id)!.target)!;
      expect((place.y ?? 0) + REACH_LIFT).toBeLessThanOrEqual(sized(REACH_HIGH));
    }
  });

  it("puts the traversal course's loft edge in her catch from the ground, with 0.1 m to spare", () => {
    const loft = traversalCourse.shapes!.find((s) => s.id === "loft")!;
    const edge = loft.at[1] + loft.size[1] / 2;
    expect(edge).toBe(2.4);
    // How high her feet rise in a jump, 1.11 m, and the highest edge above them she catches, 1.45 m.
    const leap = paced(JUMP) ** 2 / (2 * 9.81);
    expect(leap + sized(CATCH_HIGH)).toBeCloseTo(2.562, 3);
    expect(edge).toBeLessThanOrEqual(leap + sized(CATCH_HIGH) - 0.1);
  });

  it("stands the traversal course's finish post on the lane, where she runs up against it facing it", () => {
    const state = prepared({ module: traversalCourse });
    const post = traversalCourse.objects!.find((o) => o.id === "finish-post")!;
    expect(post.at.z).toBe(0);
    expect(post.solidIn).toEqual(["rest"]);
    // Stopped by the post, her middle is her own radius and half the post's width from its middle.
    const stopped = { x: post.at.x - 0.075 - body.radius - 0.01, y: 0, z: 0 };
    const finish = targetsOf(traversalCourse, state).find((t) => t.id === "finish")!;
    const terrain = worldTerrain(traversalCourse, state.world);
    expect(reaches(terrain, finish, stopped, true, true)).toBe(true);
    expect(offered(traversalCourse, state, terrain, finish, { lane: 0.6, area: Infinity })).toBe(true);
  });
});
