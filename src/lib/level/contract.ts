// The level module: one playable level as a hand-authored TypeScript module on the runtime's shared
// primitives. A module is data and behaviour. The data names every location, actor, object,
// interaction, hazard, checkpoint and ending by a stable id. The behaviour is plain functions that
// read the state and return what changes, never changing it themselves. The state is plain,
// serialisable data, so a checkpoint and a save are copies of it. See ./README.md.

import type { View } from "../controls";
import type { HatFill } from "../figures/held";
import type { LandscapeDef } from "./landscape/contract";

/** The level format this runtime reads. A module names the format it was written for. */
export const LEVEL_FORMAT = 1;

/**
 * A stable identity within a level: lowercase letters, digits and single hyphens, starting with a
 * letter, such as `store-hut`. Name a thing by what it is, never by an episode or scene number, so
 * the id survives a change to the source's numbering or the level's order.
 */
export type Id = string;

/** A key into the module's strings, such as `bell-rings`. */
export type TextKey = string;

/** A JSON value: what the state may hold, so that a save is `JSON.stringify` of it. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** A level's own facts, such as which way a vane points: its bespoke state. */
export type Facts = { [key: string]: Json };

export type { View };

/**
 * A point on the ground, in metres: x to the east, z towards the isometric camera, and `y` the height
 * of the ground it stands on, 0 by default. The side view keeps Elli on the lane at z = 0.
 */
export interface Spot {
  x: number;
  z: number;
  y?: number;
}

/** A spot in a location. */
export interface Place extends Spot {
  location: Id;
}

/** An axis-aligned rectangle on the ground: from `x[0]` to `x[1]` and `z[0]` to `z[1]`. */
export interface Area {
  x: readonly [number, number];
  z: readonly [number, number];
}

/** A box of rough geometry, centred at `at`, with `size` its width (x), height (y) and depth (z). */
export interface Box {
  at: readonly [number, number, number];
  size: readonly [number, number, number];
  /** A CSS colour. */
  colour?: string;
  /**
   * A CSS colour it glows with, seen in the dark and in daylight alike, as a lit window or a
   * watcher's eyes. It lights nothing around it. None by default.
   */
  glow?: string;
  /**
   * The light source, by id, whose light its `glow` shows, as a lamp's pane or a hearth's fire: it
   * glows as strongly as that source shines now, by the source's own shares, dimly while it is
   * dimmed, and not at all while it is out, when it shows its `colour`. A source that shines from
   * its object shines from the middle of the object's boxes that glow with it. Only with a `glow`.
   * Without one, a glow is always full.
   */
  glowsWith?: Id;
}

/**
 * A place Elli can be: a yard, a room, a lane. Where locations overlap, as a room in a yard, the
 * smaller one holds. Its view is the camera's while Elli is in it, so walking between two locations
 * with different views changes the camera, and walking back changes it back.
 */
export interface LocationDef {
  id: Id;
  name: TextKey;
  kind: "exterior" | "interior";
  view: View;
  area: Area;
  /** In a side view, the z of the lane Elli walks along x: 0 by default. It lies within the area. */
  lane?: number;
  /**
   * How far the camera stands from Elli, as a share of its view's usual distance, at the same angle
   * and field of view: 1 by default, from 0.5 to 1.25. An interior can bring it a little closer.
   */
  distance?: number;
  /**
   * An interior's doors: objects in its walls, each written shut, that the level's interactions
   * open. A shut one fades with the wall it hangs in, and an open one while Elli is in its building
   * (./fading.ts), so none stands without its wall. Elli crosses the sill by
   * walking; opening a door leaves her on her side, and no door ever ends, saves or spends anything
   * by itself. Optional: an open doorway needs no door.
   */
  doors?: readonly Id[];
  /**
   * The library models an interior can't be entered without, as `library:ID`. They load with the
   * level's. If one can't be loaded, the room stays closed for the page: its doors are held shut as
   * written and offer nothing, and Elli is put outside its first door wherever she would be put inside.
   */
  needs?: readonly AssetRef[];
  /**
   * An interior's ceiling, in metres above the ground. With one, the interior is a room: sun and sky
   * don't light what is in its area below the ceiling, beyond a low floor of light, and the level's
   * light `sources` inside it do. A room the player has no way to light has existing light, a soft
   * light all through it, so it is never left dark. Without a ceiling, as an open shed, an interior
   * takes the light outside. Optional.
   */
  ceiling?: number;
}

/**
 * A turn of the camera between two locations, over clear ground. It begins at `begins`, in `from`,
 * where the camera is all `from`'s, and settles at `settles`, in `to`, where it is all `to`'s and,
 * in a side view, Elli is on its lane. Between them the camera follows how far along she is, so
 * stopping holds it still and walking back turns it back. Elli is led onto a side lane as she nears
 * it, and a direction held through the turn carries on. Where the two views differ, no hazard,
 * water, slide, grip or encounter lies on its ground: the view never changes during a challenge.
 * Between two locations of one view, as across a sill into a closer interior, it may.
 */
export interface TurnDef {
  id: Id;
  from: Id;
  to: Id;
  /** The ground the turn happens over. Fence its sides, so Elli leaves it only at its ends. */
  area: Area;
  begins: Spot;
  settles: Spot;
}

/**
 * A change of light the level makes at a story event or at a landmark. An event's light holds while
 * `active` holds on the world, as once work is solved, so a restore from before the event brings
 * back the light before it. A landmark's holds while Elli's feet are in `area`, as under a great
 * tree, and walking back out undoes it. With both, both must hold. The weather never changes.
 */
export interface LightDef {
  id: Id;
  /** The time of day whose light it brings, such as `sunset`. */
  time?: string;
  /** Or how many times of day later than the playthrough's it is, not past night: 1 for the next. */
  later?: number;
  /** How long its time of day takes to come, in seconds: 20 by default, and from 10 to 120 (./daylight.ts). */
  over?: number;
  /** How much darker it is, from 0 to 0.8, as in shade: 0 by default. It falls in about a second, however slowly the time of day changes. */
  dim?: number;
  area?: Area;
  active?: (ctx: LevelContext) => boolean;
}

/**
 * A light that shines in a room, or outside, such as a hearth, a window, a lamp or a candle: it
 * lights what is near it, in the same room as it, or outside every room if it is outside, and no
 * further than its `reach`. See ./README.md.
 */
export interface LightSourceDef {
  id: Id;
  /** Where it shines from, `y` above the ground 1 m by default. Or where its `object` is. */
  at?: Spot;
  /**
   * The object whose light it is. Its states can dim it, and it is out while the object is hidden
   * or gone. Without `at`, it shines from where the object is, carried in Elli's hands too: from
   * the middle of the object's boxes that glow with it (`Box.glowsWith`), or a little above it.
   */
  object?: Id;
  /** Its colour, as `#rrggbb`. */
  colour: string;
  /** How bright it is, from 0 to 20: about 4 lights the floor round it as daylight does. */
  strength: number;
  /** How far it reaches, in metres, from 0.5 to 12. */
  reach: number;
  /** A share of its strength in each of its object's states, from 0 to 1, as a banked fire's. Full in a state not named. */
  states?: Readonly<Record<string, number>>;
  /** A window or a doorway: its light follows the time of day, full by day and none at night. */
  window?: boolean;
  /** How long it takes to come up to its full strength, in seconds, from 1 to 20, as a fire that catches: about one by default. */
  rises?: number;
  /** How long it takes to go down from its full strength, in seconds, from 1 to 20, as coals that lose their glow: about one by default. */
  falls?: number;
  /** Whether it shines, as a lamp only once it is lit: always by default. Its context's `at` is null. */
  active?: (ctx: LevelContext) => boolean;
}

/** A horizontal direction along an axis, as the way a slope falls. */
export type Downhill = "+x" | "-x" | "+z" | "-z";

/** A box tilted so that its top falls towards `down` by `degrees`, more than 0 and at most 60. */
export interface Slope {
  down: Downhill;
  degrees: number;
}

/** What a sheet of ice shows besides itself. */
export interface IceDef {
  /** The light sources it gives back, by id, each as a soft streak that is as strong as its source and goes where that goes: a lit window, a fire, a lamp somebody carries. */
  mirrors?: readonly Id[];
  /** Where a dead leaf lies caught in it. */
  leaf?: Spot;
}

/**
 * Static rough geometry: a wall, a floor, a roof. Traversal terrain is optional and shape by shape:
 * water to wade, swim and dive in, edges to catch, and slopes to walk or slide down. See ./README.md.
 */
