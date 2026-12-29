// Books in a level, on the invented reading yard: when one is offered, what coming to it with full
// hands does, what its end sets off and how often, through restores and saves, and what the level
// check refuses.
import { describe, expect, it } from "vitest";
import type { BookDef, GuidanceStepDef, LevelModule, LevelState, ObjectDef, Outcome, PassageDef, Place } from "./contract";
import madeYard from "./fixtures/made-yard.level";
import practiceYard from "./fixtures/practice-yard.level";
import yard from "./fixtures/reading-yard.level";
import { targetOpen } from "./guidance";
import { experienced, newlyExperienced } from "./passages";
import { groundDistance } from "./place";
import { PUT_APART, booksSeen } from "./reach";
import { PAGE_LINES, PAGE_MOST } from "./reading";
import { PUT, PUT_TO_READ, READ, bookOf, commitStaged, failAttempt, finishBook, interact, offerAt, offers, returnToCheckpoint, restoreSave, seePage, seenThrough, snapshot, startLevel, type Step } from "./state";
import { validateLevel, type ProblemCode } from "./validate";

function start(module: LevelModule = yard): LevelState {
  const started = startLevel(module);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}
const YARD_START: Place = { location: "yard", x: -7, z: -1 };
const BY_GROUND: Place = { location: "yard", x: -4.8, z: 1 };
const BY_TABLE: Place = { location: "yard", x: 0.5, z: -2.7 };
const BY_STUMP: Place = { location: "yard", x: 2, z: 2.5 };
const BY_POST: Place = { location: "yard", x: 0.4, z: 3 };
const TO_TABLE = { x: 0, z: -1 };

const struck = (s: LevelState) => interact(yard, s, "strike-post", BY_POST).state;
/** Every page of `id` seen, and the book put back. */
const read = (module: LevelModule, s: LevelState, id: string, at: Place = BY_STUMP): Step => finishBook(module, bookOf(module, id)!.passages.reduce((now, p) => seePage(module, now, p), s), id, at);
/** The yard with the stump's book ending in `outcome`. */
const ending = (outcome: () => Outcome): LevelModule => ({ ...yard, books: yard.books!.map((b): BookDef => (b.object === "stump-book" ? { ...b, read: outcome } : b)) });

