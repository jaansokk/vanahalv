// Checks a level module before it is played: its format and revision, every id and reference, its
// assets, geometry, initial state for each supported variation, checkpoints, endings and strings.
// The result is plain data, one per level revision, for the runtime to refuse a broken level and
// for an eligibility check to combine with availability and permissions. See ./README.md.

import { ASSETS } from "../casting";
import { HAT_FILLS, type HatFill } from "../figures/held";
import { findThing, layersOf, PEOPLE, THINGS } from "../made/catalogue";
import { isTimeOfDay, isWeather } from "../timeOfDay";
import { SNOW_LOADS, WALK_INS, type WalkIn } from "../walkIn";
import { bearsOf, LEVEL_FORMAT, type Area, type BuildingDef, type Id, type LevelModule, type LevelState, type ObjectBox, type ObjectDef, type Place, type ShapeDef, type Spot, type SweepDef, type WorldState } from "./contract";
import { body, sized } from "../traversal/body";
import { iceOf, isOn, MIRRORS } from "../traversal/ice";
import { swimsAt, wetsBasket } from "../traversal/step";
import { bounds, groundBelow, roomFor, segmentBlocked, terrainOf, waterAt } from "../traversal/terrain";
import { palmsOn, WIDEST } from "./bearing";
import { bodyOf, BODY, figureParts, heights, nearest } from "./bodies";
import { COMPANION_HEIGHT, companyGround, heightIn, placesBeside } from "./companions";
import { TURN } from "./daylight";
import { doorMiddle, nearestEdge, outsideDoor, standable } from "./doors";
import { wallHiddenFrom } from "./fading";
import { groundOf, laneAt, onHerLane, WALKS } from "./ground";
import { LEAVES, wayOff } from "./leaving";
import { MAX_DIM } from "./light";
import { GUIDANCE_TRIAL, GUIDE, wallsOfAir } from "./guidance";
import { checkLandscape } from "./landscape/check";
import { MOMENTS, quotesIn } from "./moments";
import { along, moverParts, restartRounds, roundsAt } from "./movers";
import { ROOM_LIGHT, roomsOf, sourceRoom } from "./roomLight";
import { basketNow } from "./onArm";
import { AWAY } from "./turns";
import { DEFAULT_REACH, groundDistance, inArea, locationAt, LOCATION_MARGIN } from "./place";
import { booksSeen, clearReach, ownerOf, REACH_HIGH, REACH_LIFT, reachOf, reachPoint, tiptoeGain, worldTerrain } from "./reach";
import { readIn } from "./passages";
import { PACE, PAGE_LINES, PAGE_MOST, linesOf, pairPhrases, phrasesOf } from "./reading";
import { contextOf, isFailureKind, isJson, isStays, startLevel } from "./state";
import { HOLDS, sizeOf } from "./holding";
import { SETS } from "./setDown";
import { WORK } from "./work";
import { beforeSeat, SIT } from "./sitting";
import { SWEEPS, fairFrom, readSweeps, spineOf, stillSweeps, sweptBy } from "./sweeps";

export type ProblemCode =
  /** The module, or a part of it, isn't the shape the format asks for. */
  | "malformed"
  /** Written for a level format this runtime doesn't read. */
  | "unsupported-format"
  | "bad-revision"
  | "bad-id"
  | "duplicate-id"
  /** The module's id isn't its file's name. */
  | "id-mismatch"
  | "unknown-reference"
  | "missing-asset"
  | "bad-geometry"
  | "bad-initial-state"
  | "bad-checkpoint"
  | "no-ending"
  | "bad-variation"
  | "missing-string"
  /** Traversal terrain the runtime can't play: water that is solid or caught, a grip that can't hold, a slide with no slope. */
  | "bad-terrain"
  /** A behaviour function threw, or returned something other than it should, on the initial state. */
  | "behaviour-error"
  /** A passage whose permission and content disagree, or whose readings or review are malformed. */
  | "bad-passage"
  /** A room's door that isn't an object in its wall, written shut, or one that would end or spend something. */
  | "bad-door"
  /** Guidance that leads nowhere the level has, through a wall or a hazard, to a target never offered, or with its timings out of order. */
  | "bad-guidance"
  /** A mover whose way runs through something always there, a solid shape or a figure, so its body could never walk it. */
  | "bad-mover"
  /** A sweep whose numbers can't be played, that no jump could clear over enough of its length, or whose arc isn't clear, level ground. */
  | "bad-sweep"
  /** A companion that couldn't stand where it waits or by a checkpoint, or that starts as nothing the runtime knows. */
  | "bad-companion"
  /** A moment that couldn't finish, holds Elli too long, or has companions stand or walk where they can't. */
  | "bad-moment"
  /** A building across another or across something of the level's, or a doorway of one that Elli can't walk through. */
  | "bad-building"
  /** A book that isn't one, holds no pages or a page of another's, has a page too long to show, or lies where Elli can't stand and reach it. */
  | "bad-book"
  /** A landscape that names what isn't there, draws a shape two ways, or has an area or a number that can't be. */
  | "bad-landscape";

export interface LevelProblem {
  code: ProblemCode;
  /** Where in the module, such as `interactions[2].target`. */
  path: string;
  message: string;
}

/** Something in a level that stands in for what isn't made yet. It never keeps a level from being played. */
export interface LevelTemporary {
  path: string;
  message: string;
}

/** A level revision's check: whether it can be played, why not, and what it supports. */
export interface LevelValidation {
  level: Id | null;
  revision: number | null;
  format: number | null;
  ok: boolean;
  problems: LevelProblem[];
  /** What is temporary: the places held for buildings not built yet, and the stand-in parts of those it uses. Left out where nothing is. */
  temporary?: LevelTemporary[];
  /** The languages its strings cover, the default first. */
  languages: string[];
  /** Each variation's options. */
  variations: Record<Id, string[]>;
  endings: Id[];
}

/** What a module may ask of a made thing or person: what a person can do, and which of that ends on the ground. */
interface MadeEntry {
  figure: boolean;
  moves?: readonly string[];
  lies?: readonly string[];
  /** How high the seat is that a person who can `sit` sits down on, in metres. */
  seat?: number;
  /** What it can bear something by: its movements done with both arms alone. */
  bears?: readonly string[];
}

/** The models a module may name. */
export interface AssetCatalog {
  /** The asset library's models by id, and whether each is a figure, which an actor needs. */
  library: ReadonlyMap<string, { figure: boolean }>;
  /** The made things and people by id, and what each person can do (../made/catalogue.ts). None by default. */
  made?: ReadonlyMap<string, MadeEntry>;
  /** The buildings a level can put down: `WALK_INS` by default. */
  buildings?: readonly WalkIn[];
}

export const LIBRARY_CATALOG: AssetCatalog = {
  library: new Map(ASSETS.map((a) => [a.id, { figure: a.category === "character" }])),
  made: new Map<string, MadeEntry>([
    ...THINGS.map((t) => [t.id, { figure: false }] as const),
    ...PEOPLE.map((p) => [p.id, { figure: true, moves: Object.keys(p.moves), lies: Object.keys(p.moves).filter((m) => p.moves[m]!.lies), seat: p.moves.sit?.seat, bears: Object.keys(p.moves).filter((m) => p.moves[m]!.arms) }] as const),
  ]),
};

export interface ValidateOptions {
  catalog?: AssetCatalog;
  /** The id its file's name gives, `ID.level.ts`, which the module's id must match. */
  file?: Id;
}

const GESTURES = Object.keys(WORK);

/** How near and how far a location's camera may stand, as a share of its view's distance. */
export const MIN_DISTANCE = 0.5;
export const MAX_DISTANCE = 1.25;

/** How thick ice may be, how high over the ground its top may lie, and the least width of it, in metres. */
const ICE_THICK = 0.3;
const ICE_OVER = 0.03;
const ICE_LEAST = 0.6;

/** The steepest slope Elli walks, and the steepest she slides down, in degrees. */
export const MAX_WALK = 40;
export const MAX_SLIDE = 60;

/** Whether two areas share more than an edge. */
const overlaps = (a: { x: readonly [number, number]; z: readonly [number, number] }, b: { x: readonly [number, number]; z: readonly [number, number] }) =>
  a.x[0] < b.x[1] && a.x[1] > b.x[0] && a.z[0] < b.z[1] && a.z[1] > b.z[0];

