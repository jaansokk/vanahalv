// The camp's paths and the dream the device keeps, without a sky or a level.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { linesIn } from "../level/bookLayout";
import { quoteView } from "../level/passages";
import { phrasesOf } from "../level/reading";
import { levelSources } from "../level/registry";
import type { SaveStore } from "../level/saves";
import { PASSAGES as ROOM_FOR_SIX } from "../level/tellings/mjp01006/passages";
import { campAddress, installAddress, levelAddress, screenOf, spokenAddress } from "./address";
import { DREAM_KEY, NOTHING, beginDream, endLevel, enterLevel, leaveDream, nextOf, offeredPaths, playAgain, readKept, writeKept, type Kept } from "./dream";
import { DREAM_EVENT, commit, dreamId, levelAgain, levelEnds, levelOpens } from "./follow";
import { campRoom, layoutPromise } from "./page";
import { COLLECTION, PATHS, TELLINGS, openPaths, tellingOf, type Collection, type Path } from "./paths";
import { THE_HOLE } from "./promises";
import { campOf, reachedOf, starsOf } from "./stars";

const memory = (): SaveStore & { held: Map<string, string> } => {
  const held = new Map<string, string>();
  return { held, getItem: (k) => held.get(k) ?? null, setItem: (k, v) => void held.set(k, v) };
};
const path = (id: string, of: Collection = COLLECTION): Path => openPaths(of).find((p) => p.id === id)!;
const levelsOf = (p: Path, of: Collection = COLLECTION) => p.order.map((id) => tellingOf(id, of)!.level);
const begun = (id: string, of: Collection = COLLECTION): Kept => beginDream(NOTHING, path(id, of), "d1", of).kept;
/** The dream with `count` more of its levels played. */
const played = (kept: Kept, count: number, of: Collection = COLLECTION): Kept => {
  let now = kept;
  for (let i = 0; i < count; i++) {
    const { level } = nextOf(now.dream!, of)!;
    now = endLevel(enterLevel(now, level, of).kept, level, "end", of).kept;
  }
  return now;
};

/** The list a week on: a fourth, invented telling, which one path has taken in and a new one promises. */
const FOURTH = { ...TELLINGS[0]!, id: "invented", level: "starter", title: ["Invented", "Välja mõeldud"] as const };
const GROWN: Collection = {
  tellings: [...TELLINGS, FOURTH],
  paths: [...PATHS.map((p) => (p.id === "wit" ? { ...p, order: ["invented", "mjp01006", "mjp01100"] } : p)), { id: "new", name: ["New", "Uus"], order: ["mjp01006", "mjp01007", "invented"] }],
};

describe("the paths", () => {
  it("go through levels there are, each once, and all three through all three tellings", () => {
    const levels = levelSources().map((s) => s.id);
    for (const t of TELLINGS) expect(levels, t.id).toContain(t.level);
    for (const p of PATHS) expect([...p.order].sort(), p.id).toEqual(TELLINGS.map((t) => t.id).sort());
  });

  it("begin and end each with a telling of its own, so that each is played first, second and last once", () => {
    for (const place of [0, 1, 2]) expect(new Set(PATHS.map((p) => p.order[place])).size).toBe(3);
  });

  it("promise each telling with a passage in both languages, credited, and not invented", () => {
    for (const { id, promise } of TELLINGS) {
      expect(promise.original, id).toBeTruthy();
      expect(Object.keys(promise.readings ?? {}).sort(), id).toEqual(["en", "et"]);
      expect([promise.ref, promise.credit].every((s) => s.length > 0), id).toBe(true);
      expect(promise.invented, id).toBeUndefined();
      // Cut where the original's phrases end, so that each line turns into its own words.
      for (const r of Object.values(promise.readings!)) expect([r.phrases!.length, r.phrases!.join("")], id).toEqual([phrasesOf(promise.original!).length, r.text]);
    }
  });

  it("lose a telling taken out of the list, and the path that promises it", () => {
    const without = { ...COLLECTION, tellings: TELLINGS.filter((t) => t.id !== "mjp01007") };
    expect(openPaths(without).map((p) => [p.id, p.order])).toEqual([
      ["wit", ["mjp01006", "mjp01100"]],
      ["courage", ["mjp01100", "mjp01006"]],
    ]);
  });
});

