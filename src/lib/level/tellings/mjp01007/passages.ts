// The telling, in the words the level shows. The original is exactly as the archive's text spells it,
// without its page marks. The readings were drafted by a model, and a person has reviewed them in both
// languages. One that is changed or cut into other phrases is unreviewed again.
// The first two are read in a book, and each of the rest is shown as it is acted out.

import type { Enactment, PassageDef } from "@vanahalv/level";

const REF = "ERA II 173, 126,127/9 (2), 1938";
const CREDIT = "Told by Marija Sootalu, written down by Anna Tammeorg. Estonian Folklore Archives, Estonian Literary Museum";

const REVIEW = { status: "reviewed", by: "Jaan Sokk", on: "2027-01-02" } as const;

const page = (id: string, original: string, en: readonly string[], et: readonly string[], after?: Enactment, longer?: number): PassageDef => {
  const reading = (phrases: readonly string[]) => ({ text: phrases.join(""), ...(after ? {} : { phrases }), by: "model" as const, review: REVIEW });
  return { id, original, readings: { en: reading(en), et: reading(et) }, ref: REF, credit: CREDIT, permission: "text", ...(after ? { after } : {}), ...(longer ? { longer } : {}) };
};

export const PASSAGES: readonly PassageDef[] = [
  page(
    "two-brothers",
    "Elli innevanast ka´ts velja, üts ol´väiga rikas, tõõne väiga vaenõ. Rikas veli anna´as vaesõlõ velele suutäut ruugagi maitsa.",
    ["Once there lived two brothers, ", "one was very rich, ", "the other very poor. ", "The rich brother wouldn’t let his poor brother taste even a mouthful of food."],
    ["Elasid kord kaks venda, ", "üks oli väga rikas, ", "teine väga vaene. ", "Rikas vend ei andnud vaesele vennale suutäitki toitu maitsta."],
  ),
  page(
    "until-christmas",
    "Vaesel velel läts süük otsa ja timä pallõl Jumalat, ot Jummal anna mullõ und, kooni´ talsipühini ja hiidäs vaenõ miisś magama, sis Jummal and ka tälle und, kooni talsipühini.",
    ["The poor brother ran out of food and prayed to God, ", "“God, let me sleep ", "until Christmas.” And the poor man lay down to sleep, ", "and God did let him sleep ", "until Christmas."],
    ["Vaesel vennal sai toit otsa ja ta palus Jumalat, ", "„Jumal, lase mul magada ", "jõuludeni.“ Ja vaene mees heitis magama, ", "ja Jumal laskiski tal magada ", "jõuludeni."],
  ),
  page("to-his-brother", "läts rikka vele käest tuld küsümä.", ["he went to ask his rich brother for fire."], ["läks rikka venna käest tuld küsima."], { solved: "refused" }),
  page("i-wont", "no´ ka ma anna´ai.", ["I won’t give you any now either."], ["Nüüd ka ma ei anna."], { solved: "refused" }),
  page("angels", "Vaenõ veli läts mano ja näk´i õt nuu´ olli´ hingli´.", ["The poor brother went closer and saw they were angels."], ["Vaene vend läks lähemale ja nägi, et need olid inglid."], { solved: "asked" }),
  page("one-ember", "angõ hot üts hüdsekenegi", ["give me just one little ember"], ["andke kas või üks söeke"], { solved: "asked" }),
  page("lift-your-shirt", "võta särgi siil üles, ma´ panõ.", ["Lift your shirt hem. I’ll put the embers in."], ["Tõsta särgisaba üles, ma panen söed sinna."], { solved: "asked" }),
  page("scatter-them", "ku´ sa´ kodo läät sis puista hüdse kest põrmadut", ["when you get home, scatter the coals in the middle of the floor"], ["kui sa koju jõuad, puista söed keset põrandat"], { solved: "gift" }),
  page("what-trick", "mis timp sõõ om.", ["What sort of trick is this?"], ["Mis vigur see on?"], { solved: "coals-down" }),
  page("light-a-fire", "hüdsekese pangõ mullõ tuli palama.", ["Little coals, light a fire for me."], ["Söekesed, süüdake mulle tuli."], { solved: "fire-lit" }),
  page("make-me-a-house", "hüdsekese tekke mullõ vahtsõnõ tarõ", ["little coals, make me a new house"], ["söekesed, tehke mulle uus maja"], { solved: "new-house" }),
  page("now-enough", "no om küllält", ["Now I have enough."], ["Nüüd on küllalt."], { solved: "enough" }),
  page("all-his-kin", "Kuts sis kõõ umadsõ kokko ja kuts rikka vele ka.", ["Then he invited all his kin and his rich brother too."], ["Siis kutsus ta kõik sugulased kokku ja kutsus rikka venna ka."], { solved: "guests-in" }),
  page("the-same", "no´ maga tii nii.", ["Now I’ll do the same."], ["Nüüd teen mina ka nii."], { solved: "confided" }),
  page("me-too", "angõ mullõ ka tuld.", ["Give me some fire too."], ["Andke mulle ka tuld."], { solved: "second-gift" }),
];
