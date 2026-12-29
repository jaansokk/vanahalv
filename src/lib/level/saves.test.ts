// Local saves on a stand-in for the browser's local storage: a new playthrough saved at once, a
// resume after a reload, the last good save kept through an incompatible revision, an unreadable or
// newer record and a failed write, completion, and an explicit new playthrough.
import { describe, expect, it } from "vitest";
import type { LevelModule } from "./contract";
import trail from "./fixtures/encounter-trail.level";
import { asideKey, findSave, newPlaythrough, openPlaythrough, openStep, recordOf, SAVE_VERSION, saveKey, type SaveStore, writeSave } from "./saves";
import { failAttempt, interact, reach } from "./state";
import { LANGUAGE_KEY } from "../language/preference";

/** Local storage as a map, which refuses writes while `full` is set, as a full or private store does. */
class Store implements SaveStore {
  data = new Map<string, string>();
  full = false;
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.full) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    this.data.set(key, value);
  }
}

const NOW = new Date("2026-12-21T10:00:00Z");
const LATER = new Date("2026-12-21T10:05:00Z");
const KEY = saveKey("encounter-trail");

function open(store: SaveStore | null, module: LevelModule = trail, choices: Record<string, string> = {}, fresh = false) {
  const result = openPlaythrough(store, module, choices, NOW, fresh);
  if (!result.ok) throw new Error(result.message);
  return result.opened;
}

describe("local saves", () => {
  it("save a new playthrough at once, with its own version, apart from the language", () => {
    const store = new Store();
    store.setItem(LANGUAGE_KEY, "et");
    const opened = open(store, trail, { time: "evening" });
    expect(opened).toMatchObject({ how: "new", writable: true, setAside: null, written: { ok: true } });
    const kept = JSON.parse(store.getItem(KEY)!);
    expect(kept).toMatchObject({ version: SAVE_VERSION, playthrough: 1, started: NOW.toISOString(), state: { level: "encounter-trail", revision: 1, variation: { time: "evening" }, checkpoint: "trailhead" } });
    expect(store.getItem(LANGUAGE_KEY)).toBe("et");
    expect(JSON.stringify(kept)).not.toMatch(/"(language|lang)"/);
  });

  it("resume after a reload with the variations it was saved with, whatever the page asks", () => {
    const store = new Store();
    let { state, record } = open(store, trail, { time: "evening" });
    state = reach(trail, state, "before-ditch").state;
    state = failAttempt(state, "ditch", "ditch-fail").state;
    expect(writeSave(store, recordOf(state, record.playthrough, record.started, LATER))).toEqual({ ok: true });
    const resumed = open(store, trail, { time: "daytime" });
    expect(resumed.how).toBe("resumed");
    expect(resumed.state).toMatchObject({ checkpoint: "before-ditch", variation: { time: "evening" }, kept: { attempts: { ditch: 1 } } });
    expect(resumed.record).toMatchObject({ playthrough: 1, saved: LATER.toISOString() });
  });

  it("keep the last good save when a write fails, and resume it", () => {
    const store = new Store();
    let { state, record } = open(store);
    state = reach(trail, state, "before-ditch").state;
    writeSave(store, recordOf(state, 1, record.started, NOW));
    const good = store.getItem(KEY);
    store.full = true;
    state = reach(trail, state, "before-bridge").state;
    const failed = writeSave(store, recordOf(state, 1, record.started, LATER));
    expect(failed).toEqual({ ok: false, message: "The device didn't keep the save: QuotaExceededError." });
    expect(store.getItem(KEY)).toBe(good);
    store.full = false;
    expect(open(store).state.checkpoint).toBe("before-ditch");
  });

  it("set an incompatible revision's save aside, and start a new playthrough", () => {
    const store = new Store();
    const first = open(store);
    const old = store.getItem(KEY)!;
    // Revision 2 changes the level in a way it doesn't restore revision 1's saves through.
    const revised: LevelModule = { ...trail, revision: 2 };
    const opened = open(store, revised);
    expect(opened).toMatchObject({ how: "new", writable: true, setAside: { reason: "unsupported-revision", kept: true } });
    expect(store.getItem(asideKey("encounter-trail"))).toBe(old);
    expect(JSON.parse(store.getItem(KEY)!)).toMatchObject({ playthrough: first.record.playthrough + 1, state: { revision: 2 } });
    // A revision that restores revision 1 resumes it instead.
    const store2 = new Store();
    open(store2);
    expect(open(store2, { ...trail, revision: 2, restores: [{ from: 1 }] }).how).toBe("resumed");
  });

  it("leave a save it can't resume untouched when it can't be set aside, and play without saving", () => {
    const store = new Store();
    open(store);
    const old = store.getItem(KEY);
    store.full = true;
    const opened = open(store, { ...trail, revision: 2 });
    expect(opened).toMatchObject({ how: "new", writable: false, setAside: { kept: false }, written: { ok: false } });
    expect(store.getItem(KEY)).toBe(old);
  });

  it("set aside a newer version's record or an unreadable one", () => {
    const store = new Store();
    store.setItem(KEY, JSON.stringify({ version: SAVE_VERSION + 1, playthrough: 3, started: "", saved: "", state: {} }));
    expect(findSave(store, trail)).toMatchObject({ kind: "incompatible", reason: "unsupported-version", playthrough: 3 });
    expect(open(store)).toMatchObject({ setAside: { reason: "unsupported-version" }, record: { playthrough: 4 } });
    store.setItem(KEY, "{not json");
    expect(open(store).setAside).toMatchObject({ reason: "unreadable" });
    expect(store.getItem(asideKey("encounter-trail"))).toBe("{not json");
  });

  it("are left alone where a level is opened for a look at one of its steps", () => {
    const { state } = open(null);
    expect(openStep(state, NOW)).toMatchObject({ state, writable: false, written: null, setAside: null });
  });

  it("play on where the browser offers no storage", () => {
    expect(open(null)).toMatchObject({ how: "new", written: { ok: false } });
    const refusing: SaveStore = {
      getItem: () => {
        throw new DOMException("Denied", "SecurityError");
      },
      setItem: () => {
        throw new DOMException("Denied", "SecurityError");
      },
    };
    expect(open(refusing)).toMatchObject({ how: "new", written: { ok: false } });
  });

  it("keep a completed playthrough complete, and start a new one only when asked", () => {
    const store = new Store();
    let { state, record } = open(store);
    // The trail's last step, reached directly for this test.
    state = interact(trail, { ...state, world: { ...state.world, solved: ["bridge", "goose-crossing"] } }, "go-home", { location: "road", x: 41.5, z: 0 }).state;
    writeSave(store, recordOf(state, record.playthrough, record.started, LATER));
    const back = open(store);
    expect(back).toMatchObject({ how: "resumed", state: { world: { ending: "home" } } });
    const next = newPlaythrough(store, trail, {}, back.record, LATER, true);
    if (!next.ok) throw new Error(next.message);
    expect(next.state.world.ending).toBeNull();
    expect(JSON.parse(store.getItem(KEY)!)).toMatchObject({ playthrough: 2, started: LATER.toISOString(), state: { world: { ending: null } } });
    // ?fresh does the same from the page.
    expect(open(store, trail, {}, true)).toMatchObject({ how: "new", record: { playthrough: 3 } });
  });
});