describe("coming to a book", () => {
  it("offers to read it, standing on the ground, and opening it changes nothing", () => {
    const s = start();
    expect(offerAt(yard, s, BY_GROUND, { facing: { x: 0, z: 1 } })).toMatchObject({ id: "read:ground-book", kind: "read", prompt: READ, name: null });
    expect(offerAt(yard, s, BY_GROUND, { facing: { x: 0, z: 1 }, standing: false })).toBeNull();
    expect(offerAt(yard, s, BY_GROUND, { facing: { x: 0, z: 1 }, swimming: true })).toBeNull();
    expect(offerAt(yard, s, YARD_START)).toBeNull();
    const step = interact(yard, s, "read:ground-book", BY_GROUND);
    expect(step.state).toBe(s);
    expect(step.events).toEqual([{ kind: "opened", book: "ground-book" }]);
  });

  it("offers one that appears only once it has", () => {
    const s = start();
    const ids = (now: LevelState) => offers(yard, now).map((o) => o.id);
    expect(ids(s)).not.toContain("read:stump-book");
    expect(booksSeen(yard, s.world).map((b) => b.object)).toEqual(["ground-book", "table-book", "lane-book"]);
    expect(interact(yard, s, "read:stump-book", BY_STUMP).events).toEqual([{ kind: "ignored", reason: "not-offered" }]);
    expect(ids(struck(s))).toContain("read:stump-book");
  });

  it("with full hands says to put it down first, clear of the book, and then offers the book, not the thing again", () => {
    const s = interact(yard, start(), "take:basket", { location: "yard", x: -1, z: -2.4 }).state;
    expect(offers(yard, s).some((o) => o.kind === "read")).toBe(false);
    expect(offerAt(yard, s, { location: "yard", x: -2.5, z: 0 }, { facing: TO_TABLE })!.prompt).toBe(PUT);
    const put = offerAt(yard, s, BY_TABLE, { facing: TO_TABLE })!;
    expect(put).toMatchObject({ id: "put:basket", prompt: PUT_TO_READ, name: "basket" });
    expect(groundDistance(put.place!, { x: 0.6, z: -3.3 })).toBeGreaterThanOrEqual(PUT_APART);
    const down = interact(yard, s, put.id, BY_TABLE, put.place!).state;
    const facing = { x: put.place!.x - BY_TABLE.x, z: put.place!.z - BY_TABLE.z };
    expect(offerAt(yard, down, BY_TABLE, { facing, laid: "basket" })!.id).toBe("read:table-book");
    // Away from the book, what she put down is there to pick up as ever.
    const away = { ...BY_TABLE, x: put.place!.x - 0.6, z: put.place!.z + 0.7 };
    expect(offerAt(yard, down, away, { laid: "basket" })!.id).toBe("take:basket");
  });

  it("lets her put it down however near the book she stands, and on the lane where she keeps to one", () => {
    const s = interact(yard, start(), "take:basket", { location: "yard", x: -1, z: -2.4 }).state;
    const by = (id: string, location: string, dx: number, dz: number, facing: { x: number; z: number }) => {
      const book = s.world.objects[id]!.place as Place;
      const at = { location, x: book.x + dx, z: book.z + dz };
      const put = offerAt(yard, s, at, { facing });
      expect(put, `${id} from ${dx}, ${dz}`).toMatchObject({ id: "put:basket", prompt: PUT_TO_READ });
      expect(groundDistance(put!.place!, book)).toBeGreaterThanOrEqual(PUT_APART);
      return put!.place!;
    };
    for (const d of [0, 0.05, 0.08, 0.3]) {
      for (const facing of [{ x: 1, z: 0 }, { x: -1, z: 0 }]) {
        for (const dx of [d, -d]) expect(by("lane-book", "lane", dx, 0, facing).z).toBe(0);
        by("ground-book", "yard", d, 0, facing);
        by("ground-book", "yard", 0, -d, facing);
      }
    }
    // The book lies a little beside the lane she stands on.
    const beside: LevelModule = { ...yard, objects: yard.objects!.map((o) => (o.id === "lane-book" ? { ...o, at: { x: 10, z: 0.2 } } : o)) };
    const there = interact(beside, start(beside), "take:basket", { location: "yard", x: -1, z: -2.4 }).state;
    for (const x of [9.8, 10, 10.2]) expect(offerAt(beside, there, { location: "lane", x, z: 0 }, { facing: { x: 1, z: 0 } })!.place!.z).toBe(0);
  });

  it("ends the level at the bell only while she faces it", () => {
    const at: Place = { location: "lane", x: 15.1, z: 0 };
    const bell = yard.objects!.find((o) => o.id === "bell")!.at.x < at.x ? -1 : 1;
    expect(offerAt(yard, start(), at, { facing: { x: bell, z: 0 } })!.id).toBe("ring-bell");
    expect(offerAt(yard, start(), at, { facing: { x: -bell, z: 0 } })).toBeNull();
  });
});

