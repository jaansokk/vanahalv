// How Elli reads a book: she takes it, opens it, and its lines come up a few words at a time, all its
// passages on one page wherever they fit (./bookLayout.ts), each line or few of which the player can
// turn into their reading, and she closes it and puts it back where it was. Where that stands is play's
// own, like a staged moment, and never in the playthrough's state: a reload or a restore finds the book
// where it lies, and the passages already seen kept (./state.ts `seePage`, `finishBook`). Pure, so it
// can be tested; the runtime steps it each frame and draws it. See ./README.md, Books.

import { TYPE, linesIn, unitsOf } from "./bookLayout";
import type { BookDef, Id, LevelState } from "./contract";

/**
 * How words come up, as trial values. `letter` is the seconds a letter gives a reader, so long words
 * take longer, and `least` the least a chunk takes. A pause follows a comma or the like (`clause`) and
 * the end of a sentence (`sentence`). The last of a page begins `page` seconds in at the latest, and on
 * a long page all come faster for it, well ahead of whoever reads them. A level's `pace` divides all of
 * these. `rise` is how long a chunk takes to come clear out of its smoke once it begins, at any pace,
 * and `hurry` how long the rest of a page takes once the player asks for it.
 */
export const WORDS = { most: 3, letters: 14, letter: 0.055, least: 0.45, clause: 0.2, sentence: 0.45, page: 7, rise: 1.3, hurry: 0.35 } as const;

/** How long she takes to open the book and to close it, how far a direction must be pushed for her to walk away from it, and how far, in radians, from one still held for it to be another. */
export const BOOK = { open: 0.7, close: 0.45, push: 0.5, turn: 0.65 } as const;

/** The slowest and the fastest a level may set its words (`BookDef.pace`). */
export const PACE = { least: 0.5, most: 2 } as const;

/**
 * The most letters, spaces and marks a passage in a book may have, in the original or a reading, and
 * the most lines it may take there, so that each fits a phone held sideways, 667 by 375, by itself with
 * its letters no smaller than `TYPE.least`. A longer telling takes more passages.
 */
export const PAGE_MOST = 240;
export const PAGE_LINES = 11;

/** One to three words that come up together, each with the space that follows it, `at` seconds after the page's first. */
export interface Chunk {
  words: readonly string[];
  at: number;
}

