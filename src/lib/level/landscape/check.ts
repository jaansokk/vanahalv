// Whether a level's landscape can be drawn: that its names are the level's and the catalogue's, and
// its areas and numbers make sense. Part of the level's validation (../validate.ts). Pure, so it can
// be tested.

import { isPlate, LEVEL_PLATES, PLATES } from "../../backdrops";
import { isTimeOfDay } from "../../timeOfDay";
import type { ShapeDef } from "../contract";
import { LAND_KINDS, PLANT_IDS } from "./contract";
import { stretch } from "./lines";
import { BORDER } from "./borders";
import { formOf, isUndergrowth, MOST_PLANTS } from "./planting";

type Add = (code: "bad-landscape" | "unknown-reference", path: string, message: string) => void;
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]) && v[0] < v[1];
const isArea = (v: unknown): boolean => isObj(v) && isPair(v.x) && isPair(v.z);
const isSpot = (v: unknown): v is { x: number; z: number; y?: number } => isObj(v) && isNum(v.x) && isNum(v.z) && (v.y === undefined || isNum(v.y));
const oneOf = (list: readonly string[], v: unknown) => typeof v === "string" && list.includes(v);

/** How far a landscape's numbers may go: metres, and shares of the usual. */
export const LIMITS = Object.freeze({ road: [0.3, 12], spread: [0.5, 150], width: [0.2, 200], density: [0, 600], size: [0.1, 4], border: [0.2, 1.2], tree: [0.3, 2.5], grass: [0, 2], air: [0.25, 2], pale: [0, 1], light: [0.5, 10], moonSide: [-1.5, 1.5], moonUp: [0.1, 2] } as const);
const isIn = ([least, most]: readonly [number, number], v: unknown) => isNum(v) && v >= least && v <= most;

