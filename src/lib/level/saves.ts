// Local saves: a level's playthrough kept on the device, so a reload or a phone's interruption
// resumes it, with no sign-in, server or dream. One record per level, holding its last safe state
// (`snapshot`) in an envelope with its own version. A record this runtime can't resume, from a
// revision the level no longer restores, a newer version or broken, is set aside before anything
// replaces it, and a write that fails leaves the record before it untouched, so the last good save
// survives both. Pure but for the storage it is given, so it can be tested. See ./README.md.

import type { Id, LevelModule, LevelSave, LevelState } from "./contract";
import { restoreSave, snapshot, startLevel, type RestoreFailure } from "./state";

/** The version of the saved record, raised whenever its shape changes in a way an older runtime can't read. */
export const SAVE_VERSION = 1;

/** Where a level's record is kept, under the browser's local storage, apart from the language preference. */
export const saveKey = (level: Id) => `vanahalv:level-save:${level}`;
/** Where a record that couldn't be resumed is kept aside, the latest one only. */
export const asideKey = (level: Id) => `${saveKey(level)}:set-aside`;

/** The parts of `Storage` the saves use. */
export type SaveStore = Pick<Storage, "getItem" | "setItem">;

/** What is kept for a level: its playthrough's last safe state, in a versioned envelope. */
export interface SavedPlaythrough {
  version: typeof SAVE_VERSION;
  /** Counts the playthroughs of this level on this device, from 1. A new playthrough raises it. */
  playthrough: number;
  /** When the playthrough started and when this was saved, as ISO times on the device's clock. */
  started: string;
  saved: string;
  state: LevelSave;
}

/** Why a record wasn't resumed: a version this runtime can't read, unreadable data, or the level's own refusal. */
export type SetAsideReason = "unsupported-version" | "unreadable" | RestoreFailure;

/** What the device holds for a level. */
export type Found =
  | { kind: "none" }
  | { kind: "resume"; record: SavedPlaythrough; state: LevelState }
  | { kind: "incompatible"; reason: SetAsideReason; message: string; raw: string; playthrough: number };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** What the device holds for `module`, and whether it resumes. Never writes. */
export function findSave(store: SaveStore | null, module: LevelModule): Found {
  let raw: string | null = null;
  try {
    raw = store?.getItem(saveKey(module.id)) ?? null;
  } catch {
    raw = null;
  }
  if (raw === null) return { kind: "none" };
  const refuse = (reason: SetAsideReason, message: string, playthrough = 0): Found => ({ kind: "incompatible", reason, message, raw: raw!, playthrough });
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return refuse("unreadable", "The saved record isn't JSON.");
  }
  if (!isRecord(data)) return refuse("unreadable", "The saved record isn't an object.");
  const count = Number.isInteger(data.playthrough) && (data.playthrough as number) >= 1 ? (data.playthrough as number) : 0;
  if (data.version !== SAVE_VERSION) return refuse("unsupported-version", `The saved record is version ${String(data.version)}; this runtime reads version ${SAVE_VERSION}.`, count);
  if (count === 0 || typeof data.started !== "string" || typeof data.saved !== "string") return refuse("unreadable", "The saved record is missing its playthrough or times.");
  const restored = restoreSave(module, data.state);
  if (!restored.ok) return refuse(restored.reason, restored.message, count);
  return { kind: "resume", record: data as unknown as SavedPlaythrough, state: restored.state };
}

/** The outcome of a write: kept, or not, with why. A failed write changes nothing that was kept. */
export type Written = { ok: true } | { ok: false; message: string };

function put(store: SaveStore | null, key: string, value: string): Written {
  if (!store) return { ok: false, message: "This browser offers no local storage here." };
  try {
    store.setItem(key, value);
    return { ok: true };
  } catch (e) {
    // Local storage throws, as QuotaExceededError, when it is full or offers no room, as some
    // private windows do. The value it held stays as it was.
    return { ok: false, message: `The device didn't keep the save: ${e instanceof Error ? e.name : String(e)}.` };
  }
}

