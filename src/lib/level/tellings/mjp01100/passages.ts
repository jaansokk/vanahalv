// The telling, in the words the level shows. The original is exactly as the archive's text spells it,
// without its page marks. The readings were drafted by a model, and a person has reviewed them in both
// languages. One that is changed or cut into other phrases is unreviewed again.
// The first is read in a book, and each of the rest is shown once it has been acted out.

import type { Enactment, PassageDef } from "@vanahalv/level";

const REF = "ERA II 174, 221/3 (5), 1938";
const CREDIT = "Told by Maria Reinola, written down by Anna and Mihkel Reinola. Estonian Folklore Archives, Estonian Literary Museum";

const REVIEW = { status: "reviewed", by: "Jaan Sokk", on: "2027-01-02" } as const;

const page = (id: string, original: string, en: readonly string[], et: readonly string[], after?: Enactment, longer?: number): PassageDef => {
  const reading = (phrases: readonly string[]) => ({ text: phrases.join(""), ...(after ? {} : { phrases }), by: "model" as const, review: REVIEW });
  return { id, original, readings: { en: reading(en), et: reading(et) }, ref: REF, credit: CREDIT, permission: "text", ...(after ? { after } : {}), ...(longer ? { longer } : {}) };
};

export const PASSAGES: readonly PassageDef[] = [
  page(
    "berry-picking",
    "Latseh lätsivä katĕkese marja, üts ol´l´ tütärlats tĕĕne poisikene. Korsivvah-korsivvah, nii argi esüvväh.",
    ["Two children went berry picking. ", "One was a girl, the other a boy. ", "They picked and picked, ", "and so they got lost."],
    ["Kaks last läksid marjule. ", "Üks oli tüdruk, teine poiss. ", "Korjasid ja korjasid, ", "ja nii ära eksisidki."],
  ),
  page("carry-us", "partsih veege meid ar üle …", ["Ducks, carry us across …"], ["Pardid, viige meid üle …"], { solved: "ducks-called" }),
  page("my-walls", "latseh mis tii mu sainu kakude", ["Children, why are you tearing my walls?"], ["Lapsed, miks te mu seinu kisute?"], { solved: "walls-torn" }),
  page("come-in", "ja kuts latsĕh tarrĕ", ["And she called the children in."], ["Ja kutsus lapsed tuppa."], { solved: "walls-torn" }),
  page("a-finger", "Käsk poisikĕsĕl sõrme ütest mulgust vällä tsusada.", ["She told the boy to put a finger out through a hole."], ["Käskis poisil sõrme ühest august välja pista."], { solved: "walls-torn" }, 2),
  page("go-on-feeding", "Ja käsk tütärlatsĕl edesi süütä", ["And she told the girl to go on feeding him."], ["Ja käskis tüdrukul edasi sööta."], { solved: "twig-shown" }),
  page("a-long-time", "Sis läts jo veiga pallo aigu", ["Then a very long time went by."], ["Siis läks juba väga palju aega."], { solved: "bone-shown" }),
  page(
    "she-went-in",
    "Tuu voori käses imp sõrme vällä tsusada, a läts eis sisse kaema.",
    ["This time she no longer told him to put a finger out, but went in herself to look."],
    ["Seekord ei käskinud ta enam sõrme välja pista, vaid läks ise sisse vaatama."],
    { solved: "she-came-in" },
  ),
  page("a-witch", "vanapaaba ol´l´ üts nõid", ["The old woman was a witch."], ["Vanaeit oli nõid."], { solved: "witch-seen" }),
  page("heat-the-oven", "Sis käsk tütärlatsĕl aho kõvvaste ar küttä.", ["Then she told the girl to heat the oven well."], ["Siis käskis tüdrukul ahju kõvasti kuumaks kütta."], { solved: "witch-seen" }),
  page("show-us", "lamme sa näütä meele", ["You lie down, show us."], ["Heida sina pikali, näita meile."], { solved: "oven-hot" }),
  page(
    "they-became-rich",
    "Inne ollivah nä vaesĕh, a no saivah rikkast.",
    ["Before, they were poor, and now they became rich."],
    ["Enne olid nad vaesed, aga nüüd said rikkaks."],
    { ending: "home" },
  ),
];
