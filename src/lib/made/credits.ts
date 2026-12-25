// The made assets' part of assets/heritage/CREDITS.md, written from what each asset says of itself,
// so the credits can't fall behind the assets. ./credits.test.ts keeps the file in step, and writes
// it when asked: `CREDITS=write npx vitest run src/lib/made/credits.test.ts`.

import type { MadeAbout } from "./contract";
import { PEOPLE, STATUS, THINGS } from "./catalogue";

export const BEGIN = "<!-- made assets: written from src/lib/made by src/lib/made/credits.ts, don't edit by hand -->";
export const END = "<!-- end of made assets -->";

const sentence = (s: string) => (s === "" || /[.!?]$/.test(s) ? s : `${s}.`);

function about(a: MadeAbout): string {
  const lines = [`### ${a.name}`, "", `\`${a.id}\`. ${sentence(a.status ?? STATUS)}`, ""];
  for (const r of a.references) lines.push(`- ${r.title}, ${r.maker}, ${r.year}. ${r.collection}. [Source](${r.url}) · Licence: ${r.licence}. Taken from it: ${sentence(r.took)}`);
  if (a.references.length === 0) lines.push("- No reference: a design of our own.");
  if (a.changed) lines.push(`- Changed: ${sentence(a.changed)}`);
  if (a.guessed) lines.push(`- Guessed: ${sentence(a.guessed)}`);
  return lines.join("\n");
}

/** The whole part, its markers included. */
export function creditsPart(): string {
  return [
    BEGIN,
    "",
    "## Built for levels",
    "",
    "Things, places and people built in code by Claude in December 2026, at Jaan's request, in [`src/lib/made/`](../../src/lib/made/README.md). They show in developer mode's asset gallery under *Built for levels*.",
    "",
    "**Licence.** Code under the project's Apache-2.0 licence. The references listed under each keep their own licences, given as their pages state them. The assets take shapes, proportions and colours from them and copy no image, so Jaan decided on 23 December 2026 that a reference may have any licence, or state none.",
    "",
    "**How the people go.** Everybody stands, walks, runs and leaps by the clips Elli has, from Quaternius's Universal Animation Library, CC0 1.0, on the skeleton of the same maker's Universal Base Characters, CC0 1.0: [their sources](../elli/CREDITS.md). Each is posed again in code for a build and a manner of their own, which are guessed where a person's entry says how they walk is. All other movements are written in code.",
    "",
    [...PEOPLE, ...THINGS].map(about).join("\n\n"),
    "",
    END,
  ].join("\n");
}

/** `credits`, the file as it is, with the made assets' part put in or brought up to date. */
export function withCredits(credits: string, part = creditsPart()): string {
  const from = credits.indexOf(BEGIN);
  const to = credits.indexOf(END);
  if (from < 0 || to < 0) return `${credits.trimEnd()}\n\n${part}\n`;
  return credits.slice(0, from) + part + credits.slice(to + END.length);
}