describe("a dream", () => {
  it.each(PATHS.map((p) => [p.id] as const))("goes along %s through its levels to the one it promised", (id) => {
    const order = levelsOf(path(id));
    let kept = begun(id);
    for (const [i, level] of order.entries()) {
      expect(nextOf(kept.dream!)!.level).toBe(level);
      const entered = enterLevel(kept, level);
      expect(entered.afresh).toBe(true);
      expect(entered.told).toEqual([expect.objectContaining({ kind: "level-began", dream: "d1", path: id, level, place: i + 1 })]);
      const ended = endLevel(entered.kept, level, "end");
      expect(ended.told.map((t) => t.kind)).toEqual(i === 2 ? ["level-ended", "dream-ended"] : ["level-ended"]);
      kept = ended.kept;
    }
    expect(nextOf(kept.dream!)).toBeNull();
    expect(kept.seen).toEqual(order);
  });

  it("starts a level afresh once, and goes on with it after a reload", () => {
    const first = enterLevel(begun("wit"), "mjp01007");
    expect(first.afresh).toBe(true);
    expect(enterLevel(first.kept, "mjp01007")).toEqual({ kept: first.kept, told: [], afresh: false });
  });

  it("starts a level afresh in the next dream too, though the last one finished it", () => {
    const over = played(begun("wit"), 1);
    expect(enterLevel(beginDream(over, path("wit"), "d2").kept, "mjp01007").afresh).toBe(true);
  });

  it("leaves a level it isn't at as it is, opened or ended", () => {
    const one = played(begun("wit"), 1);
    // The one before, by the browser's Back, one still ahead, and one that was never opened.
    for (const level of ["mjp01007", "mjp01100"]) expect(enterLevel(one, level)).toEqual({ kept: one, told: [], afresh: false });
    for (const level of ["mjp01007", "mjp01100", "mjp01006"]) expect(endLevel(one, level, "end").kept).toBe(one);
    expect(enterLevel(NOTHING, "mjp01006").afresh).toBe(false);
  });

  it("plays any of its levels once more after its end, from the start, and is still over", () => {
    const over = played(begun("kindness"), 3);
    for (const { id, level } of TELLINGS) {
      const again = playAgain(over, id).kept;
      const entered = enterLevel(again, level);
      expect(entered.afresh, id).toBe(true);
      expect(enterLevel(entered.kept, level).afresh, id).toBe(false);
      const ended = endLevel(entered.kept, level, "end");
      expect(ended.told.map((t) => t.kind)).toEqual(["level-ended"]);
      expect(ended.kept).toEqual(over);
    }
  });

  it("plays a finished level once more while it goes on, and what it is at waits where it was", () => {
    // The second level is under way.
    const under = enterLevel(played(begun("kindness"), 1), "mjp01100").kept;
    const again = enterLevel(playAgain(under, "mjp01006").kept, "mjp01006");
    expect([again.afresh, again.told]).toEqual([true, [expect.objectContaining({ kind: "level-began", level: "mjp01006", place: 1 })]]);
    // Left in the middle: the next is still the second level, which goes on, and so does the replay.
    expect(nextOf(again.kept.dream!)!.level).toBe("mjp01100");
    for (const level of ["mjp01100", "mjp01006"]) expect(enterLevel(again.kept, level).afresh, level).toBe(false);
    const ended = endLevel(again.kept, "mjp01006", "room-for-six");
    expect(ended.told.map((t) => t.kind)).toEqual(["level-ended"]);
    expect(ended.kept.dream).toMatchObject({ done: ["mjp01006"], begun: "mjp01100", again: null });
    // Only what has been finished can be.
    expect(playAgain(under, "mjp01007").kept).toBe(under);
  });

  it("keeps which ending each level came to, the last one where it was played more than once", () => {
    const first = endLevel(enterLevel(begun("wit"), "mjp01007").kept, "mjp01007", "own-fire").kept;
    expect(reachedOf(first.dream!, "mjp01007")).toMatchObject({ telling: { id: "mjp01007" }, ending: "own-fire" });
    expect(reachedOf(first.dream!, "mjp01006")).toBeNull();
    const second = endLevel(enterLevel(playAgain(first, "mjp01007").kept, "mjp01007").kept, "mjp01007", "shared-table").kept;
    expect(reachedOf(second.dream!, "mjp01007")!.ending).toBe("shared-table");
  });

  it("offers every path before the first and after one that was let go, and after one only what is new", () => {
    expect(offeredPaths(NOTHING)).toEqual(PATHS);
    const over = played(begun("courage"), 3);
    expect(offeredPaths(over)).toEqual([]);
    const left = leaveDream(played(begun("courage"), 1));
    expect(left.told).toEqual([{ kind: "dream-left", dream: "d1", path: "courage" }]);
    expect(offeredPaths(left.kept)).toEqual(PATHS);
    expect(leaveDream(over).told).toEqual([]);
  });
});