const SENTENCE_END = /[.!?…]["”“»'’)\]]*$/;
const CLAUSE_END = /[,;:–—]["”“»'’)\]]*$/;
const COMMA_END = /,["”“»'’)\]]*$/;
/** A word that goes on with the sentence before it, as “3. päeval” or “„Kas tuled?“ küsis ta” do. */
const GOES_ON = /^["”“„»«'’(\[]*\p{Ll}/u;

/**
 * `text` in groups of one to three words, which break where a clause or a line does. The groups joined
 * are the text itself, every space and line break in it, so an original stays as it is written.
 */
export function chunksOf(text: string): string[][] {
  const words = text.match(/\S+\s*/g) ?? [];
  if (words.length === 0) return [];
  words[0] = /^\s*/.exec(text)![0] + words[0];
  const chunks: string[][] = [];
  let chunk: string[] = [];
  let letters = 0;
  for (const word of words) {
    const bare = word.trim();
    // A long word after others starts a group of its own, so a group is never a line of its own.
    if (chunk.length > 0 && letters + bare.length > WORDS.letters) {
      chunks.push(chunk);
      chunk = [];
      letters = 0;
    }
    chunk.push(word);
    letters += bare.length;
    if (chunk.length === WORDS.most || SENTENCE_END.test(bare) || CLAUSE_END.test(bare) || /\n/.test(word.trimStart())) {
      chunks.push(chunk);
      chunk = [];
      letters = 0;
    }
  }
  if (chunk.length > 0) chunks.push(chunk);
  return chunks;
}

/**
 * `text` in phrases, each a part of a sentence as far as its comma or its end, or a whole sentence
 * without one. Each pairs with its own in the reading, and one that fills its lines turns by itself
 * (`unitsOf` in ./bookLayout.ts). The phrases joined are the text itself.
 */
export function phrasesOf(text: string): string[] {
  const words = text.match(/\s*\S+\s*/g) ?? [];
  const phrases: string[] = [];
  let phrase = "";
  words.forEach((word, i) => {
    phrase += word;
    const bare = word.trim();
    const next = words[i + 1];
    if (next === undefined || COMMA_END.test(bare) || (SENTENCE_END.test(bare) && !GOES_ON.test(next.trim()))) {
      phrases.push(phrase);
      phrase = "";
    }
  });
  return phrases;
}

/** A phrase of the words that come up on a page, the original's unless the player reads the reading alone, and the same phrase in the reading it turns into, or null where it turns into none. */
export interface Phrase {
  original: string;
  reading: string | null;
}

/**
 * A page's phrases, each with its reading's: `cut` as the level cuts the reading, or where the
 * reading's own commas and ends fall. Where the two don't come to as many, which the validator
 * refuses in a book, the page is one phrase.
 */
export function pairPhrases(original: string, reading: string | null, cut?: readonly string[]): Phrase[] {
  const own = phrasesOf(original);
  if (reading === null) return own.map((o) => ({ original: o, reading: null }));
  const its = cut ?? phrasesOf(reading);
  return own.length === its.length ? own.map((o, i) => ({ original: o, reading: its[i]! })) : [{ original, reading }];
}

/** How many lines a passage takes in a book, about: where its lines are as long as they may be, as on a phone held sideways. */
export const linesOf = (phrases: readonly Phrase[]): number => linesIn(unitsOf(phrases, TYPE.line));

/** A page's words and when each group comes up, and when the last has come clear. */
export interface PagePlan {
  chunks: readonly Chunk[];
  seconds: number;
}

/** When each group of words comes up, at `pace`, of a page's `lines` one after another. No group goes on over a line's end. */
export function planPage(lines: readonly string[], pace = 1): PagePlan {
  let at = 0;
  let last = 0;
  const chunks = lines.flatMap(chunksOf).map((words): Chunk => {
    const bare = words.join("").trim();
    const chunk = { words, at };
    last = at;
    at += Math.max(WORDS.least, bare.replace(/\s/g, "").length * WORDS.letter) + (SENTENCE_END.test(bare) ? WORDS.sentence : CLAUSE_END.test(bare) ? WORDS.clause : 0);
    return chunk;
  });
  const faster = pace * Math.max(1, last / WORDS.page);
  return { chunks: chunks.map((c) => ({ ...c, at: c.at / faster })), seconds: chunks.length === 0 ? 0 : last / faster + WORDS.rise };
}

/** How long after a unit's old words begin to go into the smoke the new begin to come out of it, in seconds: they lie in the same place, and would be read through each other. */
export const TURN_AFTER = 0.4;

export type Side = "original" | "reading";

/** Which language a unit shows, which it is turning to, or null at rest, and whether it is on its way back, as when the pointer left before it had turned. */
export interface PhraseTurn {
  face: Side;
  to: Side | null;
  back: boolean;
}

export const AT_REST: PhraseTurn = { face: "original", to: null, back: false };

/** The turn once the player wants to see `want`: it begins, goes on, or goes back the way it came. */
export function turnTowards(turn: PhraseTurn, want: Side): PhraseTurn {
  if (turn.to === null) return want === turn.face ? turn : { ...turn, to: want };
  return (turn.back ? turn.face : turn.to) === want ? turn : { ...turn, back: !turn.back };
}

/** The turn once its words are still. */
export const turned = (turn: PhraseTurn): PhraseTurn => ({ face: turn.back || turn.to === null ? turn.face : turn.to, to: null, back: false });

/** How many of a page's groups have begun to come up `t` seconds in. */
export function comeUp(plan: PagePlan, t: number): number {
  let n = 0;
  while (n < plan.chunks.length && plan.chunks[n]!.at <= t) n += 1;
  return n;
}

/**
 * Where she is with a book: her hand on its way to it (`taking`), opening it, reading a page, closing
 * it, or putting it back.
 */
export type ReadingPhase = "taking" | "opening" | "reading" | "closing" | "putting";

/** The passages on each of a book's pages. */
export type Pages = readonly (readonly Id[])[];

/** A book being read, `t` seconds into its phase. */
export interface Reading {
  book: Id;
  /** One page wherever the book fits the screen. */
  pages: Pages;
  page: number;
  phase: ReadingPhase;
  t: number;
  /** How long the page's words have been coming up, in seconds. It stops where she closes the book. */
  words: number;
  /** Whether she holds it, as from her hand reaching it until it is back. */
  inHands: boolean;
  /** When the page's words were all up, in its own seconds, or null while they come. */
  full: number | null;
  /** Whether the player asked for the rest of the page at once. */
  hurried: boolean;
  /** The way the player was pushing as she reached for it, while they still push, or null. Only a push another way is a new one. */
  held: Push | null;
}

/** The way a direction is pushed, and how far, from 0 to 1. */
export interface Push {
  x: number;
  y: number;
}

/** What reading does that play acts on: a passage came up in full, she puts the book back, or it is back and she is done. */
export type ReadingEvent = { kind: "seen"; passage: Id } | { kind: "put" } | { kind: "done" };

export interface ReadingStep {
  /** Null once she is done. */
  reading: Reading | null;
  events: ReadingEvent[];
}

/** She reaches for `book`, set in `pages`: it opens at the first with a passage the player hasn't seen, or at its first if all have been. */
export function openBook(book: BookDef, state: LevelState, pages: Pages = [book.passages]): Reading {
  const unseen = pages.findIndex((page) => page.some((id) => !state.kept.passages.includes(id)));
  return { book: book.object, pages, page: Math.max(0, unseen), phase: "taking", t: 0, words: 0, inHands: false, full: null, hurried: false, held: null };
}

/**
 * The book set anew in `pages`, as when a phone is turned round: she reads on where she was. Where that
 * page now holds other passages, its words come up again. So do they where the player chose to read it in
 * other words, `reworded`, before they were all up: the time the old ones took says nothing of the new.
 * A page that was up stays up.
 */
export function setAnew(r: Reading, pages: Pages, reworded = false): Reading {
  const was = r.pages[r.page]!;
  const page = Math.max(0, pages.findIndex((p) => p.includes(was[0]!)));
  const same = pages[page]!.length === was.length && pages[page]!.every((id, i) => id === was[i]);
  return { ...r, pages, page, ...(same && !(reworded && r.full === null) ? {} : { words: 0, full: null, hurried: false }) };
}

/** The passages on her page, as play hears that they have been seen. */
const seenNow = (r: Reading): ReadingEvent[] => r.pages[r.page]!.map((passage) => ({ kind: "seen", passage }));

const go = (r: Reading, phase: ReadingPhase): Reading => ({ ...r, phase, t: 0 });
const unchanged = (reading: Reading): ReadingStep => ({ reading, events: [] });

/** Her hand has it. */
export const taken = (r: Reading): Reading => ({ ...r, inHands: true });
/** It is back where it lay. */
export const putBack = (r: Reading): Reading => ({ ...r, inHands: false });

/** She closes it, as with Esc or by walking away: nothing while she reaches for it or is already putting it back. */
export function closeBook(r: Reading): Reading {
  return r.phase === "opening" || r.phase === "reading" ? go(r, "closing") : r;
}

/**
 * Interact while she reads: with words still to come, the rest of the page at once, then the next page,
 * and after the last the book closes. A press right after the first waits for the words it asked for,
 * so pressing twice never turns a page nobody has seen.
 */
export function pressReading(r: Reading): ReadingStep {
  if (r.phase !== "reading") return unchanged(r);
  if (r.full === null) return { reading: { ...r, full: r.words, hurried: true }, events: seenNow(r) };
  if (r.hurried && r.words - r.full < WORDS.hurry) return unchanged(r);
  if (r.page + 1 < r.pages.length) return unchanged({ ...go(r, "reading"), page: r.page + 1, words: 0, full: null, hurried: false });
  return unchanged(closeBook(r));
}

/** What a frame tells the reading: how long the page's words take, which way a direction is pushed, and whether she still reaches for the book or its place. */
export interface ReadingFrame {
  seconds: number;
  push: Push;
  reaching: boolean;
}

/** The reading `dt` seconds on. */
export function stepReading(was: Reading, dt: number, { seconds, push, reaching }: ReadingFrame): ReadingStep {
  const far = Math.hypot(push.x, push.y);
  const reached = was.phase === "taking" && was.t === 0;
  const held = far < BOOK.push / 2 ? null : reached ? { x: push.x, y: push.y } : was.held;
  const r: Reading = { ...was, t: was.t + dt, held };
  // She walks away: a direction pushed since she reached for it, not the one still held from the way there.
  const another = !held || Math.abs(Math.atan2(held.x * push.y - held.y * push.x, held.x * push.x + held.y * push.y)) > BOOK.turn;
  if (far >= BOOK.push && another && closeBook(r) !== r) return unchanged(closeBook(r));
  switch (r.phase) {
    case "taking":
      if (reaching) return unchanged(r);
      // Her hand came to nothing, as when what she reached for is gone: there is nothing to read.
      return r.inHands ? unchanged(go(r, "opening")) : { reading: null, events: [{ kind: "done" }] };
    case "opening":
      return unchanged(r.t >= BOOK.open ? go(r, "reading") : r);
    case "reading": {
      const words = r.words + dt;
      return r.full === null && words >= seconds ? { reading: { ...r, words, full: words }, events: seenNow(r) } : unchanged({ ...r, words });
    }
    case "closing":
      return r.t >= BOOK.close ? { reading: go(r, "putting"), events: [{ kind: "put" }] } : unchanged(r);
    case "putting":
      return reaching ? unchanged(r) : { reading: null, events: [{ kind: "done" }] };
  }
}

/** What Interact does now, as the runtime's prompt says it, or null while it does nothing. */
export function readingPrompt(r: Reading): "@page-show" | "@page-turn" | "@book-close" | null {
  if (r.phase !== "reading") return null;
  if (r.full === null) return "@page-show";
  return r.page + 1 < r.pages.length ? "@page-turn" : "@book-close";
}

/** What the screen shows of a reading, but for how far its words have come: it changes a few times a page, never each frame. */
export interface ReadingShown {
  book: Id;
  /** The passages on the page, the same array for as long as the page is. */
  passages: readonly Id[];
  /** The page's number, from 1, of how many. */
  page: number;
  pages: number;
  phase: ReadingPhase;
  inHands: boolean;
  /** Whether the rest came up at once, as the player asked. */
  hurried: boolean;
  full: boolean;
}

/** What `r` shows. */
export const shownOf = (r: Reading): ReadingShown => ({ book: r.book, passages: r.pages[r.page]!, page: r.page + 1, pages: r.pages.length, phase: r.phase, inHands: r.inHands, hurried: r.hurried, full: r.full !== null });

/**
 * How many of the page's groups of words, planned as `plan`, have come up out of their smoke: none
 * before she reads, all once the page is up, and where the player hurried it, those that had by then.
 */
export function wordsUp(r: Reading, plan: PagePlan): number {
  if (r.phase === "taking" || r.phase === "opening") return 0;
  return r.full !== null && !r.hurried ? plan.chunks.length : comeUp(plan, r.full ?? r.words);
}

/** Whether two showings are the same to the screen. */
export const sameShown = (a: ReadingShown | null, b: ReadingShown | null): boolean =>
  a === b || (a !== null && b !== null && (Object.keys(a) as (keyof ReadingShown)[]).every((k) => a[k] === b[k]));

/** The book's state as it is drawn while she has it: open from when she opens it until she closes it. */
export const bookState = (r: Reading): "open" | "closed" => (r.phase === "opening" || r.phase === "reading" ? "open" : "closed");
