// The telling, in the pages the level shows. The original is exactly as the archive's text spells it,
// without its page marks. The readings were drafted by a model, and a person has reviewed them in both
// languages. One that is changed or cut into other phrases is unreviewed again. The Seto has two names
// for the devil, and the Estonian has vanapagan for both, by the reviewer's choice.
// A page a book holds has its readings cut into the original's own phrases; the rest are shown
// once Elli has acted them out.

import type { Enactment, PassageDef } from "@vanahalv/level";

const REF = "ERA II 174, 160/4 (18), 1937";
// Who told it and who wrote it down are named with the archive (Jaan, 28 December 2026).
const CREDIT = "Told by Anna Vaherpõld, written down by Mihkel Reinola. Estonian Folklore Archives, Estonian Literary Museum";

const REVIEW = { status: "reviewed", by: "Jaan Sokk", on: "2027-01-02" } as const;

const page = (id: string, original: string, en: readonly string[], et: readonly string[], after?: Enactment): PassageDef => {
  const reading = (phrases: readonly string[]) => ({ text: phrases.join(""), ...(after ? {} : { phrases }), by: "model" as const, review: REVIEW });
  return { id, original, readings: { en: reading(en), et: reading(et) }, ref: REF, credit: CREDIT, permission: "text", ...(after ? { after } : {}) };
};

