// Reading a book as rules: a page's words in groups of one to three, when each comes up, what a press,
// Esc and a push of a direction do in each phase, and what play hears of it.
import { describe, expect, it } from "vitest";
import type { BookDef, LevelState } from "./contract";
import {
  AT_REST,
  BOOK,
  PAGE_LINES,
  WORDS,
  bookState,
  chunksOf,
  closeBook,
  comeUp,
  linesOf,
  openBook,
  pairPhrases,
  phrasesOf,
  planPage,
  pressReading,
  putBack,
  readingPrompt,
  sameShown,
  setAnew,
  shownOf,
  stepReading,
  taken,
  turnTowards,
  turned,
  wordsUp,
  type Pages,
  type Reading,
  type ReadingEvent,
  type ReadingFrame,
} from "./reading";

const book: BookDef = { object: "a-book", passages: ["one", "two"] };
const seen = (...passages: string[]) => ({ kept: { passages } }) as unknown as LevelState;
const DT = 1 / 60;
const STILL = { x: 0, y: 0 };
const RIGHT = { x: 1, y: 0 };
const PLAN = planPage(["Invented words, of a page that is short."]);
/** The book on a screen too small for both its passages at once. */
const SPLIT = [["one"], ["two"]];
const IDLE: ReadingFrame = { seconds: PLAN.seconds, push: STILL, reaching: false };

/** Steps `r` for `seconds`, or until it is done, and says what play heard. */
function run(r: Reading | null, seconds: number, frame: Partial<ReadingFrame> = {}): { reading: Reading | null; events: ReadingEvent[] } {
  const events: ReadingEvent[] = [];
  for (let t = 0; t < seconds - 1e-9 && r; t += DT) {
    const step = stepReading(r, DT, { ...IDLE, ...frame });
    r = step.reading;
    events.push(...step.events);
  }
  return { reading: r, events };
}
/** She has it open at its first page. */
const reading = (state = seen(), pages?: Pages): Reading => run(run(taken(openBook(book, state, pages)), DT).reading, BOOK.open + DT).reading!;

describe("a page's words", () => {
  it("come in groups of one to three that break where a clause or a line does, and lose nothing", () => {
    const text = " Välja mõeldud lause, mis jätkub:  „kas nii?“ Jah.\nUus rida — ja üks ülipikksõnaüheegatühikuta siin.";
    const chunks = chunksOf(text);
    expect(chunks.flat().join("")).toBe(text);
    for (const c of chunks) {
      expect(c.length).toBeGreaterThanOrEqual(1);
      expect(c.length).toBeLessThanOrEqual(WORDS.most);
    }
    const ends = chunks.map((c) => c.at(-1)!.trim());
    for (const end of ["lause,", "jätkub:", "nii?“", "Jah.", "—"]) expect(ends).toContain(end);
    // A long word comes by itself.
    expect(chunks.find((c) => c.some((w) => w.startsWith("ülipikk")))).toHaveLength(1);
  });

  it("have none of nothing", () => {
    expect(chunksOf("")).toEqual([]);
    expect(planPage(["  \n"])).toEqual({ chunks: [], seconds: 0 });
  });

  it("come one group after another, slower for long words and past a stop, and at the level's pace", () => {
    const plan = planPage(["One two three. Four five six seven"]);
    expect(plan.chunks.map((c) => c.at)).toEqual([...plan.chunks.map((c) => c.at)].sort((a, b) => a - b));
    expect(plan.chunks[0]!.at).toBe(0);
    expect(plan.seconds).toBeCloseTo(plan.chunks.at(-1)!.at + WORDS.rise);
    const [stop, on] = [planPage(["One two three. Four"]), planPage(["One two three Four"])];
    expect(stop.chunks[1]!.at).toBeCloseTo(on.chunks[1]!.at + WORDS.sentence + WORDS.letter);
    const fast = planPage(["One two three. Four five six seven"], 2);
    expect(fast.chunks[1]!.at).toBeCloseTo(plan.chunks[1]!.at / 2);
    // However fast they come, each takes as long to come clear.
    expect(fast.seconds - fast.chunks.at(-1)!.at).toBeCloseTo(WORDS.rise);
    expect(comeUp(plan, 0)).toBe(1);
    expect(comeUp(plan, plan.seconds)).toBe(plan.chunks.length);
  });

  it("come line after line, no group going on over a line's end, and a long page's in no more time than any", () => {
    const line = "Välja mõeldud lause, mis jätkub ";
    const plan = planPage([line, "ja lõpeb siin."]);
    expect(plan.chunks.map((c) => c.words)).toEqual([...chunksOf(line), ...chunksOf("ja lõpeb siin.")]);
    const long = planPage(Array.from({ length: 12 }, () => line));
    expect(long.chunks.at(-1)!.at).toBeCloseTo(WORDS.page);
    expect(long.seconds).toBeCloseTo(WORDS.page + WORDS.rise);
    expect(planPage([line]).chunks.at(-1)!.at).toBeLessThan(WORDS.page);
  });
});