export interface ShapeDef extends Box {
  id: Id;
  /** Whether it blocks movement. True by default, and false for water. */
  solid?: boolean;
  /** Locations from inside which it is hidden, such as a room's roof and the walls facing the camera. */
  hiddenFrom?: readonly Id[];
  /** A body of water, whose top is the surface. Not solid: put solid ground under it. */
  water?: boolean;
  /**
   * Its top can be caught by jumping into reach: a ledge's edges, which Elli hangs against, or a
   * branch, which she hangs under. Only solid, untilted shapes. Nothing else can be caught.
   */
  grip?: "ledge" | "branch";
  /** Tilts the box about its centre, so its top falls one way: a slope. Walkable unless slippery. */
  slope?: Slope;
  /** Standing on it starts a slide downhill. Only with a slope. */
  slippery?: boolean;
  /**
   * Level ice, as a frozen puddle: a thin solid shape whose top lies level with the ground under it, or at
   * most 3 cm above. It is drawn as ice with a ragged edge within the box, sunk in the snow round it. Elli
   * steps short and slowly on it, and glides when she comes running. See ./README.md, Traversal.
   */
  ice?: true | IceDef;
  /**
   * Not drawn, because a made place draws it itself: a slope of its ground, a ledge or its water. It
   * blocks, holds and wets as any shape does. `placeMade` (../made/place.ts) writes it.
   */
  undrawn?: boolean;
  /**
   * Accepted, and has no effect: nothing fades for standing between the camera and Elli, so every
   * shape stays whole, and a glow of her shows through what fully hides her. A room's roof and walls
   * fade over its sill by `hiddenFrom` alone. Kept so that a level that sets it still loads.
   * @deprecated Leave it out.
   */
  fades?: boolean;
  /**
   * The building of the level's it belongs to, by id (`LevelModule.buildings`), so that it
   * isn't taken for something standing in that building's wall. With `part`, a part of the building
   * from the catalogue: the building's own drawing of that part is shown in place of the box, which
   * still blocks, still hides Elli and is hidden with `hiddenFrom` as any shape. Without the part's
   * last shape, the part isn't drawn.
   */
  of?: { building: Id; part?: string };
}

/**
 * A doorway Elli walks through by `at`, the middle of its floor, into `room`, facing `out`
 * of it. The validator checks that her body fits through and that she can walk over its floor.
 */
export interface DoorwayDef {
  room: Id;
  at: Spot;
  out: Downhill;
}

/** How snow lies on a building's roofs: thin and patchy or thick and even. It lies on no chimney, and `thawed` keeps it off other places in the building's own frame, as over a hearth. */
export interface SnowLies {
  lies: "thin" | "thick";
  thawed?: readonly { x: number; z: number; radius: number }[];
}
/** The snow on a building's roofs, which can lie otherwise in some of an object's states, as once the house is mended. It changes at once, so have it change while nobody sees the roof. */
export interface RoofSnowDef extends SnowLies {
  /** The object whose states it goes by. */
  object?: Id;
  /** How it lies in each of its object's states, instead. As it does otherwise in a state not named. */
  states?: Readonly<Record<string, SnowLies>>;
}

/**
 * A building that stands in the level: one from the catalogue, `building`, or one that
 * isn't built yet, whose place rough boxes hold, `proposed`. Either way what play uses is the
 * level's own shapes, locations, turns, sources and objects. This says what they are together, for
 * the validator and, for a catalogue building, where to draw its parts. Rough boxes that say nothing
 * of a building stay as good as ever. See ./README.md, Buildings in levels.
 */
export interface BuildingDef {
  id: Id;
  /** The catalogue's building, such as `heritage_farmhouse`. */
  building?: string;
  /** Or a short note of the building the level would like: what it is, and why it fits better. Not shown in play. */
  proposed?: string;
  /** Where its own middle stands, `y` the ground's height there. */
  at: Spot;
  /** Its turn about the vertical in degrees, by quarters: 0, its entrance facing +z, 90 facing +x, as an object's. 0 by default. */
  yaw?: number;
  /** What its roof is covered with, for a catalogue building that can take more than one: its usual covering by default. */
  covering?: "thatch" | "shingle" | "plank";
  /** Snow on its roofs: none by default. */
  snow?: RoofSnowDef;
  /** The ground its walls stand round. Nothing else of the level stands across its edge. */
  area: Area;
  doorways?: readonly DoorwayDef[];
}

/**
 * A model from an asset catalogue: `library:ID` for a model of the asset library
 * (`assets/library/manifest.v1.json`), or `made:ID` for a thing, a place or a person built in code
 * (../made/README.md).
 */
export type AssetRef = string;

/** A figure that stands in the level. It is a body: Elli and characters can't pass through it. */
export interface ActorDef {
  id: Id;
  name: TextKey;
  /** A figure of the asset library, `library:ID`, or a made one, `made:ID`. */
  asset: AssetRef;
  location: Id;
  at: Spot;
  /** Its height in metres, 1.6 by default. A made figure's is its own, which `placePerson` writes (../made/place.ts). */
  height?: number;
  /** What a made figure does there, one of its own movements (../made/README.md): `stand` by default. */
  does?: string;
  /** Whether it has done it before the level starts, as who lies dead there: it is seen as its movement ends, and never in the middle of it. */
  done?: boolean;
  /** The way it faces, in degrees, 0 to +z and 90 to +x. Without one it turns to face Elli, as someone sitting or lying shouldn't. */
  yaw?: number;
  /**
   * Its body as boxes, turned with `yaw`, for one that lies on the ground: `placePerson` writes them
   * for what it does. Without them it is an upright post as tall as the figure, and it never turns with them.
   */
  body?: readonly Box[];
}

/** A box of an object. */
export interface ObjectBox extends Box {
  /** The states the box is there in, as the halves of a thing that comes apart. Every state by default. */
  in?: readonly string[];
}

/**
 * A movement that carrying an object rules out: catching a ledge or a branch and climbing (`climb`),
 * as with a full bucket. Elli shows why with her posture when she is asked for it, and she can
 * always put the object down first and come back for it. Swimming and diving need no ruling out:
 * she does neither with her hands full, whatever she carries (./README.md, Carrying).
 */
export type Restriction = "climb";

/**
 * How a tool with a long handle is held, in the tool's own space, in metres: in her right hand alone,
 * its head low by her side, as Elli carries it, and in both for a blow (./README.md, Carrying).
 */
export interface HaftDef {
  /**
   * How it comes down: swung over with its edge first, as an axe (`chop`), or driven down point first,
   * as a spike (`stab`). Swung over by default.
   */
  swing?: "chop" | "stab";
  /** Where her right palm closes round it, for as long as she has it, and where her left joins it for a blow. */
  grips: { l: readonly [x: number, y: number, z: number]; r: readonly [x: number, y: number, z: number] };
  /** The way along it from her hands to the end that strikes, and the side of it that leads, square to that. */
  along: readonly [x: number, y: number, z: number];
  edge: readonly [x: number, y: number, z: number];
  /** The point of it that lands. */
  lands: readonly [x: number, y: number, z: number];
}

/** Where a thing turns and where she has hold of it as she hoists one end of it, in its own space, in metres, its base's middle at the origin. */
export interface HoistedDef {
  /** The part of a made asset that goes up, by name: all of it by default. A list where others lie on it and go with it, the one that she has hold of first. */
  part?: string | readonly string[];
  pin: readonly [x: number, y: number, z: number];
  /**
   * Where she takes hold of it, before any state moves its part. For a thing drawn from boxes, or a made
   * one without a `part`, by state where its end isn't in the same place in each.
   */
  grip: readonly [x: number, y: number, z: number] | Readonly<Record<string, readonly [x: number, y: number, z: number]>>;
}

/**
 * A thing in the level: a model of the asset library or rough boxes, one or the other. A made asset,
 * `made:ID`, has both: it draws itself, by its state, and its boxes are its body. `placeMade`
 * (../made/place.ts) writes one.
 */