/** Checks `landscape` against the level's shapes and its locations' views, telling `add` what is wrong. */
export function checkLandscape(landscape: unknown, shapes: ReadonlyMap<string, ShapeDef>, locations: ReadonlyMap<string, { view?: unknown; area?: unknown }>, add: Add): void {
  const path = "landscape";
  const bad = (at: string, message: string) => add("bad-landscape", at ? `${path}.${at}` : path, message);
  if (!isObj(landscape)) return bad("", "landscape must be an object.");
  const list = (key: string, required = false): unknown[] => {
    const v = landscape[key];
    if (v === undefined && !required) return [];
    if (Array.isArray(v)) return v;
    bad(key, `${key} must be a list.`);
    return [];
  };
  const known = ["seed", "ground", "around", "patches", "roads", "rises", "water", "gaps", "bounds", "borders", "grass", "tracks", "planting", "standing", "keepClear", "moon", "places"];
  for (const key of Object.keys(landscape)) if (!known.includes(key)) bad(key, `A landscape has no ${JSON.stringify(key)}. It can have ${known.join(", ")}.`);

  if (landscape.seed !== undefined && !(Number.isInteger(landscape.seed) && (landscape.seed as number) >= 0)) bad("seed", "seed is a whole number from 0.");
  if (landscape.tracks !== undefined && typeof landscape.tracks !== "boolean") bad("tracks", "tracks is true or false.");
  if (landscape.grass !== undefined && !isIn(LIMITS.grass, landscape.grass)) bad("grass", "grass is a number from 0 to 2.");
  const { moon } = landscape;
  if (moon !== undefined && !(isObj(moon) && isIn(LIMITS.moonSide, moon.side) && isIn(LIMITS.moonUp, moon.up))) bad("moon", `moon is { side, up }: side from ${LIMITS.moonSide.join(" to ")}, and up from ${LIMITS.moonUp.join(" to ")}, for a metre ahead.`);
  const kind = (v: unknown, at: string) => void (oneOf(LAND_KINDS, v) || bad(at, `Land is of ${LAND_KINDS.join(", ")}, not ${JSON.stringify(v)}.`));
  if (landscape.around !== undefined) kind(landscape.around, "around");

  /** Whether `v` is a stretch of ground, told apart by what it has. */
  const region = (v: unknown, at: string): boolean => {
    const ok = isObj(v) && ("line" in v ? Array.isArray(v.line) && v.line.length >= 2 && v.line.every(isSpot) && isIn(LIMITS.width, v.width) : "at" in v ? isSpot(v.at) && isIn(LIMITS.width, v.radius) : isArea(v));
    if (!ok) bad(at, "A stretch of ground is { x: [from, to], z: [from, to] }, { at, radius } or { line, width }, with two or more spots to a line.");
    return ok;
  };

  // Each shape is drawn one way at most.
  const used = new Map<string, string>();
  const claim = (id: unknown, at: string, role: string): ShapeDef | null => {
    const s = typeof id === "string" ? shapes.get(id) : undefined;
    if (!s) return add("unknown-reference", `${path}.${at}`, `There is no shape ${JSON.stringify(id)}.`), null;
    if (s.ice) return bad(at, `"${s.id}" is ice, which is drawn as that.`), null;
    const before = used.get(s.id);
    if (before) return bad(at, `"${s.id}" is ${before} already, and is drawn one way only.`), null;
    used.set(s.id, role);
    return s;
  };
  const names = (v: Obj, at: string): unknown[] => {
    if (Array.isArray(v.shapes) && v.shapes.length > 0) return v.shapes;
    bad(`${at}.shapes`, "shapes is a list of one or more of the level's shapes.");
    return [];
  };

  list("ground", true).forEach((g, i) => {
    const at = `ground[${i}]`;
    if (!isObj(g)) return bad(at, "Ground is { shapes, of }.");
    kind(g.of, `${at}.of`);
    if (g.smooth !== undefined && typeof g.smooth !== "boolean") bad(`${at}.smooth`, "smooth is true or false.");
    names(g, at).forEach((id, j) => {
      const s = claim(id, `${at}.shapes[${j}]`, "land");
      if (s && (s.water === true || s.solid === false)) bad(`${at}.shapes[${j}]`, `"${s.id}" isn't solid, so nobody could stand on the land drawn over it.`);
      else if (s?.of) bad(`${at}.shapes[${j}]`, `"${s.id}" belongs to a building, which draws it.`);
    });
  });
  list("patches").forEach((p, i) => {
    if (!isObj(p)) return bad(`patches[${i}]`, "A patch is { of, in }.");
    kind(p.of, `patches[${i}].of`);
    region(p.in, `patches[${i}].in`);
  });
  list("roads").forEach((r, i) => {
    const at = `roads[${i}]`;
    if (!isObj(r)) return bad(at, "A road is { line, width }.");
    if (!Array.isArray(r.line) || r.line.length < 2 || !r.line.every(isSpot)) bad(`${at}.line`, "A road's line is two or more spots.");
    if (!isIn(LIMITS.road, r.width)) bad(`${at}.width`, `A road is ${LIMITS.road.join(" to ")} m wide.`);
    if (r.of !== undefined) kind(r.of, `${at}.of`);
    if (r.ruts !== undefined && typeof r.ruts !== "boolean") bad(`${at}.ruts`, "ruts is true or false.");
  });
  list("rises").forEach((r, i) => {
    const at = `rises[${i}]`;
    if (!isObj(r)) return bad(at, "A rise is { line, spread }.");
    if (!Array.isArray(r.line) || r.line.length < 1 || !r.line.every((s) => isSpot(s) && isNum(s.y))) bad(`${at}.line`, "A rise's line is one or more spots, each with its height, y.");
    if (!isIn(LIMITS.spread, r.spread)) bad(`${at}.spread`, `A rise spreads ${LIMITS.spread.join(" to ")} m to its sides.`);
  });
  list("water").forEach((w, i) => {
    const at = `water[${i}]`;
    if (!isObj(w) || ("in" in w) === ("shape" in w)) return bad(at, "Water is { in, y }, a stretch beyond play and its height, or { shape }, one of the level's water shapes.");
    if (w.shore !== undefined) kind(w.shore, `${at}.shore`);
    if (w.dark !== undefined && w.dark !== true) bad(`${at}.dark`, "dark is true, or left out.");
    if ("in" in w) {
      if (!isArea(w.in)) bad(`${at}.in`, "in is { x: [from, to], z: [from, to] }.");
      if (!isNum(w.y)) bad(`${at}.y`, "y is the water's height.");
      return;
    }
    const s = claim(w.shape, `${at}.shape`, "water");
    if (s && s.water !== true) bad(`${at}.shape`, `"${s.id}" isn't water.`);
  });
  list("gaps").forEach((g, i) => void (isArea(g) || bad(`gaps[${i}]`, "A gap is { x: [from, to], z: [from, to] }.")));
  list("bounds").forEach((id, i) => {
    const s = claim(id, `bounds[${i}]`, "a bound");
    if (s && (s.water === true || s.solid === false)) bad(`bounds[${i}]`, `"${s.id}" isn't solid, so it holds nobody in.`);
    else if (s && (s.grip !== undefined || s.slope !== undefined)) bad(`bounds[${i}]`, `"${s.id}" can be caught or climbed, so the player must see it.`);
  });
  let plants = 0;
  list("planting").forEach((p, i) => {
    const at = `planting[${i}]`;
    if (!isObj(p)) return bad(at, "Planting is { in, density, mix }.");
    const regions = Array.isArray(p.in) ? p.in : [p.in];
    if (regions.length === 0) bad(`${at}.in`, "Name at least one stretch of ground to plant.");
    const dense = isIn(LIMITS.density, p.density);
    if (!dense) bad(`${at}.density`, `density is how many to 100 square metres, from ${LIMITS.density.join(" to ")}.`);
    regions.forEach((r, j) => {
      const ok = region(r, Array.isArray(p.in) ? `${at}.in[${j}]` : `${at}.in`);
      if (ok && dense) plants += (stretch(r as Parameters<typeof stretch>[0]).size * (p.density as number)) / 100;
    });
    const mix = isObj(p.mix) ? Object.entries(p.mix) : [];
    if (mix.length === 0) bad(`${at}.mix`, "mix names what to plant, each with its share.");
    for (const [id, share] of mix) {
      if (!oneOf(PLANT_IDS, id)) bad(`${at}.mix`, `There is no plant ${JSON.stringify(id)}. There are ${PLANT_IDS.join(", ")}.`);
      else if (!isNum(share) || share <= 0) bad(`${at}.mix`, `${id}'s share is a number above 0.`);
    }
    if (p.size !== undefined && !(isPair(p.size) && isIn(LIMITS.size, p.size[0]) && isIn(LIMITS.size, p.size[1]))) bad(`${at}.size`, `size is [least, most], from ${LIMITS.size.join(" to ")}.`);
  });
  list("borders").forEach((b, i) => {
    const at = `borders[${i}]`;
    if (!isObj(b) || !Array.isArray(b.along) || b.along.length === 0) return bad(at, "A border is { along }, one or more of the bounds.");
    b.along.forEach((id, j) => {
      const s = shapes.get(id as string);
      if (used.get(id as string) !== "a bound" || !s) bad(`${at}.along[${j}]`, `${JSON.stringify(id)} isn't one of the bounds.`);
      else plants += Math.max(s.size[0], s.size[2]) * BORDER.plants;
    });
    const low = PLANT_IDS.filter((p) => ["bush", "tall-grass", "reeds", "stone"].includes(formOf(p)));
    if (b.mix !== undefined && !(isObj(b.mix) && Object.keys(b.mix).length > 0 && Object.entries(b.mix).every(([id, share]) => oneOf(low, id) && isNum(share) && share > 0))) bad(`${at}.mix`, `mix names what grows in it, of ${low.join(", ")}, each with its share.`);
    if (b.size !== undefined && !(isPair(b.size) && isIn(LIMITS.border, b.size[0]) && isIn(LIMITS.border, b.size[1]))) bad(`${at}.size`, `size is [least, most], from ${LIMITS.border.join(" to ")}.`);
  });
  if (plants > MOST_PLANTS) bad("planting", `This asks for about ${Math.round(plants)} plants, and a level can have ${MOST_PLANTS}. Plant fewer to the hundred square metres, or less ground.`);
  list("standing").forEach((s, i) => {
    const at = `standing[${i}]`;
    if (!isObj(s)) return bad(at, "Standing is { shapes, of }.");
    const stands = PLANT_IDS.filter((p) => formOf(p) !== "tall-grass" && p !== "reeds" && !isUndergrowth(p));
    if (!oneOf(stands, s.of)) bad(`${at}.of`, `A shape can be drawn as ${stands.join(", ")}, not ${JSON.stringify(s.of)}.`);
    if (s.size !== undefined && !isIn(LIMITS.tree, s.size)) bad(`${at}.size`, `size is a number from ${LIMITS.tree.join(" to ")}.`);
    names(s, at).forEach((id, j) => {
      const shape = claim(id, `${at}.shapes[${j}]`, "standing there as something else");
      if (shape && (shape.water === true || shape.slope !== undefined)) bad(`${at}.shapes[${j}]`, `"${shape.id}" is ${shape.water ? "water" : "a slope"}, which nothing standing is.`);
    });
  });
  list("keepClear").forEach((r, i) => void region(r, `keepClear[${i}]`));
  if (landscape.places !== undefined && !isObj(landscape.places)) return bad("places", "places is each location's look, by its id.");
  for (const [id, look] of Object.entries((landscape.places as Obj | undefined) ?? {})) {
    const at = `places.${id}`;
    const l = locations.get(id);
    if (!l) {
      add("unknown-reference", `${path}.${at}`, `There is no location ${JSON.stringify(id)}.`);
      continue;
    }
    if (!isObj(look)) {
      bad(at, "A location's look is { backdrop, open, foreground, mist, fog, pale, light }.");
      continue;
    }
    if (look.backdrop !== undefined) {
      if (typeof look.backdrop !== "string" || !isPlate(look.backdrop)) bad(`${at}.backdrop`, `There is no backdrop ${JSON.stringify(look.backdrop)}. There are ${[...PLATES, ...LEVEL_PLATES].map((p) => p.id).join(", ")}.`);
      else if (l.view === "iso") bad(`${at}.backdrop`, `"${id}" is seen from above, where no backdrop shows.`);
    }
    if (look.open !== undefined && typeof look.open !== "boolean") bad(`${at}.open`, "open is true or false.");
    else if (look.open === true && look.backdrop === undefined) bad(`${at}.open`, `"${id}" has no backdrop to open onto.`);
    if (look.foreground !== undefined && typeof look.foreground !== "boolean") bad(`${at}.foreground`, "foreground is true or false.");
    else if (look.foreground === true && l.view === "iso") bad(`${at}.foreground`, `"${id}" is seen from above, where a foreground would hide Elli.`);
    for (const key of ["mist", "fog", "pale"] as const) {
      const [air, limits] = [look[key], key === "pale" ? LIMITS.pale : LIMITS.air];
      const ok = air === undefined || isIn(limits, air) || (isObj(air) && Object.entries(air).every(([time, share]) => isTimeOfDay(time) && isIn(limits, share)));
      if (!ok) bad(`${at}.${key}`, `${key} is a share${key === "pale" ? "" : " of the time of day's"}, from ${limits.join(" to ")}, or such a share for each time of day.`);
    }
    if (look.light !== undefined && !isIn(LIMITS.light, look.light)) bad(`${at}.light`, `light is a share of the time of day's, from ${LIMITS.light.join(" to ")}.`);
  }
  // Walked past from the side, another country behind her comes too suddenly. From above none is seen, so it can change there.
  const behind = (id: string) => ((landscape.places as Obj | undefined)?.[id] as Obj | undefined)?.backdrop;
  const sides = [...locations].flatMap(([id, l]) => (l.view === "side" && behind(id) !== undefined && isObj(l.area) && isPair(l.area.x) && isPair(l.area.z) ? [{ id, x: l.area.x, z: l.area.z }] : []));
  const meet = (a: readonly [number, number], b: readonly [number, number]) => a[0] <= b[1] + 0.5 && b[0] <= a[1] + 0.5;
  sides.forEach((l, i) => {
    const other = sides.slice(0, i).find((o) => behind(o.id) !== behind(l.id) && meet(o.x, l.x) && meet(o.z, l.z));
    if (other) bad(`places.${l.id}.backdrop`, `"${l.id}" adjoins "${other.id}", which is seen from the side too: they need the same backdrop.`);
  });
}
