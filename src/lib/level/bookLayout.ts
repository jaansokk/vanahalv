// How a book's text stands on the screen: all of it at once in the top two thirds, as large as it fits,
// in lines that turn whole. A unit is what turns between the original and its reading: a phrase that
// fills a line by itself, or the sentence it is in, over one line or several. Nothing else stands on a
// unit's lines, and both its languages are broken into as many, so the two lie in one place with no
// gap beside or between them. Pure, so it can be tested: the browser measures the words
// (../../ui/serif.ts). See ./README.md, Books.

import type { Id } from "./contract";
import type { Phrase } from "./reading";

/** How wide `text` is on one line, in the size of its letters. */
export type Measure = (text: string) => number;

/** About how wide a letter of the serif is, where nothing can measure it: a little over the 0.42 that the tellings' passages come to in Sorts Mill Goudy. */
const LETTER = 0.44;
export const roughly: Measure = (text) => text.length * LETTER;

/**
 * How the text is set, as trial values. `least` is the smallest the letters may be, in pixels, `line`
 * the longest line, and `airy` and `close` a line's height and the room between two passages, all in
 * the letters' size. The lines stand close only where the book would otherwise go on to another page.
 * A phrase stands by itself where each of its languages fills at least `full` of its lines.
 */
export const TYPE = { least: 15, line: 36, full: 0.36, airy: { lead: 1.4, gap: 0.45 }, close: { lead: 1.28, gap: 0.22 } } as const;

/** How the lines stand: a line's height and the room between two passages, in the letters' size. */
export interface Leading {
  lead: number;
  gap: number;
}

/** Words that turn together: the original's lines and as many of its reading's, or null where there is none. Joined, each is its text, every space in it. */
export interface Unit {
  original: readonly string[];
  reading: readonly string[] | null;
}

/** A passage of a book, in its phrases. */
export interface PassageText {
  passage: Id;
  phrases: readonly Phrase[];
}

/** What stands on the screen at once: some of the book's passages, each in its units. */
export interface BookLeaf {
  passages: readonly Id[];
  units: readonly (readonly Unit[])[];
}

/** A whole book as it is set: the size of its letters, in pixels, how its lines stand, and its pages, one wherever it fits. */
export interface BookLayout extends Leading {
  size: number;
  leaves: readonly BookLeaf[];
}

/** The room there is for it on the screen, in pixels, clear of the screen's edges, and the largest its letters may be there. */
export interface BookRoom {
  side: number;
  top: number;
  foot: number;
  width: number;
  height: number;
  most: number;
}

/** How much of a line's width a unit keeps clear at its two ends together, in the letters' size (../../styles.css, .book-unit). */
const ENDS = 0.8;

/** The share of the screen's height, from its top, that is the page's. Elli stands reading in the rest. */
export const PAGE_SHARE = 0.67;

/** The room for a book on a screen `width` by `height`, of which `sides` at the left and the right are a phone's camera's. */
export function bookRoom(width: number, height: number, sides = 0): BookRoom {
  const upright = width <= 640 && height > width;
  const low = height <= 480;
  // Clear of the menu's button: beside the words, or on a phone held upright over them.
  const side = (upright ? 18 : low ? 50 : 76) + sides;
  const top = upright ? 58 : low ? 8 : 28;
  const foot = low ? 0 : 12;
  const most = Math.min(28, Math.max(18, Math.min(width * 0.0175, height * 0.0275)));
  return { side, top, foot, width: width - 2 * side, height: height * PAGE_SHARE - top - foot, most };
}

interface Word {
  text: string;
  /** Its letters' width, and with the space after it. */
  wide: number;
  far: number;
  /** Whether a line of the source ends with it, and whether a clause does. */
  ends: boolean;
  clause: boolean;
}