/** The record of `state` for playthrough `playthrough`, saved at `now`. */
export function recordOf(state: LevelState, playthrough: number, started: string, now: Date): SavedPlaythrough {
  return { version: SAVE_VERSION, playthrough, started, saved: now.toISOString(), state: snapshot(state) };
}

/** Keeps `record` as its level's save. A failure leaves the save before it as it was. */
export function writeSave(store: SaveStore | null, record: SavedPlaythrough): Written {
  return put(store, saveKey(record.state.level), JSON.stringify(record));
}

/** Whether two records hold the same safe state, so writing the second would change nothing that matters. */
export const sameState = (a: SavedPlaythrough | null, b: SavedPlaythrough): boolean =>
  a !== null && a.playthrough === b.playthrough && JSON.stringify(a.state) === JSON.stringify(b.state);

/** A playthrough opened for play: its state, its record, how it began, and whether saves can be written. */
export interface Opened {
  state: LevelState;
  record: SavedPlaythrough;
  how: "new" | "resumed";
  /** Whether this playthrough's saves may replace what the device holds. False when the record set aside couldn't be kept. */
  writable: boolean;
  /** Why the record found wasn't resumed, if it wasn't. */
  setAside: { reason: SetAsideReason; message: string; kept: boolean } | null;
  /** The first write's outcome, for a new playthrough, or null on a resume. */
  written: Written | null;
}

export type OpenResult = { ok: true; opened: Opened } | { ok: false; message: string };

/**
 * Opens `module` for play: resumes the playthrough the device holds, or starts a new one with
 * `choices` for its variations and saves it at once. A resume keeps the variations it was saved
 * with, whatever `choices` asks. `fresh` starts a new playthrough even where one could resume, as
 * the player's explicit choice. A record that can't be resumed is set aside first, and if that
 * fails, the new playthrough plays without replacing it. `local` is the player's time of day, for a
 * level whose time follows it.
 */
export function openPlaythrough(
  store: SaveStore | null,
  module: LevelModule,
  choices: Readonly<Record<string, string>>,
  now: Date,
  fresh = false,
  local: string | null = null,
): OpenResult {
  const found = findSave(store, module);
  if (found.kind === "resume" && !fresh) {
    return { ok: true, opened: { state: found.state, record: found.record, how: "resumed", writable: true, setAside: null, written: null } };
  }
  const started = startLevel(module, choices, local);
  if (!started.ok) return started;
  let writable = true;
  let setAside: Opened["setAside"] = null;
  let count = found.kind === "resume" ? found.record.playthrough : 0;
  if (found.kind === "incompatible") {
    const kept = put(store, asideKey(module.id), found.raw);
    writable = kept.ok;
    setAside = { reason: found.reason, message: found.message, kept: kept.ok };
    count = found.playthrough;
  }
  const record = recordOf(started.state, count + 1, now.toISOString(), now);
  const written = writable ? writeSave(store, record) : { ok: false as const, message: "The record that couldn't be resumed couldn't be set aside, so it is left as it was." };
  return { ok: true, opened: { state: started.state, record, how: "new", writable, setAside, written } };
}

/** `state` opened for a look at one step of a level: play goes on from it, and what the device keeps stays as it is. */
export function openStep(state: LevelState, now: Date): Opened {
  return { state, record: recordOf(state, 1, now.toISOString(), now), how: "new", writable: false, setAside: null, written: null };
}

/** A new playthrough after `previous`, as Replay the tale starts: its first record, saved at once if `writable`. */
export function newPlaythrough(
  store: SaveStore | null,
  module: LevelModule,
  choices: Readonly<Record<string, string>>,
  previous: SavedPlaythrough,
  now: Date,
  writable: boolean,
  local: string | null = null,
): { ok: true; state: LevelState; record: SavedPlaythrough; written: Written } | { ok: false; message: string } {
  const started = startLevel(module, choices, local);
  if (!started.ok) return started;
  const record = recordOf(started.state, previous.playthrough + 1, now.toISOString(), now);
  return { ok: true, state: started.state, record, written: writable ? writeSave(store, record) : { ok: false, message: "Saving is off for this page." } };
}
