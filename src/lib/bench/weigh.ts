// What each part of the picture costs on the device itself: the picture is drawn without one part at a time,
// with nobody playing. Between them it is drawn as it is, so that a chip which slows itself down as it goes shows
// as that, and not as what some part costs. Pure, so it can be tested. See ../../world/bench/README.md.

import { middle } from "./play";

/** What is left out or changed, in the order it is tried. */
export const TRIED = [
  { id: "sharp-1.5", label: "Sharpness 1.5" },
  { id: "sharp-1", label: "Sharpness 1" },
  { id: "shadows", label: "No shadow map drawn" },
  { id: "ground", label: "No ground" },
  { id: "grass", label: "No grass" },
  { id: "leaves", label: "No leaves" },
  { id: "things", label: "No made things" },
  { id: "people", label: "No people" },
  { id: "air", label: "No water, mist or sky" },
] as const;
export type Tried = (typeof TRIED)[number]["id"];

/** How long each is drawn, and how much of that is left for it to settle, in ms. */
export const SLOT_MS = 6000;
export const SETTLES_MS = 2000;

/** What is drawn in each slot: null is the picture as it is, first, last and between any two others. */
export const SLOTS: readonly (Tried | null)[] = [null, ...TRIED.flatMap(({ id }) => [id, null])];

export const WEIGHS_MS = SLOTS.length * SLOT_MS;

/** One picture drawn: when it was shown, since the weighing began, and how long the chip had it, in ms. */
export interface Weighed {
  at: number;
  chip: number;
  /** ms of the game's own work meanwhile. Only when that is over is the chip asked whether it is done, so `chip` is never less. */
  work: number;
  calls: number;
  triangles: number;
}

export interface Slot {
  /** The chip's ms for a picture. Its clock has whole ms on a phone, so this is a mean, without the longest and the shortest tenth. */
  chip: number;
  work: number;
  /** Pictures a second. */
  rate: number;
  calls: number;
  triangles: number;
}

const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;

/** Their mean, without the longest and the shortest tenth. */
function trimmed(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const cut = Math.floor(sorted.length / 10);
  return mean(sorted.slice(cut, sorted.length - cut));
}

export function slotOf(pictures: readonly Weighed[], index: number): Slot {
  const from = index * SLOT_MS + SETTLES_MS;
  const to = (index + 1) * SLOT_MS;
  const mine = pictures.filter((p) => p.at > from && p.at <= to);
  return { chip: trimmed(mine.map((p) => p.chip)), work: trimmed(mine.map((p) => p.work)), rate: (mine.length * 1000) / (to - from), calls: middle(mine.map((p) => p.calls)), triangles: middle(mine.map((p) => p.triangles)) };
}

const one = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "–");

export function weighReport({ place, by, pictures, trouble }: { place: string; by: string; pictures: readonly Weighed[]; trouble: readonly string[] }): string[] {
  const slots = SLOTS.map((_, i) => slotOf(pictures, i));
  const whole = slots.filter((_, i) => SLOTS[i] === null);
  const row = (label: string, s: Slot, more: string) => `  ${label.padEnd(24)}${one(s.chip).padStart(6)}${one(s.work).padStart(7)}${one(s.rate).padStart(7)}${String(s.calls).padStart(7)}${String(Math.round(s.triangles / 1000)).padStart(8)}   ${more}`;
  return [
    `Weighed at ${place}, by ${by}, with nobody playing.`,
    ...(trouble.length > 0 ? [`  TROUBLE: ${trouble.join("; ")}`] : []),
    `  ${"".padEnd(24)}${"chip".padStart(6)}${"work".padStart(7)}${"a sec".padStart(7)}${"calls".padStart(7)}${"tri/k".padStart(8)}   saves, beside as it is just before and after`,
    ...TRIED.map(({ id, label }) => {
      const i = SLOTS.indexOf(id);
      const beside = (slots[i - 1]!.chip + slots[i + 1]!.chip) / 2;
      return row(label, slots[i]!, `${one(beside - slots[i]!.chip)} of ${one(beside)}`);
    }),
    row("As it is, in the middle", { chip: middle(whole.map((s) => s.chip)), work: middle(whole.map((s) => s.work)), rate: middle(whole.map((s) => s.rate)), calls: middle(whole.map((s) => s.calls)), triangles: middle(whole.map((s) => s.triangles)) }, ""),
    `  As it is, each time: ${whole.map((s) => one(s.chip)).join("  ")} ms`,
    "  The chip's ms are never less than the work's, so where the two are near, the part may save more than it says.",
  ];
}