export const PASSAGES: readonly PassageDef[] = [
  page(
    "one-a-day",
    "Üteh liinah sei vanapakan ĕga päiv üte inemise arh. Oll' jo pall'o rahvast ar süüd.",
    ["In a town the Old Devil ate one person every day. ", "He had already eaten many people."],
    ["Ühes linnas sõi vanapagan iga päev ühe inimese ära. ", "Palju rahvast oli juba ära söödud."],
  ),
  page(
    "under-the-bridge",
    "Üte pääva läts noorĕp veli vahtma, noid oll' kolm veljä. Timä läts silla ala vahtma, ku vanahalv tulĕ, sis võitlema naada.",
    ["One day the youngest brother went to keep watch; ", "there were three brothers. ", "He went to keep watch beneath the bridge, ", "so that when the devil came ", "they would begin to fight."],
    ["Ühel päeval läks noorem vend valvama, ", "neid oli kolm venda. ", "Ta läks silla alla valvama, ", "et kui vanapagan tuleb, ", "siis võitlema hakata."],
  ),
  page(
    "three-heads",
    "Kaes, ĕt kolmĕ pääga vanahalv tulĕ. Nakiva sis katĕkese võitlema.",
    ["He saw ", "that a three-headed devil was coming. ", "The two of them began to fight."],
    ["Vaatab, ", "et tuleb kolme peaga vanapagan. ", "Hakkasid siis kahekesi võitlema."],
  ),
  page(
    "into-the-ground",
    "Edimäne vuur lei vanapakan noorĕba vele maa sisse, sis lei jal noorep veli vanapagana maa sisse ja tapp' arki sinnäh.",
    ["The first time the Old Devil struck the youngest brother into the ground; ", "then the youngest brother struck the Old Devil into the ground in turn and killed him there."],
    ["Esimene kord lõi vanapagan noorema venna maa sisse, ", "siis lõi jälle noorem vend vanapagana maa sisse ja tappis ta sinna."],
  ),
  page(
    "a-kings-daughter",
    "Noorĕp veli sai kuninga tütre hindäle naasest.",
    ["The youngest brother got the king's daughter for his wife."],
    ["Noorem vend sai kuningatütre endale naiseks."],
  ),
  page(
    "night-came",
    "Tul´l´ üü ja nimä heitsivä magama. Noorĕp veli kuuld' ku vanahalvah kĕnĕlivah:",
    ["Night came and they lay down to sleep. ", "The youngest brother heard the devils talking:"],
    ["Tuli öö ja nad heitsid magama. ", "Noorem vend kuulis, kuidas vanapaganad kõnelesid:"],
  ),
  page(
    "into-a-pond",
    "\"Nimäh nakasĕh veiga juuvah tahtma. Sis meid üts iske tiigist. Nimäh tulĕva juuma ja tuu, kiä isk' tiigist, arki neelähtäs.",
    ["“They will become very thirsty. ", "Then one of us will turn into a pond. ", "They will come to drink, ", "and the one who turned into the pond ", "will swallow them up."],
    ["„Neil hakkab väga suur janu. ", "Siis üks meist moondub tiigiks. ", "Nemad tulevad jooma ja see, ", "kes moondus tiigiks, ", "neelab nad ära."],
  ),
  page(
    "bench-and-forest",
    "Sis tĕĕnĕ iskeh jal pinkist ja kolmas mõtsast.\"",
    ["Then the second will turn into a bench and the third into a forest.”"],
    ["Siis teine moondub pingiks ja kolmas metsaks.“"],
  ),
  page(
    "wait-to-drink",
    "Noorĕp veli ütel: \"Ootkĕ, ma lää kae, kas mi mahumĕ kĕik ümbre juuma.",
    ["The youngest brother said, “Wait, I will go and see whether we can all fit around it to drink.”"],
    ["Noorem vend ütles: „Oodake, ma lähen vaatan, kas me kõik mahume ümber jooma.“"],
    { solved: "pond-asked" },
  ),
  page(
    "pond-to-pieces",
    "Läts nii pess' kĕik tiigi purust (ai mulda sisse). Tuu vanahalv tappu arki.",
    ["He went and smashed the whole pond to pieces (drove it into the ground). He killed that devil too."],
    ["Läks ja peksis kogu tiigi puruks (ajas mulla sisse). Selle vanapagana tappis ta ka ära."],
    { solved: "pond-drained" },
  ),
  page(
    "wait-to-sit",
    "Noorĕp veli ütel: \"Ootkĕ, las ma lää mõõda, kas mi mahumĕ kĕik istma?\"",
    ["The youngest brother said, “Wait, let me go and measure whether we can all fit to sit down.”"],
    ["Noorem vend ütles: „Oodake, las ma lähen mõõdan, kas me kõik mahume istuma?“"],
    { solved: "bench-asked" },
  ),
  page(
    "bench-to-pieces",
    "Läts, nii pess kĕik pingi purulĕ. Lätsivä jal edesi.",
    ["He went and smashed the whole bench to pieces. They went on again."],
    ["Läks ja peksis kogu pingi puruks. Läksid jälle edasi."],
    { solved: "bench-broken" },
  ),
  page(
    "over-the-forest",
    "Sis tull üts veiga suur mõts. Naksiva üle huppämä. Kĕik hüpsiva kõttu vanapaganale, ĕnnĕ nooreb poig sai üle.",
    ["Then there came a very large forest. They began to jump over it. Everyone jumped into the devil's belly; only the youngest boy got over."],
    ["Siis tuli üks väga suur mets. Hakkasid üle hüppama. Kõik hüppasid vanapaganale kõhtu, ainult noorem poiss sai üle."],
    { solved: "forest-crossed" },
  ),
  page(
    "into-a-lake",
    "Noorĕb poig läts jal minemä. Vanapakan läts ette ja isk' hinnäst järvest. Noorĕb poig iske jal kusĕst (kalaks).",
    ["The youngest boy went on again. ", "The Old Devil went ahead and turned himself into a lake. ", "The youngest boy in turn turned himself into a ruffe (a fish)."],
    ["Noorem poiss läks jälle minema. ", "Vanapagan läks ette ja moondas end järveks. ", "Noorem poiss moondas end jälle kiisaks (kalaks)."],
  ),
  page(
    "the-ruffe",
    "Vanapakan ütel: \"Kusk käänä pää!\" Timä jal ütel: \" Kusk om hannast ka makus.\"",
    ["The Old Devil said, “Ruffe, turn your head!” ", "He answered in turn, “A ruffe is tasty from the tail too.”"],
    ["Vanapagan ütles: „Kiisk, keera pea!“ ", "Tema ütles jälle: „Kiisk on sabast ka maitsev.“"],
  ),
  page(
    "a-hole",
    "Ütel pääval nooreb veli puurĕ sepikojah saina sisse mulku. Vanapakan küüsse, ĕt mis sa tiit.",
    ["One day the youngest brother was drilling a hole in the wall of a smithy. ", "The Old Devil asked ", "what he was doing."],
    ["Ühel päeval puuris noorem vend sepikoja seina sisse auku. ", "Vanapagan küsis, ", "et mis sa teed."],
  ),
  page(
    "sit-on-your-tongue",
    "Veli ütel: \"Ma tii siiä mulgu, sa ajad siist keele vällä. Ma istu su keele päle. Aa sa arki minno neelähtäd.",
    ["The brother said, “I am making a hole here; ", "you will stick your tongue out through it. ", "I will sit on your tongue. ", "But you will swallow me up.”"],
    ["Vend ütles: „Ma teen siia augu, ", "sina ajad siit keele välja. ", "Mina istun su keele peale. ", "Aga sina neelad mu ära.“"],
  ),
  page(
    "the-tongue",
    "Sai sis mulk valmis ja vanap. ai keele vällä.",
    ["Then the hole was finished and the Old Devil stuck out his tongue."],
    ["Sai siis auk valmis ja vanapagan ajas keele välja."],
  ),
  page(
    "nailed",
    "Noorĕp veli lei arki keele raudnaglaga kinni. Vanapakan pallĕma: \"Las nu minno ar vällä!\"",
    ["The youngest brother nailed the tongue fast with an iron nail. The Old Devil began to plead: “Let me go free now!”"],
    ["Noorem vend lõi keele raudnaelaga kinni. Vanapagan paluma: „Lase nüüd mind lahti!“"],
    { solved: "tongue-nailed" },
  ),
  page(
    "elder-brothers-first",
    "\"Inne lasĕi vallalĕ, ku mu vanĕba vele olt lasknu ar vällä.\" Vanapakan lask'.",
    ["“I will not let you loose until you have let my older brothers out.” The Old Devil let them out."],
    ["„Enne ei lase ma lahti, kui oled mu vanemad vennad välja lasknud.“ Vanapagan lasi."],
    { solved: "brothers-out" },
  ),
  page(
    "down-to-his-own-wife",
    "Nii küüsse kĕik kooni umani naaseni vällä",
    ["So he asked for everyone out, right down to his own wife"],
    ["Nii küsis ta kõik kuni oma naiseni välja"],
    { solved: "all-out" },
  ),
  page(
    "against-the-wall",
    "a vanapagana ĕks pess' saina küleh purust.",
    ["but he smashed the Old Devil to pieces against the wall."],
    ["aga vanapagana peksis ta ikkagi vastu seina puruks."],
    { solved: "devil-broken" },
  ),
];