export interface ObjectDef {
  id: Id;
  name: TextKey;
  /** A library model, `library:ID`, scaled to `size`, or a made asset, `made:ID`, at its own size. */
  asset?: AssetRef;
  /** Its size in metres at its largest, for a library model: 0.4 by default. */
  size?: number;
  /** Rough boxes, placed relative to its spot and turned with it. A made asset's aren't drawn. */
  boxes?: readonly ObjectBox[];
  location: Id;
  at: Spot;
  /** Its turn about the vertical in degrees: 0 faces +z, 90 faces +x. */
  yaw?: number;
  /** The state it starts in, such as `closed`: `rest` by default. Level behaviour changes it. */
  state?: string;
  /**
   * A made asset's own states, as `placeMade` writes them. In a state that isn't one of them, a name of
   * the level's own, it is drawn as in the first, so it blocks and has its boxes as in the first too.
   */
  states?: readonly string[];
  /** Whether Elli can pick it up and carry it. She carries one thing at a time. */
  carry?: boolean;
  /**
   * Where her two palms go on it while she carries it, in its own space, as along a handle: on its sides
   * by default. Her left is its +x.
   */
  hands?: { l: readonly [x: number, y: number, z: number]; r: readonly [x: number, y: number, z: number] };
  /** For a tool with a long handle: held by her side in one hand, instead of before her in both. */
  haft?: HaftDef;
  /** What carrying it rules out, such as `["climb"]` for a full bucket. Nothing by default. */
  prevents?: readonly Restriction[];
  /** While it holds, she keeps what she carries, and Interact doesn't offer to put it down: as while she waits for the moment to use it. Never, by default. */
  keeps?: (ctx: LevelContext) => boolean;
  /** The states in which it blocks movement, for boxes. */
  solidIn?: readonly string[];
  /** The states in which it isn't shown. */
  hiddenIn?: readonly string[];
  /** Locations from inside which it is hidden, as a shape is: for what leans outside on a wall that goes while she is in the room. */
  hiddenFrom?: readonly Id[];
  /**
   * The light source that the light a made asset lays over things shines with, by the same shares, as a
   * window's on the snow (../made/surfaces.ts `lightens`). Without it that light is as its state has it.
   */
  glowsWith?: Id;
  /**
   * Whether its boxes are never drawn, and hide nothing: a wall that isn't seen, there in the states in
   * `solidIn`, as a way that shuts behind Elli for good. Only for an object without an asset.
   */
  undrawn?: boolean;
  /**
   * That it gives under Elli's weight: while she hangs from the shape `by`, in each state named here it
   * shows the one beside it, and goes back as she lets go, as a beam that sinks and swings up again.
   * Several things can give at once, as a gate and its water. Only shown: what is there for her to stand
   * on or to solve stays as it was, and an arrival by hanging (`ArrivalDef.hangs`) says what comes of
   * it. She goes down with `part`, of a made asset, if it names one. Lay the shape on that part as it is
   * in the state the object has as the level begins.
   */
  pulled?: { by: Id; states: Readonly<Record<string, string>>; part?: string };
  /**
   * That Elli can lift one end of it while the rest stays at its `pin`, as a rail with its other end on a post:
   * as she does the `hoist` of an interaction whose place is within 0.6 m of that end, it goes with her hands, and
   * from them to where the state it then has puts it. See ./README.md, Work.
   */
  hoisted?: HoistedDef;
  /**
   * Whether it comes out of a puff of smoke when it goes from a state in `hiddenIn` to one that shows it,
   * all light at first, and is there whole after `seconds`, 2.6 by default. Otherwise it is there at
   * once, as it always is where play begins from a save. Only how it is drawn. See ./README.md, Things that appear.
   */
  appears?: boolean | { seconds: number };
  /**
   * Accepted, and has no effect: nothing fades for standing between the camera and Elli, so every
   * object stays whole, its boxes and its model. Kept so that a level that sets it still loads.
   * @deprecated Leave it out.
   */
  fades?: boolean;
}

/**
 * What an interaction is with: an actor, an object, a place, or a sweep, at the nearest point of its
 * body to Elli and only while it lies still (`SweepDef`).
 */
export type Target = { actor: Id } | { object: Id } | { place: Place } | { sweep: Id };

/**
 * What an interaction has her whole body do, where a reach wouldn't show it: `strike`, with what she
 * carries raised over her head in both hands and brought down hard, or with her bare fists; `heave`,
 * where she takes hold low before her with both hands and pulls until it gives, leaning far back; `bore`, with both
 * hands on a crossbar at her chest, turning it and leaning in; `eat`, where one hand breaks or picks a piece off, brings
 * it to her mouth, and she chews; `scoop`, where she digs both hands into a heap, lifts them cupped to her chest and
 * lets what is in them run out again; `pick`, where she gets down to something low, plucks from it a few times and
 * lets it all fall into the basket on her arm; `knock`, with her right knuckles on a door, three times; `hem`, where she
 * takes the front of her nightgown by the hem in both hands and lifts it into a lap, and looks up at whom she shows it to;
 * `beckon`, where she waves somebody in with her right hand, twice; `hoist`, where she takes hold of one end of a rail
 * and lifts it over her head as high as she reaches (`ObjectDef.hoisted`); or `latch`, where she lifts a door's latch
 * with her right hand and pushes the door from her. See ./README.md, Work.
 */
export type GestureKind = "strike" | "heave" | "bore" | "eat" | "scoop" | "pick" | "knock" | "hem" | "beckon" | "hoist" | "latch";

/**
 * Something Elli can do with Interact. Of the targets in her reach, with nothing solid between her
 * hands and the target, the runtime offers the nearest, the one she faces counting nearer, and keeps
 * offering it until another is clearly nearer. See ./README.md.
 */
export interface InteractionDef {
  id: Id;
  target: Target;
  /** What the prompt says, such as "Turn the vane". */
  prompt: TextKey;
  /** How near Elli must stand, in metres on the ground: 1.2 by default. */
  reach?: number;
  /** Ground she must stand on besides, where it means something else from another side, as a rail lifted from this side of a fence: anywhere by default. */
  from?: Area;
  /**
   * Whether it gives away or spends what she carries, or leaves the level, so that it mustn't happen
   * by surprise: it is offered only while Elli faces it, so it never wins over another target, or
   * over putting down what she carries, by being a step nearer.
   */
  consequential?: boolean;
  /**
   * How she does it, with her whole body: a reach by default. What it does takes effect as the blow
   * lands, as what she heaves at gives, or as the bar comes round the second time. She plays a plain
   * reach where she doesn't stand on the ground, and for all but a strike with her hands full.
   */
  gesture?: GestureKind;
  /**
   * What she gets up onto first, by its top and how high that is, as a stump under what she can't reach
   * from the ground: one press has her hop onto it, turn to the target and do it. For something she can stand on
   * and has room to, no higher than she could jump. With a `gesture`.
   */
  onto?: { area: Area; y: number };
  /**
   * Where she stands for it, as beside a latch and not before it: one press has her walk there by herself,
   * round what is in the way, turn to the target and do it. If she can't get there she does it from where she is.
   */
  stands?: Spot;
  /**
   * With `beckon`, whom she waves in, as the spot where they wait: for somebody who comes by a staged moment.
   * Without it she turns to the companion who follows her by it, or else to the target.
   */
  calls?: Spot;
  /**
   * That it is a jump: she steps up to the target, a spot on the ground, and jumps straight up from it,
   * to catch hold of what is over it. For a grip whose place is hard to judge from above. Nothing else
   * comes of it, so `act` returns nothing: an arrival that `hangs` says what holding on does.
   */
  jumps?: boolean;
  /**
   * That she walks all the way up to it before she does it, and not only the last half metre: for a spot
   * that is offered from several steps off (`reach`), since the player means it from there, but where a
   * hand has to be right at it, as to set something down in the middle of a hearth. With the ground clear
   * between them she is there in under two seconds. Otherwise she keeps what she has.
   */
  walksUp?: boolean;
  /** How long her hand stays on it past a reach's own time, in seconds, up to 1.5: for what it turns or swings, whose change of state goes on that long under it. */
  stays?: number;
  /** With `eat`, the made thing that is in her hand from where she breaks it off to her mouth, by its id, as `bread-piece`: 12 cm at most. */
  bite?: Id;
  /**
   * For a target that is a sweep: that its prompt stays in sight for as long as Elli is in the sweep's
   * location and `offered` holds. It is dim while the sweep moves or is out of her reach, and lights up
   * when a press will do it. For what can be done only for a moment at a time, so that the player knows
   * what to wait for.
   */
  waits?: boolean;
  /** Whether it is offered now. Always, by default. A spent mechanism withdraws its prompt. */
  offered?: (ctx: LevelContext) => boolean;
  /** What happens. Reads the context and returns what changes. */
  act: (ctx: LevelContext) => Outcome;
}

/**
 * How a failed attempt shows before play goes on from the checkpoint. `slip`, the default, is a
 * missed jump or a fall, and `capture` is being caught: both go briefly and straight back. A
 * `consequence` is a wrong turn whose outcome is inevitable: it shows quickly, then the world is put
 * back as it was before the decision. A `dead-end` is a narrative dead end the level chose to make
 * one: Elli sits on a stone, the view comes close, her eyes close, and she wakes at the checkpoint.
 * Coming to the same dead end again, she only blinks.
 */
export type FailureKind = "slip" | "capture" | "consequence" | "dead-end";

/** Why an attempt failed, as a line to show, or `true` where what the player sees says it all and no line comes. */
export type FailText = TextKey | true;

/**
 * Where an attempt fails, such as the bottom of a ditch: Elli's feet in `area` and, when `below` is
 * set, lower than it. The runtime shows why, then restores the last checkpoint.
 */
export interface HazardDef {
  id: Id;
  area: Area;
  below?: number;
  /** Why the attempt failed. */
  fail: FailText;
  /** The moment to stage first, in which the player sees what happens to her, before the failure puts her back. */
  stage?: Id;
  /** How the failure shows: `slip` by default. */
  as?: FailureKind;
  /** Whether it catches now. Always, by default. */
  active?: (ctx: LevelContext) => boolean;
}

/**
 * A step the player has to solve, as a crossing or getting past a watcher. Its id names the work
 * its success solves, through an outcome's `solve`. Elli walking into `area` enters it, and a
 * failure while she is in it counts as an attempt at it. The first encounter not yet solved, in the
 * level's order, is the current objective.
 */