function wordsOf(text: string, measure: Measure): Word[] {
  const words = text.match(/\S+\s*/g) ?? [];
  if (words.length > 0) words[0] = /^\s*/.exec(text)![0] + words[0];
  return words.map((word) => {
    const bare = word.trim();
    const after = /\s*$/.exec(word)![0];
    const wide = measure(bare);
    return { text: word, wide, far: wide + measure(after.replace(/\n/g, "")), ends: after.includes("\n"), clause: /[,;:.!?…–—]["”“»'’)\]]*$/.test(bare) };
  });
}

const widthOf = (words: readonly Word[]): number => words.reduce((sum, w, i) => sum + (i < words.length - 1 ? w.far : w.wide), 0);

/** The fewest lines of at most `line` that `words` take. */
function fewest(words: readonly Word[], line: number): number {
  let lines = 0;
  let at = Infinity;
  for (const w of words) {
    if (at + w.wide > line) {
      lines += 1;
      at = 0;
    }
    at = w.ends ? Infinity : at + w.far;
  }
  return lines;
}

/** How much a line that ends within a clause costs, against lines that are uneven. */
const WITHIN = 0.1;

/** `words` in `count` lines as even as can be, rather broken where a clause ends, or in fewer where there aren't as many words. */
function broken(words: readonly Word[], count: number, line: number): string[] {
  const n = words.length;
  const even = widthOf(words) / count;
  // The cheapest way to set the first j words in k lines, and where its last line begins.
  let best: ({ cost: number; starts: number[] } | null)[] = [{ cost: 0, starts: [] }, ...Array<null>(n).fill(null)];
  let whole: number[] | null = null;
  for (let k = 0; k < count; k++) {
    const next: typeof best = Array<null>(n + 1).fill(null);
    for (let i = 0; i < n; i++) {
      const before = best[i];
      if (!before) continue;
      let at = 0;
      for (let j = i; j < n; j++) {
        const w = words[j]!;
        if (j > i && at + w.wide > line) break;
        const wide = at + w.wide;
        const cost = before.cost + (wide / even - 1) ** 2 + (j < n - 1 && !w.clause ? WITHIN : 0);
        if (!next[j + 1] || cost < next[j + 1]!.cost) next[j + 1] = { cost, starts: [...before.starts, i] };
        if (w.ends) break;
        at += w.far;
      }
    }
    best = next;
    if (best[n]) whole = best[n].starts;
  }
  const starts = whole ?? [0];
  return starts.map((from, k) => words.slice(from, starts[k + 1] ?? n).map((w) => w.text).join(""));
}

/** One phrase or several on, in both languages. */
interface Joined {
  original: Word[];
  reading: Word[] | null;
  lines: number;
}

function join(phrases: readonly Phrase[], line: number, measure: Measure): Joined {
  const original = wordsOf(phrases.map((p) => p.original).join(""), measure);
  const read = phrases.every((p) => p.reading !== null) ? wordsOf(phrases.map((p) => p.reading).join(""), measure) : null;
  return { original, reading: read, lines: Math.max(1, fewest(original, line), read ? fewest(read, line) : 0) };
}

const full = ({ original, reading, lines }: Joined, line: number): boolean => [original, reading ?? original].every((side) => widthOf(side) >= TYPE.full * line * lines);

/** Where a phrase ends its sentence, or a line of the source, and so is never joined with the next: any but at a comma. */
const ends = ({ original }: Phrase): boolean => /\n\s*$/.test(original) || !/,["”“»'’)\]]*$/.test(original.trim());

/**
 * `phrases` in units that fill lines of at most `line`: each phrase by itself where it fills its lines,
 * and otherwise with its neighbours, up to the whole sentence, which may be short. Of the ways there
 * are, the one of the fewest lines, and of those the one that turns in the most parts.
 */
export function unitsOf(phrases: readonly Phrase[], line: number, measure: Measure = roughly): Unit[] {
  const units: Unit[] = [];
  let from = 0;
  phrases.forEach((phrase, last) => {
    if (!ends(phrase) && last < phrases.length - 1) return;
    const sentence = phrases.slice(from, last + 1);
    from = last + 1;
    const n = sentence.length;
    const best: ({ lines: number; parts: Joined[] } | null)[] = [{ lines: 0, parts: [] }, ...Array<null>(n).fill(null)];
    for (let j = 1; j <= n; j++) {
      for (let i = 0; i < j; i++) {
        const before = best[i];
        if (!before) continue;
        const part = join(sentence.slice(i, j), line, measure);
        if (!(i === 0 && j === n) && !full(part, line)) continue;
        const [lines, was] = [before.lines + part.lines, best[j]];
        if (!was || lines < was.lines || (lines === was.lines && before.parts.length + 1 > was.parts.length)) best[j] = { lines, parts: [...before.parts, part] };
      }
    }
    for (const { original, reading, lines } of best[n]!.parts) units.push({ original: broken(original, lines, line), reading: reading && broken(reading, lines, line) });
  });
  return units;
}

/** How many lines `units` take. */
export const linesIn = (units: readonly Unit[]): number => units.reduce((sum, u) => sum + Math.max(u.original.length, u.reading?.length ?? 0), 0);

/** Every word that comes up in a book set as `layout`, whatever lines and pages they are in. It is the same for the same words on any screen. */
export const wordsIn = (layout: BookLayout): string => layout.leaves.flatMap((leaf) => leaf.units.flat().flatMap((u) => u.original)).join("");

/** How high passages of so many lines each stand, one under another, in the size of their letters. */
const highOf = (lines: readonly number[], { lead, gap }: Leading): number => lines.reduce((sum, n) => sum + n * lead, 0) + Math.max(0, lines.length - 1) * gap;

/** `lines` cut into `count` runs, the highest of them as low as can be, as where each run begins. */
function shared(lines: readonly number[], count: number): number[] {
  const highest = (starts: readonly number[]) => Math.max(...starts.map((from, k) => highOf(lines.slice(from, starts[k + 1] ?? lines.length), TYPE.airy)));
  const ways = (from: number, left: number): number[][] => (left === 1 ? [[from]] : Array.from({ length: Math.max(0, lines.length - from - left + 1) }, (_, i) => from + 1 + i).flatMap((next) => ways(next, left - 1).map((rest) => [from, ...rest])));
  return ways(0, count).reduce((best, way) => (highest(way) < highest(best) ? way : best));
}

/**
 * A book's `passages` set in `room`: all of them on one page, as large as fits. Only where the letters
 * would have to be smaller than `TYPE.least` does it go on to a further page, between two passages,
 * and then no page is much fuller than another.
 */
export function layoutBook(passages: readonly PassageText[], room: BookRoom, measure: Measure = roughly): BookLayout {
  const largest = Math.floor(room.most * 2) / 2;
  const ways = [...Array.from({ length: Math.floor((largest - TYPE.least) * 2) + 1 }, (_, i) => ({ size: largest - i / 2, ...TYPE.airy })), { size: TYPE.least, ...TYPE.close }];
  for (let pages = 1; pages <= passages.length; pages++) {
    for (const way of ways) {
      // The browser sets a line a hair wider than its words measure.
      const units = passages.map((p) => unitsOf(p.phrases, Math.min(TYPE.line, (room.width / way.size - ENDS) * 0.98), measure));
      const lines = units.map(linesIn);
      const starts = shared(lines, pages);
      const fits = starts.every((from, k) => highOf(lines.slice(from, starts[k + 1]), way) * way.size <= room.height);
      if (!fits && !(pages === passages.length && way === ways.at(-1))) continue;
      return { ...way, leaves: starts.map((from, k) => ({ passages: passages.slice(from, starts[k + 1]).map((p) => p.passage), units: units.slice(from, starts[k + 1]) })) };
    }
  }
  return { size: largest, ...TYPE.airy, leaves: [] };
}