describe("a release with a fourth telling", () => {
  it("leaves a dream under way in the order it began with", () => {
    const one = played(begun("wit"), 1);
    expect(nextOf(one.dream!, GROWN)!.id).toBe("mjp01006");
    expect(starsOf(one.dream!, GROWN).map((s) => s.id)).toEqual(["mjp01007", "mjp01006", "mjp01100"]);
    expect(nextOf(played(one, 2, GROWN).dream!, GROWN)).toBeNull();
  });

  it("has the camp offer the paths that lead to it, beside what can be played again", () => {
    const camp = campOf(played(begun("wit"), 3), GROWN);
    expect(camp.show === "over" && [camp.played.length, camp.paths.map((p) => p.id)]).toEqual([3, ["wit", "new"]]);
  });

  it("offers the paths again once another level has taken the place of one, as of a placeholder", () => {
    const rebuilt = { ...COLLECTION, tellings: TELLINGS.map((t) => (t.id === "mjp01007" ? { ...t, level: "another" } : t)) };
    expect(offeredPaths(played(begun("wit"), 3), rebuilt).map((p) => p.id)).toEqual(["kindness", "wit", "courage"]);
  });

  it("passes over a telling that has been taken out, and lets a dream with none left go", () => {
    const without = { ...COLLECTION, tellings: TELLINGS.filter((t) => t.id !== "mjp01006") };
    expect(nextOf(played(begun("wit"), 1).dream!, without)!.id).toBe("mjp01100");
    expect(campOf(begun("wit"), { ...COLLECTION, tellings: [] })).toEqual({ show: "paths", paths: [] });
  });
});

describe("what the camp shows", () => {
  it("goes from the paths to the promise, between the levels, and to the end", () => {
    expect(campOf(NOTHING)).toEqual({ show: "paths", paths: PATHS });
    const promise = campOf(begun("kindness"));
    expect(promise.show === "promise" && [promise.promised.id, promise.next.id]).toEqual(["mjp01007", "mjp01006"]);
    expect(campOf(enterLevel(begun("kindness"), "mjp01006").kept)).toMatchObject({ show: "between", unfinished: true, last: false });
    expect(campOf(played(begun("kindness"), 1))).toMatchObject({ show: "between", unfinished: false, last: false });
    expect(campOf(played(begun("kindness"), 2))).toMatchObject({ show: "between", unfinished: false, last: true });
    expect(campOf(played(begun("kindness"), 3))).toMatchObject({ show: "over", paths: [] });
  });

  it("lights the last star from the beginning under the path's name, and names a telling once it is played", () => {
    const [kindness] = PATHS;
    expect(starsOf(begun("kindness").dream!).map((s) => [s.kind, s.name])).toEqual([["next", null], ["ahead", null], ["promised", kindness!.name]]);
    expect(starsOf(played(begun("kindness"), 1).dream!).map((s) => [s.kind, s.name?.[0] ?? null])).toEqual([["done", "Room for six"], ["next", null], ["promised", kindness!.name[0]]]);
    expect(starsOf(played(begun("kindness"), 3).dream!).map((s) => s.kind)).toEqual(["done", "done", "reached"]);
  });
});

