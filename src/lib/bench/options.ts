// What ?bench asks for, and where a level opens for it. The measuring mode times a place part by
// part (../../world/bench/README.md). Pure, so it can be tested.

import type { LevelModule } from "../level/contract";
import type { PreferenceStore } from "../language/preference";
import { recordOf, type OpenResult } from "../level/saves";
import { startLevel } from "../level/state";
import type { PlaceResult } from "./figures";

export interface BenchOptions {
  /** The level's checkpoints to measure at, one after another, from `?bench=ID,ID`. None measures wherever Elli stands. */
  places: string[];
}

/** Reads `?bench` from the page's query string, or null without it. */
export function readBenchOptions(search: string): BenchOptions | null {
  const asked = new URLSearchParams(search).get("bench");
  if (asked === null) return null;
  return { places: asked.split(",").map((p) => p.trim()).filter(Boolean) };
}

/** What a run over several places has measured so far, kept across the page's reloads for the same address. */
export interface Kept {
  search: string;
  results: PlaceResult[];
}

/** What was kept for this address, or nothing: another address starts a run of its own. */
export function readKept(raw: string | null, search: string): PlaceResult[] {
  try {
    const kept = JSON.parse(raw ?? "null") as Kept | null;
    return kept?.search === search && Array.isArray(kept.results) ? kept.results : [];
  } catch {
    return [];
  }
}

/** The place to open at next, or null when play opens as it would without a list. */
export const nextPlace = (options: BenchOptions, kept: readonly PlaceResult[]): string | null => options.places[kept.length] ?? null;

/** Storage that reads what the device holds and keeps every write to itself, so measuring never changes a player's save. */
export function apartStore(store: PreferenceStore | null): PreferenceStore {
  const own = new Map<string, string>();
  return {
    getItem: (key) => own.get(key) ?? store?.getItem(key) ?? null,
    setItem: (key, value) => void own.set(key, value),
  };
}

/**
 * Opens `module` at a checkpoint, with everything else in the level as it is at its start. So a
 * place is the same each time it is measured, but companions who would have joined by then aren't there.
 */
export function openAtCheckpoint(module: LevelModule, checkpoint: string, choices: Readonly<Record<string, string>>, now: Date, local: string | null = null): OpenResult {
  if (!module.checkpoints.some((c) => c.id === checkpoint)) {
    return { ok: false, message: `?bench names no checkpoint of this level: "${checkpoint}". It has ${module.checkpoints.map((c) => c.id).join(", ")}.` };
  }
  const started = startLevel(module, choices, local);
  if (!started.ok) return started;
  const state = { ...started.state, checkpoint };
  return { ok: true, opened: { state, record: recordOf(state, 1, now.toISOString(), now), how: "new", writable: true, setAside: null, written: null } };
}
