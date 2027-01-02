// A whole telling, as the reader shows it after a level: which levels have one, and its scenes in the
// languages the player chooses. Each telling loads only as it is opened, and without its level, so the
// camp can show it too.

import { MODES, SETO_TAG, type ModeId } from "../language/modes";
import type { QuotesId } from "../language/quotes";
import type { FullTelling, Id } from "./contract";

const WHOLE = import.meta.glob<FullTelling>("./tellings/*/full.ts", { import: "FULL" });
const fileOf = (level: Id) => `./tellings/${level}/full.ts`;

/** Whether the level `level` has its whole telling to read. */
export const hasFull = (level: Id): boolean => fileOf(level) in WHOLE;

/** The whole telling behind `level`. It fails where there is none, or where it can't be fetched. */
export async function loadFull(level: Id): Promise<FullTelling> {
  const load = WHOLE[fileOf(level)];
  if (!load) throw new Error(`The level "${level}" has no whole telling.`);
  return load();
}

/** A paragraph as shown: its words and their language. */
export interface Paragraph {
  text: string;
  lang: string;
  reading: boolean;
}

/** The telling's scenes in `mode`, each as the original, its reading, or both, as `choice` has it. Entirely Seto has no reading. */
export function sceneText({ scenes }: FullTelling, mode: ModeId, choice: QuotesId): Paragraph[][] {
  const want = MODES[mode].reading;
  const shown = want === null ? "seto" : choice;
  const joined = (scene: FullTelling["scenes"][number], column: 0 | 1 | 2) => scene.map((line) => line[column]).join(" ");
  return scenes.map((scene) => [
    ...(shown === "reading" ? [] : [{ text: joined(scene, 0), lang: SETO_TAG, reading: false }]),
    ...(shown === "seto" ? [] : [{ text: joined(scene, want === "et" ? 2 : 1), lang: MODES[want!].tag, reading: true }]),
  ]);
}