/** Ids: lowercase letters, digits and single hyphens, starting with a letter. */
export const ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** The variations the runtime itself reads, and the options each accepts. */
const RUNTIME_VARIATIONS: Record<string, { check: (v: string) => boolean; what: string }> = {
  time: { check: isTimeOfDay, what: "a time of day" },
  weather: { check: isWeather, what: "a weather" },
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every(isNumber) && (v[0] as number) < (v[1] as number);
const isTriple = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && v.every(isNumber);

/**
 * Checks `candidate`, a module's default export, without trusting its types. A level is written for
 * Elli, so every rule here that measures from a body measures from hers, the body in play
 * (../traversal/body.ts).
 */
export function validateLevel(candidate: unknown, options: ValidateOptions = {}): LevelValidation {
  const catalog = options.catalog ?? LIBRARY_CATALOG;
  const problems: LevelProblem[] = [];
  const add = (code: ProblemCode, path: string, message: string) => problems.push({ code, path, message });
  const m = isRecord(candidate) ? candidate : {};
  const result: LevelValidation = {
    level: typeof m.id === "string" ? m.id : null,
    revision: typeof m.revision === "number" ? m.revision : null,
    format: typeof m.format === "number" ? m.format : null,
    ok: false,
    problems,
    languages: [],
    variations: {},
    endings: [],
  };
  const done = () => ({ ...result, ok: problems.length === 0 });
  if (!isRecord(candidate)) {
    add("malformed", "", "A level module's default export must be an object.");
    return done();
  }
  // An older or newer format can be shaped differently, so nothing else is checked against this one.
  if (m.format !== LEVEL_FORMAT) {
    add(
      "unsupported-format",
      "format",
      typeof m.format === "number"
        ? `${result.level ?? "The module"} is written for level format ${m.format}; this runtime reads format ${LEVEL_FORMAT}.`
        : `${result.level ?? "The module"} doesn't name its level format; this runtime reads format ${LEVEL_FORMAT}.`,
    );
    return done();
  }

  // Every id names one thing in the level.
  const ids = new Map<string, string>();
  const claim = (id: unknown, path: string): id is string => {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) {
      add("bad-id", path, `${JSON.stringify(id)} isn't an id: use lowercase letters, digits and single hyphens, starting with a letter.`);
      return false;
    }
    const first = ids.get(id);
    if (first) {
      add("duplicate-id", path, `"${id}" already names ${first}.`);
      return false;
    }
    ids.set(id, path);
    return true;
  };
  const list = (key: string, required: boolean): unknown[] => {
    const v = m[key];
    if (v === undefined && !required) return [];
    if (!Array.isArray(v)) {
      add("malformed", key, `${key} must be a list.`);
      return [];
    }
    return v;
  };
  // Text keys used where the module states them, checked against every language once all are known.
  const texts: { key: string; path: string }[] = [];
  const text = (key: unknown, path: string) => {
    if (typeof key !== "string" || key === "") add("malformed", path, "A text key must be a non-empty string.");
    else texts.push({ key, path });
  };
  /** Why an attempt failed: a line, or `true` for none. */
  const failText = (key: unknown, path: string) => {
    if (key !== true) text(key, path);
  };
  /** The moment a failure stages first, if any. */
  const momentNamed = (id: unknown, path: string) => {
    if (id !== undefined && !(Array.isArray(m.moments) && m.moments.some((x) => isRecord(x) && x.id === id))) add("unknown-reference", path, `There is no moment ${JSON.stringify(id)}.`);
  };
  const fn = (v: unknown, path: string, required: boolean) => {
    if (v === undefined && !required) return;
    if (typeof v !== "function") add("malformed", path, required ? "It must be a function." : "It must be a function, if given.");
  };
  const area = (v: unknown, path: string): boolean => {
    if (isRecord(v) && isPair(v.x) && isPair(v.z)) return true;
    add("bad-geometry", path, "An area needs x and z, each [from, to] with from below to.");
    return false;
  };
  const spot = (v: unknown, path: string): v is Spot => {
    if (isRecord(v) && isNumber(v.x) && isNumber(v.z) && (v.y === undefined || isNumber(v.y))) return true;
    add("bad-geometry", path, "A spot needs numbers x and z, and y if given.");
    return false;
  };
  /** The boxes that glow with a light source, checked against the sources once they are all known. */
  const glowing: { id: unknown; path: string }[] = [];
  const box = (v: unknown, path: string) => {
    if (isRecord(v) && v.glowsWith !== undefined) {
      if (typeof v.glow !== "string") add("malformed", `${path}.glowsWith`, "Only a box with a glow glows with a light source.");
      else glowing.push({ id: v.glowsWith, path: `${path}.glowsWith` });
    }
    if (isRecord(v) && isTriple(v.at) && isTriple(v.size) && v.size.every((s) => s > 0) && (v.colour === undefined || typeof v.colour === "string") && (v.glow === undefined || typeof v.glow === "string")) return;
    add("bad-geometry", path, "A box needs at and size, each [x, y, z], with every size above 0, and a colour and a glow only as CSS colours.");
  };
  const strings = (v: unknown, path: string) => {
    if (v !== undefined && !(Array.isArray(v) && v.every((s) => typeof s === "string"))) add("malformed", path, "It must be a list of strings, if given.");
  };

  // Identity and revision.
  if (claim(m.id, "id") && options.file !== undefined && m.id !== options.file) {
    add("id-mismatch", "id", `The module's id "${m.id}" must match its file's name, ${options.file}.level.ts.`);
  }
  const revision = m.revision;
  if (!(typeof revision === "number" && Number.isInteger(revision) && revision >= 1)) add("bad-revision", "revision", "The revision must be a whole number from 1.");
  const froms = new Set<number>();
  list("restores", false).forEach((r, i) => {
    const path = `restores[${i}]`;
    if (!isRecord(r) || !(typeof r.from === "number" && Number.isInteger(r.from) && r.from >= 1)) return add("bad-revision", path, "A restore names an earlier revision, a whole number from 1.");
    if (typeof revision === "number" && r.from >= revision) add("bad-revision", `${path}.from`, `Revision ${revision} can only restore saves from earlier revisions, not ${r.from}.`);
    if (froms.has(r.from)) add("bad-revision", `${path}.from`, `Revision ${r.from} is listed twice.`);
    froms.add(r.from);
    fn(r.upgrade, `${path}.upgrade`, false);
  });

  // Languages and strings.
  const languages = Array.isArray(m.languages) ? m.languages : [];
  if (languages.length === 0 || !languages.every((l) => typeof l === "string" && l !== "") || new Set(languages).size !== languages.length) {
    add("malformed", "languages", "List each language its strings cover, at least one, once each, the default first.");
  }
  result.languages = languages.filter((l): l is string => typeof l === "string");
  const table = isRecord(m.strings) ? m.strings : {};
  if (!isRecord(m.strings)) add("malformed", "strings", "Strings must be an object of each language's strings.");
  for (const lang of result.languages) {
    const s = table[lang];
    if (!isRecord(s) || !Object.values(s).every((t) => typeof t === "string")) add("malformed", `strings.${lang}`, `The strings for ${lang} must map keys to text.`);
  }
  text(m.title, "title");

  // Variations, and what each may change.
  const variationIds = new Set<string>();
  const changeLists: { ids: string[]; path: string }[] = [];
  list("variations", false).forEach((v, i) => {
    const path = `variations[${i}]`;
    if (!isRecord(v)) return add("malformed", path, "A variation must be an object.");
    if (typeof v.id !== "string" || !ID_PATTERN.test(v.id) || variationIds.has(v.id)) return add("bad-variation", `${path}.id`, `${JSON.stringify(v.id)} isn't a unique variation id.`);
    variationIds.add(v.id);
    if (v.scope !== "playthrough") add("bad-variation", `${path}.scope`, `The runtime supports variations chosen once per playthrough, not ${JSON.stringify(v.scope)}.`);
    const opts: unknown[] = Array.isArray(v.options) ? v.options : [];
    if (opts.length === 0 || !opts.every((o) => typeof o === "string") || new Set(opts).size !== opts.length) {
      return add("bad-variation", `${path}.options`, "A variation lists its options, at least one, once each.");
    }
    if (!opts.some((o) => o === v.default)) add("bad-variation", `${path}.default`, `The default ${JSON.stringify(v.default)} isn't one of its options.`);
    const known = RUNTIME_VARIATIONS[v.id];
    for (const o of opts as string[]) if (known && !known.check(o)) add("bad-variation", `${path}.options`, `"${o}" isn't ${known.what} the runtime can show.`);
    if (v.localTime !== undefined && typeof v.localTime !== "boolean") add("bad-variation", `${path}.localTime`, "localTime is true or false.");
    if (v.localTime === true && v.id !== "time") add("bad-variation", `${path}.localTime`, "Only the time of day can follow the player's local time.");
    if (v.changes !== undefined) {
      if (!Array.isArray(v.changes) || !v.changes.every((c) => typeof c === "string")) add("bad-variation", `${path}.changes`, "changes lists the movers and objects the variation may change, by id.");
      else changeLists.push({ ids: v.changes as string[], path: `${path}.changes` });
    }
    result.variations[v.id] = opts as string[];
  });

  // Locations, which everything else stands in.
  const locations = new Map<string, Record<string, unknown>>();
  let rooms = 0;
  list("locations", true).forEach((l, i) => {
    const path = `locations[${i}]`;
    if (!isRecord(l)) return add("malformed", path, "A location must be an object.");
    if (claim(l.id, `${path}.id`)) locations.set(l.id, l);
    text(l.name, `${path}.name`);
    if (l.kind !== "exterior" && l.kind !== "interior") add("malformed", `${path}.kind`, 'A location is "exterior" or "interior".');
    if (l.view !== "iso" && l.view !== "side") add("malformed", `${path}.view`, 'A location\'s view is "iso" or "side".');
    const fits = area(l.area, `${path}.area`);
    if (l.lane !== undefined && (!isNumber(l.lane) || l.view !== "side")) add("bad-geometry", `${path}.lane`, "Only a side view has a lane: the z Elli walks along, in metres.");
    const lane = isNumber(l.lane) ? l.lane : 0;
    if (l.view === "side" && fits && isRecord(l.area) && isPair(l.area.z) && (lane < l.area.z[0] || lane > l.area.z[1])) {
      add("bad-geometry", `${path}.lane`, `The lane, at z ${lane}, lies outside the location.`);
    }
    if (l.distance !== undefined && !(isNumber(l.distance) && l.distance >= MIN_DISTANCE && l.distance <= MAX_DISTANCE)) {
      add("bad-geometry", `${path}.distance`, `The camera's distance is a share of its view's, from ${MIN_DISTANCE} to ${MAX_DISTANCE}.`);
    }
    strings(l.doors, `${path}.doors`);
    if (l.ceiling !== undefined) {
      if (l.kind !== "interior") add("bad-geometry", `${path}.ceiling`, "Only an interior has a ceiling, which makes it a room.");
      else if (!(isNumber(l.ceiling) && l.ceiling >= MIN_CEILING && l.ceiling <= MAX_CEILING)) add("bad-geometry", `${path}.ceiling`, `A ceiling is from ${MIN_CEILING} to ${MAX_CEILING} m above the ground.`);
      else rooms++;
    }
    if (l.needs !== undefined && !Array.isArray(l.needs)) add("malformed", `${path}.needs`, "needs lists library models, each library:ID.");
    if ((l.doors !== undefined || l.needs !== undefined) && l.kind !== "interior") add("bad-door", path, "Only an interior has doors and models it needs.");
    if (Array.isArray(l.needs) && l.needs.length > 0 && !(Array.isArray(l.doors) && l.doors.length > 0)) {
      add("bad-door", `${path}.needs`, "A room that needs models has a door, which stays shut if they can't be loaded.");
    }
  });
  if (locations.size === 0 && problems.every((p) => p.path !== "locations")) add("malformed", "locations", "A level needs at least one location.");
  const standsIn = (location: unknown, at: unknown, path: string) => {
    const l = typeof location === "string" ? locations.get(location) : undefined;
    if (!l) return add("unknown-reference", `${path}.location`, `There is no location ${JSON.stringify(location)}.`);
    if (spot(at, `${path}.at`) && isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && !inArea(l.area as never, at)) {
      add("bad-geometry", `${path}.at`, `(${at.x}, ${at.z}) is outside the location "${location as string}".`);
    }
  };

  // Traversal terrain: what the runtime can play. See ./README.md.
  const terrain = (s: Record<string, unknown>, path: string) => {
    for (const key of ["water", "slippery"]) {
      if (s[key] !== undefined && typeof s[key] !== "boolean") add("malformed", `${path}.${key}`, `${key} is true or false.`);
    }
    if (s.grip !== undefined && s.grip !== "ledge" && s.grip !== "branch") add("malformed", `${path}.grip`, 'grip is "ledge" or "branch".');
    const water = s.water === true;
    const solid = !water && s.solid !== false;
    if (water && s.solid === true) add("bad-terrain", `${path}.solid`, "Water isn't solid: leave solid out, and put solid ground under it.");
    if (water && s.grip !== undefined) add("bad-terrain", `${path}.grip`, "Water can't be caught.");
    if (water && s.slope !== undefined) add("bad-terrain", `${path}.slope`, "Water's surface is level, so water can't slope.");
    if (!water && !solid && s.grip !== undefined) add("bad-terrain", `${path}.grip`, "Only a solid shape can be caught.");
    if (!water && s.grip !== undefined && s.slope !== undefined) add("bad-terrain", `${path}.grip`, "A slope's edges can't be caught: catch an untilted shape.");
    if (s.slippery === true && s.slope === undefined) add("bad-terrain", `${path}.slippery`, "A slide needs a slope to run down: give the shape a slope.");
    if (s.slippery === true && !water && !solid) add("bad-terrain", `${path}.slippery`, "Only a solid slope can be slid down.");
    if (s.ice !== undefined) ice(s, path);
    if (s.slope === undefined) return;
    const slope = s.slope;
    if (!isRecord(slope) || !["+x", "-x", "+z", "-z"].includes(slope.down as string) || !isNumber(slope.degrees)) {
      return add("malformed", `${path}.slope`, 'A slope is { down, degrees }, down being "+x", "-x", "+z" or "-z".');
    }
    const most = s.slippery === true ? MAX_SLIDE : MAX_WALK;
    if (slope.degrees <= 0 || slope.degrees > most) {
      add(
        "bad-geometry",
        `${path}.slope.degrees`,
        s.slippery === true
          ? `A slide is more than 0° and at most ${MAX_SLIDE}°, or Elli falls rather than slides.`
          : `A slope Elli walks is more than 0° and at most ${MAX_WALK}°: make a steeper one slippery to slide down.`,
      );
    }
    // In a side view Elli keeps to the lane, so a slope there must fall along it.
    if ((slope.down === "+z" || slope.down === "-z") && isTriple(s.at) && isTriple(s.size)) {
      const across = { x: [s.at[0] - s.size[0] / 2, s.at[0] + s.size[0] / 2], z: [s.at[2] - s.size[2] / 2, s.at[2] + s.size[2] / 2] } as const;
      for (const [id, l] of locations) {
        if (l.view === "side" && isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && overlaps(across, l.area as never)) {
          add("bad-terrain", `${path}.slope.down`, `In the side view of "${id}" Elli keeps to the lane: a slope there falls along it, "+x" or "-x".`);
        }
      }
    }
  };

  // Level ice: a thin solid shape that lies on the ground, whose light sources are looked up once those are known.
  const mirrored: { id: unknown; path: string }[] = [];
  const ice = (s: Record<string, unknown>, path: string) => {
    if (s.ice !== true && !isRecord(s.ice)) return add("malformed", `${path}.ice`, "ice is true, or { mirrors, leaf }.");
    const bad = (message: string) => add("bad-terrain", `${path}.ice`, message);
    if (s.water === true) bad("Water isn't ice: give it a shape of its own over the ground.");
    else if (s.solid === false) bad("Ice is solid, or nobody could stand on it.");
    if (s.slope !== undefined || s.slippery === true || s.grip !== undefined) bad("Ice lies level, and can't be caught: leave out slope, slippery and grip. A slope to slide down is slippery without ice.");
    if (isRecord(s.ice)) {
      const { mirrors, leaf } = s.ice;
      strings(mirrors, `${path}.ice.mirrors`);
      (Array.isArray(mirrors) ? mirrors : []).forEach((id, i) => mirrored.push({ id, path: `${path}.ice.mirrors[${i}]` }));
      if (Array.isArray(mirrors) && mirrors.length > MIRRORS) add("bad-terrain", `${path}.ice.mirrors`, `Ice gives back at most ${MIRRORS} light sources.`);
      if (leaf !== undefined && spot(leaf, `${path}.ice.leaf`) && isTriple(s.at) && isTriple(s.size) && !isOn(iceOf("", s.at, s.size), leaf.x, leaf.z)) add("bad-terrain", `${path}.ice.leaf`, "Its leaf lies outside it: put it nearer its middle.");
    }
    if (!isTriple(s.at) || !isTriple(s.size)) return;
    const [at, size] = [s.at, s.size];
    if (size[1] > ICE_THICK) bad(`Ice is at most ${ICE_THICK} m thick.`);
    if (Math.min(size[0], size[2]) < ICE_LEAST) bad(`Ice is at least ${ICE_LEAST} m wide and long, or no step of hers falls on it.`);
    // On the ground under it, or as good as level with it, or she would walk on that instead, or stumble up onto the ice.
    const top = at[1] + size[1] / 2;
    const under = (Array.isArray(m.shapes) ? (m.shapes as unknown[]) : []).reduce<number>((y, o) => {
      if (!isRecord(o) || o === s || o.water === true || o.solid === false || o.ice !== undefined || o.slope !== undefined || !isTriple(o.at) || !isTriple(o.size)) return y;
      const over = Math.abs(o.at[0] - at[0]) <= o.size[0] / 2 && Math.abs(o.at[2] - at[2]) <= o.size[2] / 2;
      const its = o.at[1] + o.size[1] / 2;
      return over && its < top + 0.5 && its > y ? its : y;
    }, -Infinity);
    if (under > top + 1e-6) bad(`Its top is ${((under - top) * 100).toFixed(1)} cm under the ground there, so nobody would walk on it: lay it level with the ground, or up to ${ICE_OVER * 100} cm higher.`);
    else if (under > -Infinity && top - under > ICE_OVER + 1e-6) bad(`Its top is ${((top - under) * 100).toFixed(1)} cm over the ground there: lay it level with the ground, or up to ${ICE_OVER * 100} cm higher.`);
  };

  // What makes ground a challenge, which a turn of the camera keeps clear of.
  const challenges: { area: { x: readonly [number, number]; z: readonly [number, number] }; what: string; path: string }[] = [];
  list("shapes", false).forEach((s, i) => {
    const path = `shapes[${i}]`;
    if (!isRecord(s)) return add("malformed", path, "A shape must be an object.");
    claim(s.id, `${path}.id`);
    box(s, path);
    if (s.solid !== undefined && typeof s.solid !== "boolean") add("malformed", `${path}.solid`, "solid is true or false.");
    strings(s.hiddenFrom, `${path}.hiddenFrom`);
    if (s.undrawn !== undefined && typeof s.undrawn !== "boolean") add("malformed", `${path}.undrawn`, "undrawn is true or false.");
    if (s.fades !== undefined && typeof s.fades !== "boolean") add("malformed", `${path}.fades`, "fades is true or false.");
    for (const l of Array.isArray(s.hiddenFrom) ? s.hiddenFrom : []) {
      if (!locations.has(l as string)) add("unknown-reference", `${path}.hiddenFrom`, `There is no location ${JSON.stringify(l)}.`);
    }
    terrain(s, path);
    if ((s.water === true || s.slippery === true || s.grip !== undefined || s.ice !== undefined) && isTriple(s.at) && isTriple(s.size)) {
      const what = s.water === true ? "water" : s.slippery === true ? "a slide" : s.ice !== undefined ? "ice" : "a grip";
      challenges.push({ area: { x: [s.at[0] - s.size[0] / 2, s.at[0] + s.size[0] / 2], z: [s.at[2] - s.size[2] / 2, s.at[2] + s.size[2] / 2] }, what, path });
    }
  });

  if (m.landscape !== undefined) checkLandscape(m.landscape, new Map(list("shapes", false).flatMap((s) => (isRecord(s) && typeof s.id === "string" && isTriple(s.at) && isTriple(s.size) ? [[s.id, s as unknown as ShapeDef] as const] : []))), locations, add);

  // Buildings: each from the catalogue or proposed, and the shapes that belong to one. A proposed one,
  // and a stand-in part, is noted as temporary, which is no problem.
  const buildings = new Map<string, WalkIn | null>();
  const temporary = (path: string, message: string) => void (result.temporary ??= []).push({ path, message });
  const snowLies = (v: unknown, path: string) => {
    const thawed = isRecord(v) ? (v.thawed ?? []) : null;
    const placed = Array.isArray(thawed) && thawed.every((t) => isRecord(t) && isNumber(t.x) && isNumber(t.z) && isNumber(t.radius) && t.radius > 0);
    if (!isRecord(v) || !(SNOW_LOADS as readonly unknown[]).includes(v.lies) || !placed) add("malformed", path, `Snow on a roof is { lies, thawed? }: lies is ${SNOW_LOADS.join(" or ")}, and thawed a list of { x, z, radius } in the building's own frame.`);
  };
  /** Snow that may lie by an object's states, checked against the objects once they are all known. */
  const snows: { snow: Record<string, unknown>; path: string }[] = [];
  list("buildings", false).forEach((b, i) => {
    const path = `buildings[${i}]`;
    if (!isRecord(b)) return add("malformed", path, "A building must be an object.");
    const known = claim(b.id, `${path}.id`);
    spot(b.at, `${path}.at`);
    area(b.area, `${path}.area`);
    if (b.yaw !== undefined && !(isNumber(b.yaw) && Number.isInteger(b.yaw / 90))) add("bad-geometry", `${path}.yaw`, "A building turns by quarters: 0, 90, 180 or 270 degrees.");
    if (b.doorways !== undefined && !Array.isArray(b.doorways)) add("malformed", `${path}.doorways`, "doorways must be a list.");
    (Array.isArray(b.doorways) ? (b.doorways as unknown[]) : []).forEach((d, j) => {
      const at = `${path}.doorways[${j}]`;
      if (!isRecord(d)) return add("malformed", at, "A doorway is { room, at, out }.");
      if (typeof d.room !== "string" || !locations.has(d.room)) add("unknown-reference", `${at}.room`, `There is no location ${JSON.stringify(d.room)}.`);
      spot(d.at, `${at}.at`);
      if (!["+x", "-x", "+z", "-z"].includes(d.out as string)) add("malformed", `${at}.out`, 'out is the way out of the room: "+x", "-x", "+z" or "-z".');
    });
    if ((b.building === undefined) === (b.proposed === undefined)) return add("malformed", path, "A building is either one of the catalogue's (building) or one not built yet (proposed), not both or neither.");
    if (b.proposed !== undefined) {
      if (typeof b.proposed !== "string" || b.proposed.trim() === "") add("malformed", `${path}.proposed`, "Say in a few words what building is proposed.");
      else temporary(path, `${JSON.stringify(b.id)} holds the place of a building that isn't built yet: ${b.proposed}`);
      if (known) buildings.set(b.id as string, null);
      return;
    }
    const found = (catalog.buildings ?? WALK_INS).find((x) => x.id === b.building);
    if (found && b.covering !== undefined && !(found.coverings as readonly unknown[] | undefined)?.includes(b.covering)) add("bad-building", `${path}.covering`, `${b.building} doesn't take ${JSON.stringify(b.covering)} on its roof: it takes ${found.coverings?.join(", ") ?? "only its own thatch"}.`);
    if (b.snow !== undefined) {
      snowLies(b.snow, `${path}.snow`);
      if (isRecord(b.snow)) snows.push({ snow: b.snow, path: `${path}.snow` });
    }
    if (!found) add("missing-asset", `${path}.building`, `The catalogue has no building ${JSON.stringify(b.building)} to walk into. Hold its place with rough boxes, and say what it is in proposed.`);
    else if (known) buildings.set(b.id as string, found);
  });
  const standIns = new Map<string, Set<string>>();
  (Array.isArray(m.shapes) ? (m.shapes as unknown[]) : []).forEach((s, i) => {
    if (!isRecord(s) || s.of === undefined) return;
    const path = `shapes[${i}].of`;
    if (!isRecord(s.of) || typeof s.of.building !== "string") return add("malformed", path, "of is { building, part }, the building by its id in the level.");
    const id = s.of.building;
    // A building the catalogue lacks is reported once, where it is named.
    if (!buildings.has(id)) return ids.get(id)?.startsWith("buildings[") ? undefined : add("unknown-reference", path, `There is no building "${id}".`);
    if (s.of.part === undefined) return;
    const part = buildings.get(id)?.parts.find((p) => p.name === (s.of as Record<string, unknown>).part);
    if (!part) return add("unknown-reference", `${path}.part`, `"${id}" has no part ${JSON.stringify(s.of.part)} to draw. Leave part out for a box of the level's own.`);
    if (!part.temporary) return;
    const key = `${ids.get(id)!.replace(/\.id$/, "")}|"${id}" has stand-in parts, ${part.temporary}`;
    standIns.set(key, (standIns.get(key) ?? new Set()).add(part.name));
  });
  for (const [key, parts] of standIns) {
    const [path, message] = key.split("|") as [string, string];
    temporary(path, `${message}: ${[...parts].join(", ")}.`);
  }

  // Assets.
  const library = (ref: unknown, path: string, figure: boolean) => {
    const match = typeof ref === "string" ? /^(library|made):(.+)$/.exec(ref) : null;
    if (!match) return add("missing-asset", path, `${JSON.stringify(ref)} isn't an asset reference: name a library model as library:ID, or a made asset as made:ID.`);
    const id = match[2]!;
    const asset = match[1] === "made" ? catalog.made?.get(id) : catalog.library.get(id);
    if (!asset) add("missing-asset", path, match[1] === "made" ? `There is no made asset "${id}".` : `The asset library has no model "${id}".`);
    else if (figure && !asset.figure) add("missing-asset", path, `"${id}" isn't a figure, which an actor needs.`);
    // A library figure can stand as an object, as it always could. A made one needs an actor's place to stand and move in.
    else if (!figure && match[1] === "made" && asset.figure) add("missing-asset", path, `"${id}" is a made figure: put it in actors or companions.`);
  };
  const isMade = (ref: unknown): ref is string => typeof ref === "string" && ref.startsWith("made:");

  const actors = new Set<string>();
  list("actors", false).forEach((a, i) => {
    const path = `actors[${i}]`;
    if (!isRecord(a)) return add("malformed", path, "An actor must be an object.");
    if (claim(a.id, `${path}.id`)) actors.add(a.id);
    text(a.name, `${path}.name`);
    library(a.asset, `${path}.asset`, true);
    standsIn(a.location, a.at, path);
    if (a.height !== undefined && !(isNumber(a.height) && a.height > 0)) add("bad-geometry", `${path}.height`, "A height is above 0.");
    if (a.height === undefined && isMade(a.asset)) add("bad-geometry", `${path}.height`, "A made figure has a height of its own: write it with placePerson.");
    if (a.yaw !== undefined && !isNumber(a.yaw)) add("bad-geometry", `${path}.yaw`, "A yaw is a number of degrees.");
    if (a.body !== undefined) {
      if (!Array.isArray(a.body) || a.body.length === 0) add("bad-geometry", `${path}.body`, "List at least one box, or leave body out for an upright figure.");
      else a.body.forEach((b, j) => box(b, `${path}.body[${j}]`));
    }
    if (a.does !== undefined) {
      const made = isMade(a.asset) ? catalog.made?.get(a.asset.slice(5)) : undefined;
      const moves = made?.moves;
      if (!moves) add("malformed", `${path}.does`, "Only a made figure has movements to do: a library figure stands.");
      else if (!moves.includes(a.does as string)) add("unknown-reference", `${path}.does`, `${JSON.stringify(a.does)} isn't one of its movements: ${moves.join(", ")}.`);
      else if (made?.lies?.includes(a.does as string) && a.body === undefined) add("bad-geometry", `${path}.body`, `It ends on the ground, so its body is where it lies: write it with placePerson(id, ${JSON.stringify(a.does)}).`);
    }
    if (a.done !== undefined && (typeof a.done !== "boolean" || a.does === undefined)) add("malformed", `${path}.done`, "done is true or false, for a figure that does something.");
  });

  /** A thing that gives as she hangs from a shape: a grip, and states it has. */
  const gives = (o: Record<string, unknown>, v: unknown, path: string) => {
    if (!isRecord(v) || !isRecord(v.states) || Object.keys(v.states).length === 0) return add("malformed", path, "pulled is { by, states, part? }: a shape she hangs from, and for each state the one to show meanwhile.");
    const shape = (Array.isArray(m.shapes) ? (m.shapes as unknown[]) : []).find((s) => isRecord(s) && s.id === v.by);
    if (!isRecord(shape)) add("unknown-reference", `${path}.by`, `There is no shape ${JSON.stringify(v.by)} to hang from.`);
    else if (shape.grip === undefined) add("bad-terrain", `${path}.by`, `Elli can't hang from ${JSON.stringify(v.by)}: give the shape a grip.`);
    const known = Array.isArray(o.states) ? (o.states as unknown[]) : null;
    if (!known || !isMade(o.asset)) return add("malformed", path, "Only a made asset has states of its own to show: write it with placeMade.");
    for (const s of Object.entries(v.states).flat()) if (!known.includes(s)) add("unknown-reference", `${path}.states`, `${JSON.stringify(s)} isn't one of its states: ${known.join(", ")}.`);
    if (v.part !== undefined && typeof v.part !== "string") add("malformed", `${path}.part`, "A part is a name.");
  };

  /** A thing whose end she hoists: where it turns, and where she has hold of it, in each of its states or in all. */
  const hoisted = (o: Record<string, unknown>, v: unknown, path: string) => {
    const triple = (t: unknown) => Array.isArray(t) && t.length === 3 && t.every(isNumber);
    const byState = isRecord(v) && isRecord(v.grip) ? Object.entries(v.grip) : null;
    if (!isRecord(v) || !triple(v.pin) || !(byState ? byState.length > 0 && byState.every(([, t]) => triple(t)) : triple(v.grip))) return add("malformed", path, "hoisted is { pin, grip, part? }: where it turns and where she has hold of it, each as [x, y, z] in its own space, the grip by state if it needs to be.");
    if (o.carry === true) add("malformed", path, "Something she carries in her hands isn't also hoisted by one end: leave carry or hoisted out.");
    if (v.part === undefined) return;
    const thing = isMade(o.asset) ? findThing((o.asset as string).slice(5)) : undefined;
    if (!thing) add("malformed", `${path}.part`, "Only a made asset has parts.");
    else if (Array.isArray(v.part) && v.part.length === 0) add("malformed", `${path}.part`, "Name a part, or leave part out.");
    else for (const part of [v.part].flat()) if (!layersOf(thing).some((l) => l.part === part)) add("unknown-reference", `${path}.part`, `${JSON.stringify(o.asset)} has no part ${JSON.stringify(part)}.`);
    if (byState) add("malformed", `${path}.grip`, "A made asset's part goes where its state has it, and the grip with it: give one grip, as it is made.");
  };

  const objects = new Set<string>();
  /** What a companion ever bears, which has places for hands whether or not Elli can carry it. */
  const borne = new Set((Array.isArray(m.companions) ? (m.companions as unknown[]) : []).flatMap((c) => (isRecord(c) ? [c.bears].flat() : [])).map((b) => (isRecord(b) ? b.object : undefined)));
  /** The states of each object that says which it has. */
  const states = new Map<string, ReadonlySet<string>>();
  const stateOf = (id: string, state: string, path: string) => {
    const known = states.get(id);
    if (known && !known.has(state)) add("unknown-reference", path, `${JSON.stringify(state)} isn't a state of ${JSON.stringify(id)}, which has ${[...known].join(", ")}.`);
  };
  list("objects", false).forEach((o, i) => {
    const path = `objects[${i}]`;
    if (!isRecord(o)) return add("malformed", path, "An object must be an object.");
    if (claim(o.id, `${path}.id`)) objects.add(o.id);
    text(o.name, `${path}.name`);
    if (isMade(o.asset)) {
      if (o.boxes === undefined) add("malformed", path, "A made asset's boxes are its body: write it with placeMade.");
    } else if ((o.asset === undefined) === (o.boxes === undefined)) add("malformed", path, "An object is either a library model (asset) or rough boxes, not both or neither.");
    if (o.asset !== undefined) library(o.asset, `${path}.asset`, false);
    if (o.boxes !== undefined) {
      if (!Array.isArray(o.boxes) || o.boxes.length === 0) add("bad-geometry", `${path}.boxes`, "List at least one box.");
      else
        o.boxes.forEach((b, j) => {
          box(b, `${path}.boxes[${j}]`);
          if (isRecord(b)) strings(b.in, `${path}.boxes[${j}].in`);
        });
    }
    standsIn(o.location, o.at, path);
    if (o.size !== undefined && !(isNumber(o.size) && o.size > 0)) add("bad-geometry", `${path}.size`, "A size is above 0.");
    if (o.yaw !== undefined && !isNumber(o.yaw)) add("bad-geometry", `${path}.yaw`, "A yaw is a number of degrees.");
    if (o.state !== undefined && typeof o.state !== "string") add("malformed", `${path}.state`, "A state is a string.");
    if (o.carry !== undefined && typeof o.carry !== "boolean") add("malformed", `${path}.carry`, "carry is true or false.");
    if (o.hands !== undefined) {
      const at = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(isNumber);
      if (!isRecord(o.hands) || !at(o.hands.l) || !at(o.hands.r)) add("bad-geometry", `${path}.hands`, "hands gives two places on the thing, l and r, each as [x, y, z].");
      else if (o.carry !== true && !borne.has(o.id)) add("malformed", `${path}.hands`, "Only something Elli can carry, or a companion bears, has places for hands: give it carry: true, or leave hands out.");
    }
    if (o.haft !== undefined) {
      const at = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 && v.every(isNumber);
      const { haft } = o;
      if (!isRecord(haft) || !isRecord(haft.grips) || ![haft.grips.l, haft.grips.r, haft.along, haft.edge, haft.lands].every(at)) add("bad-geometry", `${path}.haft`, "haft gives grips, with l and r, along, edge and lands, each as [x, y, z].");
      else {
        const [a, e] = [haft.along as number[], haft.edge as number[]];
        const [long, wide] = [Math.hypot(...a), Math.hypot(...e)];
        if (long < 1e-3 || wide < 1e-3 || Math.abs(a.reduce((sum, v, k) => sum + v * e[k]!, 0)) > 0.02 * long * wide) add("bad-geometry", `${path}.haft`, "along and edge are two ways square to each other: along the handle to the end that strikes, and the side of it that leads.");
        if (haft.swing !== undefined && haft.swing !== "chop" && haft.swing !== "stab") add("malformed", `${path}.haft.swing`, 'A tool is swung as "chop" or "stab".');
      }
      if (o.carry !== true) add("malformed", `${path}.haft`, "Only something Elli can carry is held by its handle: give it carry: true, or leave haft out.");
      if (o.hands !== undefined) add("malformed", `${path}.haft`, "She holds it by her side in one hand, or before her in both: give haft or hands, not both.");
    }
    if (o.prevents !== undefined) {
      if (!Array.isArray(o.prevents) || !o.prevents.every((r) => r === "climb")) add("malformed", `${path}.prevents`, 'prevents lists what carrying it rules out, and only "climb" can be: she never swims or dives with her hands full, so nothing needs to rule those out.');
      else if (o.carry !== true) add("malformed", `${path}.prevents`, "Only something Elli can carry rules a movement out: give it carry: true, or leave prevents out.");
    }
    fn(o.keeps, `${path}.keeps`, false);
    if (o.keeps !== undefined && o.carry !== true) add("malformed", `${path}.keeps`, "Only something Elli can carry is kept in her hands: give it carry: true, or leave keeps out.");
    strings(o.states, `${path}.states`);
    strings(o.solidIn, `${path}.solidIn`);
    strings(o.hiddenIn, `${path}.hiddenIn`);
    strings(o.hiddenFrom, `${path}.hiddenFrom`);
    if (o.glowsWith !== undefined) glowing.push({ id: o.glowsWith, path: `${path}.glowsWith` });
    for (const l of Array.isArray(o.hiddenFrom) ? o.hiddenFrom : []) {
      if (!locations.has(l as string)) add("unknown-reference", `${path}.hiddenFrom`, `There is no location ${JSON.stringify(l)}.`);
    }
    if (typeof o.id === "string" && Array.isArray(o.states)) {
      const named = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
      const boxes = (Array.isArray(o.boxes) ? o.boxes : []).map((b: unknown) => ({ in: isRecord(b) ? named(b.in) : [] }) as unknown as ObjectBox);
      states.set(o.id, statesKnown({ states: named(o.states), solidIn: named(o.solidIn), hiddenIn: named(o.hiddenIn), boxes, ...(typeof o.state === "string" ? { state: o.state } : {}) })!);
    }
    if (o.undrawn !== undefined && typeof o.undrawn !== "boolean") add("malformed", `${path}.undrawn`, "undrawn is true or false.");
    if (o.undrawn === true && o.asset !== undefined) add("malformed", `${path}.undrawn`, "Only an object of rough boxes can go undrawn: leave asset out.");
    if (o.fades !== undefined && typeof o.fades !== "boolean") add("malformed", `${path}.fades`, "fades is true or false.");
    if (o.pulled !== undefined) gives(o, o.pulled, `${path}.pulled`);
    if (o.hoisted !== undefined) hoisted(o, o.hoisted, `${path}.hoisted`);
    if (o.appears !== undefined && typeof o.appears !== "boolean") {
      if (!isRecord(o.appears) || !isNumber(o.appears.seconds) || o.appears.seconds < 0.5 || o.appears.seconds > 6) add("malformed", `${path}.appears`, "appears is true, or { seconds }, from 0.5 to 6.");
    }
  });

  // Doors: objects in a room's wall, written shut, each in one room. A doorway never ends, gives or
  // spends anything, so no interaction with a door is consequential.
  const doorOf = new Map<string, string>();
  [...locations.values()].forEach((l) => {
    const i = (m.locations as unknown[]).indexOf(l);
    const path = `locations[${i}]`;
    if (Array.isArray(l.needs)) l.needs.forEach((a, j) => library(a, `${path}.needs[${j}]`, false));
    if (!Array.isArray(l.doors)) return;
    l.doors.forEach((id, j) => {
      const at = `${path}.doors[${j}]`;
      if (typeof id !== "string") return;
      const o = (Array.isArray(m.objects) ? (m.objects as unknown[]) : []).find((x) => isRecord(x) && x.id === id);
      if (!isRecord(o)) return add("unknown-reference", at, `There is no object ${JSON.stringify(id)}.`);
      if (doorOf.has(id)) return add("bad-door", at, `"${id}" is already a door of "${doorOf.get(id)!}".`);
      doorOf.set(id, String(l.id));
      if (o.boxes === undefined) add("bad-door", at, `"${id}" is a library model: a door is rough boxes, solid while it is shut.`);
      if (o.carry === true) add("bad-door", at, `"${id}" can be carried, so it can't be a door.`);
      const state = typeof o.state === "string" ? o.state : "rest";
      if (!Array.isArray(o.solidIn) || !o.solidIn.includes(state) || (Array.isArray(o.hiddenIn) && o.hiddenIn.includes(state))) {
        add("bad-door", at, `"${id}" is written shut, in a state it is solid in and shown, as a room that can't be entered holds it. Open it in begin if the level starts with it open.`);
      }
    });
  });
  (Array.isArray(m.interactions) ? (m.interactions as unknown[]) : []).forEach((x, i) => {
    if (isRecord(x) && isRecord(x.target) && typeof x.target.object === "string" && doorOf.has(x.target.object) && x.consequential === true) {
      add("bad-door", `interactions[${i}].consequential`, "A doorway never gives, spends or leaves anything, so an interaction with a door isn't consequential.");
    }
  });

  // Sweeps: a root in their location, an arc, and a rhythm a player can read and jump.
  const sweeps = new Set<string>();
  list("sweeps", false).forEach((v, i) => {
    const path = `sweeps[${i}]`;
    if (!isRecord(v)) return add("malformed", path, "A sweep must be an object.");
    if (claim(v.id, `${path}.id`)) sweeps.add(v.id);
    text(v.name, `${path}.name`);
    standsIn(v.location, v.root, `${path}.root`);
    const before = problems.length;
    const between = (key: string, value: unknown, [least, most]: readonly [number, number], what: string) => {
      if (!(isNumber(value) && value >= least && value <= most)) add("bad-sweep", `${path}.${key}`, `${what}, from ${least} to ${most}.`);
    };
    between("length", v.length, SWEEP_LIMITS.length, "length is from its root to the end of its tip, in metres");
    if (v.pass !== undefined) between("pass", v.pass, SWEEP_LIMITS.pass, "pass is how long it takes from one end of its arc to the other, in seconds");
    if (v.rest !== undefined) between("rest", v.rest, SWEEP_LIMITS.rest, "rest is how long it lies still at each end, in seconds");
    if (v.floor !== undefined && !isNumber(v.floor)) add("bad-geometry", `${path}.floor`, "floor is the height of the ground it lies on, in metres.");
    if (!isNumber(v.from) || !isNumber(v.to)) add("bad-sweep", `${path}.from`, "from and to are the ends of its arc, in degrees.");
    else between("to", Math.abs(v.to - v.from), SWEEP_LIMITS.arc, "from and to are apart by degrees");
    if (v.thick !== undefined) {
      const t = v.thick;
      if (!isRecord(t) || !isNumber(t.root) || !isNumber(t.tip)) add("bad-sweep", `${path}.thick`, "thick is { root, tip }, how wide it is at each, in metres.");
      else {
        between("thick.root", t.root, SWEEP_LIMITS.thick, "It is so wide at its root, in metres");
        between("thick.tip", t.tip, SWEEP_LIMITS.thick, "It is so wide at its tip, in metres");
        if (t.tip > t.root) add("bad-sweep", `${path}.thick`, "It tapers: its tip is no wider than its root.");
      }
    }
    if (v.colour !== undefined && typeof v.colour !== "string") add("malformed", `${path}.colour`, "A colour is a CSS colour.");
    if (v.whip !== undefined && typeof v.whip !== "boolean") add("malformed", `${path}.whip`, "whip is true or false.");
    if (v.reach !== undefined && !(isPair(v.reach) && v.reach[0] >= SWEEPS.near && v.reach[0] < v.reach[1] && isNumber(v.length) && v.reach[1] <= v.length)) {
      add("bad-sweep", `${path}.reach`, `reach is [from, to], how far from its root Interact reaches it, from ${SWEEPS.near} to its length, in metres.`);
    }
    fn(v.active, `${path}.active`, false);
    fn(v.held, `${path}.held`, false);
    if (v.catches === undefined) return;
    if (!isRecord(v.catches)) return add("malformed", `${path}.catches`, "catches is { fail }.");
    failText(v.catches.fail, `${path}.catches.fail`);
    momentNamed(v.catches.stage, `${path}.catches.stage`);
    if (v.catches.close !== undefined && typeof v.catches.close !== "boolean") add("malformed", `${path}.catches.close`, "close is true or false.");
    if (problems.length > before) return;
    // Near its root no jump clears it, so there it catches no one. That must be the lesser part of it.
    const def = v as unknown as SweepDef;
    const fair = fairFrom(def);
    if (fair > def.length * SWEEPS.harmless) {
      add("bad-sweep", path, `Elli has ${SWEEPS.window} s to begin a jump that clears it only ${fair === Infinity ? "nowhere along it" : `from ${fair.toFixed(2)} m from its root`}, of its ${def.length} m: make it thinner, longer or quicker across, or its arc wider.`);
    }
  });

  list("interactions", false).forEach((x, i) => {
    const path = `interactions[${i}]`;
    if (!isRecord(x)) return add("malformed", path, "An interaction must be an object.");
    claim(x.id, `${path}.id`);
    text(x.prompt, `${path}.prompt`);
    fn(x.act, `${path}.act`, true);
    fn(x.offered, `${path}.offered`, false);
    if (x.consequential !== undefined && typeof x.consequential !== "boolean") add("malformed", `${path}.consequential`, "consequential is true or false.");
    if (x.gesture !== undefined && !(GESTURES as readonly unknown[]).includes(x.gesture)) add("malformed", `${path}.gesture`, `gesture is ${GESTURES.slice(0, -1).map((g) => JSON.stringify(g)).join(", ")} or ${JSON.stringify(GESTURES.at(-1))}.`);
    if (x.onto !== undefined) {
      if (!isRecord(x.onto) || !isNumber(x.onto.y)) add("malformed", `${path}.onto`, "onto is { area, y }: the top she gets up onto first, and how high it is.");
      else area(x.onto.area, `${path}.onto.area`);
      if (x.gesture === undefined) add("malformed", `${path}.onto`, "She gets up onto something for what she then does with her whole body: give it a gesture.");
    }
    if (x.calls !== undefined) {
      const at = x.calls;
      if (!isRecord(at) || !isNumber(at.x) || !isNumber(at.z)) add("malformed", `${path}.calls`, "calls is { x, z }: where those wait whom she waves in.");
      else if (x.gesture !== "beckon") add("malformed", `${path}.calls`, "Only a beckon calls somebody.");
      else if (![...locations.values()].some((l) => isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && inArea(l.area as never, at as never))) add("bad-geometry", `${path}.calls`, "Where those wait whom she waves in is outside every location.");
    }
    if (x.stands !== undefined) {
      const at = x.stands;
      if (!isRecord(at) || !isNumber(at.x) || !isNumber(at.z)) add("malformed", `${path}.stands`, "stands is { x, z }: where she stands for it.");
      else if (x.onto !== undefined) add("malformed", `${path}.stands`, "She does it from up on something: leave stands out.");
      else if (![...locations.values()].some((l) => isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && inArea(l.area as never, at as never))) add("bad-geometry", `${path}.stands`, "Where she is to stand is outside every location.");
    }
    if (x.jumps !== undefined && typeof x.jumps !== "boolean") add("malformed", `${path}.jumps`, "jumps is true or false.");
    if (x.jumps === true && x.gesture !== undefined) add("malformed", `${path}.jumps`, "She jumps with empty hands: leave gesture out.");
    if (x.walksUp !== undefined && typeof x.walksUp !== "boolean") add("malformed", `${path}.walksUp`, "walksUp is true or false.");
    if (x.stays !== undefined && (!isNumber(x.stays) || x.stays <= 0 || x.stays > 1.5 || x.gesture !== undefined || x.jumps === true)) add("malformed", `${path}.stays`, "Her hand stays on it for more than 0 seconds and up to 1.5, on a reach: leave gesture and jumps out.");
    if (x.bite !== undefined && (typeof x.bite !== "string" || !findThing(x.bite) || x.gesture !== "eat")) add("malformed", `${path}.bite`, "A bite is a made thing by its id, with the gesture eat.");
    if (x.walksUp === true && (x.gesture !== undefined || x.jumps === true)) add("malformed", `${path}.walksUp`, "She walks up to it for a reach: leave gesture and jumps out.");
    if (x.waits !== undefined && typeof x.waits !== "boolean") add("malformed", `${path}.waits`, "waits is true or false.");
    if (x.waits === true && !(isRecord(x.target) && "sweep" in x.target)) add("malformed", `${path}.waits`, "Only what is done to a sweep waits for its moment: give it target: { sweep }.");
    if (x.jumps === true && !(isRecord(x.target) && "place" in x.target)) add("malformed", `${path}.jumps`, "She jumps from a spot on the ground: give it target: { place }.");
    if (x.reach !== undefined && !(isNumber(x.reach) && x.reach > 0)) add("bad-geometry", `${path}.reach`, "A reach is above 0.");
    if (x.from !== undefined) area(x.from, `${path}.from`);
    const t = x.target;
    const kinds = isRecord(t) ? ["actor", "object", "place", "sweep"].filter((k) => k in t) : [];
    if (!isRecord(t) || kinds.length !== 1) return add("malformed", `${path}.target`, "A target is one of { actor }, { object }, { place } or { sweep }.");
    if ("actor" in t && !actors.has(t.actor as string)) add("unknown-reference", `${path}.target`, `There is no actor ${JSON.stringify(t.actor)}.`);
    if ("object" in t && !objects.has(t.object as string)) add("unknown-reference", `${path}.target`, `There is no object ${JSON.stringify(t.object)}.`);
    if ("sweep" in t && !sweeps.has(t.sweep as string)) add("unknown-reference", `${path}.target`, `There is no sweep ${JSON.stringify(t.sweep)}.`);
    if ("place" in t) standsIn(isRecord(t.place) ? t.place.location : undefined, t.place, `${path}.target.place`);
  });

  const hazards: { area: unknown; below: unknown; path: string }[] = [];
  list("hazards", false).forEach((h, i) => {
    const path = `hazards[${i}]`;
    if (!isRecord(h)) return add("malformed", path, "A hazard must be an object.");
    claim(h.id, `${path}.id`);
    if (area(h.area, `${path}.area`)) {
      hazards.push({ area: h.area, below: h.below, path });
      challenges.push({ area: h.area as never, what: "a hazard", path });
    }
    if (h.below !== undefined && !isNumber(h.below)) add("bad-geometry", `${path}.below`, "below is a height in metres.");
    failText(h.fail, `${path}.fail`);
    momentNamed(h.stage, `${path}.stage`);
    if (h.as !== undefined && !isFailureKind(h.as)) add("malformed", `${path}.as`, 'as is "slip", "capture", "consequence" or "dead-end".');
    fn(h.active, `${path}.active`, false);
  });

  list("paces", false).forEach((p, i) => {
    const path = `paces[${i}]`;
    if (!isRecord(p)) return add("malformed", path, "A pace must be an object.");
    claim(p.id, `${path}.id`);
    if (p.pace !== "pursuit" && p.pace !== "stealth") add("malformed", `${path}.pace`, 'pace is "pursuit" or "stealth".');
    fn(p.active, `${path}.active`, false);
    if (!area(p.area, `${path}.area`)) return;
    const holds = [...locations.values()].some((l) => isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && overlaps(p.area as never, l.area as never));
    if (!holds) add("bad-geometry", `${path}.area`, "The area is outside every location, so Elli never stands in it.");
  });

  // Companions: library figures that go with Elli. Where they stand is checked once the data holds.
  const companions = new Set<string>();
  /** Those who can sit down, and on how high a seat. */
  const sitters = new Map<string, number>();
  /** What each made person can do, by the names of their movements. */
  const movements = new Map<string, ReadonlySet<string>>();
  /** How tall each is. */
  const tall = new Map<string, number>();
  /** Who has each object in its hands, by the object and its state. */
  const inHands = new Map<string, string>();
  list("companions", false).forEach((c, i) => {
    const path = `companions[${i}]`;
    if (!isRecord(c)) return add("malformed", path, "A companion must be an object.");
    const person = isMade(c.asset) ? catalog.made?.get(c.asset.slice(5)) : undefined;
    const high = person?.seat;
    if (claim(c.id, `${path}.id`)) {
      companions.add(c.id);
      movements.set(c.id, new Set(person?.moves));
      tall.set(c.id, isNumber(c.height) ? c.height : COMPANION_HEIGHT);
      if (high !== undefined) sitters.set(c.id, high);
    }
    text(c.name, `${path}.name`);
    library(c.asset, `${path}.asset`, true);
    if (c.height !== undefined && !(isNumber(c.height) && c.height > 0)) add("bad-geometry", `${path}.height`, "A height is above 0.");
    if (c.height === undefined && isMade(c.asset)) add("bad-geometry", `${path}.height`, "A made figure has a height of its own: write it with placePerson.");
    if (c.walks !== undefined && typeof c.walks !== "boolean") add("malformed", `${path}.walks`, "walks is true for a companion that only walks.");
    if (c.wades !== undefined && !(isNumber(c.wades) && c.wades >= 0 && c.wades <= WALKS.wade)) add("bad-geometry", `${path}.wades`, `A companion wades from 0 to ${WALKS.wade} m deep.`);
    // What is its own and an object too: its hat, and its stick.
    for (const [key, on, means] of [["hat", "worn", "the hat's states in which it is on its owner's head"], ["stick", "held", "the stick's states in which it is in its owner's hand"]] as const) {
      if (c[key] === undefined) continue;
      const own = isRecord(c[key]) ? c[key] : {};
      const known = states.get(own.object as string);
      if (!objects.has(own.object as string)) add("unknown-reference", `${path}.${key}.object`, `There is no object ${JSON.stringify(own.object)}.`);
      const has = (s: unknown, at: string) => {
        if (known && !known.has(s as string)) add("unknown-reference", at, `${JSON.stringify(own.object)} has no state ${JSON.stringify(s)}.`);
      };
      if (!Array.isArray(own[on]) || own[on].length === 0) add("malformed", `${path}.${key}.${on}`, `${on} lists ${means}.`);
      else for (const s of own[on]) has(s, `${path}.${key}.${on}`);
      if (own.full !== undefined) {
        if (key !== "hat" || !isRecord(own.full)) add("malformed", `${path}.${key}.full`, `full maps the hat's states to what is in it then: ${HAT_FILLS.join(" or ")}.`);
        else
          for (const [s, what] of Object.entries(own.full)) {
            if (!isRecord(own.brings) || !(s in own.brings)) add("unknown-reference", `${path}.hat.full.${s}`, `Its owner hasn't the hat in its hands in ${JSON.stringify(s)}: name what it goes about with it by in brings.`);
            if (!HAT_FILLS.includes(what as HatFill)) add("malformed", `${path}.hat.full.${s}`, `A hat is full of ${HAT_FILLS.join(" or ")}, not ${JSON.stringify(what)}.`);
          }
      }
      if (own.brings === undefined) continue;
      if (key !== "hat" || !isRecord(own.brings)) add("malformed", `${path}.${key}.brings`, "brings maps the hat's states to what its owner does with it in its hands.");
      else
        for (const [s, does] of Object.entries(own.brings)) {
          has(s, `${path}.hat.brings.${s}`);
          if (!person?.moves?.includes(does as string)) add("unknown-reference", `${path}.hat.brings.${s}`, `${JSON.stringify(does)} isn't one of its movements.`);
        }
    }
    // What it bears before it in both hands.
    if (c.bears !== undefined)
      (Array.isArray(c.bears) ? c.bears : [c.bears]).forEach((b: unknown, j) => {
        const at = Array.isArray(c.bears) ? `${path}.bears[${j}]` : `${path}.bears`;
        const own = isRecord(b) ? b : {};
        if (!objects.has(own.object as string)) return add("unknown-reference", `${at}.object`, `There is no object ${JSON.stringify(own.object)}.`);
        if (isRecord(c.hat) && c.hat.object === own.object) add("malformed", `${at}.object`, "Its hat is in its hands by the hat's own brings.");
        if (isRecord(m.basket) && m.basket.object === own.object) add("malformed", `${at}.object`, "The basket hangs from Elli's arm, and nobody else bears it.");
        if (!isRecord(own.held) || Object.keys(own.held).length === 0) return add("malformed", `${at}.held`, "held maps the object's states to what its bearer goes about with it by.");
        for (const [s, does] of Object.entries(own.held)) {
          if (!states.get(own.object as string)?.has(s)) add("unknown-reference", `${at}.held.${s}`, `${JSON.stringify(own.object)} has no state ${JSON.stringify(s)}.`);
          if (!person?.moves?.includes(does as string)) add("unknown-reference", `${at}.held.${s}`, `${JSON.stringify(does)} isn't one of its movements.`);
          else if (!person.bears?.includes(does as string)) add("malformed", `${at}.held.${s}`, `${JSON.stringify(does)} isn't done with both arms and nothing else, so nobody goes about with something in them by it.`);
          const key = `${own.object as string}|${s}`;
          const other = inHands.get(key);
          if (other !== undefined) add("malformed", `${at}.held.${s}`, `${JSON.stringify(own.object)} is in ${JSON.stringify(other)}'s hands in that state.`);
          else inHands.set(key, c.id as string);
        }
      });
    if (c.starts !== undefined && c.starts !== "following" && c.starts !== "waiting" && c.starts !== "away") add("bad-companion", `${path}.starts`, 'A companion starts "following", "waiting" or "away".');
    if (c.waits !== undefined && c.starts !== "waiting") add("bad-companion", `${path}.waits`, 'Only a companion that starts "waiting" has a place it waits at.');
    if (c.waits !== undefined) standsIn(isRecord(c.waits) ? c.waits.location : undefined, c.waits, `${path}.waits`);
    else if (c.starts === "waiting") add("bad-companion", `${path}.waits`, "A companion that starts waiting needs a place to wait at.");
    if (c.stays !== undefined && c.starts !== "waiting") add("bad-companion", `${path}.stays`, 'Only a companion that starts "waiting" has a way it stays there.');
    else if (c.stays !== undefined && !isStays(c.stays)) add("malformed", `${path}.stays`, "One that waits sits, or does one of its movements, or one it does on a seat.");
  });

  // The basket on Elli's arm.
  if (m.basket !== undefined) {
    const basket = isRecord(m.basket) ? m.basket : {};
    const o = (Array.isArray(m.objects) ? (m.objects as unknown[]) : []).find((x): x is Record<string, unknown> => isRecord(x) && x.id === basket.object);
    if (!o) add("unknown-reference", "basket.object", `There is no object ${JSON.stringify(basket.object)}.`);
    else {
      if (!isMade(o.asset)) add("malformed", "basket.object", "What hangs from her arm is a made thing with a hoop for a handle.");
      if (o.carry === true) add("malformed", "basket.object", "What hangs from her arm isn't carried in her hands too: leave carry out.");
    }
    if (!Array.isArray(basket.hung) || basket.hung.length === 0) add("malformed", "basket.hung", "hung lists the basket's states in which it is on her arm.");
    else for (const s of basket.hung) if (Array.isArray(o?.states) && !o.states.includes(s)) add("unknown-reference", "basket.hung", `${JSON.stringify(basket.object)} has no state ${JSON.stringify(s)}.`);
    if (basket.stands !== undefined) {
      const [hung, stands] = [Array.isArray(basket.hung) ? (basket.hung as unknown[]) : [], isRecord(basket.stands) ? Object.entries(basket.stands) : []];
      if (stands.length === 0 || stands.some(([s, down]) => !hung.includes(s) || hung.includes(down))) add("malformed", "basket.stands", "stands gives, for a state it hangs in, the state it stands in once she has set it down, which isn't one it hangs in.");
      for (const [, down] of stands) if (Array.isArray(o?.states) && !o.states.includes(down)) add("unknown-reference", "basket.stands", `${JSON.stringify(basket.object)} has no state ${JSON.stringify(down)}.`);
    }
  }

  /** An arrival by hanging: from a shape she can hang from, over an area her feet are in as she does. */
  const hangsFrom = (a: Record<string, unknown>, path: string) => {
    if (a.landed === true) add("malformed", `${path}.hangs`, "She hangs or she stands: leave landed out of an arrival with hangs.");
    const shape = (Array.isArray(m.shapes) ? (m.shapes as unknown[]) : []).find((s): s is Record<string, unknown> => isRecord(s) && s.id === a.hangs);
    if (!shape) return add("unknown-reference", `${path}.hangs`, `There is no shape ${JSON.stringify(a.hangs)} to hang from.`);
    if (shape.grip === undefined) return add("bad-terrain", `${path}.hangs`, `Elli can't hang from ${JSON.stringify(a.hangs)}: give the shape a grip.`);
    if (!isTriple(shape.at) || !isTriple(shape.size) || !isRecord(a.area) || !isPair(a.area.x) || !isPair(a.area.z)) return;
    // Her feet hang under a branch, or as far out from a ledge as her body is thick, whichever way it is turned.
    const [[x, , z], [w, , d]] = [shape.at, shape.size];
    const out = Math.hypot(w, d) / 2 + 2 * body.radius;
    if (!overlaps(a.area as never, { x: [x - out, x + out], z: [z - out, z + out] } as never)) add("bad-geometry", `${path}.area`, `Her feet are never here as she hangs from ${JSON.stringify(a.hangs)}.`);
  };
  // Arrivals: what happens once as Elli reaches an area.
  list("arrivals", false).forEach((a, i) => {
    const path = `arrivals[${i}]`;
    if (!isRecord(a)) return add("malformed", path, "An arrival must be an object.");
    claim(a.id, `${path}.id`);
    if (a.landed !== undefined && typeof a.landed !== "boolean") add("malformed", `${path}.landed`, "landed is true or false.");
    if (a.hangs !== undefined) hangsFrom(a, path);
    if (a.after !== undefined) {
      if (a.hangs !== undefined) add("malformed", `${path}.after`, "How long she hangs before it happens is its hangsFor: leave after out.");
      else if (!(isNumber(a.after) && a.after > 0)) add("malformed", `${path}.after`, "after is how many seconds of play it waits, more than 0.");
    }
    if (a.again !== undefined) {
      if (a.again !== true) add("malformed", `${path}.again`, "again is true, or left out.");
      else if (a.active === undefined) add("malformed", `${path}.again`, "What happens every time needs an active that its own outcome ends, or it happens again in the next frame.");
    }
    if (a.hangsFor !== undefined) {
      if (a.hangs === undefined) add("malformed", `${path}.hangsFor`, "Only an arrival by hanging takes a time to hang: give it hangs, or leave hangsFor out.");
      else if (!(isNumber(a.hangsFor) && a.hangsFor > 0 && a.hangsFor <= MOMENTS.longest)) add("bad-geometry", `${path}.hangsFor`, `She hangs above 0 and at most ${MOMENTS.longest} seconds.`);
    }
    fn(a.active, `${path}.active`, false);
    fn(a.act, `${path}.act`, true);
    if (!area(a.area, `${path}.area`)) return;
    const holds = [...locations.values()].some((l) => isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && overlaps(a.area as never, l.area as never));
    if (!holds) add("bad-geometry", `${path}.area`, "The area is outside every location, so Elli never arrives in it.");
  });

  /** Where someone sits in a beat. */
  const seat = (v: unknown, path: string) => {
    if (!isRecord(v) || ![v.x, v.y, v.z, v.yaw].every(isNumber)) add("bad-geometry", path, "A seat is the middle of its front edge, x and z, how high it is, y, and the way someone on it faces, yaw, in degrees.");
  };

  /** Where someone's water runs to in a beat: a spot in a water, with how high its surface is. */
  const surface = (v: unknown, path: string) => {
    if (spot(v, path) && !isNumber((v as { y?: unknown }).y)) add("bad-geometry", path, "Water runs to a spot in a water: give y, how high its surface is there.");
  };

  /** The parts of the made thing that object `id` is, by name. */
  const partsOf = (id: string): string[] => {
    const o = (Array.isArray(m.objects) ? (m.objects as unknown[]) : []).find((x): x is Record<string, unknown> => isRecord(x) && x.id === id);
    const thing = THINGS.find((t) => `made:${t.id}` === o?.asset);
    return thing ? layersOf(thing).map((l) => l.part) : [];
  };

  /** What Elli and companions have hold of through a moment's beats, each where they can reach it from, and long enough before it goes anywhere. */
  const holding = (beats: readonly unknown[], path: string) => {
    /** Who has hold of it, and for how long they have had to bend down to it, null in the beat they walk there or go over in. */
    let who: string[] = [];
    let object: unknown = null;
    let had = 0;
    beats.forEach((b, i) => {
      if (!isRecord(b)) return;
      const at = `${path}[${i}]`;
      const h = b.holds;
      const goes = h !== undefined;
      if (goes) {
        const with_ = isRecord(h) && isRecord(h.with) ? h.with : {};
        if (h !== null && (!isRecord(h) || (h.with !== undefined && !isRecord(h.with)) || (h.elli === undefined && Object.keys(with_).length === 0))) return add("malformed", `${at}.holds`, "holds is { object, elli, with }: what they have hold of, how Elli has it, and companions with how each does. Or it is null, and they let go.");
        const grips = isRecord(h) ? [...(h.elli === undefined ? [] : [["@elli", h.elli, `${at}.holds.elli`] as const]), ...Object.entries(with_).map(([id, g]) => [id, g, `${at}.holds.with.${id}`] as const)] : [];
        if (isRecord(h) && (typeof h.object !== "string" || !objects.has(h.object))) add("unknown-reference", `${at}.holds.object`, `There is no object ${JSON.stringify(h.object)}.`);
        for (const [id, g, p] of grips) {
          const her = id === "@elli";
          if (!her && !companions.has(id)) add("unknown-reference", p, `There is no companion ${JSON.stringify(id)}.`);
          else if (!her && !movements.get(id)?.size) add("bad-moment", p, `"${id}" can't take hold of anything: only a made person can.`);
          if (!isRecord(g) || !Array.isArray(g.stand) || g.stand.length !== 2 || !g.stand.every(isNumber) || !isNumber(g.yaw) || !isTriple(g.l) || !isTriple(g.r) || (g.round !== undefined && g.round !== true)) {
            add("malformed", p, "A grip is { stand, yaw, l, r, round }, in the thing's own space: where one stands, the way they face, where each palm is, and round for a bar.");
            continue;
          }
          const [x, z] = g.stand as [number, number];
          const size = her ? 1 : sizeOf(tall.get(id) ?? COMPANION_HEIGHT);
          for (const s of ["l", "r"] as const) {
            const [px, py, pz] = g[s] as [number, number, number];
            if (Math.hypot(px - x, pz - z) > HOLDS.reach * size) add("bad-geometry", `${p}.${s}`, `That hand is ${Math.hypot(px - x, pz - z).toFixed(2)} m from where ${her ? "Elli" : `"${id}"`} stands: at most ${(HOLDS.reach * size).toFixed(2)} m can be reached.`);
            if (py > HOLDS.high * size) add("bad-geometry", `${p}.${s}`, `What they bend down to is at most ${(HOLDS.high * size).toFixed(2)} m high.`);
          }
        }
        // Who has it already goes over to another grip in the beat, and has it as that ends.
        had = who.length > 0 && who.length === grips.length ? Infinity : -(isNumber(b.seconds) ? b.seconds : 0);
        who = grips.map(([id]) => id);
        object = isRecord(h) ? h.object : null;
      }
      if (who.length === 0) return;
      const moved = isRecord(b.glides) && typeof object === "string" && b.glides[object] !== undefined;
      if (moved && (goes || had < HOLDS.takes - 1e-9)) add("bad-moment", `${at}.glides.${object as string}`, `It goes nowhere while they walk to it, go over to another grip, or take hold, for which they have ${HOLDS.takes} s in the beat after.`);
      for (const key of ["walk", "leap", "sit", "enter", "vanish"]) {
        const v = b[key];
        for (const id of who) if (Array.isArray(v) ? v.includes(id) : isRecord(v) && id in v) add("bad-moment", `${at}.${key}`, `"${id}" has hold of something: have them let go first, with holds: null.`);
      }
      if (who.includes("@elli") && ((isRecord(b.elli) && ["leaves", "onto", "sit", "haul", "taken"].some((k) => (b.elli as Record<string, unknown>)[k])) || b.basket !== undefined)) add("bad-moment", `${at}.elli`, "She has hold of something: have her let go first, with holds: null.");
      had += isNumber(b.seconds) ? b.seconds : 0;
    });
  };

  /** Whether Elli has her hands and her feet to herself while she holds up her hem or beckons. */
  const showing = (beats: readonly unknown[], path: string) => {
    let up = false;
    let taken: string | null = null;
    beats.forEach((b, i) => {
      if (!isRecord(b)) return;
      const e = isRecord(b.elli) ? b.elli : {};
      if (e.sit !== undefined) taken = "sits";
      else if (e.taken !== undefined) taken = "is taken";
      else if (e.haul !== undefined) taken = e.haul === null ? null : "hauls at something";
      if (b.holds !== undefined) taken = isRecord(b.holds) && b.holds.elli !== undefined ? "has hold of something" : null;
      if (e.does !== undefined) up = e.does === "hem";
      const now = up || e.does === "beckon";
      const also = taken ?? (e.leaves !== undefined ? "steps off ground" : e.onto !== undefined ? "gets up onto something" : b.basket !== undefined ? "sees to her basket" : null);
      if (now && also) add("bad-moment", `${path}[${i}].elli.does`, `She does it where she stands, with empty hands, and here she ${also}: end it first, with does: null, or leave it out.`);
    });
  };

  // Staged moments: beats that each last a while, and all together not too long, for companions the level has.
  list("moments", false).forEach((x, i) => {
    const path = `moments[${i}]`;
    if (!isRecord(x)) return add("malformed", path, "A moment must be an object.");
    claim(x.id, `${path}.id`);
    if (!Array.isArray(x.beats) || x.beats.length === 0) return add("bad-moment", `${path}.beats`, "A moment has at least one beat, or it could never finish.");
    let sum = 0;
    x.beats.forEach((b: unknown, j) => {
      const at = `${path}.beats[${j}]`;
      if (!isRecord(b)) return add("malformed", at, "A beat must be an object.");
      if (!(isNumber(b.seconds) && b.seconds > 0)) add("bad-moment", `${at}.seconds`, "A beat lasts a number of seconds, more than 0, or the moment could never finish.");
      else sum += b.seconds;
      if (b.waits !== undefined) {
        if (!(isNumber(b.waits) && b.waits > 0)) add("malformed", `${at}.waits`, "waits is how many seconds longer a beat may last, more than 0.");
        else sum += b.waits;
        if (b.walk === undefined && !isRecord(b.holds) && !(isRecord(b.elli) && b.elli.leaves !== undefined)) add("bad-moment", `${at}.waits`, "A beat waits for those it has walk or take hold of something, and for Elli to step off the ground she leaves: give it one of them, or leave waits out.");
      }
      if (b.say !== undefined) text(b.say, `${at}.say`);
      if (b.run !== undefined && typeof b.run !== "boolean") add("malformed", `${at}.run`, "run is true or false.");
      const named = (id: unknown, where: string) => {
        if (typeof id !== "string" || !companions.has(id)) add("unknown-reference", where, `There is no companion ${JSON.stringify(id)}.`);
      };
      for (const key of ["enter", "walk", "face", "leap"]) {
        const v = b[key];
        if (v === undefined) continue;
        if (!isRecord(v)) {
          add("malformed", `${at}.${key}`, `${key} maps companions to ${key === "leap" ? "leaps" : "spots"}.`);
          continue;
        }
        for (const [id, to] of Object.entries(v)) {
          named(id, `${at}.${key}.${id}`);
          if (key !== "leap") spot(to, `${at}.${key}.${id}`);
          else if (!isRecord(to) || !isNumber(to.x) || !isNumber(to.z) || [to.height, to.fall].some((n) => n !== undefined && !(isNumber(n) && n > 0))) add("bad-geometry", `${at}.leap.${id}`, "A leap is how far it goes along x and z, and how high and how far down, above 0, if given.");
        }
      }
      if (b.sit !== undefined && !isRecord(b.sit)) add("malformed", `${at}.sit`, "sit maps companions to seats.");
      for (const [id, to] of isRecord(b.sit) ? Object.entries(b.sit) : []) {
        named(id, `${at}.sit.${id}`);
        seat(to, `${at}.sit.${id}`);
        if (companions.has(id) && !sitters.has(id)) add("bad-moment", `${at}.sit.${id}`, `"${id}" can't sit down: only a made person who has that movement can.`);
      }
      if (isRecord(b.walk) && isRecord(b.leap)) for (const id of Object.keys(b.leap)) if (id in b.walk) add("bad-moment", `${at}.leap.${id}`, `"${id}" can't walk and leap in one beat.`);
      if (b.vanish !== undefined) {
        if (!Array.isArray(b.vanish)) add("malformed", `${at}.vanish`, "vanish lists companions.");
        else b.vanish.forEach((id, k) => named(id, `${at}.vanish[${k}]`));
      }
      if (b.does !== undefined && !isRecord(b.does)) add("malformed", `${at}.does`, "does maps companions to the names of their movements.");
      for (const [id, does] of isRecord(b.does) ? Object.entries(b.does) : []) {
        named(id, `${at}.does.${id}`);
        if (companions.has(id) && !(typeof does === "string" && movements.get(id)?.has(does))) add("bad-moment", `${at}.does.${id}`, `"${id}" has no movement ${JSON.stringify(does)}: only a made person has movements, by name.`);
      }
      if (b.clear !== undefined) {
        if (!Array.isArray(b.clear)) add("malformed", `${at}.clear`, "clear lists companions.");
        else b.clear.forEach((id, k) => named(id, `${at}.clear[${k}]`));
      }
      if (b.melt !== undefined && !isRecord(b.melt)) add("malformed", `${at}.melt`, "melt maps companions to the spots their water runs to.");
      for (const [id, to] of isRecord(b.melt) ? Object.entries(b.melt) : []) {
        named(id, `${at}.melt.${id}`);
        surface(to, `${at}.melt.${id}`);
      }
      if (b.objects !== undefined) {
        if (!isRecord(b.objects)) add("malformed", `${at}.objects`, "objects maps objects to the state each shows.");
        else {
          for (const [id, change] of Object.entries(b.objects)) {
            if (!objects.has(id)) add("unknown-reference", `${at}.objects.${id}`, `There is no object ${JSON.stringify(id)}.`);
            if (!isRecord(change) || typeof change.state !== "string" || Object.keys(change).some((k) => k !== "state" && k !== "at")) add("malformed", `${at}.objects.${id}`, "A beat changes only the state an object shows, as { state }, and with { at } where it is shown. Where it is left changes with the moment's outcome.");
            else {
              stateOf(id, change.state, `${at}.objects.${id}`);
              if (change.at !== undefined) spot(change.at, `${at}.objects.${id}.at`);
            }
          }
        }
      }
      if (b.glides !== undefined && !isRecord(b.glides)) add("malformed", `${at}.glides`, "glides maps objects to where each glides, as { to, with, elli }.");
      for (const [id, g] of isRecord(b.glides) ? Object.entries(b.glides) : []) {
        const path = `${at}.glides.${id}`;
        if (!objects.has(id)) add("unknown-reference", path, `There is no object ${JSON.stringify(id)}.`);
        if (!isRecord(g) || (g.elli !== undefined && g.elli !== true) || (g.with !== undefined && !Array.isArray(g.with))) {
          add("malformed", path, "An object glides { to } a spot, { with } a list of companions, and { elli: true } to take her along.");
          continue;
        }
        if (g.heaves !== undefined && !(Number.isInteger(g.heaves) && (g.heaves as number) > 0)) add("malformed", `${path}.heaves`, "heaves is in how many heaves it goes there, a whole number above 0.");
        if (g.tilt !== undefined && !(Array.isArray(g.tilt) && g.tilt.length === 2 && g.tilt.every((n) => isNumber(n) && Math.abs(n) <= 45))) add("bad-geometry", `${path}.tilt`, "tilt is how far its own +x end and its +z side come down, two numbers of degrees up to 45.");
        if (g.part !== undefined && !partsOf(id).includes(g.part as string)) add("unknown-reference", `${path}.part`, `${JSON.stringify(id)} has no part ${JSON.stringify(g.part)}: only a made thing has parts.`);
        spot(g.to, `${path}.to`);
        for (const [k, who] of ((g.with as unknown[]) ?? []).entries()) {
          named(who, `${path}.with[${k}]`);
          for (const key of ["walk", "leap"]) if (isRecord(b[key]) && (who as string) in b[key]) add("bad-moment", `${path}.with[${k}]`, `"${who as string}" can't ${key} in the beat it is taken along in.`);
        }
      }
      if (b.elli !== undefined) {
        const parts = ["face", "leaves", "onto", "sit", "eats", "clear", "melt", "haul", "taken", "does"];
        const e = b.elli;
        if (!isRecord(e) || Object.keys(e).some((k) => !parts.includes(k))) add("malformed", `${at}.elli`, "Elli's part in a beat is only where she looks, what ground she steps off, what she gets up onto, what she sits on, whether she eats there, how she turns to water, what she hauls at or is taken by, and what she does where she stands, as { face, leaves, onto, sit, eats, clear, melt, haul, taken, does }.");
        else {
          if (e.face !== undefined || parts.every((k) => e[k] === undefined)) spot(e.face, `${at}.elli.face`);
          if (e.leaves !== undefined) area(e.leaves, `${at}.elli.leaves`);
          if (e.leaves !== undefined && (e.sit !== undefined || e.haul || e.taken !== undefined)) add("bad-moment", `${at}.elli.leaves`, "She steps off the ground in a beat of its own: she can't also sit, haul or be taken in it.");
          if (e.onto !== undefined) {
            const on = e.onto;
            if (!isRecord(on) || !isNumber(on.y)) add("malformed", `${at}.elli.onto`, "onto is { area, y }: the top she gets up onto, and how high it is.");
            else area(on.area, `${at}.elli.onto.area`);
            if (e.leaves !== undefined || e.sit !== undefined || e.haul || e.taken !== undefined) add("bad-moment", `${at}.elli.onto`, "She gets up onto it in a beat of its own: she can't also step off ground, sit, haul or be taken in it.");
          }
          if (e.sit !== undefined) seat(e.sit, `${at}.elli.sit`);
          if (e.eats !== undefined && e.eats !== true) add("malformed", `${at}.elli.eats`, "eats is true, or left out.");
          else if (e.eats && e.sit === undefined) add("bad-moment", `${at}.elli.eats`, "She eats at a table, sitting: give the beat her seat too, as { sit, eats: true }.");
          if (e.clear !== undefined && e.clear !== true) add("malformed", `${at}.elli.clear`, "clear is true, or left out.");
          if (e.melt !== undefined) surface(e.melt, `${at}.elli.melt`);
          const sweep = (id: unknown, p: string) => {
            if (typeof id !== "string" || !sweeps.has(id)) add("unknown-reference", p, `There is no sweep ${JSON.stringify(id)}.`);
          };
          if (e.taken !== undefined) sweep(e.taken, `${at}.elli.taken`);
          if (e.haul !== undefined && e.haul !== null) {
            if (!isRecord(e.haul) || (e.haul.hard !== undefined && typeof e.haul.hard !== "boolean")) add("malformed", `${at}.elli.haul`, "haul is { sweep, hard }, or null to let go.");
            else sweep(e.haul.sweep, `${at}.elli.haul.sweep`);
          }
          if (e.does !== undefined && e.does !== null && e.does !== "hem" && e.does !== "beckon") add("malformed", `${at}.elli.does`, 'does is "hem" or "beckon", or null to let go.');
          if (e.taken !== undefined && (e.haul || e.sit !== undefined)) add("bad-moment", `${at}.elli`, "Taken, she neither hauls nor sits.");
        }
      }
      if (b.basket !== undefined) {
        const sets = b.basket;
        sum += SETS.waits;
        if (!isRecord(m.basket) || m.basket.stands === undefined) add("bad-moment", `${at}.basket`, "She can set down or take up only a basket the level says stands somewhere: give the level's basket its stands.");
        if (!isRecord(sets) || Object.keys(sets).some((k) => k !== "stand" && k !== "down") || (isRecord(sets.down) && sets.down.yaw !== undefined && !isNumber(sets.down.yaw))) add("malformed", `${at}.basket`, "What she does with her basket is { stand }, where she stands for it, and { down }, the spot she sets it down on, with its yaw, or without it that she takes it up.");
        else if (spot(sets.stand, `${at}.basket.stand`) && sets.down !== undefined && spot(sets.down, `${at}.basket.down`)) {
          if (groundDistance(sets.stand as Spot, sets.down as Spot) > SETS.far) add("bad-moment", `${at}.basket.down`, `She sets it down no further than ${SETS.far} m from where she stands.`);
        }
        if (isRecord(b.elli) && (b.elli.sit !== undefined || b.elli.haul || b.elli.taken !== undefined)) add("bad-moment", `${at}.basket`, "She does it in a beat of its own: she can't also sit, haul or be taken in it.");
      }
      if (b.quote !== undefined && !(Array.isArray(m.passages) && m.passages.some((p) => isRecord(p) && p.id === b.quote && p.after !== undefined))) add("unknown-reference", `${at}.quote`, `There is no passage ${JSON.stringify(b.quote)} that is acted out.`);
      if (b.dark !== undefined && b.dark !== true) add("malformed", `${at}.dark`, "dark is true, or left out.");
      if (b.shake !== undefined && !(isNumber(b.shake) && b.shake > 0 && b.shake <= 1)) add("malformed", `${at}.shake`, "shake is how hard the place shakes, above 0 and at most 1.");
      if (b.camera !== undefined) spot(b.camera, `${at}.camera`);
      if (b.away !== undefined && b.away !== null) {
        const a = b.away;
        if (!isRecord(a)) add("malformed", `${at}.away`, "away is { at, location, distance }, or null to come back to Elli.");
        else {
          const from = typeof a.location === "string" ? locations.get(a.location) : undefined;
          if (!from) add("unknown-reference", `${at}.away.location`, `There is no location ${JSON.stringify(a.location)}.`);
          if (spot(a.at, `${at}.away.at`) && from && isRecord(from.area) && isPair(from.area.x) && isPair(from.area.z) && !inArea(from.area as never, a.at as never)) add("bad-geometry", `${at}.away.at`, `The spot isn't in "${a.location as string}", the location it is seen from.`);
          if (a.distance !== undefined && !(isNumber(a.distance) && a.distance >= AWAY.near && a.distance <= AWAY.far)) add("bad-geometry", `${at}.away.distance`, `The camera stands from ${AWAY.near} to ${AWAY.far} of its view's distance away.`);
          if (b.camera !== undefined) add("bad-moment", `${at}.camera`, "While the picture is away from Elli it can't also move to one side of her: leave camera or away out.");
        }
      }
    });
    holding(x.beats, `${path}.beats`);
    showing(x.beats, `${path}.beats`);
    if (sum > MOMENTS.longest) add("bad-moment", `${path}.beats`, `It holds Elli for ${sum} seconds: a staged moment lasts at most ${MOMENTS.longest}.`);
  });

  // Encounters, the steps to solve, in order.
  list("encounters", false).forEach((e, i) => {
    const path = `encounters[${i}]`;
    if (!isRecord(e)) return add("malformed", path, "An encounter must be an object.");
    claim(e.id, `${path}.id`);
    if (!area(e.area, `${path}.area`)) return;
    challenges.push({ area: e.area as never, what: "an encounter", path });
    const within = [...locations.values()].filter((l) => isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z) && overlaps(e.area as never, l.area as never));
    if (within.length === 0) add("bad-geometry", `${path}.area`, "The area is outside every location, so Elli never enters it.");
    if (new Set(within.map((l) => l.view)).size > 1) add("bad-geometry", `${path}.area`, "An encounter keeps one view: its area lies in locations of one view.");
  });

  // Turns of the camera between two locations, over clear ground.
  const turnAreas: { area: unknown; path: string }[] = [];
  const turnLines: { area: { x: readonly [number, number]; z: readonly [number, number] }; begins: Spot; settles: Spot; path: string }[] = [];
  list("turns", false).forEach((t, i) => {
    const path = `turns[${i}]`;
    if (!isRecord(t)) return add("malformed", path, "A turn must be an object.");
    claim(t.id, `${path}.id`);
    const ends: [string, unknown, unknown][] = [
      ["from", t.from, t.begins],
      ["to", t.to, t.settles],
    ];
    const fits = area(t.area, `${path}.area`);
    for (const [key, id, at] of ends) {
      const point = key === "from" ? "begins" : "settles";
      const l = typeof id === "string" ? locations.get(id) : undefined;
      if (!l) add("unknown-reference", `${path}.${key}`, `There is no location ${JSON.stringify(id)}.`);
      if (!spot(at, `${path}.${point}`)) continue;
      if (fits && !inArea(t.area as never, at)) add("bad-geometry", `${path}.${point}`, `Where the turn ${point} lies outside its area.`);
      if (!l || !isRecord(l.area) || !isPair(l.area.x) || !isPair(l.area.z)) continue;
      if (!inArea(l.area as never, at)) add("bad-geometry", `${path}.${point}`, `Where the turn ${point} lies outside "${id as string}".`);
      const lane = isNumber(l.lane) ? l.lane : 0;
      if (l.view === "side" && Math.abs(at.z - lane) > 0.01) add("bad-geometry", `${path}.${point}`, `In the side view of "${id as string}" the turn ${point} on its lane, at z ${lane}.`);
    }
    if (t.from === t.to && typeof t.from === "string") add("bad-geometry", `${path}.to`, "A turn goes between two locations.");
    if (spot(t.begins, `${path}.begins`) && spot(t.settles, `${path}.settles`) && t.begins.x === t.settles.x && t.begins.z === t.settles.z) {
      add("bad-geometry", `${path}.settles`, "A turn settles somewhere other than where it begins.");
    }
    if (!fits) return;
    // A change of view happens on clear ground, never during a challenge. Coming closer in the same
    // view, as over a sill, may happen anywhere.
    const views = new Set([t.from, t.to].map((id) => (typeof id === "string" ? locations.get(id)?.view : undefined)));
    if (views.size > 1) {
      for (const c of challenges) if (overlaps(t.area as never, c.area)) add("bad-geometry", `${path}.area`, `A turn of the view is clear ground, but ${c.what} at ${c.path} lies on it.`);
    }
    for (const o of turnAreas) if (overlaps(t.area as never, o.area as never)) add("bad-geometry", `${path}.area`, `It overlaps the turn at ${o.path}.`);
    turnAreas.push({ area: t.area, path });
    if (isRecord(t.begins) && isNumber(t.begins.x) && isNumber(t.begins.z) && isRecord(t.settles) && isNumber(t.settles.x) && isNumber(t.settles.z)) {
      turnLines.push({ area: t.area as never, begins: t.begins as unknown as Spot, settles: t.settles as unknown as Spot, path });
    }
  });

  // Changes of light at story events and landmarks.
  list("lights", false).forEach((l, i) => {
    const path = `lights[${i}]`;
    if (!isRecord(l)) return add("malformed", path, "A light must be an object.");
    claim(l.id, `${path}.id`);
    if (l.time !== undefined && !isTimeOfDay(l.time)) add("malformed", `${path}.time`, `${JSON.stringify(l.time)} isn't a time of day the runtime can show.`);
    if (l.later !== undefined && !(typeof l.later === "number" && Number.isInteger(l.later) && l.later >= 1)) add("malformed", `${path}.later`, "later is a whole number of times of day, from 1.");
    if (l.time !== undefined && l.later !== undefined) add("malformed", `${path}.later`, "A light brings a time of day or a later one, not both.");
    if (l.over !== undefined && !(isNumber(l.over) && l.over >= TURN.least && l.over <= TURN.most)) add("malformed", `${path}.over`, `over is how long a time of day takes to come, from ${TURN.least} to ${TURN.most} seconds.`);
    if (l.over !== undefined && l.time === undefined && l.later === undefined) add("malformed", `${path}.over`, "over is for a light that brings a time of day, with time or later.");
    if (l.dim !== undefined && !(isNumber(l.dim) && l.dim >= 0 && l.dim <= MAX_DIM)) add("malformed", `${path}.dim`, `dim is from 0 to ${MAX_DIM}.`);
    fn(l.active, `${path}.active`, false);
    if (l.area === undefined && l.active === undefined) add("malformed", path, "A light changes at an event, with active, or at a landmark, with area.");
    if (l.area !== undefined && area(l.area, `${path}.area`)) {
      const holds = [...locations.values()].some((x) => isRecord(x.area) && isPair(x.area.x) && isPair(x.area.z) && overlaps(l.area as never, x.area as never));
      if (!holds) add("bad-geometry", `${path}.area`, "The area is outside every location, so Elli never stands in it.");
    }
  });

  // Rooms and what lights them: no more than a few rooms. How many sources start in each is checked
  // once the data holds, where they shine from as play has it.
  if (rooms > ROOM_LIGHT.rooms) add("bad-geometry", "locations", `A level has at most ${ROOM_LIGHT.rooms} rooms, interiors with a ceiling.`);
  list("sources", false).forEach((s, i) => {
    const path = `sources[${i}]`;
    if (!isRecord(s)) return add("malformed", path, "A light source must be an object.");
    claim(s.id, `${path}.id`);
    if (typeof s.colour !== "string" || !COLOUR.test(s.colour)) add("malformed", `${path}.colour`, "A source's colour is #rrggbb.");
    if (!(isNumber(s.strength) && s.strength >= 0 && s.strength <= ROOM_LIGHT.strength)) add("malformed", `${path}.strength`, `A source's strength is from 0 to ${ROOM_LIGHT.strength}.`);
    const [near, far] = ROOM_LIGHT.reach;
    if (!(isNumber(s.reach) && s.reach >= near && s.reach <= far)) add("malformed", `${path}.reach`, `A source reaches from ${near} to ${far} m.`);
    if (s.window !== undefined && typeof s.window !== "boolean") add("malformed", `${path}.window`, "window is true or false.");
    const [soon, slow] = ROOM_LIGHT.rises;
    if (s.rises !== undefined && !(isNumber(s.rises) && s.rises >= soon && s.rises <= slow)) add("malformed", `${path}.rises`, `A source comes up over ${soon} to ${slow} seconds.`);
    if (s.falls !== undefined && !(isNumber(s.falls) && s.falls >= soon && s.falls <= slow)) add("malformed", `${path}.falls`, `A source goes down over ${soon} to ${slow} seconds.`);
    fn(s.active, `${path}.active`, false);
    if (s.object !== undefined && (typeof s.object !== "string" || !objects.has(s.object))) add("unknown-reference", `${path}.object`, `There is no object ${JSON.stringify(s.object)}.`);
    if (s.states !== undefined) {
      if (s.object === undefined) add("malformed", `${path}.states`, "Only a source with an object is dimmed by its states.");
      if (!isRecord(s.states) || !Object.values(s.states).every((v) => isNumber(v) && v >= 0 && v <= 1)) add("malformed", `${path}.states`, "states gives a share of its strength, from 0 to 1, by the object's state.");
      else if (typeof s.object === "string") for (const state of Object.keys(s.states)) stateOf(s.object, state, `${path}.states`);
    }
    if (s.at !== undefined) {
      if (!(isRecord(s.at) && isNumber(s.at.x) && isNumber(s.at.z) && (s.at.y === undefined || isNumber(s.at.y)))) add("bad-geometry", `${path}.at`, "at is a spot: x and z, and y if it isn't 1 m up.");
    } else if (s.object === undefined) add("bad-geometry", path, "A source shines from a spot, at, or from where its object is.");
  });

  for (const { snow, path } of snows) {
    if (snow.object !== undefined && (typeof snow.object !== "string" || !objects.has(snow.object))) add("unknown-reference", `${path}.object`, `There is no object ${JSON.stringify(snow.object)}.`);
    if (snow.states === undefined) continue;
    if (snow.object === undefined) add("malformed", `${path}.states`, "Only snow with an object lies by its states.");
    if (!isRecord(snow.states)) add("malformed", `${path}.states`, "states says how the snow lies, by the object's state.");
    else for (const [state, lies] of Object.entries(snow.states)) {
      snowLies(lies, `${path}.states.${state}`);
      if (typeof snow.object === "string") stateOf(snow.object, state, `${path}.states`);
    }
  }

  // Movers: a way of two or more points in their location, a speed, and rough boxes.
  const movers: { restart: unknown; path: string }[] = [];
  const waits: { id: unknown; waits: unknown; path: string }[] = [];
  list("movers", false).forEach((v, i) => {
    const path = `movers[${i}]`;
    if (!isRecord(v)) return add("malformed", path, "A mover must be an object.");
    claim(v.id, `${path}.id`);
    text(v.name, `${path}.name`);
    if (!Array.isArray(v.path) || v.path.length < 2) add("bad-geometry", `${path}.path`, "A mover's way has at least two points.");
    else v.path.forEach((p, j) => standsIn(v.location, p, `${path}.path[${j}]`));
    if (!(isNumber(v.speed) && v.speed > 0)) add("bad-geometry", `${path}.speed`, "A speed is above 0, in metres a second.");
    if (!Array.isArray(v.boxes) || v.boxes.length === 0) add("bad-geometry", `${path}.boxes`, "List at least one box.");
    else v.boxes.forEach((b, j) => box(b, `${path}.boxes[${j}]`));
    if (v.restart !== undefined) {
      if (!isRecord(v.restart) || !Object.values(v.restart).every((m) => isNumber(m) && m >= 0)) add("bad-geometry", `${path}.restart`, "restart gives metres along the way, 0 or more, by checkpoint.");
      else movers.push({ restart: v.restart, path: `${path}.restart` });
    }
    if (v.eyes !== undefined) {
      const e = v.eyes;
      if (!isRecord(e) || !(isNumber(e.open) && e.open > 0) || !(isNumber(e.shut) && e.shut > 0)) add("malformed", `${path}.eyes`, "eyes are { boxes, open, shut }, open and shut in seconds above 0.");
      if (!isRecord(e) || !Array.isArray(e.boxes) || e.boxes.length === 0) add("bad-geometry", `${path}.eyes.boxes`, "List at least one box for the eyes.");
      else e.boxes.forEach((b, j) => box(b, `${path}.eyes.boxes[${j}]`));
    }
    if (v.waits !== undefined) waits.push({ id: v.id, waits: v.waits, path: `${path}.waits` });
    if (v.patience !== undefined && !(isNumber(v.patience) && v.patience >= 0 && v.patience <= MAX_PATIENCE)) add("bad-mover", `${path}.patience`, `patience is how long it waits for its way to clear before it turns back, from 0 to ${MAX_PATIENCE} seconds.`);
    if (v.catches === undefined) return;
    const c = v.catches;
    if (!isRecord(c)) return add("malformed", `${path}.catches`, "catches is { reach, fail }.");
    if (!(isNumber(c.reach) && c.reach > 0)) add("bad-geometry", `${path}.catches.reach`, "A reach is above 0.");
    failText(c.fail, `${path}.catches.fail`);
    fn(c.active, `${path}.catches.active`, false);
    for (const key of ["moving", "harmless"]) if (c[key] !== undefined && typeof c[key] !== "boolean") add("malformed", `${path}.catches.${key}`, `${key} is true or false.`);
  });
  const watchers = new Set((Array.isArray(m.movers) ? m.movers : []).flatMap((v) => (isRecord(v) && typeof v.id === "string" && v.eyes !== undefined ? [v.id] : [])));
  for (const w of waits) {
    if (w.waits === w.id || typeof w.waits !== "string" || !watchers.has(w.waits)) add("unknown-reference", w.path, `${JSON.stringify(w.waits)} isn't another mover with eyes, which a mover can wait for.`);
  }

  // Checkpoints: where a restore puts Elli must be in its location and out of every hazard. In a
  // side view she is put on its lane, so the checkpoint must stand there.
  const checkpoints = new Set<string>();
  list("checkpoints", true).forEach((c, i) => {
    const path = `checkpoints[${i}]`;
    if (!isRecord(c)) return add("malformed", path, "A checkpoint must be an object.");
    if (claim(c.id, `${path}.id`)) checkpoints.add(c.id);
    standsIn(c.location, c.at, path);
    if (c.reach !== undefined) area(c.reach, `${path}.reach`);
    if (c.yaw !== undefined && !isNumber(c.yaw)) add("malformed", `${path}.yaw`, "yaw is the way she faces there, in degrees.");
    if (!isRecord(c.at) || !isNumber(c.at.x) || !isNumber(c.at.z)) return;
    const at = c.at as unknown as Spot;
    const l = typeof c.location === "string" ? locations.get(c.location) : undefined;
    const lane = l && isNumber(l.lane) ? l.lane : 0;
    if (l?.view === "side" && Math.abs(at.z - lane) > 0.01) add("bad-checkpoint", `${path}.at`, `In the side view of "${c.location as string}" a checkpoint stands on its lane, at z ${lane}.`);
    for (const h of hazards) {
      const below = isNumber(h.below) ? h.below : undefined;
      if (inArea(h.area as never, at) && (below === undefined || (at.y ?? 0) < below)) {
        add("bad-checkpoint", `${path}.at`, `Restoring to "${String(c.id)}" would put Elli in the hazard at ${h.path}.`);
      }
    }
    // A restore or a resume lands on a settled side, never partway through a turn, as on a sill.
    for (const t of turnLines) {
      const dx = t.settles.x - t.begins.x;
      const dz = t.settles.z - t.begins.z;
      const u = ((at.x - t.begins.x) * dx + (at.z - t.begins.z) * dz) / (dx * dx + dz * dz || 1);
      if (inArea(t.area, at) && u > 0 && u < 1) add("bad-checkpoint", `${path}.at`, `Restoring to "${String(c.id)}" would leave the camera partway through the turn at ${t.path}: put it where the turn begins or settles, or beyond.`);
    }
  });
  if (checkpoints.size === 0 && problems.every((p) => p.path !== "checkpoints")) add("bad-checkpoint", "checkpoints", "A level needs at least one checkpoint to start at.");
  for (const m of movers) {
    for (const id of Object.keys(m.restart as object)) if (!checkpoints.has(id)) add("unknown-reference", m.path, `There is no checkpoint ${JSON.stringify(id)}.`);
  }
  if (typeof m.start !== "string" || !checkpoints.has(m.start)) add("bad-checkpoint", "start", `The start ${JSON.stringify(m.start)} isn't a checkpoint.`);

  const endings = list("endings", true);
  endings.forEach((e, i) => {
    const path = `endings[${i}]`;
    if (!isRecord(e)) return add("malformed", path, "An ending must be an object.");
    if (claim(e.id, `${path}.id`)) result.endings.push(e.id);
    text(e.text, `${path}.text`);
  });
  if (endings.length === 0 && Array.isArray(m.endings)) add("no-ending", "endings", "A level needs at least one ending, which completes it.");

  // Review of the level's own strings, and its passages: the original, its readings, its source and
  // what may be shown. The original is only read, never changed.
  const review = (v: unknown, path: string) => {
    if (isRecord(v) && (v.status === "unreviewed" || (v.status === "reviewed" && typeof v.by === "string" && v.by !== "" && typeof v.on === "string" && v.on !== ""))) return;
    add("bad-passage", path, 'A review is { status: "unreviewed" } or { status: "reviewed", by, on }.');
  };
  if (m.review !== undefined) {
    if (!isRecord(m.review)) add("malformed", "review", "review must map languages to their review, if given.");
    else for (const [lang, r] of Object.entries(m.review)) {
      if (!result.languages.includes(lang)) add("unknown-reference", `review.${lang}`, `${lang} isn't one of the level's languages.`);
      review(r, `review.${lang}`);
    }
  }
  const owner = (id: unknown) => (typeof id === "string" ? ids.get(id) ?? "" : "");
  /** Which book holds each passage that one does, by its path. */
  const pageOf = new Map<unknown, string>();
  list("books", false).forEach((b, i) => {
    if (isRecord(b) && Array.isArray(b.passages)) for (const id of b.passages) if (!pageOf.has(id)) pageOf.set(id, `books[${i}]`);
  });
  list("passages", false).forEach((p, i) => {
    const path = `passages[${i}]`;
    if (!isRecord(p)) return add("malformed", path, "A passage must be an object.");
    claim(p.id, `${path}.id`);
    const a = p.after;
    const kinds = isRecord(a) ? ["solved", "ending", "failed"].filter((k) => k in a) : [];
    if (pageOf.has(p.id)) {
      // A book's page is seen by reading it, and by nothing else.
      if (a !== undefined) add("bad-book", `${path}.after`, `Elli reads ${JSON.stringify(p.id)} in a book, so it has no after: it is acted out or read, not both.`);
    } else if (a === undefined) add("malformed", `${path}.after`, "A passage says what acts it out, as one of { solved }, { ending } or { failed }, or is in one of the level's books.");
    else if (!isRecord(a) || kinds.length !== 1) add("malformed", `${path}.after`, "after is one of { solved }, { ending } or { failed }.");
    else if ("solved" in a && !(typeof a.solved === "string" && ID_PATTERN.test(a.solved))) add("bad-id", `${path}.after.solved`, "Work solved is named by an id.");
    else if ("ending" in a && !owner(a.ending).startsWith("endings[")) add("unknown-reference", `${path}.after.ending`, `There is no ending ${JSON.stringify(a.ending)}.`);
    else if ("failed" in a && !/^(hazards|interactions|arrivals|movers|sweeps)\[/.test(owner(a.failed))) add("unknown-reference", `${path}.after.failed`, `There is no hazard, interaction, arrival, mover or sweep ${JSON.stringify(a.failed)}.`);
    if (typeof p.ref !== "string" || p.ref === "") add("bad-passage", `${path}.ref`, "A passage names its source's reference.");
    if (typeof p.credit !== "string" || p.credit === "") add("bad-passage", `${path}.credit`, "A passage names who to credit.");
    if (p.lang !== undefined && (typeof p.lang !== "string" || p.lang === "")) add("bad-passage", `${path}.lang`, "lang is a language tag, if given.");
    if (p.invented !== undefined && typeof p.invented !== "boolean") add("bad-passage", `${path}.invented`, "invented is true or false, if given.");
    if (p.longer !== undefined && !(isNumber(p.longer) && p.longer > 0)) add("bad-passage", `${path}.longer`, "longer is how many seconds longer it stays as a quote, more than 0, if given.");
    if (p.permission === "reference") {
      // Text that may not be shown has no place in a module, which a build could carry.
      if (p.original !== undefined) add("bad-passage", `${path}.original`, "A passage whose permission covers the reference only carries no original.");
      if (p.readings !== undefined) add("bad-passage", `${path}.readings`, "A passage whose permission covers the reference only carries no readings.");
      return;
    }
    if (p.permission !== "text") return add("bad-passage", `${path}.permission`, 'permission is "text" or "reference".');
    if (typeof p.original !== "string" || p.original.trim() === "") add("bad-passage", `${path}.original`, "A passage whose permission allows the text gives its original.");
    if (p.readings === undefined) return;
    if (!isRecord(p.readings)) return add("bad-passage", `${path}.readings`, "readings map languages to readings.");
    for (const [lang, r] of Object.entries(p.readings)) {
      const at = `${path}.readings.${lang}`;
      if (!isRecord(r)) {
        add("bad-passage", at, "A reading is { text, by, review }.");
        continue;
      }
      if (typeof r.text !== "string" || r.text.trim() === "") add("bad-passage", `${at}.text`, "A reading has its text.");
      if (r.phrases !== undefined && !(Array.isArray(r.phrases) && r.phrases.every((x) => typeof x === "string" && x.trim() !== "") && r.phrases.join("") === r.text))
        add("bad-passage", `${at}.phrases`, "phrases are the reading's text cut in order, spaces and all: joined, they are the text.");
      if (r.by !== "person" && r.by !== "model") add("bad-passage", `${at}.by`, 'by is "person" or "model".');
      review(r.review, `${at}.review`);
    }
  });

  // Books: each an object of its own that is the book, with its pages in order and none shared. Whether
  // Elli can stand where it lies and reach it is checked once the data holds.
  const passages = new Map(list("passages", false).flatMap((p) => (isRecord(p) ? [[p.id, p] as const] : [])));
  const things = new Map((Array.isArray(m.objects) ? m.objects : []).flatMap((o) => (isRecord(o) ? [[o.id, o] as const] : [])));
  const bound = new Set<unknown>();
  list("books", false).forEach((b, i) => {
    const path = `books[${i}]`;
    if (!isRecord(b)) return add("malformed", path, "A book must be an object.");
    const o = things.get(b.object);
    if (!o) add("unknown-reference", `${path}.object`, `There is no object ${JSON.stringify(b.object)}.`);
    else if (bound.has(b.object)) add("bad-book", `${path}.object`, `${JSON.stringify(b.object)} is a book already: give one book all its passages.`);
    else if (o.asset !== BOOK_ASSET) add("bad-book", `${path}.object`, `${JSON.stringify(b.object)} isn't the book: every level's is the same one, ${BOOK_ASSET}, which placeBook places.`);
    else if (o.carry === true) add("bad-book", `${path}.object`, `${JSON.stringify(b.object)} can't be carried: Elli reads it where it lies, and puts it back there.`);
    bound.add(b.object);
    if (b.pace !== undefined && !(isNumber(b.pace) && b.pace >= PACE.least && b.pace <= PACE.most)) add("bad-book", `${path}.pace`, `A pace is from ${PACE.least} to ${PACE.most}, against the usual 1.`);
    fn(b.read, `${path}.read`, false);
    if (!Array.isArray(b.passages) || b.passages.length === 0) return add("bad-book", `${path}.passages`, "A book holds one or more of the level's passages, in the order Elli reads them.");
    const pages: unknown[] = b.passages;
    pages.forEach((id, j) => {
      const at = `${path}.passages[${j}]`;
      const p = passages.get(id);
      if (!p) return add("unknown-reference", at, `There is no passage ${JSON.stringify(id)}.`);
      if (pageOf.get(id) !== path || pages.indexOf(id) !== j) add("bad-book", at, `${JSON.stringify(id)} is a page already: a passage is in one book, once.`);
      if (p.permission === "reference") add("bad-book", at, `${JSON.stringify(id)} may not show its text, so there is nothing on the page to read.`);
      const original = p.original;
      if (typeof original !== "string") return;
      const own = phrasesOf(original);
      const readings = Object.entries(isRecord(p.readings) ? p.readings : {}).flatMap(([lang, r]) => (isRecord(r) && typeof r.text === "string" ? [[lang, r.text, Array.isArray(r.phrases) && r.phrases.every((x) => typeof x === "string") ? (r.phrases as string[]) : undefined] as const] : []));
      const long = [["original", original] as const, ...readings].filter(([, words]) => words.length > PAGE_MOST);
      for (const [which, words] of long) add("bad-book", at, `${JSON.stringify(id)} is ${words.length} characters long in its ${which}, and a page holds ${PAGE_MOST} on a phone: split it into passages of its own.`);
      for (const [lang, words, cut] of readings) {
        const its = cut ?? phrasesOf(words);
        if (its.length !== own.length)
          add("bad-book", at, `${JSON.stringify(id)} has ${own.length} phrases in its original and ${its.length} in its ${lang}, and each turns into the other: cut the reading where the original's fall, with phrases. The original's are ${own.map((x) => JSON.stringify(x.trim())).join(", ")}.`);
      }
      // A page takes the room of both its languages, whichever it shows, and may show either alone.
      const lines = Math.max(linesOf(pairPhrases(original, null)), ...readings.flatMap(([, words, cut]) => [linesOf(pairPhrases(original, words, cut)), linesOf(pairPhrases(words, null))]));
      if (long.length === 0 && lines > PAGE_LINES) add("bad-book", at, `${JSON.stringify(id)} takes about ${lines} lines, and a page holds ${PAGE_LINES} on a phone: split it into passages of its own.`);
    });
  });
  for (const [id, o] of things) if (o.asset === BOOK_ASSET && !bound.has(id)) add("bad-book", owner(id) || "objects", `Nothing says what Elli reads in ${JSON.stringify(id)}: list it in books.`);

  // Guidance: its timings in order, its guides' ways in the level, and each step's objective, target,
  // clue, stir, permitted guides and discoveries. Where the ways run is checked once the data holds.
  const guideIds = new Set<string>();
  const inSome = (p: unknown, path: string) => {
    if (!spot(p, path)) return;
    if (!locationAt([...locations.values()].filter((l) => isRecord(l.area) && isPair(l.area.x) && isPair(l.area.z)) as never, p)) add("bad-geometry", path, `(${p.x}, ${p.z}) is outside every location.`);
  };
  const g = m.guidance;
  if (g !== undefined && !(isRecord(g) && Array.isArray(g.guides) && Array.isArray(g.steps))) add("malformed", "guidance", "guidance is { guides, steps }, and timing if the level tunes it.");
  else if (g !== undefined) {
    if (g.timing !== undefined) {
      if (!isRecord(g.timing)) add("malformed", "guidance.timing", "timing tunes stir, guide, repeat, postpone or grace, in seconds.");
      else {
        for (const [k, v] of Object.entries(g.timing)) {
          if (!(k in GUIDANCE_TRIAL)) add("malformed", `guidance.timing.${k}`, `There is no timing "${k}": tune stir, guide, repeat, postpone or grace.`);
          else if (!(isNumber(v) && v >= 0)) add("bad-guidance", `guidance.timing.${k}`, "A timing is 0 or more seconds.");
        }
        const t = { ...GUIDANCE_TRIAL, ...g.timing } as Record<string, unknown>;
        if (isNumber(t.stir) && isNumber(t.guide) && isNumber(t.repeat) && !(t.stir > 0 && t.stir < t.guide && t.guide < t.repeat)) {
          add("bad-guidance", "guidance.timing", "The cues come in order, after the clue: the stir after more than 0 seconds, then the guide, then its repeat.");
        }
      }
    }
    (g.guides as unknown[]).forEach((x, i) => {
      const path = `guidance.guides[${i}]`;
      if (!isRecord(x)) return add("malformed", path, "A guide must be an object.");
      if (claim(x.id, `${path}.id`)) guideIds.add(x.id);
      if ((x.asset === undefined) === (x.boxes === undefined)) add("malformed", path, "A guide is a library figure (asset) or rough boxes, not both or neither.");
      if (isMade(x.asset)) add("missing-asset", `${path}.asset`, "A guide is a library figure or rough boxes: a made one can't guide yet.");
      else if (x.asset !== undefined) library(x.asset, `${path}.asset`, true);
      if (x.boxes !== undefined) {
        if (!Array.isArray(x.boxes) || x.boxes.length === 0) add("bad-geometry", `${path}.boxes`, "List at least one box.");
        else x.boxes.forEach((b, j) => box(b, `${path}.boxes[${j}]`));
      }
      if (x.height !== undefined && !(isNumber(x.height) && x.height > 0)) add("bad-geometry", `${path}.height`, "A height is above 0.");
      if (x.flies !== undefined && typeof x.flies !== "boolean") add("malformed", `${path}.flies`, "flies is true or false.");
      if (x.lands !== undefined && (x.lands !== true || x.flies !== true)) add("malformed", `${path}.lands`, "lands is true, for a guide that flies, or left out.");
      if (!(isNumber(x.speed) && x.speed > 0)) add("bad-geometry", `${path}.speed`, "A speed is above 0, in metres a second.");
      if (x.enters !== undefined && x.enters !== true) add("malformed", `${path}.enters`, "enters is true, or left out.");
      if (x.waits !== undefined && !(isNumber(x.waits) && x.waits > 0)) add("bad-geometry", `${path}.waits`, "waits is how near she comes before it goes on, in metres, above 0.");
      if (!Array.isArray(x.path) || x.path.length < 2) add("bad-geometry", `${path}.path`, "A guide's way has at least two points.");
      else x.path.forEach((p, j) => inSome(p, `${path}.path[${j}]`));
      if (!Array.isArray(x.leave) || x.leave.length === 0) add("bad-geometry", `${path}.leave`, "A guide leaves by at least one point, out of sight.");
      else x.leave.forEach((p, j) => inSome(p, `${path}.leave[${j}]`));
      const last = Array.isArray(x.path) ? x.path.length - 1 : 0;
      if (x.stops !== undefined && !(Array.isArray(x.stops) && x.stops.every((n) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= last))) {
        add("bad-guidance", `${path}.stops`, `stops are indices of its way's points, from 0 to ${last}.`);
      }
    });
    // What a target can be led to by: something Interact can offer for it.
    const targeted = new Set((Array.isArray(m.interactions) ? m.interactions : []).flatMap((x) => (isRecord(x) && isRecord(x.target) ? [x.target.actor, x.target.object, x.target.sweep].filter((t) => typeof t === "string") : [])));
    for (const id of bound) if (typeof id === "string") targeted.add(id);
    const carried = new Set((Array.isArray(m.objects) ? m.objects : []).flatMap((o) => (isRecord(o) && o.carry === true ? [o.id] : [])));
    (g.steps as unknown[]).forEach((x, i) => {
      const path = `guidance.steps[${i}]`;
      if (!isRecord(x)) return add("malformed", path, "A guidance step must be an object.");
      claim(x.id, `${path}.id`);
      if (!owner(x.objective).startsWith("encounters[")) add("unknown-reference", `${path}.objective`, `There is no encounter ${JSON.stringify(x.objective)} for its cues to lead to.`);
      fn(x.when, `${path}.when`, false);
      const t = x.target;
      const kinds = isRecord(t) ? ["actor", "object", "place", "sweep"].filter((k) => k in t) : [];
      if (!isRecord(t) || kinds.length !== 1) add("malformed", `${path}.target`, "A target is one of { actor }, { object }, { place } or { sweep }.");
      else if ("place" in t) standsIn(isRecord(t.place) ? t.place.location : undefined, t.place, `${path}.target.place`);
      else {
        const id = (t.actor ?? t.object ?? t.sweep) as unknown;
        const kind = kinds[0]!;
        if (!owner(id).startsWith(`${kind}s[`)) add("unknown-reference", `${path}.target`, `There is no ${kind} ${JSON.stringify(id)}.`);
        else if (!targeted.has(id as string) && !carried.has(id)) add("bad-guidance", `${path}.target`, `Nothing ever offers ${JSON.stringify(id)}, so a cue would lead to something that can't be used.`);
      }
      if (!Array.isArray(x.clue) || x.clue.length === 0) add("bad-guidance", `${path}.clue`, "A step names its persistent clue: one or more of the level's shapes and objects that mark the way.");
      else for (const c of x.clue) if (!/^(shapes|objects)\[/.test(owner(c))) add("unknown-reference", `${path}.clue`, `There is no shape or object ${JSON.stringify(c)}.`);
      const st = x.stir;
      if (!isRecord(st)) add("malformed", `${path}.stir`, "A stir is { location, at }, with drift and colour if given.");
      else {
        standsIn(st.location, st.at, `${path}.stir`);
        if (st.colour !== undefined && typeof st.colour !== "string") add("malformed", `${path}.stir.colour`, "A colour is a CSS colour.");
        if (st.of !== undefined && !["leaves", "snow", "sparks"].includes(st.of as string)) add("malformed", `${path}.stir.of`, "What stirs is leaves, snow or sparks.");
        if (st.drift !== undefined) {
          if (!Array.isArray(st.drift) || st.drift.length === 0) add("bad-geometry", `${path}.stir.drift`, "A drifting leaf floats from where the stir is along one or more points.");
          else st.drift.forEach((p, j) => inSome(p, `${path}.stir.drift[${j}]`));
        }
      }
      if (!Array.isArray(x.guides)) add("malformed", `${path}.guides`, "guides must be a list, empty where nothing leads and only the stir comes.");
      else for (const id of x.guides) if (typeof id !== "string" || !guideIds.has(id)) add("unknown-reference", `${path}.guides`, `There is no guide ${JSON.stringify(id)}.`);
      if (x.discoveries === undefined) return;
      if (!Array.isArray(x.discoveries)) return add("malformed", `${path}.discoveries`, "discoveries must be a list.");
      x.discoveries.forEach((d, j) => {
        const at = `${path}.discoveries[${j}]`;
        if (!isRecord(d)) return add("malformed", at, "A discovery must be an object.");
        claim(d.id, `${at}.id`);
        if (d.area === undefined && d.when === undefined) add("malformed", at, "A discovery is an area Elli walks into, a when that holds, or both.");
        if (d.area !== undefined) area(d.area, `${at}.area`);
        fn(d.when, `${at}.when`, false);
        if (d.reveals !== undefined && (typeof d.reveals !== "string" || !guideIds.has(d.reveals))) add("unknown-reference", `${at}.reveals`, `There is no guide ${JSON.stringify(d.reveals)}.`);
        if (d.after !== undefined && !(isNumber(d.after) && d.after >= 0 && d.reveals !== undefined)) add("bad-guidance", `${at}.after`, "after is 0 or more seconds, until the guide that the discovery reveals sets out.");
      });
    });
  }
  // What variations may change: movers and objects, never an actor, an essential character.
  for (const c of changeLists) {
    for (const id of c.ids) {
      const where = owner(id);
      if (where.startsWith("actors[")) add("bad-variation", c.path, `"${id}" is an actor, an essential character, which no variation changes.`);
      else if (!/^(movers|objects)\[/.test(where)) add("bad-variation", c.path, `"${id}" isn't a mover or an object, which a variation may change.`);
    }
  }

  // What glows with a light source names one.
  for (const { id, path } of mirrored) if (typeof id === "string" && !owner(id).startsWith("sources[")) add("unknown-reference", path, `There is no light source ${JSON.stringify(id)} to give back.`);
  for (const g of glowing) if (!owner(g.id).startsWith("sources[")) add("unknown-reference", g.path, `There is no light source ${JSON.stringify(g.id)} to glow with.`);

  if (m.facts !== undefined && !(isRecord(m.facts) && isJson(m.facts))) add("bad-initial-state", "facts", "The facts must be plain JSON: no functions, undefined or non-finite numbers.");
  fn(m.begin, "begin", false);

  // Every text in every language. A key a language lacks falls back to the default in play, but a
  // listed language promises them all.
  const required = new Map<string, string>();
  for (const t of texts) if (!required.has(t.key)) required.set(t.key, t.path);
  const fallback = result.languages[0];
  const defaults = fallback !== undefined && isRecord(table[fallback]) ? (table[fallback] as Record<string, unknown>) : {};
  for (const key of Object.keys(defaults)) if (!required.has(key)) required.set(key, `strings.${fallback}`);
  for (const lang of result.languages) {
    const s = isRecord(table[lang]) ? (table[lang] as Record<string, unknown>) : {};
    for (const [key, path] of required) if (typeof s[key] !== "string") add("missing-string", path, `"${key}" has no ${lang} text.`);
  }

  // Behaviour, only once the data holds together: start a playthrough with each option of each
  // variation, and ask every check about it.
  if (problems.length === 0) checkQuotes(candidate as unknown as LevelModule, add);
  if (problems.length === 0) checkBorne(candidate as unknown as LevelModule, add);
  if (problems.length === 0) checkDoors(candidate as unknown as LevelModule, add);
  if (problems.length === 0) checkBuildings(candidate as unknown as LevelModule, add);
  if (problems.length === 0) checkGuides(candidate as unknown as LevelModule, add);
  if (problems.length === 0) checkMoverWays(candidate as unknown as LevelModule, add);
  if (problems.length === 0) checkBehaviour(candidate as unknown as LevelModule, catalog, add);
  return done();
}

/** The one book every level places (../made/things/book.ts). */
const BOOK_ASSET = "made:book";
/** How wide it is closed, in metres: two nearer each other than this lie one on the other. */
const BOOK_WIDE = 0.21;

/**
 * Elli can stand by each book, dry and clear of every hazard, on her lane in a side view, and reach it
 * from there: where it lies as a playthrough begins in `world`, whether or not she can see it yet.
 * Two that she can see never lie in one place, where the first would always be the one offered.
 */
function checkBooks(module: LevelModule, world: WorldState, add: (path: string, message: string) => void) {
  if (!module.books) return;
  const inSight = booksSeen(module, world);
  const terrain = worldTerrain(module, world);
  const reach = reachOf(DEFAULT_REACH);
  module.books.forEach(({ object }, i) => {
    const place = world.objects[object]?.place;
    if (typeof place !== "object") return;
    const y = place.y ?? 0;
    if (waterAt(terrain, { x: place.x, y: y + 0.02, z: place.z })) return add(`books[${i}].object`, `"${object}" lies in water`);
    const under = inSight.slice(0, Math.max(0, inSight.findIndex((b) => b.object === object))).find((b) => groundDistance(b.place, place) < BOOK_WIDE);
    if (under) return add(`books[${i}].object`, `"${object}" lies where "${under.object}" does, so Elli could never choose it`);
    const point = reachPoint(place);
    for (let d = 0; d <= reach; d += 0.1) {
      const around = d === 0 ? 1 : 24;
      for (let k = 0; k < around; k++) {
        const p = { x: place.x + Math.sin((k * 2 * Math.PI) / around) * d, z: place.z + Math.cos((k * 2 * Math.PI) / around) * d };
        const location = locationAt(module.locations, p);
        if (location === null) continue;
        // Seen from the side, she stands on the lane.
        const lane = laneAt(module, p, location);
        if (lane) p.z = Math.min(lane.center + lane.half, Math.max(lane.center - lane.half, p.z));
        if (Math.hypot(p.x - place.x, p.z - place.z) > reach) continue;
        const ground = groundBelow(terrain, p.x, p.z, y + 0.3);
        if (!Number.isFinite(ground) || !standable(module, { ...p, y: ground }, terrain)) continue;
        if (clearReach(terrain, { ...p, y: ground }, point, new Set([object]), true)) return;
      }
    }
    add(`books[${i}].object`, `Elli can't reach "${object}" from anywhere she can stand`);
  });
}

/** How far a door's middle may lie from its room's edge: within the wall. */
const IN_WALL = 0.3;

/** Whether each companion can have both hands on what it bears. */
function checkBorne(module: LevelModule, add: (code: ProblemCode, path: string, message: string) => void): void {
  (module.companions ?? []).forEach((c, i) => {
    const wide = WIDEST * heightIn(module, c.id);
    for (const { object, held } of bearsOf(c)) {
      const path = `companions[${i}].bears`;
      const palms = Object.keys(held).map((state) => palmsOn(module.objects!.find((o) => o.id === object)!, state));
      if (palms.some((p) => !p)) add("malformed", path, `Nothing says where hands go on "${object}": give it hands, or boxes.`);
      else if (palms.some((p) => Math.hypot(...p!.l.map((v, k) => v - p!.r[k]!)) > wide)) add("bad-geometry", path, `Its hands would be more than ${wide.toFixed(2)} m apart on "${object}": give it hands that are nearer.`);
    }
  });
}

/**
 * Each door stands in its room's wall, and one between two rooms in a wall that shows from both, or
 * Elli would stand before a door the player can't see. Outside the first door of a room that needs
 * models, she can stand: she is put there if the room can't be entered.
 */
function checkDoors(module: LevelModule, add: (code: ProblemCode, path: string, message: string) => void) {
  module.locations.forEach((l, i) => {
    l.doors?.forEach((id, j) => {
      const path = `locations[${i}].doors[${j}]`;
      const door = module.objects!.find((o) => o.id === id)!;
      const edge = nearestEdge(l.area, doorMiddle(door));
      if (edge.distance > IN_WALL) return add("bad-door", path, `"${id}" isn't in a wall of "${l.id}": its middle is ${edge.distance.toFixed(2)} m from the nearest edge.`);
      const outside = outsideDoor(module, l, door);
      const other = module.locations.find((x) => x.id === outside?.location && x.id !== l.id && x.kind === "interior");
      const unseen = other && wallHiddenFrom(module, door).find((from) => from === l.id || from === other.id);
      if (unseen) return add("bad-door", path, `"${id}" is between "${l.id}" and "${other.id}", in a wall hidden from "${unseen}", so Elli would be stopped there by a door that doesn't show. Keep the wall, or leave the doorway open.`);
      if (j > 0 || !l.needs?.length) return;
      if (!outside || outside.location === l.id || inArea(l.area, outside, LOCATION_MARGIN)) return add("bad-door", path, `Outside "${id}" there is no other location for Elli to stand in, should "${l.id}" be closed.`);
      if (!standable(module, outside)) add("bad-door", path, `Outside "${id}", at (${outside.x.toFixed(2)}, ${outside.z.toFixed(2)}), Elli can't stand, should "${l.id}" be closed: give her level, dry, safe ground with room.`);
    });
  });
}

/** How far something may reach into a building's edge, as a fence that ends at its wall, in metres: about its wall's thickness. */
const ABUTS = 0.3;
/** How far either side of a doorway's line her way through it is checked, in metres, and how finely. */
const THROUGH = 0.6;
const THROUGH_STEP = 0.05;
/** The highest edge her round-bottomed body slides up as she walks, in metres, as the physics has it. She has to hop onto a higher one. */
export const SILL_LIP = 0.15;

/**
 * Whether each building stands clear, and Elli can walk through its doorways. Two buildings never
 * cover the same ground. A solid shape that isn't a building's may stand wholly inside one, as
 * furniture, or outside it, but not across its walls. A doorway lets her body through from one side
 * to the other, past the level's shapes, on a floor without a step she can't walk up. Objects don't
 * count, since a door shut now may stand open later.
 */
function checkBuildings(module: LevelModule, add: (code: ProblemCode, path: string, message: string) => void) {
  const terrain = terrainOf(module);
  const inset = (a: Area, by: number): Area => ({ x: [a.x[0] + by, a.x[1] - by], z: [a.z[0] + by, a.z[1] - by] });
  const holds = (a: Area, b: Area) => b.x[0] >= a.x[0] && b.x[1] <= a.x[1] && b.z[0] >= a.z[0] && b.z[1] <= a.z[1];
  module.buildings?.forEach((b: BuildingDef, i) => {
    const path = `buildings[${i}]`;
    for (const o of module.buildings!.slice(0, i)) if (overlaps(b.area, o.area)) add("bad-building", `${path}.area`, `"${b.id}" stands on the same ground as "${o.id}".`);
    const ground = b.at.y ?? 0;
    for (const s of terrain.solids) {
      if (module.shapes!.find((x) => x.id === s.id)?.of) continue;
      const { min, max } = bounds(s);
      const over: Area = { x: [min.x, max.x], z: [min.z, max.z] };
      if (max.y < ground + ABUTS || min.y > ground + 2 || !overlaps(over, inset(b.area, ABUTS)) || holds(b.area, over)) continue;
      add("bad-building", `${path}.area`, `"${s.id}" stands across a wall of "${b.id}". If it is meant to be part of the building, say so with its of.`);
    }
    b.doorways?.forEach((d, j) => {
      const at = `${path}.doorways[${j}]`;
      const [ox, oz] = d.out[1] === "x" ? [d.out[0] === "+" ? 1 : -1, 0] : [0, d.out[0] === "+" ? 1 : -1];
      const slopes = new Set(terrain.slopes.map((s) => s.id));
      const r = body.radius;
      // From the doorway out to either side, following the floor.
      for (const way of [1, -1]) {
        let floor = d.at.y ?? 0;
        for (let k = 0; k <= Math.round(THROUGH / THROUGH_STEP); k++) {
          const p = { x: d.at.x + ox * way * k * THROUGH_STEP, z: d.at.z + oz * way * k * THROUGH_STEP };
          const next = groundBelow(terrain, p.x, p.z, floor + 0.3);
          if (!Number.isFinite(next)) return add("bad-building", at, `There is no ground under the doorway into "${d.room}", at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}).`);
          if (Math.abs(next - floor) > SILL_LIP + 1e-6) return add("bad-building", at, `Elli would have to hop over a step of ${Math.abs(next - floor).toFixed(2)} m in the doorway into "${d.room}": she walks up one of ${SILL_LIP} m, or a slope laid over a higher one.`);
          floor = next;
          // Clear of the highest floor under her, as on a slope that leads up to the sill, by the lip her rounded feet pass over.
          const under = Math.max(floor, ...[r, -r].map((d) => groundBelow(terrain, p.x + ox * d, p.z + oz * d, floor + 0.3)));
          const box = [{ x: p.x - r, y: under + SILL_LIP + 0.01, z: p.z - r }, { x: p.x + r, y: under + body.height, z: p.z + r }] as const;
          if (roomFor(terrain, ...box, slopes)) continue;
          const inWay = terrain.solids.find((s) => !slopes.has(s.id) && !roomFor({ ...terrain, solids: [s] }, ...box));
          return add("bad-building", at, `Elli can't fit through the doorway into "${d.room}": "${inWay?.id}" is in her way at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}).`);
        }
      }
    });
  });
}

/**
 * Where each guide's way runs: never through a wall or another solid shape, at the height it runs
 * or flies at, and on the ground never over a hazard. Objects aren't checked here, since a door can
 * be open by the time a guide runs: play checks those as it starts a guide (./guidance.ts `routeFor`).
 */
function checkGuides(module: LevelModule, add: (code: ProblemCode, path: string, message: string) => void) {
  const terrain = terrainOf(module);
  const at = (p: Spot, flies: boolean) => ({ x: p.x, y: (p.y ?? 0) + (flies ? 0 : GUIDE.clearance), z: p.z });
  module.guidance?.guides.forEach((guide, i) => {
    const way = [...guide.path, ...guide.leave];
    const flies = guide.flies === true;
    for (let j = 0; j < way.length - 1; j++) {
      const a = way[j]!;
      const b = way[j + 1]!;
      const path = j < guide.path.length - 1 ? `guidance.guides[${i}].path[${j + 1}]` : `guidance.guides[${i}].leave[${j + 1 - guide.path.length}]`;
      const wall = terrain.solids.find((s) => !(flies && wallsOfAir(module).has(s.id)) && segmentBlocked({ ...terrain, solids: [s] }, at(a, flies), at(b, flies)));
      if (wall) {
        add("bad-guidance", path, `"${guide.id}" would run from (${a.x}, ${a.z}) to (${b.x}, ${b.z}) through "${wall.id}".`);
        continue;
      }
      if (flies) continue;
      const hazard = module.hazards?.find((h) => crossesArea(a, b, h.area));
      if (hazard) add("bad-guidance", path, `"${guide.id}" would run from (${a.x}, ${a.z}) to (${b.x}, ${b.z}) over the hazard "${hazard.id}".`);
    }
  });
}

/** The longest a mover may wait for its way to clear before it turns back, in seconds, so it never holds Elli for long. */
const MAX_PATIENCE = 10;
/** The lowest and highest a room's ceiling may be, in metres. */
const MIN_CEILING = 1;
const MAX_CEILING = 12;
/** A light source's colour. */
const COLOUR = /^#[0-9a-f]{6}$/i;
/** How far apart, in metres, a mover's way is sampled to check its body can walk it. */
const MOVER_SAMPLE = 0.05;

/**
 * Where each mover's way runs: its body, turned along its way, in each direction, never into a solid
 * shape or a figure, which are always there, so that it could never walk it. The ground under its
 * feet doesn't count. Objects aren't checked here, since a door shut now may stand open later: a mover
 * stops at one in play and turns back.
 */
function checkMoverWays(module: LevelModule, add: (code: ProblemCode, path: string, message: string) => void) {
  const shapes = terrainOf(module).solids;
  module.movers?.forEach((m, i) => {
    const total = m.path.slice(1).reduce((sum, p, j) => sum + Math.hypot(p.x - m.path[j]!.x, p.z - m.path[j]!.z), 0);
    const samples = Math.max(1, Math.ceil(total / MOVER_SAMPLE));
    const found = new Set<string>();
    // Out and back, so a body that isn't the same front and back is checked both ways.
    for (let k = 0; k <= 2 * samples; k++) {
      const at = along(m.path, (k * total) / samples);
      const feet = at.y ?? 0;
      const body = bodyOf(m.id, m.boxes, at, at.yaw);
      const way = [...shapes.filter((s) => heights(s)[1] > feet + BODY.ground), ...figureParts(module)];
      for (const o of way) {
        if (found.has(o.id) || nearest(body, o) >= 0) continue;
        found.add(o.id);
        add("bad-mover", `movers[${i}].path`, `"${m.id}" would walk through "${o.id}" at (${at.x.toFixed(2)}, ${at.z.toFixed(2)}): its way must be clear for its body, both ways.`);
      }
    }
  });
}

/** The least and the most a sweep's numbers may be: metres, seconds of play and degrees. */
const SWEEP_LIMITS = { length: [1.5, 6], thick: [0.08, 0.4], pass: [1, 8], rest: [1, 20], arc: [30, 180] } as const;
/** How far apart, in metres at its tip, the ways a sweep lies are checked. */
const SWEEP_SAMPLE = 0.06;
/** How far apart, in seconds of play, the ways a whip lies are. */
const WHIP_SAMPLE = 0.06;

/**
 * The states an object can be in: a made asset's own, and those that the level adds by naming them in
 * its `state`, `solidIn`, `hiddenIn` or a box's `in`. Null for one that lists no `states`, as a library
 * model or rough boxes: nothing says then what it can be.
 */
export function statesKnown(o: Pick<ObjectDef, "state" | "states" | "solidIn" | "hiddenIn" | "boxes">): ReadonlySet<string> | null {
  return o.states ? new Set([...o.states, ...(o.state === undefined ? [] : [o.state]), ...(o.solidIn ?? []), ...(o.hiddenIn ?? []), ...(o.boxes ?? []).flatMap((b) => b.in ?? [])]) : null;
}

/** Every state an object names, whether or not it says which it has. */
const statesNamed = (o: ObjectDef): string[] => [...new Set([o.state ?? "rest", ...(o.states ?? []), ...(o.solidIn ?? []), ...(o.hiddenIn ?? []), ...(o.boxes ?? []).flatMap((b) => b.in ?? [])])];

/** Whether an object has a state in which it blocks nothing, as an auger that has fallen over. */
function givesWay(o: ObjectDef): boolean {
  return statesNamed(o).some((s) => !o.solidIn?.includes(s) || o.hiddenIn?.includes(s) || !o.boxes?.some((b) => !b.in || b.in.includes(s)));
}

/**
 * Whether each sweep's arc is clear, in a playthrough as it starts: level, dry ground of its location
 * under all of it, and nothing solid in it, from the least distance from its root that it can be
 * reached at (`SWEEPS.near`), nearer than which its hole's own wall is. It passes over the ground only,
 * and is stopped by nothing, so it would go through anything that stood there. For one that isn't out as
 * the level starts, an object that can get out of the way doesn't count. And no checkpoint puts
 * Elli where one that is out as the level starts first lies.
 */
function checkSweeps(module: LevelModule, state: LevelState, add: (code: ProblemCode, path: string, message: string) => void) {
  if (!module.sweeps?.length) return;
  const terrain = worldTerrain(module, state.world);
  const still = stillSweeps(module, state);
  module.sweeps.forEach((def, i) => {
    const floor = def.floor ?? 0;
    const area = module.locations.find((l) => l.id === def.location)!.area;
    // One that comes out later finds what has got out of its way by then: that is the level's to see to.
    const later = still.going[def.id]!.out === 0;
    const gone = new Set((later ? (module.objects ?? []) : []).filter(givesWay).map((o) => o.id));
    const way = [...terrain.solids.filter((s) => heights(s)[1] > floor + BODY.ground && !gone.has(ownerOf(s.id))), ...figureParts(module)];
    const found = new Set<string>();
    const report = (what: string, path: string, message: string) => {
      if (found.has(what)) return;
      found.add(what);
      add("bad-sweep", path, message);
    };
    const arc = def.to - def.from;
    const steps = Math.ceil((Math.abs(arc) * Math.PI * def.length) / 180 / SWEEP_SAMPLE);
    const straight = Array.from({ length: steps + 1 }, (_, k) => ({ ...still.going[def.id]!, out: 1, slack: 0, taut: 0, along: def.length, held: def.from + (arc * k) / steps }));
    // A whip bends, shoots past both ends of its arc and searches about there, so it is looked at as it goes, there and back.
    const goes = def.whip ? 2 * ((def.rest ?? SWEEPS.rest) + (def.pass ?? SWEEPS.pass)) : 0;
    const bending = Array.from({ length: Math.ceil(goes / WHIP_SAMPLE) }, (_, k) => ({ ...still.going[def.id]!, out: 1, leaving: false, held: null, t: k * WHIP_SAMPLE }));
    for (const lying of [...straight, ...bending]) {
      const body = spineOf(def, lying)
        .filter((p) => p.r >= SWEEPS.near)
        .map((p) => ({ id: def.id, x: p.x, z: p.z, r: p.wide / 2, y0: floor + BODY.ground, y1: Math.max(p.y + p.high / 2, floor + 2 * BODY.ground) }));
      const at = (p: { x: number; z: number }) => `at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`;
      for (const o of way) if (!found.has(ownerOf(o.id)) && nearest(body, o) < 0) report(ownerOf(o.id), `sweeps[${i}]`, `"${def.id}" would go through "${ownerOf(o.id)}" ${lying.held === null ? "as it goes to and fro" : `as it lies at ${lying.held.toFixed(0)} degrees`}: its arc must be clear of everything solid`);
      for (const p of body) {
        if (!inArea(area, p)) report("@area", `sweeps[${i}]`, `"${def.id}" reaches out of "${def.location}" ${at(p)}`);
        else if (Math.abs(groundBelow(terrain, p.x, p.z, floor + BODY.ground) - floor) > BODY.ground || waterAt(terrain, { x: p.x, y: floor + 0.02, z: p.z })) report("@ground", `sweeps[${i}].floor`, `"${def.id}" would lie on no level, dry ground at height ${floor} ${at(p)}`);
      }
    }
  });
  module.checkpoints.forEach((c, i) => {
    const by = sweptBy(module, state, c.at, still);
    if (by) add("bad-checkpoint", `checkpoints[${i}].at`, `Restoring to "${c.id}" would put Elli where "${by.by}" comes out and lies`);
  });
}

/**
 * Whether `ok` holds as play begins, or once one thing has changed: a door that stands open by then, or
 * something that has glided to where a moment has it go. A moment is staged later than the start, so
 * what it needs may only be there then. That it is there in time is for the level's own test.
 */
function onceChanged(module: LevelModule, state: LevelState, ok: (state: LevelState) => boolean): boolean {
  if (ok(state)) return true;
  const beats = (module.moments ?? []).flatMap((m) => m.beats);
  for (const o of module.objects ?? []) {
    const now = state.world.objects[o.id];
    if (!now || typeof now.place !== "object") continue;
    const own = now.place;
    const places: Place[] = [own, ...beats.flatMap((b) => [b.glides?.[o.id]?.to ?? [], b.objects?.[o.id]?.at ?? []].flat()).map((to) => ({ ...own, ...to }))];
    for (const place of places) for (const as of statesNamed(o)) {
      if (ok({ ...state, world: { ...state.world, objects: { ...state.world.objects, [o.id]: { ...now, place, state: as } } } })) return true;
    }
  }
  return false;
}

/**
 * Whether everyone a moment has sit down can: Elli with room to stand before a seat she can get up
 * onto, and a companion on a seat as high as the one it sits down on, near where it walks to first.
 */
function checkSeats(module: LevelModule, catalog: AssetCatalog, state: LevelState, add: (code: ProblemCode, path: string, message: string) => void) {
  const terrain = worldTerrain(module, state.world);
  module.moments?.forEach((x, i) => {
    const goes = new Map<Id, Spot>();
    x.beats.forEach((b, j) => {
      const path = `moments[${i}].beats[${j}]`;
      const hers = b.elli?.sit;
      if (hers) {
        const p = beforeSeat(hers);
        const high = hers.y - groundBelow(terrain, p.x, p.z, hers.y);
        const can = onceChanged(module, state, (s) => {
          const then = worldTerrain(module, s.world);
          const y = groundBelow(then, p.x, p.z, hers.y);
          return standable(module, { ...p, y }, then) && hers.y - y >= SIT.high[0] && hers.y - y <= SIT.high[1];
        });
        if (can) {
          // Where she can, whatever stands there as play begins.
        } else if (!standable(module, { ...p, y: hers.y - high }, terrain)) add("bad-moment", `${path}.elli.sit`, `Elli can't stand before the seat, at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}), to sit down on it: give her level, dry, safe ground with room there`);
        else if (high < SIT.high[0] || high > SIT.high[1]) add("bad-moment", `${path}.elli.sit`, `The seat is ${high.toFixed(2)} m over the ground before it: Elli sits down on one from ${SIT.high[0]} to ${SIT.high[1]} m high`);
      }
      const { stand } = b.basket ?? {};
      if (stand && !onceChanged(module, state, (s) => {
        const then = worldTerrain(module, s.world);
        return standable(module, { ...stand, y: groundBelow(then, stand.x, stand.z, (stand.y ?? 0) + 0.3) }, then);
      })) add("bad-moment", `${path}.basket.stand`, `Elli can't stand at (${stand.x.toFixed(2)}, ${stand.z.toFixed(2)}) for her basket: give her level, dry, safe ground with room there`);
      for (const [id, p] of [...Object.entries(b.enter ?? {}), ...Object.entries(b.walk ?? {})]) goes.set(id, p);
      for (const id of Object.keys(b.leap ?? {})) goes.delete(id);
      for (const [id, seat] of Object.entries(b.sit ?? {})) {
        const asset = module.companions?.find((c) => c.id === id)?.asset;
        const sitsAt = catalog.made?.get(asset?.slice(5) ?? "")?.seat ?? 0;
        const p = goes.get(id);
        if (!p || Math.hypot(p.x - seat.x, p.z - seat.z) > SIT.near) {
          add("bad-moment", `${path}.sit.${id}`, `"${id}" isn't by the seat: have it walk to within ${SIT.near} m of it first, in this beat or one before`);
          continue;
        }
        const high = seat.y - groundBelow(terrain, p.x, p.z, seat.y);
        if (!(Math.abs(high - sitsAt) <= SIT.slack)) add("bad-moment", `${path}.sit.${id}`, `The seat is ${high.toFixed(2)} m over the ground before it, and "${id}" sits down on one ${sitsAt} m high`);
      }
    });
  });
}

/** Whether Elli has somewhere to go from wherever she may stand on ground that a moment has her leave. */
function checkLeaves(module: LevelModule, state: LevelState, add: (code: ProblemCode, path: string, message: string) => void) {
  module.moments?.forEach((x, i) =>
    x.beats.forEach((b, j) => {
      const ground = b.elli?.leaves;
      if (!ground) return;
      const every = ([from, to]: readonly [number, number]) => Array.from({ length: Math.ceil((to - from) / 0.5) + 1 }, (_, k) => Math.min(to, from + k * 0.5));
      const spots = every(ground.x).flatMap((sx) => every(ground.z).map((sz) => ({ x: sx, z: sz })));
      const stuck = (s: LevelState) =>
        spots.find((p) => {
          const lane = laneAt(module, p, locationAt(module.locations, p) ?? module.locations[0]!.id);
          if (lane && Math.abs(p.z - lane.center) > lane.half) return false;
          const y = groundOf(module, s, body.height).room(p.x, p.z, 0);
          return y !== null && wayOff(module, s, { ...p, y }, ground, b.elli?.face ?? null, []).length === 0;
        });
      const at = stuck(state);
      if (at && !onceChanged(module, state, (s) => !stuck(s))) add("bad-moment", `moments[${i}].beats[${j}].elli.leaves`, `From (${at.x}, ${at.z}) Elli finds no way off it: give her level, dry, safe ground with room within ${LEAVES.within} m`);
    }),
  );
}

/**
 * Whether the level's companions have room, in a playthrough as it starts: all of them beside Elli at
 * every checkpoint, since a restore stands whoever is present there, and each where it is told to
 * wait or walk. In a side view, where they stand is off Elli's lane.
 */
function checkCompanions(module: LevelModule, state: LevelState, add: (code: ProblemCode, path: string, message: string) => void) {
  if (!module.companions?.length) return;
  const ids = module.companions.map((c) => c.id);
  module.checkpoints.forEach((c, i) => {
    const at = { location: c.location, ...c.at };
    const movers = moverParts(module, roundsAt(module, restartRounds(module, c.id)));
    const placed = placesBeside(module, state, at, c.id, ids, movers);
    const out = ids.filter((id) => !placed.has(id));
    if (out.length > 0) add("bad-companion", `checkpoints[${i}].at`, `Restoring to "${c.id}" would leave no room beside Elli for ${out.map((id) => `"${id}"`).join(", ")}: give the companions level, dry, safe ground${module.locations.find((l) => l.id === c.location)?.view === "side" ? " off her lane" : ""}`);
  });
  const ground = companyGround(module, state);
  const stands = (code: ProblemCode, p: Spot, path: string, what: string) => {
    const home = locationAt(module.locations, p);
    if (home === null) add("bad-geometry", path, `(${p.x}, ${p.z}) is outside every location`);
    else if (ground.room(p.x, p.z, p.y ?? 0) === null && !(code === "bad-moment" && onceChanged(module, state, (s) => companyGround(module, s).room(p.x, p.z, p.y ?? 0) !== null))) add(code, path, `${what} at (${p.x}, ${p.z}), where there is no level, dry, safe ground with room for a companion`);
    else if (onHerLane(module, p, home)) add(code, path, `${what} at (${p.x}, ${p.z}), on Elli's lane, where it would block her`);
  };
  for (const [id, c] of Object.entries(state.world.companions ?? {})) {
    if (c.doing !== "waiting" || !c.place) continue;
    const i = module.companions.findIndex((x) => x.id === id);
    stands("bad-companion", c.place, module.companions[i]!.waits ? `companions[${i}].waits` : "begin", `"${id}" waits`);
    const unknown = c.stays && unknownInOutcome(module, { companions: { [id]: c } });
    if (unknown) add("unknown-reference", `companions[${i}].stays`, `There isn't ${unknown}.`);
  }
  module.moments?.forEach((x, i) =>
    x.beats.forEach((b, j) => {
      const entrants = Object.entries(b.enter ?? {});
      entrants.forEach(([id, p], k) => {
        stands("bad-moment", p, `moments[${i}].beats[${j}].enter.${id}`, `"${id}" comes in`);
        const near = entrants.slice(0, k).find(([, q]) => Math.hypot(p.x - q.x, p.z - q.z) < 2 * BODY.figure + BODY.gap);
        if (near) add("bad-moment", `moments[${i}].beats[${j}].enter.${id}`, `"${id}" comes in where "${near[0]}" does, at once: give them ${2 * BODY.figure + BODY.gap} m between them, or a beat each`);
      });
      for (const [id, p] of Object.entries(b.walk ?? {})) stands("bad-moment", p, `moments[${i}].beats[${j}].walk.${id}`, `"${id}" walks to a stand`);
    }),
  );
}

/** A place in `area` that Elli can come to: the middle of what the first location to share any of it does. */
function placeIn(module: LevelModule, area: Area): Place {
  const middle = ([a0, a1]: readonly [number, number], [b0, b1]: readonly [number, number]) => [Math.max(a0, b0), Math.min(a1, b1)] as const;
  for (const l of module.locations) {
    const x = middle(area.x, l.area.x);
    const z = middle(area.z, l.area.z);
    if (x[0] <= x[1] && z[0] <= z[1]) return { location: l.id, x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2 };
  }
  return { location: module.locations[0]!.id, x: (area.x[0] + area.x[1]) / 2, z: (area.z[0] + area.z[1]) / 2 };
}

/** What an outcome names that the level doesn't have, as `the checkpoint "gate"`, or null. */
export function unknownInOutcome(module: LevelModule, outcome: unknown): string | null {
  if (!isRecord(outcome)) return null;
  if (outcome.stage !== undefined && !module.moments?.some((x) => x.id === outcome.stage)) return `the moment ${JSON.stringify(outcome.stage)}`;
  if (outcome.checkpoint !== undefined && !module.checkpoints.some((x) => x.id === outcome.checkpoint)) return `the checkpoint ${JSON.stringify(outcome.checkpoint)}`;
  if (outcome.end !== undefined && !module.endings.some((x) => x.id === outcome.end)) return `the ending ${JSON.stringify(outcome.end)}`;
  for (const id of isRecord(outcome.companions) ? Object.keys(outcome.companions) : []) if (!module.companions?.some((c) => c.id === id)) return `the companion "${id}"`;
  for (const id of isRecord(outcome.objects) ? Object.keys(outcome.objects) : []) if (!module.objects?.some((o) => o.id === id)) return `the object "${id}"`;
  for (const [id, change] of isRecord(outcome.objects) ? Object.entries(outcome.objects) : []) {
    const known = statesKnown(module.objects!.find((o) => o.id === id)!);
    if (known && isRecord(change) && typeof change.state === "string" && !known.has(change.state)) return `the state "${change.state}" of "${id}"`;
  }
  for (const text of [outcome.say, outcome.fail]) if (typeof text === "string" && !Object.values(module.strings).some((lines) => text in lines)) return `the line "${text}"`;
  for (const [id, change] of isRecord(outcome.companions) ? Object.entries(outcome.companions) : []) {
    const does = isRecord(change) && isRecord(change.stays) ? change.stays.does : undefined;
    const asset = module.companions!.find((c) => c.id === id)!.asset;
    const move = typeof does !== "string" ? undefined : asset.startsWith("made:") ? PEOPLE.find((p) => p.id === asset.slice(5))?.moves[does] : undefined;
    if (typeof does === "string" && !move) return `the movement "${does}" of "${id}"`;
    if (move && isRecord(change) && isRecord(change.stays) && change.stays.sit !== undefined && !move.seat) return `the movement "${does}" of "${id}" on a seat`;
  }
  for (const change of [outcome.companions, outcome.objects].flatMap((c) => (isRecord(c) ? Object.values(c) : []))) {
    for (const p of isRecord(change) ? [change.place, change.from] : []) if (isRecord(p) && !module.locations.some((l) => l.id === p.location)) return `the location ${JSON.stringify(p.location)}`;
  }
  return null;
}

function checkBehaviour(module: LevelModule, catalog: AssetCatalog, add: (code: ProblemCode, path: string, message: string) => void) {
  // Each problem once, named with the first variation it shows in.
  const seen = new Set<string>();
  const once = (code: ProblemCode, path: string, message: string, label: string) => {
    const key = `${code} ${path} ${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    add(code, path, `${message}${label}.`);
  };
  // Every combination of options, since a playthrough can choose any: the defaults first.
  let runs: Record<string, string>[] = [{}];
  for (const v of module.variations ?? []) runs = runs.flatMap((r) => v.options.map((o) => (o === v.default ? r : { ...r, [v.id]: o })));
  // What starts differently with each choice: a variation that lists what it changes changes nothing else.
  const starts = new Map<string, ReturnType<typeof startLevel>>();
  const startWith = (choices: Record<string, string>) => {
    const key = JSON.stringify(Object.entries(choices).sort(([a], [b]) => (a < b ? -1 : 1)));
    if (!starts.has(key)) starts.set(key, startLevel(module, choices));
    return starts.get(key)!;
  };
  const catchesAt = (s: Extract<ReturnType<typeof startLevel>, { ok: true }>["state"]) =>
    Object.fromEntries((module.movers ?? []).map((v) => {
      try {
        return [v.id, v.catches?.active ? v.catches.active(contextOf(s, null)) : true];
      } catch {
        return [v.id, null];
      }
    }));
  for (const choices of runs) {
    const label = Object.keys(choices).length ? ` with ${Object.entries(choices).map(([k, v]) => `${k} ${v}`).join(", ")}` : "";
    const started = startWith(choices);
    if (!started.ok) {
      once("behaviour-error", "begin", started.message.replace(/\.$/, ""), label);
      continue;
    }
    const { world } = started.state;
    if (!isJson(world.facts)) once("bad-initial-state", "begin", "The facts aren't plain JSON", label);
    for (const [id, o] of Object.entries(world.objects)) {
      const place = o.place;
      if (typeof place !== "object") continue;
      const l = module.locations.find((x) => x.id === place.location);
      if (l && !inArea(l.area, place)) {
        once("bad-initial-state", "begin", `"${id}" starts outside "${l.id}"`, label);
        continue;
      }
      // Something Elli can carry starts where she can pick it up: out of water, and within her reach,
      // on her toes, of the ground or the surface under it.
      if (!module.objects?.find((x) => x.id === id)?.carry) continue;
      const terrain = worldTerrain(module, world);
      const y = place.y ?? 0;
      if (waterAt(terrain, { x: place.x, y: y + 0.02, z: place.z })) once("bad-initial-state", "begin", `"${id}" can be carried but starts in water, where it would be lost`, label);
      else if (!(y - groundBelow(terrain, place.x, place.z, y + 0.05) <= sized(REACH_HIGH) + tiptoeGain() - REACH_LIFT)) once("bad-initial-state", "begin", `"${id}" can be carried but starts out of reach of anything under it`, label);
    }
    // She doesn't swim with her hands full, and a checkpoint saved while she carries something
    // restores it to her hands. So where a level has anything to carry, no checkpoint puts her where
    // she comes to rest in water deep enough to swim in, and would let go of it at once.
    // Nor does she with a basket on her arm, which stays out of the water.
    const basket = basketNow(module, world) !== null;
    if (basket || module.objects?.some((o) => o.carry)) {
      const terrain = worldTerrain(module, world);
      module.checkpoints.forEach((c, i) => {
        const ground = groundBelow(terrain, c.at.x, c.at.z, (c.at.y ?? 0) + 0.05);
        const swims = terrain.water.some((w) => {
          const bed = Math.max(ground, w.min.y);
          const over = c.at.x >= w.min.x && c.at.x <= w.max.x && c.at.z >= w.min.z && c.at.z <= w.max.z;
          return over && w.max.y > bed && swimsAt(terrain, { x: c.at.x, y: bed, z: c.at.z });
        });
        if (basket && wetsBasket(terrain, { ...c.at, y: c.at.y ?? 0 })) once("bad-checkpoint", `checkpoints[${i}].at`, `Restoring to "${c.id}" would put Elli in water that the basket on her arm hangs in`, label);
        else if (swims) once("bad-checkpoint", `checkpoints[${i}].at`, `Restoring to "${c.id}" would put Elli in water deep enough to swim in, where she lets go of what she carries`, label);
      });
    }
    // A room's sources all shine at once, so no more start in it than can.
    const lighting = roomsOf(module).map(() => 0);
    module.sources?.forEach((s, i) => {
      const room = sourceRoom(s, module, world);
      if (room < 0) return;
      const n = (lighting[room] = lighting[room]! + 1);
      if (n === ROOM_LIGHT.most + 1) once("bad-geometry", `sources[${i}]`, `The room "${roomsOf(module)[room]!.id}" has more than ${ROOM_LIGHT.most} sources, which is all that shine in one room at once`, label);
    });
    if (world.carrying !== null || world.ending !== null) once("bad-initial-state", "begin", "A playthrough starts empty-handed and unfinished", label);
    const ctx = contextOf(started.state, null);
    const ask = (check: ((c: typeof ctx) => boolean) | undefined, path: string, given = ctx) => {
      if (!check) return;
      try {
        if (typeof check(given) !== "boolean") once("behaviour-error", path, "It must return true or false", label);
      } catch (e) {
        once("behaviour-error", path, `It threw on the initial state: ${String(e)}`, label);
      }
    };
    // What an outcome would do as the level starts, if it does anything then: one that waits for a
    // later world may throw on this one, which play never asks of it.
    const does = (act: (c: typeof ctx) => unknown, path: string, at: Place, given = ctx) => {
      let outcome: unknown;
      try {
        outcome = act({ ...given, at });
      } catch {
        return;
      }
      const missing = unknownInOutcome(module, outcome);
      if (missing) once("unknown-reference", path, `The level doesn't have ${missing}`, label);
    };
    // An interaction reads where the sweeps are, too: as they first lie still.
    const swept = (at: Place | null) => contextOf(started.state, at, readSweeps(module, stillSweeps(module, started.state), at));
    module.interactions?.forEach((x, i) => {
      ask(x.offered, `interactions[${i}].offered`, swept(null));
      const first = module.checkpoints.find((c) => c.id === module.start) ?? module.checkpoints[0]!;
      const at = "place" in x.target ? x.target.place : "object" in x.target ? world.objects[x.target.object]?.place : undefined;
      const stands = typeof at === "object" ? at : { location: first.location, ...first.at };
      does(x.act, `interactions[${i}].act`, stands, swept(stands));
    });
    module.sweeps?.forEach((v, i) => {
      ask(v.active, `sweeps[${i}].active`);
      if (!v.held) return;
      let held: unknown;
      try {
        held = v.held(ctx);
      } catch (e) {
        return once("behaviour-error", `sweeps[${i}].held`, `It threw on the initial state: ${String(e)}`, label);
      }
      const within = (h: Record<string, unknown>) => isNumber(h.angle) && h.angle >= Math.min(v.from, v.to) && h.angle <= Math.max(v.from, v.to);
      if (held !== null && !(isRecord(held) && within(held))) once("behaviour-error", `sweeps[${i}].held`, "It must return null, or { angle } between its from and its to", label);
      else if (held !== null && held.along !== undefined && !(isNumber(held.along) && held.along > 0 && held.along <= v.length)) once("behaviour-error", `sweeps[${i}].held`, `It is held \`along\` its length, which is above 0 and at most ${v.length} m`, label);
    });
    checkSweeps(module, started.state, (code, path, message) => once(code, path, message, label));
    module.hazards?.forEach((h, i) => ask(h.active, `hazards[${i}].active`));
    module.paces?.forEach((p, i) => ask(p.active, `paces[${i}].active`));
    module.arrivals?.forEach((a, i) => {
      // As play asks it, with Elli there.
      const at = placeIn(module, a.area);
      ask(a.active, `arrivals[${i}].active`, { ...ctx, at });
      does(a.act, `arrivals[${i}].act`, at);
    });
    module.books?.forEach((b, i) => {
      const at = world.objects[b.object]?.place;
      if (b.read && typeof at === "object") does(b.read, `books[${i}].read`, at);
    });
    checkBooks(module, world, (path, message) => once("bad-book", path, message, label));
    checkCompanions(module, started.state, (code, path, message) => once(code, path, message, label));
    checkSeats(module, catalog, started.state, (code, path, message) => once(code, path, message, label));
    checkLeaves(module, started.state, (code, path, message) => once(code, path, message, label));
    module.movers?.forEach((v, i) => ask(v.catches?.active, `movers[${i}].catches.active`));
    module.lights?.forEach((l, i) => ask(l.active, `lights[${i}].active`));
    module.sources?.forEach((l, i) => ask(l.active, `sources[${i}].active`));
    module.guidance?.steps.forEach((x, i) => {
      ask(x.when, `guidance.steps[${i}].when`);
      x.discoveries?.forEach((d, j) => ask(d.when, `guidance.steps[${i}].discoveries[${j}].when`));
    });
    // A variation that lists what it changes, chosen here, changes only that: against its default with
    // every other choice held, no other object, mover's catch, fact or solved work starts differently.
    for (const v of module.variations ?? []) {
      if (v.changes === undefined || !(v.id in choices)) continue;
      const { [v.id]: _, ...others } = choices;
      const base = startWith(others);
      if (!base.ok) continue;
      const permitted = new Set(v.changes);
      const was = base.state.world;
      const by = `"${v.id}"`;
      for (const id of new Set([...Object.keys(world.objects), ...Object.keys(was.objects)])) {
        if (!permitted.has(id) && JSON.stringify(world.objects[id]) !== JSON.stringify(was.objects[id])) once("bad-variation", "variations", `"${id}" starts differently, though ${by} doesn't list it in its changes,`, label);
      }
      const before = catchesAt(base.state);
      for (const [id, c] of Object.entries(catchesAt(started.state))) {
        if (!permitted.has(id) && c !== before[id]) once("bad-variation", "variations", `The mover "${id}" catches differently, though ${by} doesn't list it in its changes,`, label);
      }
      if (JSON.stringify(world.facts) !== JSON.stringify(was.facts)) once("bad-variation", "variations", `The facts start differently, though ${by} may change only movers and objects,`, label);
      if (JSON.stringify(world.companions) !== JSON.stringify(was.companions)) once("bad-variation", "variations", `The companions start differently, though ${by} may change only movers and objects,`, label);
      if (JSON.stringify([...world.solved].sort()) !== JSON.stringify([...was.solved].sort())) once("bad-variation", "variations", `Solved work starts differently, though ${by} may change only movers and objects,`, label);
    }
  }
}

/**
 * The quotes known to be gone too soon, as `level/moment/passage`, each until its level gives it longer.
 * Only take from this list: ./staged.test.ts says when one no longer belongs on it.
 */
export const TOO_SOON: ReadonlySet<string> = new Set([]);

/** That what a moment has said can be read before something takes its place. The last of a moment has all its time, unless the level ends with it. */
export function checkQuotes(module: LevelModule, add: (code: ProblemCode, path: string, message: string) => void, known: ReadonlySet<string> = TOO_SOON): void {
  const said = new Map((module.passages ?? []).map((p) => [p.id, p]));
  const ends = (id: Id) => {
    const after = said.get(id)?.after;
    return after !== undefined && "ending" in after;
  };
  module.moments?.forEach((moment, i) => {
    for (const { passage, beat, seconds } of quotesIn(moment, ends)) {
      const needs = readIn(said.get(passage)!);
      if (seconds > needs - 0.05 || known.has(`${module.id}/${moment.id}/${passage}`)) continue;
      add("bad-moment", `moments[${i}].beats[${beat}].quote`, `"${passage}" is gone after ${seconds.toFixed(1)} s and takes ${needs.toFixed(1)} s to read: give the beats until then longer.`);
    }
  });
}

/** Whether the ground segment from `a` to `b` touches `area` anywhere along it. */
function crossesArea(a: { x: number; z: number }, b: { x: number; z: number }, area: { x: readonly [number, number]; z: readonly [number, number] }): boolean {
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, d: number, lo: number, hi: number) => {
    if (d === 0) return p >= lo && p <= hi;
    let u = (lo - p) / d;
    let v = (hi - p) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    return t0 <= t1;
  };
  return clip(a.x, b.x - a.x, area.x[0], area.x[1]) && clip(a.z, b.z - a.z, area.z[0], area.z[1]);
}
