// What a made asset is: a thing, a place or a person built in code after the sources its credits
// list, for the levels and the gallery. The things and places each group builds are in ./things,
// one file a group, and the catalogue (./catalogue.ts) finds them there. See ./README.md.

import type { Setting } from "../backdrops";
import type { PersonDesign } from "../figures/person";
import type { Downhill, HaftDef } from "../level/contract";
import type { Drawn, V3 } from "./kit";

/** A photograph, drawing, plan or video an asset follows, and what was taken from it. Only what was followed, not what was looked at. */
export interface Reference {
  /** As its page gives it, in its own language, with its number in a collection where it has one. */
  title: string;
  /** Who made it, as its page says, or "maker not stated". */
  maker: string;
  /** As its page gives it, or "undated". */
  year: string;
  /** The museum, archive or site it is in. */
  collection: string;
  /** The page it is on, not the picture's own file. */
  url: string;
  /** As its page states it, or "none stated". */
  licence: string;
  /** What the asset takes from it. */
  took: string;
}

/** Where a part of an asset is in one of its states, from where it was built. */
export interface PartPose {
  /** How far it moves, in metres. */
  at?: V3;
  /** How far it turns, in radians about x, y and z, about `about`. */
  turn?: V3;
  /** The point it turns and grows about: the asset's origin by default. */
  about?: V3;
  /** How large it is, against how it was built. */
  scale?: number | V3;
  /** It isn't there. It goes as the change ends, from where it is, or on the way to a place this pose says. */
  hidden?: boolean;
  /** How far off the straight line the part goes half-way to this pose, in metres, where it goes over something on its way: straight by default. */
  arc?: V3;
  /** How strongly the light it lays over things shines (./surfaces.ts `lightens`), from 0, none, to 1, by default. */
  light?: number;
}

/**
 * How a part keeps moving while its asset stays in a state: there and back round the place the state
 * has it, as a sleeper's breath or a shaken bough. Small, and only to be seen: its body doesn't move.
 */
export interface Stir {
  /** Seconds there and back. */
  every: number;
  /** How far it goes to either side, in metres. */
  at?: V3;
  /** How far it turns to either side, in radians about x, y and z, about the point its pose turns it about. */
  turn?: V3;
  /** How much it swells and shrinks, as a share of its size. */
  swell?: number;
  /** How far on it is when the others start, as a share of `every`, so that not all go together. */
  on?: number;
  /** Seconds from one blink to the next, about, for a pair of eyes: it is drawn down to a slit for a moment, about the point its pose turns it about. */
  blink?: number;
}

/** One of an asset's states, such as `open`: what each part does that differs from how it was built. */
export interface MadeState {
  /** What the gallery's button says. */
  label: string;
  parts?: Readonly<Record<string, PartPose>>;
  /** How long the change into it takes, in seconds: 0.6 by default. */
  seconds?: number;
  /** How long it takes for a part that needs longer or shorter than the rest, in seconds, as a pond fills again long after its gate has dropped. */
  takes?: Readonly<Record<string, number>>;
  /**
   * A way of its own for a part on its way into this state from `was`, with `u` of its seconds gone, from
   * 0 to 1: where it is by then, in place of straight there and eased. For a pole that has to go up past
   * the fork it comes to lie in, or a thing that falls and bounces. Null where it has none from there.
   */
  goes?: Readonly<Record<string, (u: number, was: string) => PartPose | null>>;
  /** How long a part waits before it sets off, in seconds, so that one thing happens after another. None by default. */
  waits?: Readonly<Record<string, number>>;
  /** Parts that keep moving in it. They hold still under reduced motion, so the poses alone have to say it. */
  stirs?: Readonly<Record<string, Stir>>;
}

/** Where one piece of a swarm is: its middle, its turn as a quaternion, and its size against how it was drawn. */
export interface PiecePose {
  at: V3;
  turn: readonly [x: number, y: number, z: number, w: number];
  size?: number | V3;
}

/** What a thing was doing as its state changed: how long it had been in which, and where the thing itself stood, from where it stands now: moved by `at` and turned by `yaw`, in radians. */
export interface Before {
  state: string;
  seconds: number;
  at: V3;
  yaw: number;
}

/**
 * Many pieces that go each their own way, as the planks of something that comes apart: more of them
 * than there could be parts, since all of a kind are drawn at once. They only show: what they do is no
 * part of the asset's body.
 */