describe("reading a book to its end", () => {
  it("keeps each page as it is seen, once, among the passages the menu lists", () => {
    const s = start();
    const one = seePage(yard, s, "first-page");
    expect(experienced(yard, one).map((p) => p.id)).toEqual(["first-page"]);
    expect(newlyExperienced(yard, s, one).map((p) => p.id)).toEqual(["first-page"]);
    expect(seePage(yard, one, "first-page")).toBe(one);
    expect(seePage(yard, one, "no-such-page")).toBe(one);
    // A restore takes back the world, never what she has read.
    expect(returnToCheckpoint(failAttempt(one, "barrel", "barrel-hits").state).state.kept.passages).toEqual(["first-page"]);
  });

  it("sets off nothing before its last page has been seen", () => {
    const s = start();
    const half = seePage(yard, s, "first-page");
    expect(seenThrough(bookOf(yard, "ground-book")!, half)).toBe(false);
    expect(finishBook(yard, half, "ground-book", BY_GROUND)).toEqual({ state: half, events: [] });
    // The rest, in another sitting.
    const done = finishBook(yard, seePage(yard, half, "second-page"), "ground-book", BY_GROUND);
    expect(done.state.world.read).toEqual(["ground-book"]);
  });

  it("sets off what comes next, once", () => {
    const done = read(yard, struck(start()), "stump-book");
    expect(done.state.world.objects.gate!.state).toBe("open");
    expect(done.state.world.solved).toEqual(["gate-opened"]);
    expect(done.state.world.read).toEqual(["stump-book"]);
    expect(done.events).toContainEqual({ kind: "said", text: "gate-opens" });
    expect(read(yard, done.state, "stump-book")).toEqual({ state: done.state, events: [] });
    // The book itself is where it was.
    expect(done.state.world.objects["stump-book"]).toEqual(struck(start()).world.objects["stump-book"]);
  });

  it("sets it off again only where a restore took it back", () => {
    let effects = 0;
    const module = ending(() => (effects++, { facts: { told: true } }));
    const done = read(module, struck(start(module)), "stump-book").state;
    expect([done.world.facts.told, effects]).toEqual([true, 1]);
    const back = returnToCheckpoint(failAttempt(done, "barrel", "barrel-hits").state).state;
    expect([back.world.facts.told, back.world.read]).toEqual([undefined, undefined]);
    // She has seen its page, so opening it and putting it back is enough.
    const again = finishBook(module, struck(back), "stump-book", BY_STUMP).state;
    expect([again.world.facts.told, effects]).toEqual([true, 2]);
  });

  it("can stage a moment first, and counts as read only as that ends", () => {
    const module: LevelModule = { ...ending(() => ({ stage: "a-moment", solve: "gate-opened" })), moments: [{ id: "a-moment", beats: [{ seconds: 1 }] }] };
    const s = seePage(module, struck(start(module)), "stump-page");
    const { state, events } = finishBook(module, s, "stump-book", BY_STUMP);
    expect(state).toBe(s);
    const [e] = events;
    if (e?.kind !== "staged") throw new Error("It staged nothing.");
    const after = commitStaged(module, state, e.staged).state;
    expect(after.world.read).toEqual(["stump-book"]);
    expect(after.world.solved).toContain("gate-opened");
  });

  it("counts as read where what it does throws, and says so", () => {
    const module = ending(() => {
      throw new Error("invented");
    });
    const { state, events } = read(module, struck(start(module)), "stump-book");
    expect(events).toEqual([{ kind: "error", message: expect.stringContaining("stump-book") }]);
    expect(state.world.read).toEqual(["stump-book"]);
  });

  it("leaves it there to read again, though no guide leads to it any more", () => {
    const step = { target: { object: "ground-book" } } as unknown as GuidanceStepDef;
    const done = read(yard, start(), "ground-book", BY_GROUND).state;
    expect([targetOpen(yard, start(), step), targetOpen(yard, done, step)]).toEqual([true, false]);
    expect(offerAt(yard, done, BY_GROUND)!.id).toBe("read:ground-book");
  });

  it("does nothing once the level has ended", () => {
    const over = interact(yard, start(), "ring-bell", { location: "lane", x: 14.3, z: 0 }).state;
    expect(over.world.ending).toBe("bell-rung");
    expect(read(yard, over, "ground-book").events).toEqual([{ kind: "ignored", reason: "ended" }]);
  });
});

describe("saves", () => {
  it("bring back what she has read and what it set off", () => {
    const done = read(yard, struck(start()), "stump-book").state;
    const back = restoreSave(yard, JSON.parse(JSON.stringify(snapshot(done))));
    if (!back.ok) throw new Error(back.message);
    expect(back.state.world.read).toEqual(["stump-book"]);
    expect(back.state.kept.passages).toContain("stump-page");
    expect(read(yard, back.state, "stump-book").events).toEqual([]);
  });

  it("of the made yard from before it had a book bring back where she was, with the book in its place", () => {
    const s = start(madeYard);
    const save = JSON.parse(JSON.stringify(snapshot(s)));
    save.revision = 1;
    delete save.world.objects.book;
    save.world.facts = { kept: true };
    const back = restoreSave(madeYard, save);
    if (!back.ok) throw new Error(back.message);
    expect(back.state.world.objects.book).toEqual(s.world.objects.book);
    expect(back.state.world.facts).toEqual({ kept: true });
  });

  it("of a level without books hold nothing new, and one whose list of books is broken is refused", () => {
    expect("read" in start(practiceYard).world).toBe(false);
    const save = JSON.parse(JSON.stringify(snapshot(read(yard, struck(start()), "stump-book").state)));
    save.world.read = "stump-book";
    expect(restoreSave(yard, save).ok).toBe(false);
  });
});