export interface EncounterDef {
  id: Id;
  area: Area;
}

/**
 * Something that moves by itself, as a figure on its rounds: rough boxes that walk `path` from its
 * first point to its last and back, at `speed` metres a second, facing the way they go. It is a
 * body: Elli can't walk through it, and it stops short of Elli, another character, anything solid
 * and a thing put down in its way, waits, and turns back if its way stays blocked (`patience`). It
 * moves only while play runs. When play restarts at a checkpoint, by a failure, a resume or a new
 * playthrough, it stands where `restart` puts it for that checkpoint and waits there through the
 * reaction window, so a restored player always has time to act. Where it is between checkpoints is
 * never saved.
 */
export interface MoverDef {
  id: Id;
  name: TextKey;
  location: Id;
  /** At least two points, in its location. Its body must be able to walk all of it: no wall, solid shape or figure stands on it. */
  path: readonly Spot[];
  speed: number;
  /** Its rough boxes, relative to its spot, turned to face along its way. */
  boxes: readonly Box[];
  /**
   * How long it waits, in seconds of play, while something is in its way, before it turns back the
   * way it came: `MOVERS.patience`, 2, by default, and from 0, to turn back at once, to 10. It turns
   * only once there is room for its body turned about.
   */
  patience?: number;
  /** How far along its way, in metres from its first point, it stands as play restarts at each checkpoint: 0 by default. */
  restart?: Readonly<Record<Id, number>>;
  /**
   * Eyes that open and close on a steady rhythm of play seconds, as a watcher's: glowing boxes,
   * relative to its spot like its own, shown only while open. They start closed for `shut` seconds
   * each time play restarts, then stay open for `open`, and so on, so a retry meets the same rhythm.
   * A mover with eyes catches only while they are open.
   */
  eyes?: {
    boxes: readonly Box[];
    open: number;
    shut: number;
  };
  /**
   * Another mover with eyes, which this one stops for: it walks its way only while that one's eyes
   * are shut, as a small animal that freezes while a watcher looks. A safe demonstration of the rule.
   */
  waits?: Id;
  /** It catches Elli within `reach` metres on the ground: a capture, which fails the attempt. */
  catches?: {
    reach: number;
    fail: FailText;
    /** Whether it catches now. Always, by default. */
    active?: (ctx: LevelContext) => boolean;
    /** Whether it catches her only while she moves, so she can stand still in its sight. */
    moving?: boolean;
    /**
     * Whether, instead of failing the attempt, it only shows that it saw her: its line, and its eyes
     * flaring. Somewhere safe to try a rule before the danger that uses it.
     */
    harmless?: boolean;
  };
}

/** How a sweep is held (`SweepDef.held`). */
export interface HeldDef {
  /** The way it lies, in degrees as a yaw, between its `from` and its `to`. */
  angle: number;
  /** How far from its root it is fixed to the ground, in metres: near its tip by default. Pulled taut, it runs straight from its root to there. */
  along?: number;
  /** Whether it is pulled taut now, for as long as this holds. */
  taut?: boolean;
  /** How many times it has been pulled so far: each one more pulls it taut for a moment, and lets it go slack again. */
  pulls?: number;
  /** Whether it is dead: from when this first holds it goes limp, dries and falls to dust, over about four seconds of play or of a moment. */
  dead?: boolean;
}

/**
 * Something long that lies on the ground from its root to its tip and sweeps over it like the hand of
 * a clock, as a rope that turns about its post: it lies still at one end of its arc, goes across to
 * the other, lies still there, and comes back. Its tip lifts just before each pass, as the sign to get
 * ready. Elli jumps over it: it touches her only where her feet are below its top. It is no body: it
 * never stops, pushes or is stopped by anything, so a level keeps its arc clear of everything solid.
 * It moves only while play runs, comes out as it becomes `active` and draws back into its root as it
 * stops, and touches no one meanwhile. As play restarts at a checkpoint it is in its root through the
 * reaction window, then comes out at `from` and starts the same rhythm again. Where it is between
 * checkpoints is never saved. See ./README.md, Sweeps.
 */
export interface SweepDef {
  id: Id;
  name: TextKey;
  location: Id;
  /** The point it comes out of and turns about, as a hole low in a wall. Its `y` is the height of the hole's middle: `SWEEPS.hole` above the `floor` by default. */
  root: Spot;
  /** The height of the level ground it lies on: 0 by default. */
  floor?: number;
  /** From its root to the end of its tip, in metres, from 1.5 to 6. */
  length: number;
  /** How wide it is at its root and at its tip, in metres, from 0.08 to 0.4: `SWEEPS.thick` by default. It is lower than it is wide. */
  thick?: { root: number; tip: number };
  /** The two ends of its arc, in degrees as a yaw: 0 faces +z, 90 faces +x. It lies at `from` first. Between 30 and 180 degrees apart. */
  from: number;
  to: number;
  /** How long it takes from one end of its arc to the other, in seconds of play: `SWEEPS.pass`, 2.4, by default. */
  pass?: number;
  /** How long it lies still at each end, in seconds of play: `SWEEPS.rest`, 1.8, by default. */
  rest?: number;
  /** Its colour, a CSS colour. */
  colour?: string;
  /**
   * Whether it goes like a whip or a snake, in the same rhythm: its tip lags behind its root, waves run
   * out along it, and it shoots a little past the end of its arc and swings back, so what is solid has to
   * be clear of that too. While it lies still its end lifts and searches from side to side, about a metre
   * of it, which touches her as the rest does. Held, its end beyond that slaps about.
   */
  whip?: boolean;
  /** The part of its length that Interact reaches, from how far from its root to how far, in metres: by default all but the half metre by its root, and the end of a `whip`. */
  reach?: readonly [number, number];
  /** Whether it is there at all. Always, by default. */
  active?: (ctx: LevelContext) => boolean;
  /**
   * Touching it is a capture, which fails the attempt with this line. Without it, it catches no one. So
   * near its root that no jump could clear it, it catches no one either (./sweeps.ts `fairFrom`), unless
   * it catches `close`: then she has to keep out of there while it goes by.
   */
  catches?: { fail: FailText; stage?: Id; close?: boolean };
  /**
   * How it is held, or null while it isn't. Read from the world, so a save keeps it: held, it lies
   * still, catches no one, and can be pulled taut. Let go, it draws back into its root.
   */
  held?: (ctx: LevelContext) => HeldDef | null;
}

/** Where a sweep is now, as an interaction reads it (`LevelContext.sweep`). */
export interface SweepReading {
  /** How far it has come out of its root, from 0 to 1. */
  out: number;
  /** Whether it lies still, all of it out: between two passes, or held. */
  resting: boolean;
  /** Whether it is about to go, its tip lifting. */
  telling: boolean;
  /** Whether the level holds it. */
  held: boolean;
  /** The way it lies or goes now, in degrees as a yaw. */
  angle: number;
  /** The point of its body nearest Elli, on the ground under its middle, and how far that is from its root, in metres. Null where nobody stands to be near it, as in `offered`. */
  near: (Place & { along: number }) | null;
}

/** What a companion does: goes with Elli, waits at a place, or is away, when nothing of it is in the level. */
export type CompanionDoing = "following" | "waiting" | "away";

/**
 * A figure that goes with Elli. While it follows, it keeps about a metre behind her or behind the
 * companion before it, at her walk or run or only walking, waits when she turns back, and stands off her lane in a
 * side view and aside from her in an isometric one. It is a body: neither she nor anything else
 * passes through it. The level's outcomes tell it to wait, to follow, to leave and to come back
 * (`Outcome.companions`), and the world records which it does. Where a follower is between
 * checkpoints is never saved: a restore stands it by the checkpoint. See ./README.md, Companions.
 */
export interface CompanionDef {
  id: Id;
  name: TextKey;
  /** A figure of the asset library, `library:ID`, or a made one, `made:ID`. */
  asset: AssetRef;
  /** Its height in metres, 1.6 by default. A made figure's is its own, which `placePerson` writes (../made/place.ts). */
  height?: number;
  /**
   * Whether it only walks: at her walk, and at a brisk walk where it is left behind or in her way, so it
   * falls behind when she runs. Left far behind, it comes in again from outside the frame, as any does.
   * A staged moment's `run` has it walk too. By default it runs when she does.
   */
  walks?: boolean;
  /** The deepest water it goes into, in metres, 0.25 by default. At 0.05 it only wets its feet, and waits at the water's edge while Elli wades out. */
  wades?: number;
  /**
   * Its hat, where that is an object of the level too, as one laid on a table: a made person has it on
   * only while the object is in a state of `worn`. Without it the hat it is drawn with stays on. While the
   * object is in a state of `brings`, it has the hat in its hands, and stands and goes about with it by
   * what that names, one of its movements done with the arms alone. `full` says what is in it in each of
   * those states: without it, what that movement carries by itself. It does all else with the hat
   * in its hands too, as picking into it, or eating with the other hand.
   */
  hat?: { object: Id; worn: readonly string[]; brings?: Readonly<Record<string, string>>; full?: Readonly<Record<string, HatFill>> };
  /** Its stick, where that is an object of the level too, as one leant on a wall: it has it in its hand only while the object is in a state of `held`. */
  stick?: { object: Id; held: readonly string[] };
  /** What it bears before it in both hands, where that is an object of the level too, as coals in a held-up shirt. A list, for one who bears different things at different times: one at a time. */
  bears?: BearsDef | readonly BearsDef[];
  /** What it does as a playthrough starts: `following` by default. */
  starts?: CompanionDoing;
  /** Where it waits as a playthrough starts. Only for one that starts `waiting`. */
  waits?: Place;
  /** How it stays there then, as asleep in its bed, until it is told something else. */
  stays?: StaysDef;
}

