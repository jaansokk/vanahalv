// Where levels come from: those made from tellings in ./tellings, the invented fixtures in ./fixtures,
// and on the dev server alone, private levels from a folder outside the repository
// (`VANAHALV_PRIVATE_LEVELS`, see ./README.md). A level is found by its file's name, `ID.level.ts`,
// and loaded only when it is played.

import { PRIVATE_LEVELS } from "virtual:vanahalv-private-levels";
import type { LevelModule, LevelState } from "./contract";

type Loaders = Record<string, () => Promise<unknown>>;

const TELLINGS = import.meta.glob("./tellings/*.level.ts");
const FIXTURES = import.meta.glob("./fixtures/*.level.ts");

// On the dev server alone, each level's way through (./playTesting.ts), to open it at one of its steps.
const WAYS: Loaders = import.meta.env.DEV ? import.meta.glob(["./tellings/*/through.ts", "./fixtures/*/through.ts"]) : {};

export interface LevelSource {
  id: string;
  origin: "telling" | "fixture" | "private";
  /** The file's path, for messages. */
  file: string;
  load: () => Promise<unknown>;
}

const idOf = (file: string) => file.replace(/^.*[\\/]/, "").replace(/\.level\.ts$/, "");

/**
 * Every level there is to play, each by its file's id: those made from tellings first, then the
 * fixtures and the private ones. Fixtures given by the caller come without this repository's tellings.
 */
export function levelSources(fixtures: Loaders = FIXTURES, privates: Loaders = PRIVATE_LEVELS, tellings: Loaders = fixtures === FIXTURES ? TELLINGS : {}): LevelSource[] {
  return [
    ...Object.entries(tellings).map(([file, load]) => ({ id: idOf(file), origin: "telling" as const, file, load })),
    ...Object.entries(fixtures).map(([file, load]) => ({ id: idOf(file), origin: "fixture" as const, file, load })),
    ...Object.entries(privates).map(([file, load]) => ({ id: idOf(file), origin: "private" as const, file, load })),
  ];
}

/** The state at the step `name` of the way through `level`, or which steps there are. */
export async function loadStep(level: LevelModule, name: string, ways: Loaders = WAYS): Promise<{ ok: true; state: LevelState } | { ok: false; message: string }> {
  const load = Object.entries(ways).find(([file]) => file.endsWith(`/${level.id}/through.ts`))?.[1];
  if (!load) return { ok: false, message: `"${level.id}" has no way through to open at a step.` };
  const steps = ((await load()) as { through: (level: LevelModule) => readonly { name: string; state: LevelState }[] }).through(level);
  const step = steps.find((s) => s.name === name);
  return step ? { ok: true, state: step.state } : { ok: false, message: `"${level.id}" has no step "${name}", but ${steps.map((s) => s.name).join(", ")}.` };
}

export type Loaded = { ok: true; source: LevelSource; module: unknown } | { ok: false; message: string };

/** Loads the level `id`: its module's default export, unchecked. */
export async function loadLevel(id: string, sources: readonly LevelSource[] = levelSources()): Promise<Loaded> {
  const found = sources.filter((s) => s.id === id);
  if (found.length === 0) return { ok: false, message: `There is no level "${id}".` };
  if (found.length > 1) return { ok: false, message: `More than one file is the level "${id}": ${found.map((s) => s.file).join(", ")}.` };
  const source = found[0]!;
  try {
    const file = (await source.load()) as { default?: unknown };
    return { ok: true, source, module: file.default };
  } catch (e) {
    return { ok: false, message: `The level "${id}" didn't load: ${String(e)}` };
  }
}
