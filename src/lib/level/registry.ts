// Where levels come from: the invented fixtures in ./fixtures, invented levels that try a proposal
// not yet agreed in ./proposals, and on the dev server alone, private
// levels from a folder outside the repository (`VANAHALV_PRIVATE_LEVELS`, see ./README.md). A level
// is found by its file's name, `ID.level.ts`, and loaded only when it is played.

import { PRIVATE_LEVELS } from "virtual:vanahalv-private-levels";

const FIXTURES = import.meta.glob(["./fixtures/*.level.ts", "./proposals/*.level.ts"]);

export interface LevelSource {
  id: string;
  origin: "fixture" | "proposal" | "private";
  /** The file's path, for messages. */
  file: string;
  load: () => Promise<unknown>;
}

type Loaders = Record<string, () => Promise<unknown>>;

const idOf = (file: string) => file.replace(/^.*[\\/]/, "").replace(/\.level\.ts$/, "");

/** Every level there is to play, fixtures first, each by its file's id. */
export function levelSources(fixtures: Loaders = FIXTURES, privates: Loaders = PRIVATE_LEVELS): LevelSource[] {
  return [
    ...Object.entries(fixtures).map(([file, load]) => ({ id: idOf(file), origin: file.startsWith("./proposals/") ? ("proposal" as const) : ("fixture" as const), file, load })),
    ...Object.entries(privates).map(([file, load]) => ({ id: idOf(file), origin: "private" as const, file, load })),
  ];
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