/**
 * What a companion bears in its two hands. While the object is in a state of `held`, the companion has it,
 * and stands, walks, turns and waits with it by the movement that state names, one done with both arms and
 * nothing else. The object then isn't where the world has it, and a light of its own shines from
 * where it is in those hands. In any other state it lies where the world has it. Two companions may bear the
 * same object, in different states. See ./README.md, Companions.
 */
export interface BearsDef {
  object: Id;
  held: Readonly<Record<string, string>>;
}

/** Everything a companion ever bears. */
export const bearsOf = ({ bears }: Pick<CompanionDef, "bears">): readonly BearsDef[] => (bears === undefined ? [] : Array.isArray(bears) ? (bears as readonly BearsDef[]) : [bears as BearsDef]);

/**
 * A basket that hangs by its handle in the crook of Elli's left elbow, an object of the level too, as one
 * she sets down: it is on her arm while the object is in a state of `hung`, drawn in that state, and isn't
 * where it lies then. So an outcome or a beat that changes its state fills it. In any other state it stands
 * where the world has it, as every object. It is a part of her and not something she carries: her hands are
 * free, but she neither swims nor catches a ledge with it. A made thing whose handle is a hoop across its middle, over its x
 * axis, and the top of its boxes. See ./README.md, A basket on her arm.
 */
export interface BasketDef {
  object: Id;
  hung: readonly string[];
  /** The state it stands in once she has set it down, for each it hangs in from which a moment has her do so (`BeatDef.basket`). */
  stands?: Readonly<Record<string, string>>;
}

/**
 * Something that happens once, as Elli reaches a place: her feet in `area`, or with `landed`, her
 * feet on the ground there, as after a jump over a ditch, however she came, or with `hangs`, as she
 * hangs over it from what it names. The world records that
 * it happened as its outcome applies, so a checkpoint saved after it, by its own outcome too, never
 * lets it happen again, and a restore from before it does.
 */
export interface ArrivalDef {
  id: Id;
  area: Area;
  /** Whether it waits until she stands on the ground in `area`, rather than passing over it in the air. */
  landed?: boolean;
  /**
   * The shape, one with a `grip`, that she must hang from, as to pull a beam down by her weight. It
   * happens once she has hung there a moment, her swing settling, and holds on in one place with her
   * feet over `area`: not as she catches it, nor while she moves along. A moment it stages finds her
   * hanging and leaves her so.
   */
  hangs?: Id;
  /** How long she has to hang there before it happens, in seconds, where a moment (0.8) isn't enough: as long as a pond takes to run out while she holds its gate up. */
  hangsFor?: number;
  /**
   * How many seconds of play it waits: it happens once she has been there for so long with `active`
   * holding all the while, as when something is hers to do and she doesn't do it. The menu, a staged
   * moment, a book and a hidden page stop the time, and what she has just pressed for comes first.
   */
  after?: number;
  /**
   * That it happens every time and not only once, as somebody who comes along whenever she sets off one
   * way and goes back whenever she turns round. It needs an `active` that its own outcome ends, by a
   * fact or a state, or it would happen again in the next frame.
   */
  again?: true;
  /** Whether it can happen now. Always, by default. Its context's `at` is where she is. */
  active?: (ctx: LevelContext) => boolean;
  /** What happens. Reads the context and returns what changes. */
  act: (ctx: LevelContext) => Outcome;
}

/** A leap over the ground, from wherever the figure stands: how far along x and z, and how high at its top. */
export interface LeapDef {
  x: number;
  z: number;
  /** 0.6 m by default. */
  height?: number;
  /** How far below where it began the leap ends, for one that falls short of the far side: 0 by default. One that can't stand where it ends is gone. */
  fall?: number;
}

/**
 * Where someone sits on a thing: the middle of its front edge where they sit, on top, `y` being how
 * high that is, and the way they face, out over that edge, in degrees as an object's yaw.
 */