describe("the level check on books", () => {
  /** The problems of the yard with `change` made to it, as code and path. */
  const found = (change: (m: LevelModule) => Partial<LevelModule>): [ProblemCode, string][] => validateLevel({ ...yard, ...change(yard) }).problems.map((p) => [p.code, p.path]);
  const book = (at: number, change: Partial<BookDef> | Record<string, unknown>) => (m: LevelModule) => ({ books: m.books!.map((b, i) => (i === at ? ({ ...b, ...change } as BookDef) : b)) });
  const object = (id: string, change: Partial<ObjectDef>) => (m: LevelModule) => ({ objects: m.objects!.map((o) => (o.id === id ? { ...o, ...change } : o)) });
  const page = (id: string, change: Partial<PassageDef>) => (m: LevelModule) => ({ passages: m.passages!.map((p) => (p.id === id ? { ...p, ...change } : p)) });

  it("passes the yard", () => {
    expect(validateLevel(yard, { file: "reading-yard" }).problems).toEqual([]);
  });

  it("refuses one that isn't the book, isn't there, can be carried or is listed twice", () => {
    expect(found(book(0, { object: "no-such-thing" }))).toContainEqual(["unknown-reference", "books[0].object"]);
    expect(found(book(0, { object: "basket" }))).toContainEqual(["bad-book", "books[0].object"]);
    expect(found(object("ground-book", { carry: true }))).toContainEqual(["bad-book", "books[0].object"]);
    expect(found(book(1, { object: "ground-book" }))).toContainEqual(["bad-book", "books[1].object"]);
  });

  it("refuses a book lying in the level that nothing says how to read", () => {
    expect(found((m) => ({ books: m.books!.slice(0, 3), passages: m.passages!.filter((p) => p.id !== "lane-page") }))).toEqual([["bad-book", `objects[${yard.objects!.findIndex((o) => o.id === "lane-book")}].id`]]);
  });

  it("refuses one without pages, with a page that isn't there, or with another's or its own page again", () => {
    expect(found(book(3, { passages: [] }))).toContainEqual(["bad-book", "books[3].passages"]);
    expect(found(book(3, { passages: ["lane-page", "no-such-page"] }))).toEqual([["unknown-reference", "books[3].passages[1]"]]);
    expect(found(book(3, { passages: ["lane-page", "table-page"] }))).toEqual([["bad-book", "books[3].passages[1]"]]);
    expect(found(book(3, { passages: ["lane-page", "lane-page"] }))).toEqual([["bad-book", "books[3].passages[1]"]]);
  });

  it("refuses a passage both read and acted out, and one that is neither", () => {
    expect(found(page("lane-page", { after: { ending: "bell-rung" } }))).toEqual([["bad-book", "passages[4].after"]]);
    expect(found((m) => ({ passages: [...m.passages!, { ...m.passages![4]!, id: "loose-page" }] }))).toEqual([["malformed", "passages[5].after"]]);
  });

  it("refuses a page with nothing to show, and one too long for a phone in any language", () => {
    const { original: _, readings: __, ...bare } = yard.passages![4]!;
    expect(found((m) => ({ passages: m.passages!.map((p) => (p.id === "lane-page" ? { ...bare, permission: "reference" as const } : p)) }))).toEqual([["bad-book", "books[3].passages[0]"]]);
    const long = "a".repeat(PAGE_MOST + 1);
    const readings = (text: string, phrases?: string[]): Partial<PassageDef> => ({ readings: { et: { text, ...(phrases && { phrases }), by: "model", review: { status: "unreviewed" } } } });
    expect(found(page("lane-page", { original: long, readings: {} }))).toEqual([["bad-book", "books[3].passages[0]"]]);
    expect(found(page("lane-page", { original: "Üks rida.", ...readings(long) }))).toEqual([["bad-book", "books[3].passages[0]"]]);
    expect(found(page("lane-page", { original: long.slice(1), readings: {} }))).toEqual([]);
    // Short, but in more lines than a phone held sideways has room for.
    const verse = (lines: number) => Array.from({ length: lines }, () => "aaa bbb").join("\n");
    expect(found(page("lane-page", { original: verse(PAGE_LINES + 1), readings: {} }))).toEqual([["bad-book", "books[3].passages[0]"]]);
    expect(found(page("lane-page", { original: verse(PAGE_LINES), readings: {} }))).toEqual([]);
    // Read alone, a reading of many short sentences takes more lines than cut to match one phrase.
    const many = Array.from({ length: PAGE_LINES + 1 }, () => "Aa. ").join("");
    expect(found(page("lane-page", { original: "Üks rida.", ...readings(many, [many]) }))).toEqual([["bad-book", "books[3].passages[0]"]]);
    // Its reading needs the more lines of the two.
    expect(found(page("lane-page", { original: "Üks rida.", ...readings(verse(PAGE_LINES + 1)) }))).toEqual([["bad-book", "books[3].passages[0]"]]);
  });

  it("refuses a page whose reading isn't cut into the original's phrases, and a cut that isn't the reading", () => {
    const text = "One, two and three.";
    const cut = (phrases?: unknown) => page("lane-page", { original: "Üks ja kaks, kolm.", readings: { en: { text, phrases, by: "model", review: { status: "unreviewed" } } as never } });
    expect(found(cut())).toEqual([]);
    expect(found(cut(["One, two ", "and three."]))).toEqual([]);
    expect(found(cut(["One, two and three."]))).toEqual([["bad-book", "books[3].passages[0]"]]);
    for (const not of [["One, two", "and three."], ["One, two and three.", " "], "One, two and three.", [1, 2]]) expect(found(cut(not))).toContainEqual(["bad-passage", "passages[4].readings.en.phrases"]);
    expect(found(page("lane-page", { original: "Üks, kaks, kolm." }))).toEqual([["bad-book", "books[3].passages[0]"], ["bad-book", "books[3].passages[0]"]]);
  });

  it("refuses a pace out of range, and an end that isn't a function or names what the level hasn't", () => {
    for (const pace of [0, 0.4, 2.1, Number.NaN, "fast"]) expect(found(book(0, { pace }))).toEqual([["bad-book", "books[0].pace"]]);
    expect(found(book(0, { read: "open the gate" }))).toEqual([["malformed", "books[0].read"]]);
    expect(found(book(0, { read: () => ({ objects: { "no-such-gate": { state: "open" } } }) }))).toEqual([["unknown-reference", "books[0].read"]]);
  });

  it("refuses one that lies where she can't stand and reach it, in both views", () => {
    // Off the lane, too high up, in the middle of something solid, and in water.
    expect(found(object("lane-book", { at: { x: 10, z: -2 } }))).toEqual([["bad-book", "books[3].object"]]);
    expect(found(object("table-book", { at: { x: 0.6, z: -3.3, y: 2.6 } }))).toEqual([["bad-book", "books[1].object"]]);
    const box = { id: "crate", at: [-4.5, 1, 1.6] as const, size: [2.6, 2, 2.6] as const };
    expect(found((m) => ({ shapes: [...m.shapes!, box] }))).toEqual([["bad-book", "books[0].object"]]);
    const pool = { id: "pool", at: [-4.5, 0.2, 1.6] as const, size: [0.6, 0.4, 0.6] as const, water: true };
    expect(found((m) => ({ shapes: [...m.shapes!, pool] }))).toContainEqual(["bad-book", "books[0].object"]);
  });

  it("checks one she can't see yet too", () => {
    expect(found(object("stump-book", { at: { x: 2.6, z: 3, y: 3 } }))).toEqual([["bad-book", "books[2].object"]]);
  });

  it("checks them in every playthrough its variations can begin", () => {
    const shelf = { id: "shelf", scope: "playthrough" as const, options: ["low", "high"], default: "low", changes: ["stump-book"] };
    const begin: LevelModule["begin"] = (ctx) => (ctx.variation.shelf === "high" ? { objects: { "stump-book": { place: { location: "yard", x: 2.6, z: 3, y: 3 } } } } : {});
    expect(found((m) => ({ variations: [...m.variations!, shelf], begin }))).toEqual([["bad-book", "books[2].object"]]);
  });

  it("refuses two that lie in one place, where she could only ever choose the first, unless one is out of sight", () => {
    const on = yard.objects!.find((o) => o.id === "table-book")!;
    expect(found(object("lane-book", { location: on.location, at: on.at }))).toEqual([["bad-book", "books[3].object"]]);
    expect(found(object("stump-book", { location: on.location, at: on.at }))).toEqual([]);
  });
});
