// The buildings' credits, written from what each says of itself, for assets/heritage/CREDITS.md and
// the asset gallery. ./walkIns.test.ts keeps the file in step: run it with UPDATE_CREDITS=1 to write it.

import type { BuildingAbout, BuildingSource, WalkIn } from "./building";
import type { Covering } from "./coverings";
import { COVERING_ABOUT, SNOW_ABOUT } from "./coverings/sources";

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

const list = (title: string, lines: readonly string[] | undefined) => (lines?.length ? [`**${title}**`, "", ...lines.map((l) => `- ${l}`), ""] : []);
const reference = (r: BuildingSource) => `${r.url ? `[${r.title}](${r.url})` : r.title}. ${r.creator}. ${r.licence}. Taken from it: ${r.took}`;

/** What the roof coverings follow, each made once for every building that takes it. */
function coverings(): string[] {
  const names: Record<Covering, string> = { thatch: "Thatch", shingle: "Shingle", plank: "Plank" };
  return [
    "### Roof coverings",
    "",
    "Each is made once, in [`src/lib/walkIn/coverings/`](../../src/lib/walkIn/coverings/), and drawn on every building whose entry names it. The three older [farm buildings](#farm-buildings) have the thatch too.",
    "",
    ...(Object.keys(names) as Covering[]).flatMap((c) => [...list(`${names[c]}: shape references`, COVERING_ABOUT[c].references.map(reference)), ...list(`${names[c]}: guessed`, COVERING_ABOUT[c].guessed)]),
    ...list("Snow on any of them: shape references", SNOW_ABOUT.references.map(reference)),
    ...list("Snow on any of them: guessed", SNOW_ABOUT.guessed),
  ];
}

function entry(b: WalkIn, a: BuildingAbout): string {
  return [
    `### ${a.name}`,
    "",
    `\`${b.id}\`. ${a.follows} Roofs that suit it: ${b.coverings?.join(", ") ?? "its own"}, the first by default.${b.coverings ? " See [Roof coverings](#roof-coverings) for what they follow." : ""}`,
    "",
    ...list("Shape references", a.references.map(reference)),
    ...list("Changed", a.changed),
    ...list("Copied from other buildings here", a.shared),
    ...list("Guessed", a.guessed),
    ...(a.tooNew ? [`**Not for a level set around 1900 or 1875:** ${a.tooNew}`, ""] : []),
  ].join("\n");
}

/** The section of CREDITS.md between its two marks. */
export function creditsOf(buildings: readonly WalkIn[]): string {
  return [CREDITS_BEGIN, "", ...coverings(), ...buildings.flatMap((b) => (b.about ? [entry(b, b.about)] : [])), CREDITS_END].join("\n");
}
