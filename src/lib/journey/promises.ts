// The passages the paths promise their last tellings with, chosen by the project's owner on 31 December
// 2026. Each stops just before its telling's decisive moment. The originals are exactly as the archive's
// texts spell them. The readings were drafted by a model. Each says whether a person has reviewed it, and one
// joined from a level's pages is reviewed if the pages are. They are cut where the original's own phrases
// end, so that the camp's lines turn like a book's.

import type { PassageDef, ReadingDef, Review } from "../level/contract";
import { PASSAGES as ROOM_FOR_SIX } from "../level/tellings/mjp01006/passages";
import { PASSAGES as THE_KEYHOLE } from "../level/tellings/mjp01100/passages";

const UNREVIEWED: Review = { status: "unreviewed" };
const REVIEWED: Review = { status: "reviewed", by: "Jaan Sokk", on: "2027-01-02" };
const reading = (phrases: readonly string[], review: Review = UNREVIEWED): ReadingDef => ({ text: phrases.join(""), phrases, by: "model", review });

/** Pages that follow one another in a level's book, as the one passage they are in the telling. */
function joined(id: string, pages: readonly PassageDef[], ids: readonly string[]): PassageDef {
  const parts = ids.map((want) => {
    const page = pages.find((p) => p.id === want);
    if (!page) throw new Error(`There is no passage "${want}" to promise a telling with.`);
    return page;
  });
  const phrases = (lang: "en" | "et") => parts.flatMap((p, i) => (p.readings![lang]!.phrases ?? []).map((text, k, all) => (k === all.length - 1 && i < parts.length - 1 ? `${text} ` : text)));
  // Reviewed only if every page is.
  const review = (lang: "en" | "et") => {
    const reviews = parts.map((p) => p.readings![lang]!.review ?? UNREVIEWED);
    return reviews.find((r) => r.status === "unreviewed") ?? reviews[0]!;
  };
  const { ref, credit, permission } = parts[0]!;
  return { id, original: parts.map((p) => p.original).join(" "), readings: { en: reading(phrases("en"), review("en")), et: reading(phrases("et"), review("et")) }, ref, credit, permission };
}

/** Room for six: the hole in the smithy's wall. */
export const THE_HOLE = joined("the-hole", ROOM_FOR_SIX, ["a-hole", "sit-on-your-tongue", "the-tongue"]);

/** The keyhole: the oven, and the boy on the peel. In "mõistas" and "mahas" the last s is a "not", as in "käses". */
export const THE_OVEN: PassageDef = {
  id: "the-oven",
  original:
    "Tuu voori käses imp sõrme vällä tsusada, a läts eis sisse kaema. Kaes poiskĕnĕ jo nii lihav, ku nõrgus õnne. Sis käsk tütärlatsĕl aho kõvvaste ar küttä. Tütärlats kütt kah. Ku ahi sai kütet, võtt poisikĕsĕ karbist vällä ja käsk leevä lapju päle lammĕda. Poisikĕnĕ mõistas lammĕda, tõmmas jalah kokko ja käeh ai püstü, nigu mahas ahju. Poisikĕnĕ ütel nõiale, lamme sa näütä meele.",
  readings: {
    en: reading([
      "This time she no longer told him to put a finger out, ",
      "but went in herself to look. ",
      "She saw the boy was already so fat ",
      "that he was all but dripping. ",
      "Then she told the girl to heat the oven well. ",
      "And the girl heated it. ",
      "When the oven was hot, ",
      "she took the boy out of the box and told him to lie down on the bread peel. ",
      "The boy didn’t know how to lie down, ",
      "he pulled his legs up and stuck his arms in the air, ",
      "so that he wouldn’t fit in the oven. ",
      "The boy said to the witch, ",
      "“You lie down, show us.”",
    ], REVIEWED),
    et: reading([
      "Seekord ei käskinud ta enam sõrme välja pista, ",
      "vaid läks ise sisse vaatama. ",
      "Vaatab, poisike juba nii lihav, ",
      "et lausa nõrgub. ",
      "Siis käskis tüdrukul ahju kõvasti kuumaks kütta. ",
      "Tüdruk küttiski. ",
      "Kui ahi sai köetud, ",
      "võttis poisikese kastist välja ja käskis leivalabida peale pikali heita. ",
      "Poisike ei osanud pikali heita, ",
      "tõmbas jalad kokku ja ajas käed püsti, ",
      "nii et ei mahtunud ahju. ",
      "Poisike ütles nõiale, ",
      "heida sina pikali, näita meile.",
    ], REVIEWED),
  },
  ref: THE_KEYHOLE[0]!.ref,
  credit: THE_KEYHOLE[0]!.credit,
  permission: "text",
};

/** A shirtful of fire: the poor brother's feast, where they ask him how he got rich. */
export const THE_FEAST: PassageDef = {
  id: "the-feast",
  original:
    "Joodi sis vaesõ vele purjo, üts and, tõõnõ ja jäi purjo ni naksi küsümä vaesõ vele käest, õt kuis sa nii rikkast kõrraga lätsi. Rikas veli ütel, õt ammu sa mu puul tuld käve küsümäh ja no om sul viil valusaba tulõ ku´ mul. Vaenõ veli ütel õt ma muilõ õi ütle´ ku´ rikkalõ velele.",
  readings: {
    en: reading([
      "Then they got the poor brother drunk, ",
      "one gave him a drink, ",
      "then another, until he was drunk, and they began to ask the poor brother, ",
      "“How did you get so rich all at once?” ",
      "The rich brother said, ",
      "“Not long ago you came to my house to ask for fire, and now your fire is even brighter than mine.” ",
      "The poor brother said, “I won’t tell anyone but my rich brother.”",
    ], REVIEWED),
    et: reading([
      "Joodeti siis vaene vend purju, ",
      "üks andis, ",
      "teine andis ja ta jäi purju ning hakati vaeselt vennalt küsima, ",
      "et kuidas sa nii korraga rikkaks said. ",
      "Rikas vend ütles, ",
      "et alles sa käisid minu juures tuld küsimas ja nüüd on sul veel heledam tuli kui mul. ",
      "Vaene vend ütles, et ma teistele ei ütle, ainult rikkale vennale.",
    ], REVIEWED),
  },
  ref: "ERA II 173, 126,127/9 (2), 1938",
  credit: "Told by Marija Sootalu, written down by Anna Tammeorg. Estonian Folklore Archives, Estonian Literary Museum",
  permission: "text",
};
