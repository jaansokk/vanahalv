// What ?bench asks for, and where a level opens for it. The measuring mode times a place part by
// part (../../world/bench/README.md). Pure, so it can be tested.

import type { LevelModule } from "../level/contract";
import type { PreferenceStore } from "../language/preference";
import { recordOf, type OpenResult } from "../level/saves";
import { applyOutcome, startLevel } from "../level/state";
import type { PlaceResult } from "./figures";

export interface BenchOptions {
  /** The level's checkpoints to measure at, one after another, from `?bench=ID,ID`. None measures wherever Elli stands. */
  places: string[];
  /** What is already solved there, from `&solved=ID,ID`. */
  solved: string[];
  /** Whether everyone who goes with Elli in the level has joined her, from `&joined`. */
  joined: boolean;
  /** How many points the picture has to each of the page's own, each way, from `&sharp=1.5`. Null is the game's own, which is 2 on a phone. */
  sharp: number | null;
  /** The most pictures a second, from `&cap=30`. Null is as many as the screen shows. */
  cap: number | null;
  /** How many hidden pages make the shaders in Safari while a world opens, from `&pages=2`. Null is the game's own number. */
  pages: number | null;
  /** Whether no shader made on an earlier visit is used, from `&cold`, so the world opens as on a first one. */
  cold: boolean;
}

const ids = (list: string | null): string[] => (list ?? "").split(",").map((p) => p.trim()).filter(Boolean);

/** What is asked for, if it can be had, or null for the game's own. */
const between = (asked: string | null, least: number, most: number): number | null => {
  const value = asked ? Number(asked) : NaN;
  return value >= least && value <= most ? value : null;
};

const whole = (value: number | null): number | null => (value === null ? null : Math.floor(value));

/** Reads `?bench` from the page's query string, or null without it. */
export function readBenchOptions(search: string): BenchOptions | null {
  const params = new URLSearchParams(search);
  if (!params.has("bench")) return null;
  return { places: ids(params.get("bench")), solved: ids(params.get("solved")), joined: params.has("joined"), sharp: between(params.get("sharp"), 0.5, 3), cap: between(params.get("cap"), 10, 120), pages: whole(between(params.get("pages"), 0, 8)), cold: params.has("cold") };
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
 * Opens `module` at a checkpoint, with everything else in the level as it is at its start, but for what
 * is said to be `solved` and whether its companions have `joined`. So a place is the same each time it is measured.
 */
export function openAtCheckpoint(module: LevelModule, checkpoint: string, { solved, joined }: Pick<BenchOptions, "solved" | "joined">, choices: Readonly<Record<string, string>>, now: Date, local: string | null = null): OpenResult {
  if (!module.checkpoints.some((c) => c.id === checkpoint)) {
    return { ok: false, message: `?bench names no checkpoint of this level: "${checkpoint}". It has ${module.checkpoints.map((c) => c.id).join(", ")}.` };
  }
  const started = startLevel(module, choices, local);
  if (!started.ok) return started;
  const companions = joined ? Object.fromEntries((module.companions ?? []).map((c) => [c.id, { doing: "following" as const }])) : {};
  const gone = [...solved.map((solve) => ({ solve })), { companions }].reduce((state, outcome) => applyOutcome(module, state, outcome, null, "bench").state, started.state);
  const state = { ...gone, checkpoint };
  return { ok: true, opened: { state, record: recordOf(state, 1, now.toISOString(), now), how: "new", writable: true, setAside: null, written: null } };
}