describe("what the device keeps", () => {
  beforeEach(() => {
    vi.stubGlobal("window", new EventTarget());
    return () => vi.unstubAllGlobals();
  });

  it("is read back as it was written", () => {
    const store = memory();
    const kept = played(begun("wit"), 2);
    expect(writeKept(store, kept)).toBe(true);
    expect(readKept(store)).toEqual(kept);
  });

  it("is nothing where there is none, or where this game can't read it, and never throws", () => {
    const store = memory();
    expect(readKept(store)).toEqual(NOTHING);
    for (const raw of ["", "not json", "null", "[]", '{"version":2,"dream":null,"seen":[]}', '{"version":1,"dream":null}']) {
      store.held.set(DREAM_KEY, raw);
      expect(readKept(store), raw).toEqual(NOTHING);
    }
    store.held.set(DREAM_KEY, '{"version":1,"dream":{"id":"d"},"seen":["mjp01006"]}');
    expect(readKept(store)).toEqual({ ...NOTHING, seen: ["mjp01006"] });
    const refuses: SaveStore = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("full"); } };
    expect([readKept(refuses), writeKept(refuses, NOTHING), readKept(null), writeKept(null, NOTHING)]).toEqual([NOTHING, false, NOTHING, false]);
  });

  it("reads a dream an older game kept, which knew neither the endings nor a replay beside the dream", () => {
    const store = memory();
    const older = { id: "d", path: "wit", order: ["mjp01007", "mjp01006", "mjp01100"], done: ["mjp01007"], begun: "mjp01006", again: null };
    store.held.set(DREAM_KEY, JSON.stringify({ version: 1, dream: older, seen: ["mjp01007"] }));
    const { dream } = readKept(store);
    expect(dream).toEqual({ ...older, againBegun: false, endings: {} });
    // Its first ending stands in for the one nobody kept.
    expect(reachedOf(dream!, "mjp01007")!.ending).toBe("shared-table");
    // A replay under way after the dream's end goes on.
    store.held.set(DREAM_KEY, JSON.stringify({ version: 1, dream: { ...older, done: older.order, begun: "mjp01007", again: "mjp01007" }, seen: [] }));
    expect(enterLevel(readKept(store), "mjp01007").afresh).toBe(false);
  });

  it("starts a finished level once more from its own ending, and goes on with it after a reload", () => {
    const store = memory();
    commit(store, beginDream(NOTHING, path("wit"), "d"));
    levelOpens(store, "mjp01007");
    levelAgain(store, "mjp01007");
    expect(readKept(store).dream).toMatchObject({ begun: "mjp01007", again: null });
    levelEnds(store, "mjp01007", "shared-table");
    levelAgain(store, "mjp01007");
    expect(readKept(store).dream).toMatchObject({ begun: null, again: "mjp01007", againBegun: true });
    expect(levelOpens(store, "mjp01007")).toBe(false);
    levelEnds(store, "mjp01007", "own-fire");
    expect(readKept(store).dream).toMatchObject({ done: ["mjp01007"], again: null, endings: { mjp01007: "own-fire" } });
  });

  it("follows a level from its page, and tells each step on the window", () => {
    const store = memory();
    const told: unknown[] = [];
    window.addEventListener(DREAM_EVENT, (e) => told.push((e as CustomEvent<{ kind: string }>).detail.kind));
    commit(store, beginDream(NOTHING, path("wit"), dreamId()));
    expect([levelOpens(store, "mjp01007"), levelOpens(store, "mjp01007")]).toEqual([true, false]);
    levelEnds(store, "mjp01007", "own-fire");
    levelEnds(store, "mjp01007", "own-fire");
    expect(readKept(store).dream!.done).toEqual(["mjp01007"]);
    expect(told).toEqual(["dream-began", "level-began", "level-ended"]);
  });
});

