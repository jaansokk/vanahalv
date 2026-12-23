// The buildings' credits, written from what each says of itself, for assets/heritage/CREDITS.md and
// the asset gallery. ./walkIns.test.ts keeps the file in step: run it with UPDATE_CREDITS=1 to write it.

import type { BuildingAbout, WalkIn } from "./building";

export const CREDITS_BEGIN = "<!-- walk-in buildings: written from src/lib/walkIn/ by its test, don't edit by hand -->";
export const CREDITS_END = "<!-- /walk-in buildings -->";

/** Everything that differs from the sources, as one paragraph for the gallery. */
export function changesOf(a: BuildingAbout): string {
  return [
    "Built in code from the game's surfaces. Shapes only, and no image is copied.",
    ...a.changed,
    ...(a.shared?.length ? [`Copied from other buildings here: ${a.shared.join(" ")}`] : []),
    a.guessed.length ? `Guessed: ${a.guessed.join(" ")}` : "Nothing is guessed.",
    ...(a.tooNew ? [`Not for a level set around 1900 or 1875: ${a.tooNew}`] : []),
  ].join(" ");
}

function entry(b: WalkIn, a: BuildingAbout): string {
  const list = (title: string, lines: readonly string[] | undefined) => (lines?.length ? [`**${title}**`, "", ...lines.map((l) => `- ${l}`), ""] : []);
  return [
    `### ${a.name}`,
    "",
    `\`${b.id}\`. ${a.follows} Roofs that suit it: ${b.coverings?.join(", ") ?? "its own"}, the first by default.`,
    "",
    ...list("Shape references", a.references.map((r) => `${r.url ? `[${r.title}](${r.url})` : r.title}. ${r.creator}. ${r.licence}. Taken from it: ${r.took}`)),
    ...list("Changed", a.changed),
    ...list("Copied from other buildings here", a.shared),
    ...list("Guessed", a.guessed),
    ...(a.tooNew ? [`**Not for a level set around 1900 or 1875:** ${a.tooNew}`, ""] : []),
  ].join("\n");
}

/** The section of CREDITS.md between its two marks. */
export function creditsOf(buildings: readonly WalkIn[]): string {
  return [CREDITS_BEGIN, "", ...buildings.flatMap((b) => (b.about ? [entry(b, b.about)] : [])), CREDITS_END].join("\n");
}
