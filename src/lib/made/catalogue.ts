// Every made asset, found in ./things and ./figures, with what a level and the gallery ask of it:
// its pieces, its states and its body. Adding a file there adds what it lists, and nothing else has
// to know of it.

import { Box3, type BufferGeometry } from "three";
import type { BodyBox, MadeFigure, MadeState, MadeThing, PartPose } from "./contract";
import { faced, freshSeeds, merged, type Drawn } from "./kit";
import type { SurfaceId } from "./surfaces";

const thingFiles = import.meta.glob<{ default: readonly MadeThing[] }>("./things/*.ts", { eager: true });
const figureFiles = import.meta.glob<{ default: readonly MadeFigure[] }>("./figures/*.ts", { eager: true });
const all = <T>(files: Record<string, { default: readonly T[] }>): T[] =>
  Object.keys(files)
    .filter((f) => !f.endsWith(".test.ts"))
    .sort()
    .flatMap((f) => files[f]!.default);

/** The things and places, group by group. */
export const THINGS: readonly MadeThing[] = all(thingFiles);
/** The people. */
export const PEOPLE: readonly MadeFigure[] = all(figureFiles);

/** What every made asset waits on, unless its own `status` says otherwise. */
export const STATUS = "Pending Kaisa Langer's review.";

const things = new Map(THINGS.map((t) => [t.id, t]));
const people = new Map(PEOPLE.map((p) => [p.id, p]));

export const findThing = (id: string): MadeThing | null => things.get(id) ?? null;
export const findPerson = (id: string): MadeFigure | null => people.get(id) ?? null;

/** The id in `made:ID`, or null for another kind of reference. */
export const madeId = (ref: string): string | null => (ref.startsWith("made:") ? ref.slice(5) : null);

const REST: Readonly<Record<string, MadeState>> = { rest: { label: "At rest" } };
export const statesOf = (t: MadeThing): Readonly<Record<string, MadeState>> => t.states ?? REST;

/** The state a thing shows for `state`: that one, or for a name it hasn't, the one it starts in, so a level can name its own. */
export function shownState(t: MadeThing, state: string | undefined): string {
  const states = statesOf(t);
  return state !== undefined && state in states ? state : Object.keys(states)[0]!;
}

/** Where a part is in a state, or null where it is as built. */
export const poseOf = (t: MadeThing, state: string, part: string): PartPose | null => statesOf(t)[state]?.parts?.[part] ?? null;

/** The boxes of a thing's body that are there in `state`. */
export const bodyIn = (t: MadeThing, state: string): BodyBox[] => t.body.filter((b) => !b.in || b.in.includes(shownState(t, state)));

/** A part's pieces of one surface, as one geometry. */
export interface Layer {
  part: string;
  surface: SurfaceId;
  geometry: BufferGeometry;
}

/** The part of what never moves on its own. */
export const BODY_PART = "body";
const built = new Map<string, Layer[]>();

/** A thing's geometry, one mesh for each surface of each part. Built once, and shared by all that show it. */
export function layersOf(t: MadeThing): readonly Layer[] {
  const hit = built.get(t.id);
  if (hit) return hit;
  const groups = new Map<string, Drawn[]>();
  for (const d of drawnOf(t)) {
    const key = `${d.part ?? BODY_PART}|${d.surface}`;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  const layers = [...groups.values()].map((ds) => ({ part: ds[0]!.part ?? BODY_PART, surface: ds[0]!.surface, geometry: merged(ds.map((d) => d.geometry)) }));
  for (const l of layers) l.geometry.computeBoundingSphere();
  built.set(t.id, layers);
  return layers;
}

const swarms = new Map<string, readonly Omit<Layer, "part">[]>();

/** The kinds of piece in a thing's swarm, or none. Built once, and shared by all that show it. */
export function kindsOf(t: MadeThing): readonly Omit<Layer, "part">[] {
  const hit = swarms.get(t.id);
  if (hit) return hit;
  freshSeeds();
  const kinds = (t.swarm?.kinds() ?? []).map(({ surface, geometry }) => ({ surface, geometry: faced(geometry) }));
  swarms.set(t.id, kinds);
  return kinds;
}

/** Where ground that is dug, as a pond's, needs the ground round it left open: its extent. Null for whatever stands on the ground. */
export function dugOf(t: MadeThing): { x: [number, number]; z: [number, number] } | null {
  if (t.category !== "terrain") return null;
  const all = new Box3();
  for (const l of layersOf(t)) {
    if (!l.geometry.boundingBox) l.geometry.computeBoundingBox();
    all.union(l.geometry.boundingBox!);
  }
  return all.min.y < -0.1 ? { x: [all.min.x, all.max.x], z: [all.min.z, all.max.z] } : null;
}

/** A thing's pieces as it builds them, the same each time. */
export function drawnOf(t: MadeThing): Drawn[] {
  freshSeeds();
  const drawn = t.draw();
  for (const d of drawn) faced(d.geometry);
  return drawn;
}
