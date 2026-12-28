// What the level shows of its telling. These are invented. A telling's carry its place in the archive as
// `ref`, who told it, who wrote it down and the archive as `credit`, its original as the archive spells
// it, and no `invented` (see ../../README.md, Levels made from tellings).

import type { PassageDef } from "@vanahalv/level";

export const PASSAGES: readonly PassageDef[] = [
  {
    id: "a-way-over",
    // Shown once she has acted it out. A page of a book has no `after`.
    after: { solved: "ditch-bridged" },
    original: "Välja mõeldud asendustekst.",
    readings: {
      en: { text: "Invented placeholder reading: there was a way over.", by: "model", review: { status: "unreviewed" } },
      et: { text: "Välja mõeldud asendustõlge: üle sai minna.", by: "model", review: { status: "unreviewed" } },
    },
    ref: "INVENTED 1, no archive",
    credit: "Invented for tests",
    permission: "text",
    invented: true,
  },
];