describe("a page's phrases", () => {
  it("go as far as a comma or the sentence's end, and lose nothing", () => {
    const text = " Üks lause. Teine, mis jätkub: siin,  ja lõpeb!\n„Kes seda loeb,“ seisis seal, „ärgu rutaku.“ Lõpp";
    expect(phrasesOf(text).join("")).toBe(text);
    expect(phrasesOf(text).map((p) => p.trim())).toEqual(["Üks lause.", "Teine,", "mis jätkub: siin,", "ja lõpeb!", "„Kes seda loeb,“", "seisis seal,", "„ärgu rutaku.“", "Lõpp"]);
    expect(phrasesOf("")).toEqual([]);
  });

  it("don't end at a stop the sentence goes on after", () => {
    expect(phrasesOf("Ta tuli 3. päeval tagasi. „Kas tuled?“ küsis ta. Oli 1,5 versta.")).toEqual(["Ta tuli 3. päeval tagasi. ", "„Kas tuled?“ küsis ta. ", "Oli 1,5 versta."]);
  });

  it("are whole groups of words, so that each has come up before it can turn", () => {
    for (const text of ["Üks tüdruk läks üle välja, „kas nii?“ küsis ta. Jah — nii, ja veel.", "Rida üks,\nrida kaks\nja kolm."]) {
      const ends = (parts: string[]) => parts.map((_, i) => parts.slice(0, i + 1).join("").length);
      const groups = ends(chunksOf(text).map((c) => c.join("")));
      for (const end of ends(phrasesOf(text))) expect(groups).toContain(end);
    }
  });

  it("pair with the reading's by its own commas, or as the level cuts it", () => {
    expect(pairPhrases("Üks, kaks.", "One, two.")).toEqual([{ original: "Üks, ", reading: "One, " }, { original: "kaks.", reading: "two." }]);
    expect(pairPhrases("Üks, kaks.", "One two.", ["One ", "two."]).map((p) => p.reading)).toEqual(["One ", "two."]);
    expect(pairPhrases("Üks, kaks.", null).map((p) => p.reading)).toEqual([null, null]);
    // Where they don't come to as many, the whole page turns at once and nothing is lost.
    expect(pairPhrases("Üks, kaks.", "One two.")).toEqual([{ original: "Üks, kaks.", reading: "One two." }]);
  });

  it("take the lines of the longer language, a verse's lines each its own", () => {
    const [short, long] = ["aaaa.", `${"aaa ".repeat(24)}aaa.`];
    expect(linesOf([{ original: short, reading: null }])).toBe(1);
    expect(linesOf([{ original: short, reading: long }])).toBe(2);
    expect(linesOf([{ original: short, reading: null }, { original: short, reading: null }])).toBe(2);
    expect(linesOf(pairPhrases(Array.from({ length: PAGE_LINES }, () => "aa bb").join("\n"), null))).toBe(PAGE_LINES);
  });

  it("turn to what the player wants, and back from halfway when they have gone", () => {
    expect(turnTowards(AT_REST, "original")).toBe(AT_REST);
    const there = turnTowards(AT_REST, "reading");
    expect(there).toEqual({ face: "original", to: "reading", back: false });
    expect(turnTowards(there, "reading")).toBe(there);
    const back = turnTowards(there, "original");
    expect(back).toEqual({ ...there, back: true });
    expect(turnTowards(back, "reading")).toEqual(there);
    expect(turned(back)).toEqual(AT_REST);
    expect(turned(there)).toEqual({ face: "reading", to: null, back: false });
    expect(turnTowards(turned(there), "original")).toEqual({ face: "reading", to: "original", back: false });
  });
});

