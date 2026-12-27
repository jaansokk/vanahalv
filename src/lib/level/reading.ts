// How Elli reads a book: she takes it, opens it, its lines come up a few words at a time, one passage
// to a page, and she closes it and puts it back where it was. Where that stands is play's own, like a
// staged moment, and never in the playthrough's state: a reload or a restore finds the book where it
// lies, and the pages already seen kept (./state.ts `seePage`, `finishBook`). Pure, so it can be
// tested; the runtime steps it each frame and draws it. See ./README.md, Books.

import type { BookDef, Id, LevelState } from "./contract";

/**
 * How words come up, as trial values. `letter` is the seconds a letter gives a reader, so long words
 * take longer, and `least` the least a chunk takes. A pause follows a comma or the like (`clause`) and
 * the end of a sentence (`sentence`). A level's `pace` divides all of these. `rise` is how long a
 * chunk takes to come clear out of its smoke once it begins, at any pace, and `hurry` how long the
 * rest of a page takes once the player asks for it.
 */
export const WORDS = { most: 3, letters: 14, letter: 0.055, least: 0.45, clause: 0.2, sentence: 0.45, rise: 1.3, hurry: 0.35 } as const;

/** How long she takes to open the book and to close it, how far a direction must be pushed for her to walk away from it, and how far, in radians, from one still held for it to be another. */
export const BOOK = { open: 0.7, close: 0.45, push: 0.5, turn: 0.65 } as const;

/** The slowest and the fastest a level may set its words (`BookDef.pace`). */
export const PACE = { least: 0.5, most: 2 } as const;

/**
 * The most letters, spaces and marks a page's text may have, the original or a reading of it, so that
 * both stand whole beside each other on a phone held sideways, 667 by 375 (../../styles.css,
 * .book-page). A longer telling takes more pages.
 */
export const PAGE_MOST = 240;

/**
 * The most lines it may take there, and how many letters fit on one: a verse in short lines needs
 * more room than its letters do.
 */
export const PAGE_LINES = 8;
const LINE = 40;

/** How many lines `text` takes on a phone held sideways, about: each of its own, and what runs over. */
export const linesOf = (text: string): number => text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / LINE)), 0);

/** One to three words that come up together, each with the space that follows it, `at` seconds after the page's first. */
export interface Chunk {
  words: readonly string[];
  at: number;
}

const SENTENCE_END = /[.!?…]["”“»'’)\]]*$/;
const CLAUSE_END = /[,;:–—]["”“»'’)\]]*$/;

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

/** A page's words and when each group comes up, and when the last has come clear. */
export interface PagePlan {
  chunks: readonly Chunk[];
  seconds: number;
}

/** When each group of `text`'s words comes up, at `pace`. */
export function planPage(text: string, pace = 1): PagePlan {
  let at = 0;
  let last = 0;
  const chunks = chunksOf(text).map((words): Chunk => {
    const bare = words.join("").trim();
    const chunk = { words, at };
    last = at;
    at += (Math.max(WORDS.least, bare.replace(/\s/g, "").length * WORDS.letter) + (SENTENCE_END.test(bare) ? WORDS.sentence : CLAUSE_END.test(bare) ? WORDS.clause : 0)) / pace;
    return chunk;
  });
  return { chunks, seconds: chunks.length === 0 ? 0 : last + WORDS.rise };
}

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

/** A book being read, `t` seconds into its phase. */
export interface Reading {
  book: Id;
  pages: readonly Id[];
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

/** What reading does that play acts on: a page came up in full, she puts the book back, or it is back and she is done. */
export type ReadingEvent = { kind: "seen"; passage: Id } | { kind: "put" } | { kind: "done" };

export interface ReadingStep {
  /** Null once she is done. */
  reading: Reading | null;
  events: ReadingEvent[];
}

/** She reaches for `book`: it opens at its first page the player hasn't seen, or at its first page if all have been. */
export function openBook(book: BookDef, state: LevelState): Reading {
  const unseen = book.passages.findIndex((id) => !state.kept.passages.includes(id));
  return { book: book.object, pages: book.passages, page: Math.max(0, unseen), phase: "taking", t: 0, words: 0, inHands: false, full: null, hurried: false, held: null };
}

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
  if (r.full === null) return { reading: { ...r, full: r.words, hurried: true }, events: [{ kind: "seen", passage: r.pages[r.page]! }] };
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
      return r.full === null && words >= seconds ? { reading: { ...r, words, full: words }, events: [{ kind: "seen", passage: r.pages[r.page]! }] } : unchanged({ ...r, words });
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
  passage: Id;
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
export const shownOf = (r: Reading): ReadingShown => ({ book: r.book, passage: r.pages[r.page]!, page: r.page + 1, pages: r.pages.length, phase: r.phase, inHands: r.inHands, hurried: r.hurried, full: r.full !== null });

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