export interface Swarm {
  /** Its kinds of piece, each drawn about its own middle in one surface. Piece `i` is of kind `i` modulo how many there are. */
  kinds: () => Drawn[];
  count: number;
  /** Where piece `i` is, `seconds` after the asset came into `state`. */
  at: (i: number, state: string, seconds: number) => PiecePose;
  /** How far piece `i` has come from where it was to there, with `u` of the state's seconds gone, both from 0 to 1. All at once and eased, by default. */
  comes?: (i: number, state: string, u: number) => number;
  /**
   * Where piece `i` is on its own way from `was` into `state`, with `u` of the state's seconds gone, from 0 to 1, in
   * place of straight there by `comes`: as a duck that turns to where it goes, and swims there. Null where it has none.
   */
  goes?: (i: number, state: string, u: number, was: Before) => PiecePose | null;
  /** The states the pieces are seen in. Going to another, they are seen until they have come to where that has them. */
  shownIn: readonly string[];
  /** The states they go on moving in, and for how many seconds: `Infinity` for as long as it lasts. Under reduced motion they are where they would come to at once. */
  moving?: Readonly<Record<string, number>>;
}

/**
 * A box of the asset's body, which Elli can't pass: its middle and size, in the asset's own space.
 * Rough is right: it is what she walks into and stands on, not what is drawn.
 */
export interface BodyBox {
  at: V3;
  size: V3;
  /** The states it is there in: every one by default. */
  in?: readonly string[];
  /** Ground, for a place: a slope whose top falls one way, an edge she can catch, or water. It is there in every state. */
  slope?: { down: Downhill; degrees: number };
  grip?: "ledge" | "branch";
  water?: boolean;
}

export type MadeCategory = "prop" | "building" | "foliage" | "terrain";

/** What a made thing and a made person have in common: a name, a place in the gallery, and credits. */
export interface MadeAbout {
  /** Lowercase words with hyphens: a level names it `made:ID`. */
  id: string;
  name: string;
  settings: readonly Setting[];
  /** What it follows. Empty only for a design of our own, which `guessed` then says. */
  references: readonly Reference[];
  /** What was changed from the references, or simplified. */
  changed: string;
  /** What no reference shows, and was guessed or designed. */
  guessed: string;
  /** A limit on where it may stand, where it differs from the usual (./catalogue.ts `STATUS`). */
  status?: string;
}

/** A thing or a place. Its origin is on the ground in the middle of its base, y is up, and its front faces +z. */
export interface MadeThing extends MadeAbout {
  category: MadeCategory;
  /** Builds its pieces, the same each time. The catalogue keeps what it builds. */
  draw: () => Drawn[];
  /** Its states, the first of them how it starts. One, `rest`, by default. */
  states?: Readonly<Record<string, MadeState>>;
  /** What blocks Elli. What she carries has one box round it, which her hands go to the sides of. */
  body: readonly BodyBox[];
  /** Whether it is something Elli can carry: at most 0.33 m across and 0.25 m high where her hands go, unless it is long. */
  carry?: boolean;
  /**
   * Where her two palms go on it, for something not held by its sides, as a staff or a handle: her left
   * hand on +x. No further from the middle than 0.2 m, since her arms are short.
   */
  hands?: { l: V3; r: V3 };
  /** For a tool with a long handle, which she carries by her side in one hand and strikes with in both (../level/contract.ts). */
  haft?: HaftDef;
  /** Parts that flicker, as flames do. */
  flickers?: readonly string[];
  /** The part that Elli turns as she bores with it (../level/work.ts `boredAt`). */
  cranked?: Cranked;
  /** Many small pieces it comes apart into, or is made of. */
  swarm?: Swarm;
}

/**
 * A part Elli turns with her two hands, about the line through `about` along `out`, which points to
 * her. She turns it once round, so that it then lies as its state has it.
 */
export interface Cranked {
  part: string;
  about: V3;
  out: V3;
}

/** Metres a second, and so on, are the level's to say: a movement here is only what a figure can do. */
export interface MadeMove {
  /** What the gallery's button says. */
  label: string;
  /** Whether it goes round again, as a walk does. Otherwise it holds its last moment. */
  loops: boolean;
  /** Where the body is when it ends on the ground, as lying does. Without it the person counts as an upright post. */
  lies?: Lying;
  /** How high the seat is that it ends on, in metres, as sitting does. */
  seat?: number;
  /** It is done with both arms alone and nothing of its own in them, so a companion can bear something by it (../level/bearing.ts). */
  arms?: true;
  /** It is done with the arms alone and something of its own in the hand, so it goes on while the person walks. */
  onTheGo?: true;
}

/** The box round a body on the ground, arms and what fell from the hands left out: from and to across, up and along, in shares of the person's height, from their place and facing +z. */
export interface Lying {
  x: readonly [number, number];
  y: number;
  z: readonly [number, number];
}

/** A person, or something in a person's shape, on the skeleton the cast shares with Elli. */
export interface MadeFigure extends MadeAbout {
  category: "character";
  /** Which muted material it shows in (../casting.ts). */
  kind: "human" | "supernatural";
  /** How tall it stands, in metres, headgear left out. */
  height: number;
  /** What it can do, `stand` first. */
  moves: Readonly<Record<string, MadeMove>>;
  /** The whole of who it is: its proportions, what it wears, how it goes and how it does each movement (../figures/person.ts). */
  design: PersonDesign;
}