describe("reading a book", () => {
  it("goes from her hand reaching it to its page, once she has it", () => {
    const r = openBook(book, seen());
    expect(r).toMatchObject({ phase: "taking", inHands: false, page: 0 });
    expect(run(r, 1, { reaching: true }).reading!.phase).toBe("taking");
    const opening = run(taken(r), DT).reading!;
    expect(opening).toMatchObject({ phase: "opening", inHands: true });
    expect(run(opening, BOOK.open - 0.1).reading!.phase).toBe("opening");
    expect(reading().phase).toBe("reading");
    expect(bookState(r)).toBe("closed");
    expect(bookState(opening)).toBe("open");
  });

  it("ends at once if her hand came to nothing", () => {
    expect(run(openBook(book, seen()), DT)).toEqual({ reading: null, events: [{ kind: "done" }] });
  });

  it("has all its passages on one page unless the screen is too small for them", () => {
    expect(openBook(book, seen("one"))).toMatchObject({ pages: [["one", "two"]], page: 0 });
  });

  it("opens at the first page not seen yet, and at its first once all are", () => {
    expect(openBook(book, seen("one"), SPLIT).page).toBe(1);
    expect(openBook(book, seen("two"), SPLIT).page).toBe(0);
    expect(openBook(book, seen("one", "two"), SPLIT).page).toBe(0);
  });

  it("says a page is seen once, when its last words have come clear", () => {
    const r = reading();
    expect(run(r, PLAN.seconds - 0.1).events).toEqual([]);
    const full = run(r, PLAN.seconds + 1);
    expect(full.events).toEqual([{ kind: "seen", passage: "one" }, { kind: "seen", passage: "two" }]);
    expect(full.reading).toMatchObject({ phase: "reading", hurried: false });
    expect(wordsUp(full.reading!, PLAN)).toBe(PLAN.chunks.length);
  });

  it("closes at one press once its words are up", () => {
    const r = run(reading(), PLAN.seconds + DT).reading!;
    expect(readingPrompt(r)).toBe("@book-close");
    expect(pressReading(r).reading!.phase).toBe("closing");
  });

  it("brings up the rest at a press, then turns to a further page, and closes after the last", () => {
    let r = run(reading(seen(), SPLIT), 0.5).reading!;
    expect(readingPrompt(r)).toBe("@page-show");
    const shown = pressReading(r);
    expect(shown.events).toEqual([{ kind: "seen", passage: "one" }]);
    r = shown.reading!;
    expect(readingPrompt(r)).toBe("@page-turn");
    // Only those that had come by then came out of smoke.
    expect(wordsUp(run(r, 3).reading!, PLAN)).toBe(comeUp(PLAN, r.full!));
    expect(run(r, 3).events).toEqual([]);
    // A second press at once waits for the words the first asked for.
    expect(pressReading(run(r, 0.1).reading!).reading!.page).toBe(0);
    r = pressReading(run(r, WORDS.hurry + 0.05).reading!).reading!;
    expect(r).toMatchObject({ page: 1, phase: "reading", full: null, hurried: false, words: 0 });
    r = pressReading(run(pressReading(r).reading!, 1).reading!).reading!;
    expect(r.phase).toBe("closing");
    expect(readingPrompt(r)).toBeNull();
  });

  it("reads on where she was when the page is set anew, its words coming again only if they are others", () => {
    const r = run(reading(seen(), SPLIT), PLAN.seconds + DT).reading!;
    expect(setAnew(r, SPLIT)).toEqual(r);
    const one = setAnew(r, [["one", "two"]]);
    expect(one).toMatchObject({ page: 0, words: 0, full: null, phase: "reading" });
    const second = run(pressReading(r).reading!, PLAN.seconds + DT).reading!;
    expect(setAnew(second, [["one", "two"]])).toMatchObject({ page: 0, words: 0, full: null });
    expect(setAnew(one, SPLIT)).toMatchObject({ page: 0, words: 0 });
  });

  it("starts a page's words again where the player chooses other words before they are all up, and counts it as read only once those are", () => {
    // Longer in the language she began in: by now the shorter one would long have been up.
    const long = planPage([`${"Invented words, ".repeat(6)}of a page that is long.`]);
    const r = run(reading(), PLAN.seconds + 0.5, { seconds: long.seconds });
    expect(r.events).toEqual([]);
    expect(r.reading!.words).toBeGreaterThan(PLAN.seconds);
    const other = setAnew(r.reading!, r.reading!.pages, true);
    expect(other).toMatchObject({ page: 0, words: 0, full: null, phase: "reading" });
    expect(run(other, DT).events).toEqual([]);
    expect(readingPrompt(run(other, DT).reading!)).toBe("@page-show");
    expect(run(other, PLAN.seconds + DT).events).toEqual([{ kind: "seen", passage: "one" }, { kind: "seen", passage: "two" }]);
    // On another screen the words are the same and go on, and a page that was up stays up in any.
    expect(setAnew(r.reading!, r.reading!.pages)).toEqual(r.reading);
    const up = run(reading(), PLAN.seconds + DT).reading!;
    expect(setAnew(up, up.pages, true)).toEqual(up);
  });

  it("puts the book back once it is shut, and is done when it is there", () => {
    const shut = run(closeBook(reading()), BOOK.close + DT);
    expect(shut.events).toEqual([{ kind: "put" }]);
    expect(shut.reading).toMatchObject({ phase: "putting", inHands: true });
    expect(run(shut.reading, 0.5, { reaching: true }).events).toEqual([]);
    expect(run(putBack(shut.reading!), DT)).toEqual({ reading: null, events: [{ kind: "done" }] });
  });

  it("closes as she walks away, but not for a direction still held from the way there", () => {
    expect(run(reading(), DT, { push: RIGHT }).reading!.phase).toBe("closing");
    // Held since before she reached for it.
    let r = run(run(taken(openBook(book, seen())), DT, { push: RIGHT }).reading, BOOK.open + 1, { push: RIGHT }).reading!;
    expect(r.phase).toBe("reading");
    r = run(r, DT, { push: STILL }).reading!;
    expect(run(r, DT, { push: { x: 0.2, y: 0 } }).reading!.phase).toBe("reading");
    expect(run(r, DT, { push: RIGHT }).reading!.phase).toBe("closing");
  });

  it("closes as she turns another way without letting go, though not as a thumb wavers on the stick", () => {
    const held = () => run(run(taken(openBook(book, seen())), DT, { push: RIGHT }).reading, BOOK.open + 1, { push: RIGHT }).reading!;
    expect(run(held(), DT, { push: { x: 0.95, y: 0.3 } }).reading!.phase).toBe("reading");
    expect(run(held(), DT, { push: { x: 1, y: 1 } }).reading!.phase).toBe("closing");
    expect(run(held(), DT, { push: { x: 0, y: -1 } }).reading!.phase).toBe("closing");
    expect(run(held(), DT, { push: { x: -1, y: 0 } }).reading!.phase).toBe("closing");
  });

  it("closes while it opens, and does nothing for a press or Esc as she takes it or puts it back", () => {
    const r = taken(openBook(book, seen()));
    expect(closeBook(r)).toBe(r);
    expect(pressReading(r).reading).toBe(r);
    expect(closeBook(run(r, DT).reading!).phase).toBe("closing");
    const putting = run(closeBook(reading()), BOOK.close + DT).reading!;
    expect(closeBook(putting)).toBe(putting);
    expect(pressReading(putting)).toEqual({ reading: putting, events: [] });
  });

  it("closed before its words have come has not been seen, and they stay as they were while it shuts", () => {
    const r = run(reading(), 0.6).reading!;
    const { reading: shutting, events } = run(closeBook(r), BOOK.close / 2);
    expect(events).toEqual([]);
    expect(wordsUp(shutting!, PLAN)).toBe(wordsUp(r, PLAN));
  });

  it("shows the screen something new only when something is", () => {
    const r = reading();
    expect(sameShown(shownOf(r), shownOf(run(r, 0.5).reading!))).toBe(true);
    expect(sameShown(shownOf(r), shownOf(pressReading(r).reading!))).toBe(false);
    expect(sameShown(null, shownOf(r))).toBe(false);
    expect(sameShown(null, null)).toBe(true);
  });
});