describe("the page's address", () => {
  it("opens the camp by itself, and the walk with any of its own options", () => {
    for (const search of ["", "?lang=et", "?stats&debug", "?touch"]) expect(screenOf(search), search).toBe("camp");
    for (const search of ["?walk", "?fixtures&time=daytime", "?dev", "?dev&gallery=x", "?mode=scene", "?stage=farmyard"]) expect(screenOf(search), search).toBe("walk");
    expect([screenOf("?level"), screenOf("?level=x&dream"), screenOf("?figures"), screenOf("?made=x")]).toEqual(["level", "level", "figures", "made"]);
  });

  it("leads from the camp to a level and back, under any folder, with how it is shown", () => {
    expect(levelAddress("mjp01006", { pathname: "/p/", search: "" })).toBe("/p/?level=mjp01006&dream");
    expect(levelAddress("mjp01006", { pathname: "/", search: "?lang=et&stats&walk" })).toBe("/?level=mjp01006&dream&lang=et&stats");
    expect(campAddress({ pathname: "/p/", search: "?level=mjp01006&dream" })).toBe("/p/");
    expect(campAddress({ pathname: "/p/", search: "?install&lang=et" })).toBe("/p/?lang=et");
    expect(installAddress({ pathname: "/p/", search: "?lang=et&browser" })).toBe("/p/?install&lang=et");
    expect(campAddress({ pathname: "/p/", search: "?level=mjp01006&dream&debug&vary=time:night" })).toBe("/p/?debug");
  });

  it("asks for the language the player has chosen since, where it asked for one", () => {
    const at = (search: string) => ({ pathname: "/p/", search, hash: "" });
    expect(spokenAddress("en", at("?lang=et"))).toBe("/p/?lang=en");
    expect(spokenAddress("en", at("?level=mjp01006&dream&lang=et&stats"))).toBe("/p/?level=mjp01006&dream&lang=en&stats");
    expect(spokenAddress("et", at("?level=mjp01006"))).toBe("/p/?level=mjp01006");
  });
});

describe("the promised passage", () => {
  it("joined from a level's pages is reviewed as they are", () => {
    const pages = ROOM_FOR_SIX.filter((p) => THE_HOLE.original!.includes(p.original!));
    expect(pages.length).toBeGreaterThan(1);
    for (const lang of ["en", "et"] as const) for (const p of pages) expect(THE_HOLE.readings![lang]!.review, p.id).toEqual(p.readings![lang]!.review);
  });

  const SCREENS = { desktop: [1280, 720], large: [1920, 1080], sideways: [852, 393], "sideways round a camera": [852, 393, 45, 21], "small round a camera": [812, 375, 36, 21], "sideways in a browser": [844, 340], "small sideways": [667, 375], upright: [390, 844], "small upright": [375, 667], "upright over a bar": [393, 793, 0, 34] } as const;

  it("fits every screen whole, in letters that can be read", () => {
    for (const { id, promise } of TELLINGS) {
      for (const mode of ["en", "et"] as const) {
        for (const [name, [width, height, sides, foot]] of Object.entries<readonly [number, number, number?, number?]>(SCREENS)) {
          const room = campRoom({ width, height, sides, foot });
          expect(room.width + 2 * room.side).toBe(width);
          const { leaves, size, lead } = layoutPromise(quoteView(promise, mode, "both"), room);
          const units = leaves.flatMap((l) => l.units.flat());
          const said = `${id} ${mode} ${name}`;
          expect(leaves, said).toHaveLength(1);
          expect(units.flatMap((u) => u.original).join(""), said).toBe(promise.original);
          expect(size, said).toBeGreaterThanOrEqual(15);
          expect(linesIn(units) * lead * size, said).toBeLessThanOrEqual(room.height);
        }
      }
    }
  });

  it("gives way to the credit only as far as a bar at the screen's foot lifts it", () => {
    const high = (screen: { width: number; height: number }, foot?: number) => campRoom({ ...screen, foot }).height;
    const [sideways, upright] = [{ width: 852, height: 393 }, { width: 393, height: 793 }];
    expect(high(sideways) - high(sideways, 21)).toBe(15);
    expect(high(upright) - high(upright, 34)).toBeCloseTo(24);
    // The credit stands clear of a lower one already.
    expect(high(sideways, 5)).toBe(high(sideways));
  });

  it("stays on one page where it doesn't fit, for the camp to scroll", () => {
    const view = quoteView(TELLINGS[1]!.promise, "en", "both");
    const { leaves, size } = layoutPromise(view, campRoom({ width: 480, height: 240 }));
    expect([leaves.length, size]).toEqual([1, 15]);
  });
});