export interface SeatDef {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * One part of a staged moment, `seconds` long. What it gives each companion begins with it. A walk
 * goes on into the next beats until the companion gets there, or is given something else to do. What
 * it has objects show, and what Elli watches, last until a later beat says otherwise or the moment ends.
 */
export interface BeatDef {
  /** How long it lasts, in seconds, more than 0. The same under reduced motion. */
  seconds: number;
  /**
   * How many seconds longer it may last while somebody it has `walk` isn't there yet, or isn't at what
   * they are to take hold of (`holds`), or Elli isn't off the ground she `leaves`: it goes on as soon as
   * they all are. For people who may be near or far as the moment begins, as when Elli has run ahead.
   */
  waits?: number;
  /** A line to show as it begins. */
  say?: TextKey;
  /** Who comes in, and where, as out of a doorway: only one that is away, or has vanished. */
  enter?: Readonly<Record<Id, Spot>>;
  /** Who walks where, each round what is in its way. In a side view, off Elli's lane. */
  walk?: Readonly<Record<Id, Spot>>;
  /** Whether those that set out in this beat run. */
  run?: boolean;
  /** Who leaps, for as long as the beat lasts. */
  leap?: Readonly<Record<Id, LeapDef>>;
  /** Who fades out over the beat's second half, and is gone for the rest of the moment. */
  vanish?: readonly Id[];
  /**
   * What each does where it stands, by the name of one of its movements, as `kneel`: a made person
   * that has it, once it is where it walks, until it walks, leaps or sits down, or is given another.
   * One with something in the hand that takes the arms alone, as `bring-bread`, goes on as it walks.
   */
  does?: Readonly<Record<Id, string>>;
  /** Who goes clear as ice over the beat, from the feet up, and moves no more. It stays so until play goes on, and on under a failure. */
  clear?: readonly Id[];
  /**
   * Who melts over the beat and runs over the ground, as water, to a spot in a water, `y` being how high
   * its surface is there. The water takes it with rings on it, and it is gone for the rest of the moment.
   * One that isn't clear yet goes clear first, in the first part of the beat.
   */
  melt?: Readonly<Record<Id, Spot>>;
  /** Which way each turns while it stands: towards Elli by default. */
  face?: Readonly<Record<Id, Spot>>;
  /**
   * Who sits down, and on what: a made person who can sit, within a metre of where it last walked to,
   * once it is there. It sits until it walks or leaps again or play goes on, and on under an ending.
   */
  sit?: Readonly<Record<Id, SeatDef>>;
  /**
   * The state each object shows from here on, wherever it stands, and with `at` that it stands there now, at
   * once: for a flock whose birds then go there each by itself. Only shown: what is solid, what play
   * reads and what is saved change when the moment ends, with its outcome.
   */
  objects?: Readonly<Record<Id, { state: string; at?: Spot }>>;
  /**
   * What glides over the ground or the water to a spot over the beat, setting off and stopping gently, as a
   * raft, and who is on it. Only shown, as the states are: name in the outcome where it is left.
   */
  glides?: Readonly<Record<Id, GlideDef>>;
  /**
   * What Elli and companions have hold of with both hands from here on, as something too heavy for one, and
   * where on it each has it. In the first beat that says so they walk to it, for which it `waits`, and in the
   * next they bend down and take hold. They keep it then wherever it `glides`, on their own feet. A later beat
   * that gives them other grips has them go over to those while it lasts, and null has them let go.
   */
  holds?: HoldsDef | null;
  /**
   * Elli's own part, any of them. `face`: the spot she turns to from here on, and looks at, `y`
   * being how high it is, 0.8 m above the ground by default. Hanging or sitting, she only looks. `sit`:
   * the seat she walks to and sits down on, until play goes on, and on under an ending. `eats`, beside
   * `sit` in the same beat: once she sits she eats from the table before her, with one hand and then the
   * other, until a beat that doesn't say so. `clear` and
   * `melt`: she turns to water as companions do, and is gone until she is put back.
   *
   * `leaves`: ground she is to be off, as where a door swings open and whoever comes out of it goes. If she
   * stands on it, or touches it, she steps back to the nearest clear ground, with her face to what she
   * watches, or turns and walks there where the way leads aside. If she stands clear of it she stays. With
   * `waits` the beat lasts until she is off it.
   *
   * `onto`: the top of something low that she stands on for what follows, as what floats and takes her along:
   * if she only touches its side, or stands on its very edge, she gets up onto the nearest place on it with
   * a hop. She stands within an arm's length of it as the beat begins.
   *
   * `haul`: she steps up to a sweep that is held, on its root's side of where it is, takes it in both
   * hands and leans back on it, and gives it one pull as each beat that says so begins, or, with `hard`,
   * pulls again and again with all her strength. She lets go in a beat that says null, or as play goes on.
   * `taken`: that sweep winds round her, lifts her and drags her into its root, over the beats from this
   * one to the moment's last, as for a sweep's `catches.stage`. Nothing else of hers.
   * `does`: what she does where she stands, with empty hands. `hem` holds up the front of her nightgown until
   * a beat says null or something else of this, or the moment is over, and goes on from an interaction's own `hem` without letting go.
   * `beckon` waves twice as the beat begins, turned to its `face`.
   */
  elli?: { face?: Spot; leaves?: Area; onto?: { area: Area; y: number }; sit?: SeatDef; eats?: true; clear?: true; melt?: Spot; haul?: { sweep: Id; hard?: boolean } | null; taken?: Id; does?: "hem" | "beckon" | null };
  /**
   * Elli's own basket (`LevelModule.basket`): she walks to `stand` and from there sets it `down` at a spot at
   * arm's length, turned by `yaw` degrees, or, without `down`, takes it up on her arm from where it stands.
   * The beat lasts until her hand has done it, and from the next one on it stands there, or hangs. Only
   * shown, as `objects` are: name in the outcome its state, and where it stands.
   */
  basket?: { stand: Spot; down?: Spot & { yaw?: number } };
  /**
   * How hard the place shakes as the beat begins, from 0 to 1: the picture jolts and settles, unless the
   * player asks for less motion, and indoors dust falls from the ceiling.
   */
  shake?: number;
  /**
   * What the picture turns to from here on, so that what happens at its edge is seen: the camera moves
   * to halfway between Elli and this spot, 5 m at most, and back to her once the moment is over.
   */
  camera?: Spot;
  /**
   * What the picture leaves Elli for from here on, as the outside of the house she is in: until a beat
   * gives it something else, or null, which brings it back to her, or the moment is over.
   */
  away?: AwayDef | null;
  /**
   * The passage whose words belong to what the beat shows, by id: it comes up as the beat begins, in place of
   * any other, and stays its time over the rest of the moment and after it. Its `after` is what the moment's
   * outcome enacts, and it isn't shown again for that.
   */
  quote?: Id;
  /** The picture goes dark over the beat's first half second, for what is not to be seen, and comes back as a beat without it begins. */
  dark?: true;
}

/** Where an object glides in a beat, and whom it takes along, each as they stand, sit or lie on it. */
export interface GlideDef {
  /** Where it comes to: at the height it is at, without a `y`. */
  to: Spot;
  /** The companions it takes along. They go on with what they do. */
  with?: readonly Id[];
  /** Whether it takes Elli along. She is left where it brings her, so that has to be somewhere she can stand. */
  elli?: true;
  /** That it is heavy, and in how many heaves it goes there: before each it stands, then it gives, dips and sways, and stands again. Those who hold it take a step in each. */
  heaves?: number;
  /** How it tilts once it is there, in degrees: its own +x end down, and its +z side down. As it was, without it. */
  tilt?: readonly [ahead: number, aside: number];
  /** The part of a made thing that goes, by name. The rest of it stays where it stands, as the blocks something lay on. */
  part?: string;
}

/** Who has hold of an object, each with both hands: Elli, and companions that are made persons. */
export interface HoldsDef {
  object: Id;
  elli?: GripDef;
  with?: Readonly<Record<Id, GripDef>>;
}

/** Where one of those who hold a thing has it, in the thing's own space, in metres, its base's middle at the origin. */
export interface GripDef {
  /** Where they stand, and the way they face, in degrees from the way the thing does. */
  stand: readonly [x: number, z: number];
  yaw: number;
  /** Where each palm is: under an edge, or with `round` over a bar, as a handle. */
  l: readonly [x: number, y: number, z: number];
  r: readonly [x: number, y: number, z: number];
  round?: true;
}

/**
 * Where the picture goes without Elli: to a spot in a location, seen as that location is, so that a house
 * she is in stands whole, with its walls and its roof. See ./README.md, Staged moments.
 */
export interface AwayDef {
  /** What it looks at, `y` being how high, 0.6 m over the ground at 0 by default. */
  at: Spot;
  /** The location it is seen from, whose area holds the spot: its view, and what is hidden from it. */
  location: Id;
  /** How near the camera comes, as a share of its view's distance, from 0.15 to 1.25: the location's own by default. */
  distance?: number;
}

/**
 * A book Elli picks up and reads: she opens it, its passages' lines come up over the scene a few words
 * at a time, all of them on one page, and she puts it back where it was. The same book in every level,
 * so its object is a `made:book`, which `placeBook` (../made/place.ts) writes together with this.
 * Play is held while she reads, and she can read it again. See ./README.md, Books.
 */
export interface BookDef {
  /** The object it is. A level makes one appear during play by changing that object's state out of `hiddenIn`. */
  object: Id;
  /** The passages it holds, in the order she reads them. Each is in one book only, and has no `after`. */
  passages: readonly Id[];
  /** How fast its words come up, against the usual pace: 1 by default, slower below it and faster above. */
  pace?: number;
  /**
   * What happens once she has read it to the end and put it back. The world records it as read as this
   * applies, so reading it again never does it twice, and a restore from before it lets it happen again.
   */
  read?: (ctx: LevelContext) => Outcome;
}

/**
 * A short staged moment, in which companions and objects act while Elli stands still: she takes no
 * movement and no Interact until it ends. An outcome stages it (`Outcome.stage`) and takes effect whole as it
 * ends, so an interruption resumes from before the moment or from after it. A pause and a hidden
 * page freeze it. See ./README.md, Staged moments.
 */
export interface MomentDef {
  id: Id;
  beats: readonly BeatDef[];
}

/**
 * Where Elli's pace is set for her while her feet are in `area`: in `pursuit` she runs whenever she
 * moves, and in `stealth` she moves slowly and can't run. Nothing about it is saved: `active` reads
 * the state, like a hazard's, so a chase can start once the level sets a fact.
 */
export interface PaceDef {
  id: Id;
  area: Area;
  pace: "pursuit" | "stealth";
  /** Whether it holds now. Always, by default. */
  active?: (ctx: LevelContext) => boolean;
}

/**
 * A safe place to return to. Reaching `reach` saves here, as before a risk; an outcome can also
 * save here, as after a solved step. Restoring puts Elli on `at` with the world as it was saved.
 */
export interface CheckpointDef {
  id: Id;
  location: Id;
  at: Spot;
  /** The way she faces as she is put there, in degrees, 0 towards +z and 90 towards +x. The way she last did, by default, and as play begins +x. */
  yaw?: number;
  reach?: Area;
}

/** A way the level ends. Reaching one completes the level. */
export interface EndingDef {
  id: Id;
  /** The sentence that closes the tale, which its ending shows large, in the game's own voice. */
  text: TextKey;
}

/** Whether a person has checked a text: unreviewed, or reviewed by someone on a date. */
export type Review = { status: "unreviewed" } | { status: "reviewed"; by: string; on: string };

/** A reading of an original passage: its translation into one of the interface's languages. */
export interface ReadingDef {
  text: string;
  /**
   * The text cut into the original's phrases, one for each, for a page of a book (`BookDef`) whose
   * commas and sentence ends fall elsewhere than the original's. Joined, they are the text.
   */
  phrases?: readonly string[];
  /** Who made it: a person, or a model. */
  by: "person" | "model";
  review: Review;
}

/**
 * What a passage's permission lets the game show: `text`, the original and its readings, or
 * `reference`, its source and credit only. A passage under `reference` carries neither text.
 */
export type Permission = "text" | "reference";

/**
 * The action that enacts a passage: work solved, an ending reached, or an attempt failed by a hazard,
 * an interaction, an arrival, a mover or a sweep. Once enacted, a passage is kept in the playthrough's kept part, so a
 * restore leaves it listed and a save brings it back.
 */
export type Enactment = { solved: Id } | { ending: Id } | { failed: Id };

/**
 * A passage of the tale, which the level shows once Elli has acted out its moment, or which she reads
 * in a book: the original in its own spelling, readings of it, where it comes from, and what may be shown. The original and the
 * readings are kept apart from the level's own strings, and from the interface's.
 */
export interface PassageDef {
  id: Id;
  /** The action that enacts it. Left out for a passage a book holds (`BookDef`), which is seen as its page is read. */
  after?: Enactment;
  /** The original, exactly as the source spells it. Nothing on its way to the screen changes it. */
  original?: string;
  /** The original's language as a BCP 47 tag: Seto (`SETO_TAG`) by default. */
  lang?: string;
  /** Its readings, by interface language, such as `en` and `et`. */
  readings?: Readonly<Record<string, ReadingDef>>;
  /** The source's reference, as the archive gives it. */
  ref: string;
  /** Who to credit, as the source asks. */
  credit: string;
  permission: Permission;
  /** How many seconds longer it stays as a quote than its length gives it, above 0. */
  longer?: number;
  /** Marks an invented placeholder, which no tale supports. A public fixture's passages all are. */
  invented?: boolean;
}

/**
 * A whole telling, to be read once its level has ended: `tellings/ID/full.ts` exports it as `FULL`. The
 * camp shows it too, so it stands apart from the level.
 */
export interface FullTelling {
  /** What the archive calls it, in its own spelling. */
  title: string;
  /** Who told it, and the year it was written down. */
  teller: string;
  year: number;
  /** The source's reference and whom to credit, as a passage has them. */
  ref: string;
  credit: string;
  /** Who made its readings, and whether a person has checked them. */
  by: ReadingDef["by"];
  review: Review;
  /** Its scenes, each a paragraph: lines of the original with their readings in English and in Estonian. */
  scenes: readonly (readonly (readonly [original: string, en: string, et: string])[])[];
}

/**
 * Something that can differ between playthroughs and stays fixed within one, so a resume can't
 * change a puzzle. The runtime itself reads `time` (a time of day) and `weather`; a level reads its
 * own from the context.
 */
export interface VariationDef {
  id: Id;
  scope: "playthrough";
  options: readonly string[];
  default: string;
  /**
   * Only on `time`: a new playthrough starts at the player's own time of day, from the device's
   * clock, when it is one of the options, and at the default otherwise. A resume keeps its own.
   */
  localTime?: boolean;
  /**
   * What the level permits this variation to change: guides, movers (enemies) and objects
   * (obstacles), by id. Nothing else may differ between its options, and an actor, an essential
   * character, never does. The runtime's own `time` and `weather` change only the light.
   */
  changes?: readonly Id[];
}

/**
 * The trial timings of guidance, in seconds of active play since meaningful progress on the current
 * step: the small movement (`stir`), the guide (`guide`) and its one repeat (`repeat`). A relevant
 * first discovery holds the pending cue until `postpone` seconds after it, once per stage. After a
 * failure or a return, no cue starts within `grace` seconds of play going on. See ./guidance.ts.
 */
export interface GuidanceTiming {
  stir: number;
  guide: number;
  repeat: number;
  postpone: number;
  grace: number;
}

/**
 * Something that leads Elli towards a step's target, as a hare that runs ahead, stops and looks back,
 * or a bird that flies to the next opening. It never acts on anything, and nothing can act on it. It
 * runs its way, waits at its stops until Elli comes near or a while passes, then leaves by its
 * `leave` points, out of sight, and is gone.
 */
export interface GuideDef {
  id: Id;
  /** A figure of the asset library, `library:ID`, or rough boxes: one or the other. */
  asset?: AssetRef;
  /** A library figure's height in metres: 0.5 by default. */
  height?: number;
  boxes?: readonly Box[];
  /** Whether it flies, at the heights its points give, rather than running on the ground. */
  flies?: boolean;
  /**
   * For a bird that `flies`: that it comes down at each stop and stands there, as on a post or on the snow, so give
   * the stop the height of what it stands on. Without it, it waits in the air, on the wing.
   */
  lands?: true;
  /** Its way, from where it appears to where it waits nearest the target: two or more points, each in a location. */
  path: readonly Spot[];
  /**
   * That it waits at each stop for as long as it takes, until Elli has come this near, in metres, as an owl
   * on a branch by the way home. Once she has got past it, out of its reach, it goes on ahead of her too.
   * Without it, until she is within 3 m or 6 s have passed.
   */
  waits?: number;
  /** Where on its way it stops and looks back, by the points' indices. It always stops at its last. */
  stops?: readonly number[];
  /**
   * That it comes in from out of sight, from the point of its way before the first one the player sees, as from
   * behind a tree or a fence. Without it, and where they see the first of all, it is there from one moment to the next.
   */
  enters?: true;
  /** Where it goes after its last stop, out of sight: one or more points, each in a location. */
  leave: readonly Spot[];
  /** In metres a second. */
  speed: number;
}

/**
 * The small movement near a step's relevant place: a few leaves that twirl up at `at`, or with
 * `drift`, a single leaf that floats from `at` along those points. It starts only where the player
 * can see `at`.
 */
export interface StirDef {
  location: Id;
  at: Spot;
  drift?: readonly Spot[];
  /** What stirs: leaves by default. Snow whirls up and settles and sparks rise and go out, each a handful of specks, and with `drift` they go along its points one after another. */
  of?: "leaves" | "snow" | "sparks";
  /** Its CSS colour, unless it has that of leaves, snow or sparks. */
  colour?: string;
}

/**
 * A relevant first discovery or first visit, which the level designer chooses: Elli's feet in
 * `area`, or `when` holding on the world and where she stands, or both. Each counts once in a
 * playthrough. It can postpone the pending cue, once per stage, and can reveal a guide at once, as
 * on a side path, before any timed cue.
 */
export interface DiscoveryDef {
  id: Id;
  area?: Area;
  when?: (ctx: LevelContext) => boolean;
  /** A guide that runs when it is made: at once, or `after` so many seconds of play. */
  reveals?: Id;
  after?: number;
}

/**
 * Guidance for one step: while its objective is the current one and `when` holds, it is the step
 * the player is working on. Its target is where the cues lead, its clue marks the way from the
 * start, its stir draws attention after a while, and its guides lead there after longer. The first
 * step in the level's order that holds is the current one, so a level splits an encounter into steps
 * by what is solved or known. Moving from one step to another is progress, as solving work is.
 */
export interface GuidanceStepDef {
  id: Id;
  /** The encounter it guides towards. */
  objective: Id;
  /** Whether it is the step for the world now, as before or after part of the encounter: always, by default. */
  when?: (ctx: LevelContext) => boolean;
  /** Where the cues lead. An actor or an object is a target while something it offers is offered. */
  target: Target;
  /** The persistent clue: shapes and objects of the level that mark the way, there from the start. */
  clue: readonly Id[];
  stir: StirDef;
  /** The guides permitted for it, in order: the first leads, the next repeats it, and a retry moves one on. None, where the one a discovery reveals is all there is, or where nothing leads, as in a small room: then the stir comes again in their place. */
  guides: readonly Id[];
  discoveries?: readonly DiscoveryDef[];
}

/** A level's guidance: its guides, its steps, and any timings it tunes. See ./README.md, Guidance. */
export interface GuidanceDef {
  timing?: Partial<GuidanceTiming>;
  guides: readonly GuideDef[];
  steps: readonly GuidanceStepDef[];
}

/** An earlier revision whose saves this revision still restores, with an optional upgrade. */
export interface Restore {
  from: number;
  upgrade?: (world: WorldState) => WorldState;
}

/** A level. */
export interface LevelModule {
  /** The level format it was written for: `LEVEL_FORMAT`. */
  format: typeof LEVEL_FORMAT;
  /** The level's id, which is also its file's name: `ID.level.ts`. */
  id: Id;
  /** A whole number from 1, raised when a change could break a save. */
  revision: number;
  restores?: readonly Restore[];
  title: TextKey;
  /**
   * The languages its strings cover, by the interface's language ids, such as `en`, `et` and `seto`.
   * The first is the default. A string the player's language lacks shows in English, or else in the
   * default, marked as a fallback.
   */
  languages: readonly string[];
  /** Each language's strings, by key: the level's authored text. */
  strings: Readonly<Record<string, Readonly<Record<TextKey, string>>>>;
  /** Whether a person has reviewed each language's strings, by language. Unreviewed if left out. */
  review?: Readonly<Record<string, Review>>;
  /** Passages of the tale, each shown once Elli has acted out its moment, or read in a book. */
  passages?: readonly PassageDef[];
  /** The books Elli can read, each holding some of its passages. */
  books?: readonly BookDef[];
  variations?: readonly VariationDef[];
  locations: readonly LocationDef[];
  /** Where the camera turns between two locations' views, over clear ground. */
  turns?: readonly TurnDef[];
  /** Changes of light at story events and landmarks, over the playthrough's time and weather. */
  lights?: readonly LightDef[];
  /** Hearths, windows, lamps and candles, which light a room, as sun and sky don't (see `LocationDef.ceiling`). */
  sources?: readonly LightSourceDef[];
  shapes?: readonly ShapeDef[];
  /** The buildings some of its shapes belong to, from the catalogue or held for one not built yet. */
  buildings?: readonly BuildingDef[];
  /** What its country looks like: land drawn over its shapes, plants, water and backdrops. Only drawn, never solid. */
  landscape?: LandscapeDef;
  /** Draws its people and animals in their own colours and faces, and not in the one muted, dark tone the cast has otherwise. */
  detail?: true;
  actors?: readonly ActorDef[];
  objects?: readonly ObjectDef[];
  interactions?: readonly InteractionDef[];
  hazards?: readonly HazardDef[];
  /** Areas that set Elli's pace: pursuit or stealth. */
  paces?: readonly PaceDef[];
  /** The steps to solve, in order: the first unsolved is the current objective. */
  encounters?: readonly EncounterDef[];
  /** Things that move by themselves, and may catch Elli. */
  movers?: readonly MoverDef[];
  /** Things that sweep across the ground from a root, for Elli to jump over. */
  sweeps?: readonly SweepDef[];
  /** Figures that go with Elli, nearest her first as they set out. */
  companions?: readonly CompanionDef[];
  /** The basket on Elli's arm. */
  basket?: BasketDef;
  /** What happens once as Elli reaches or lands in an area. */
  arrivals?: readonly ArrivalDef[];
  /** Short staged moments, which outcomes stage. */
  moments?: readonly MomentDef[];
  /** Cues that lead the player towards the current step without solving it. None by default. */
  guidance?: GuidanceDef;
  checkpoints: readonly CheckpointDef[];
  /** The checkpoint a playthrough starts at. */
  start: Id;
  endings: readonly EndingDef[];
  /** The level's own facts as a playthrough starts. */
  facts?: Facts;
  /**
   * Sets up a playthrough once its variations are chosen, such as turning a pennant to the
   * playthrough's wind. Only its `facts`, `objects`, `companions` and `solve` apply.
   */
  begin?: (ctx: LevelContext) => Outcome;
}

/** Where an object is now, its state and its turn. */
export interface ObjectState {
  place: Place | "carried" | "gone";
  state: string;
  yaw: number;
}

/**
 * Where the thing Elli carries rested when she last picked it up, with the state and the turn it had
 * there: where it goes back to if she has to let go of it, as in water too deep to stand in.
 */
export interface Rest {
  place: Place;
  state: string;
  yaw: number;
}

/** What a companion does now, and for one that waits, where: left out where nothing says, when it waits where it stands, and after a restore by the checkpoint. */
export interface CompanionState {
  doing: CompanionDoing;
  place?: Place;
  /** For one that waits, how it stays there: standing where nothing says. */
  stays?: StaysDef;
}

/**
 * How a companion that waits stays, until it is told something else: seated, or doing one of its
 * movements where it stands, as one that lies down, or both: what it does on the seat. It doesn't step aside for Elli then.
 */
export interface StaysDef {
  /** What it sits on: a made person who can `sit`, waiting just before the seat. */
  sit?: SeatDef;
  /** The name of the movement it does, for a made person that has it. With `sit`, one that is done on a seat. */
  does?: string;
  /** With `does` alone, the way it faces, in degrees as an object's yaw: towards Elli by default. */
  yaw?: number;
}

/** The world: what a checkpoint restores. */
export interface WorldState {
  /** The object Elli carries, or null. */
  carrying: Id | null;
  /**
   * Where what she carries was last picked up from: the place of the last pick-up, so a thing put
   * down and taken again elsewhere goes back there. Left out with empty hands, for a thing handed to
   * her from nowhere, and in a save made before it was kept.
   */
  pickedUp?: Rest;
  objects: Record<Id, ObjectState>;
  /** What each companion does, by id: who is present, and who waits. Left out in a level without companions. */
  companions?: Record<Id, CompanionState>;
  /** The arrivals that have happened, by id, in order. Left out until one has. */
  arrived?: Id[];
  /** The books read to the end, by their objects' ids, in order. Left out until one has been. */
  read?: Id[];
  /** The work solved, by id, in the order it was solved. */
  solved: Id[];
  facts: Facts;
  /** The ending reached, which completes the level, or null. */
  ending: Id | null;
}

/**
 * What a checkpoint doesn't restore: what the player knows and the evidence of play, kept across
 * restores for the rest of the playthrough.
 */
export interface KeptState {
  /** Failed attempts, by the hazard, interaction, arrival, mover or sweep that failed them. */
  attempts: Record<Id, number>;
  /** How many times a checkpoint was restored after a failure. */
  restored: number;
  /** Failed attempts, by the encounter Elli was in when she failed. */
  tries: Record<Id, number>;
  /** The passages the player has seen, by id, in the order they were enacted or read. A restore keeps them. */
  passages: Id[];
}

/** A playthrough. */
export interface LevelState {
  level: Id;
  revision: number;
  /** The option chosen for each variation, fixed for the playthrough. */
  variation: Record<Id, string>;
  /** The last checkpoint reached. */
  checkpoint: Id;
  /** The world as it was at that checkpoint. */
  saved: WorldState;
  /** The world now. */
  world: WorldState;
  kept: KeptState;
}

/**
 * The last safe state of a playthrough, as plain data, for local saves to store and restore. It
 * holds the world at the last checkpoint, never the world between checkpoints.
 */
export interface LevelSave {
  format: typeof LEVEL_FORMAT;
  level: Id;
  revision: number;
  variation: Record<Id, string>;
  checkpoint: Id;
  world: WorldState;
  kept: KeptState;
}

/**
 * What a level's behaviour reads. The state is frozen: behaviour returns an `Outcome` instead of
 * changing it.
 */
export interface LevelContext {
  readonly world: WorldState;
  readonly kept: KeptState;
  readonly variation: Readonly<Record<Id, string>>;
  /** Where Elli stands as she acts, or as a mover's catch or a light is checked; null in `begin` and the other checks. */
  readonly at: Place | null;
  /** Whether the work `id` is solved. */
  solved(id: Id): boolean;
  /**
   * Where the sweep `id` is now, for an interaction's `offered` and `act`: so an outcome can keep the
   * angle it lies at, and set down there what holds it. Null in every other check, and for no such sweep.
   */
  sweep(id: Id): SweepReading | null;
  /**
   * Where the companion `id` stands now, for an interaction's `offered` and `act`, an arrival's `active`
   * and `act`, and a book's `read`: so that something can wait until everybody is there, as
   * `ctx.companion("boy")?.location === "bread-house"`. Null while it is away, for no such companion,
   * and in every other check, `begin` among them, which are asked without the people at hand.
   */
  companion(id: Id): Place | null;
}

/** What an object becomes: any of its place, its state and its turn. */
export interface ObjectChange {
  place?: Place | "carried" | "gone";
  state?: string;
  yaw?: number;
}

/** What a companion is told to do. */
export interface CompanionChange {
  doing: CompanionDoing;
  /** With `waiting`, where it goes and waits: where it stands, by default. */
  place?: Place;
  /** For one that was away, where it comes in, as out of a doorway: out of the player's sight, by default. */
  from?: Place;
  /**
   * With `waiting`, how it stays there, as seated at a table while Elli walks about, or lying down. A staged
   * moment brings it there and sits it down first. Told anything again without it, it gets up.
   */
  stays?: StaysDef;
}

/**
 * What an interaction, an arrival or a book read to its end does. Its parts apply in this order: facts, objects, companions,
 * solved work, the line to say, the ending, then the checkpoint to save at. `fail` overrides the rest: it records a failed
 * attempt and restores the last checkpoint. An object placed anywhere other than in Elli's hands is
 * no longer carried.
 */
export interface Outcome {
  /** A line to show, the visible response. */
  say?: TextKey;
  /** Facts to set, merged over the current ones. */
  facts?: Facts;
  objects?: Readonly<Record<Id, ObjectChange>>;
  /** What companions do from now on, by id: follow, wait, leave or come back. */
  companions?: Readonly<Record<Id, CompanionChange>>;
  /**
   * The moment to stage first. Everything else in the outcome takes effect together as it ends, and
   * nothing before, so nothing is ever saved halfway through it.
   */
  stage?: Id;
  /** Work to mark solved, such as an encounter's id. */
  solve?: Id;
  /** A checkpoint to save at once the change is made. */
  checkpoint?: Id;
  /** Why the attempt failed. */
  fail?: FailText;
  /**
   * How the failure shows: `slip` by default. With `consequence`, the outcome's facts and objects
   * show briefly, with why it failed, before the checkpoint comes back, and nothing of them is kept.
   */
  as?: FailureKind;
  /** The ending reached. */
  end?: Id;
}

/** Checks a module's types where it is written, and returns it unchanged, but that a basket on Elli's arm, or what a companion bears, isn't where it lies too. */
export function defineLevel(module: LevelModule): LevelModule {
  const { basket, companions, objects } = module;
  const away = new Map<Id, string[]>();
  if (basket && Array.isArray(basket.hung)) away.set(basket.object, [...basket.hung]);
  for (const c of Array.isArray(companions) ? companions : []) for (const b of c ? bearsOf(c) : []) if (b?.held) away.set(b.object, [...(away.get(b.object) ?? []), ...Object.keys(b.held)]);
  if (away.size === 0) return module;
  return { ...module, objects: objects?.map((o) => (away.has(o.id) ? { ...o, hiddenIn: [...new Set([...(o.hiddenIn ?? []), ...away.get(o.id)!])] } : o)) };
}
