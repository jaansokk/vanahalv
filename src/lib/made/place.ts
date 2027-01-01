// Puts a made asset in a level, as the level's own data: an object that draws it, with its body as
// the object's boxes, and for a place its ground as shapes the asset draws itself. So the rules of
// play read a made asset's body as they read any other, and nothing in them knows of it.

import type { ActorDef, BookDef, Box, Id, ObjectBox, ObjectDef, ShapeDef, Downhill, Spot, TextKey } from "../level/contract";
import type { BodyBox, Lying, MadeThing } from "./contract";
import { findPerson, findThing, statesOf } from "./catalogue";

export interface Placing extends Pick<ObjectDef, "prevents" | "keeps" | "hiddenIn" | "hiddenFrom" | "glowsWith" | "appears"> {
  id: Id;
  name: TextKey;
  location: Id;
  at: Spot;
  /** Its turn about the vertical in degrees: 0 faces +z, 90 faces +x. A place with ground of its own turns by quarters. */
  yaw?: number;
  state?: string;
  /** Whether Elli can carry it: as the asset says, by default. */
  carry?: boolean;
  /** The states it blocks movement in: all by default, and none for something carried. */
  solidIn?: readonly string[];
}

export interface Placed {
  object: ObjectDef;
  /** A place's ground: slopes, edges to catch and water. Empty for a thing. */
  shapes: ShapeDef[];
}

const isGround = (b: BodyBox) => b.slope !== undefined || b.grip !== undefined || b.water === true;
const WAYS: readonly Downhill[] = ["+z", "+x", "-z", "-x"];

/** The object and shapes that put the made asset `id`, as `barrow`, in a level. Throws for one the catalogue hasn't. */
export function placeMade(id: string, p: Placing): Placed {
  const thing = findThing(id);
  if (!thing) throw new Error(`There is no made asset "${id}"`);
  const { carry = thing.carry ?? false, solidIn, state, ...rest } = p;
  const states = Object.keys(statesOf(thing));
  const boxes: ObjectBox[] = thing.body.filter((b) => !isGround(b)).map((b) => ({ at: b.at, size: b.size, ...(b.in ? { in: b.in } : {}) }));
  return {
    object: {
      ...rest,
      asset: `made:${id}`,
      boxes,
      state: state ?? states[0]!,
      states,
      ...(carry ? { carry } : {}),
      ...(carry && thing.hands ? { hands: thing.hands } : {}),
      ...(carry && thing.haft ? { haft: thing.haft } : {}),
      solidIn: solidIn ?? (carry ? [] : [...new Set([...states, ...(state ? [state] : [])])]),
    },
    shapes: groundOf(thing, p),
  };
}

/** A book to place: where it lies, what it holds, and what reading it to the end does. */
export interface PlacingBook extends Omit<BookDef, "object"> {
  id: Id;
  /** What it is called, for the player's list of what the level holds. */
  name: TextKey;
  location: Id;
  at: Spot;
  /** Its turn about the vertical in degrees: at 0 its foot is towards -z, where whoever reads it stands. */
  yaw?: number;
  /** Starts it out of sight, for one that appears during play: an outcome or a beat shows it with `{ state: "closed" }`. */
  hidden?: boolean;
  /** How it appears then: in a puff of smoke, by default. False for one that is just there. */
  appears?: ObjectDef["appears"];
}

export interface PlacedBook {
  object: ObjectDef;
  book: BookDef;
}

/** The state of a book nobody sees yet. */
export const UNSEEN = "unseen";

/**
 * A book as a level's own data: the object that draws it, the same in every level, for `objects`, and
 * what Elli reads in it, for `books`. It never stands in her way, on the ground or on a table.
 */
export function placeBook({ id, name, location, at, yaw, hidden = false, appears = hidden, ...book }: PlacingBook): PlacedBook {
  const { object } = placeMade("book", { id, name, location, at, ...(yaw === undefined ? {} : { yaw }), hiddenIn: [UNSEEN], ...(appears ? { appears } : {}), solidIn: [] });
  return { object: hidden ? { ...object, state: UNSEEN } : object, book: { object: id, ...book } };
}

/** A place's slopes, edges and water where it stands, for a turn by quarters. */
function groundOf(thing: MadeThing, { id, at, yaw = 0 }: Placing): ShapeDef[] {
  const ground = thing.body.filter(isGround);
  if (ground.length === 0) return [];
  const quarters = (((yaw / 90) % 4) + 4) % 4;
  if (!Number.isInteger(quarters)) throw new Error(`"${thing.id}" has ground of its own, so it turns by quarters, not by ${yaw} degrees`);
  const [c, n] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quarters]! as [number, number];
  return ground.map((b, i) => {
    const [x, y, z] = b.at;
    const [w, h, d] = b.size;
    return {
      id: `${id}-ground-${i}`,
      at: [at.x + x * c + z * n, (at.y ?? 0) + y, at.z - x * n + z * c],
      size: quarters % 2 ? [d, h, w] : [w, h, d],
      undrawn: true,
      ...(b.water ? { water: true } : {}),
      ...(b.grip ? { grip: b.grip } : {}),
      ...(b.slope ? { slope: { down: WAYS[(WAYS.indexOf(b.slope.down) + quarters) % 4]!, degrees: b.slope.degrees } } : {}),
    } satisfies ShapeDef;
  });
}

/**
 * What an actor or a companion says of who it is, for the made person `id`: the asset, and a height of
 * its own. For an actor, `does` is what it does there, one of its movements: one who ends on the ground,
 * as in lying, has a low body where they lie instead of an upright one.
 */
export function placePerson(id: string, does?: string): Pick<ActorDef, "asset" | "does" | "body"> & { height: number } {
  const person = findPerson(id);
  if (!person) throw new Error(`There is no made person "${id}"`);
  const { height } = person;
  if (does === undefined) return { asset: `made:${id}`, height };
  const move = person.moves[does];
  if (!move) throw new Error(`"${id}" has no movement "${does}": ${Object.keys(person.moves).join(", ")}`);
  return { asset: `made:${id}`, height, does, ...(move.lies ? { body: [lying(move.lies, height)] } : {}) };
}

/** The box of a body on the ground, for a person `height` tall. */
function lying({ x, y, z }: Lying, height: number): Box {
  const middle = ([from, to]: readonly [number, number]) => ((from + to) / 2) * height;
  const across = ([from, to]: readonly [number, number]) => (to - from) * height;
  return { at: [middle(x), (y * height) / 2, middle(z)], size: [across(x), y * height, across(z)] };
}
