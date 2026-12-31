// The interface copy: every word the game's own interface shows, by language and key, apart from
// a level's authored text and the passages it quotes. It covers the menu, the hints and the level
// runtime. The walk's scene text, which the service composes, stays in English. See
// _specs/game-client.md, Languages.
//
// Keys starting with @ are the level runtime's, which a level's own keys can't be. `{name}` marks
// where a value goes, such as an object's name.

import type { ModeId } from "./modes";

/** One language's copy, and who wrote and reviewed it. */
export interface Copy {
  /** Who wrote it: the game's authors, a translator, or a model's draft. */
  by: "authors" | "translator" | "model";
  /** When it was written or drafted. */
  on: string;
  /** The keys a person has reviewed in this language. Every other key it has is unreviewed. */
  reviewed: readonly string[];
  strings: Readonly<Record<string, string>>;
}

/** How a key stands in a language: the source, reviewed, unreviewed, or missing there. */
export type CopyStatus = "source" | "reviewed" | "unreviewed" | "missing";

const EN: Copy = {
  by: "authors",
  on: "2026-12-21",
  reviewed: [],
  strings: {
    // The level runtime.
    "@take": "Pick up {name}",
    "@put": "Put down {name}",
    "@read": "Read the book",
    "@put-to-read": "Put down {name} to read",
    "@page-show": "Show the whole page",
    "@page-turn": "Turn the page",
    "@book-close": "Close the book",
    "@again": "Play again",
    "@camp": "Back to the camp",
    "@done": "Level complete",
    "@fell": "Elli finds her way back.",
    "@jump": "Jump",
    "@interact": "Act",
    // The controls, over a new player's first level.
    "@move": "Move",
    "@run": "Run",
    "@move-touch": "Slide to walk",
    "@run-touch": "Push further to run",
    "@jump-touch": "Tap to jump",
    "@act-touch": "When it lights up, tap to pick up, read or use",
    "@act-touch-passed": "Go back to read the book",
    "@translate": "Hover to translate",
    "@translate-touch": "Tap a line to translate it",
    "@hint-hang-keys": "W or ↑, or Space: climb · S or ↓: let go",
    "@hint-hang-touch": "Stick up or Jump: climb · stick down: let go",
    "@hint-along-keys": "A, D or ← →: move along · W, ↑ or Space: climb · S or ↓: let go",
    "@hint-along-touch": "Stick sideways: move along · up or Jump: climb · down: let go",
    "@hint-along-drop-keys": "A, D or ← →: move along · S or ↓: let go",
    "@hint-along-drop-touch": "Stick sideways: move along · down: let go",
    "@hint-drop-keys": "S or ↓: let go",
    "@hint-drop-touch": "Stick down: let go",
    "@hint-swim-keys": "Space by a bank: climb out",
    "@hint-swim-touch": "Jump by a bank: climb out",
    "@hint-dive-keys": "Hold S or ↓ to dive · Space by a bank: climb out",
    "@hint-dive-touch": "Hold the stick down to dive · Jump by a bank: climb out",
    "@hint-plunge-keys": "Hold S or ↓ to dive",
    "@hint-plunge-touch": "Hold the stick down to dive",
    "@hint-under-keys": "Steer with the keys · let go to float up",
    "@hint-under-touch": "Steer with the stick · let go to float up",
    "@hint-laden-keys": "Hands full: she can't swim · E on dry ground: put it down",
    "@hint-laden-touch": "Hands full: she can't swim · Act on dry ground: put it down",
    "@slipped": "Elli lets go of {name} to swim. It is back where she picked it up.",
    "@resumed": "Back where you left off.",
    "@save-failed": "This device isn't keeping your progress just now. Play goes on.",
    // Over a level on a phone held upright, and for one whose picture doesn't turn with it.
    "@turn-phone": "Turn your phone sideways.",
    "@turn-phone-locked": "If the picture doesn't turn, switch off your phone's rotation lock.",
    // The menu.
    "menu.button": "Menu (Esc)",
    "menu.title": "Paused",
    "menu.resume": "Resume",
    "menu.readings": "Passages",
    "menu.controls": "Controls",
    "menu.language": "Language settings",
    "menu.fullscreen": "Fullscreen",
    "menu.leave-fullscreen": "Leave fullscreen",
    "menu.dream-again": "Dream again",
    "menu.back-to-dream": "Back to the dream",
    "menu.leave-question": "Dream again?",
    "menu.leave-note": "This walk ends here, and a new dream begins by the fire.",
    "menu.back": "Back",
    "menu.checkpoint": "Back to the last safe place",
    "menu.start-over": "Start the level again",
    "menu.start-over-question": "Start the level again?",
    "menu.start-over-note": "This playthrough ends here, and the level starts afresh from its beginning.",
    "menu.camp": "Back to the camp",
    // The camp, between the levels of a dream. The paths' names are in ../journey/paths.ts.
    "camp.paths": "The fire has burnt low. Before you sleep, tell me what you hope to find.",
    "camp.promise": "At the end of this night a tale is waiting:",
    "camp.sleep": "Fall asleep",
    "camp.between": "You wake by the fire. The night isn’t over.",
    "camp.last": "You wake by the fire. The next tale is the one you hoped for.",
    "camp.unfinished": "The tale is waiting where you left it.",
    "camp.sleep-again": "Fall asleep again",
    "camp.over": "It is almost morning. You found what you hoped for.",
    "camp.again": "Choose a tale to dream it again.",
    "camp.more": "Or hope for something else:",
    "camp.stars": "Tales dreamt: {done} of {all}.",
    // Languages.
    "lang.draft": "Draft translation, not yet reviewed",
    "lang.untranslated": "Not yet translated",
    // The language settings: the game's own, and how a level shows the telling's words. The last names this language.
    "lang.game": "The game",
    "quotes.title": "Quotes from the tale",
    "quotes.both": "Seto with translation",
    "quotes.seto": "Seto only",
    "quotes.reading": "English only",
    // The controls, as the menu's card and the hints show them.
    "guide.walk": "walk",
    "guide.run": "run",
    "guide.jump": "jump",
    "guide.act": "act, beside a figure or a thing",
    "guide.translate": "translate a line of a book",
    "guide.choose": "choose in the dialogue bar",
    "guide.menu": "menu",
    "guide.view": "switch the view",
    "guide.backdrop": "change the backdrop, Shift+B back",
    "guide.time": "change the time of day, Shift+T back",
    "guide.screen": "switch between the dream and the scene",
    "key.hold": "hold",
    "key.or": "or",
    "key.arrows": "arrows",
    "key.space": "Space",
    "touch.stick": "the stick",
    "touch.stick-far": "the stick, pushed far",
    "touch.jump": "the Jump button",
    "touch.act": "the Act button",
    "touch.line": "a tap on the line",
    "key.pointer": "the pointer over it",
    // A level's passages: an original and its reading, or what can be said of it.
    "reading.new": "A passage of the tale",
    "reading.empty": "None yet. A passage of the tale appears when Elli acts out its moment, or reads it in a book.",
    "reading.book": "The book Elli reads",
    "reading.by-model": "Translated by an AI model.",
    "reading.by-person": "A translator's reading.",
    "reading.unreviewed": "Nobody has checked it yet.",
    "reading.reviewed": "Reviewed by {name}, {date}.",
    "reading.none": "No reading in this language yet.",
    "reading.invented": "Invented placeholder, from no tale.",
    "reading.unavailable": "The text of this passage isn't shown here: its permission covers the reference only.",
    "reading.source": "Source",
    "reading.credit": "Credit",
  },
};

// A model's draft of 21 December 2026, not yet reviewed. A reviewer lists each key they have
// checked in `reviewed`.
const ET: Copy = {
  by: "model",
  on: "2026-12-21",
  reviewed: [],
  strings: {
    "@take": "Võta {name}",
    "@put": "Pane {name} maha",
    "@read": "Loe raamatut",
    "@put-to-read": "Pane {name} maha, et lugeda",
    "@page-show": "Näita kogu lehte",
    "@page-turn": "Keera lehte",
    "@book-close": "Pane raamat kinni",
    "@again": "Mängi uuesti",
    "@camp": "Tagasi lõkke juurde",
    "@done": "Tase läbitud",
    "@fell": "Elli leiab tee tagasi.",
    "@jump": "Hüppa",
    "@interact": "Tegutse",
    "@move": "Liigu",
    "@run": "Jookse",
    "@move-touch": "Libista, et kõndida",
    "@run-touch": "Kaugemale, et joosta",
    "@jump-touch": "Puuduta, et hüpata",
    "@act-touch": "Kui nupp süttib: võta, loe või kasuta",
    "@act-touch-passed": "Mine tagasi ja loe raamatut",
    "@translate": "Vii kursor reale, et tõlkida",
    "@translate-touch": "Puuduta rida, et tõlkida",
    "@hint-hang-keys": "W või ↑ või tühik: roni üles · S või ↓: lase lahti",
    "@hint-hang-touch": "Pulk üles või Hüppa: roni üles · pulk alla: lase lahti",
    "@hint-along-keys": "A, D või ← →: liigu küljele · W, ↑ või tühik: roni üles · S või ↓: lase lahti",
    "@hint-along-touch": "Pulk küljele: liigu küljele · üles või Hüppa: roni üles · alla: lase lahti",
    "@hint-along-drop-keys": "A, D või ← →: liigu küljele · S või ↓: lase lahti",
    "@hint-along-drop-touch": "Pulk küljele: liigu küljele · alla: lase lahti",
    "@hint-drop-keys": "S või ↓: lase lahti",
    "@hint-drop-touch": "Pulk alla: lase lahti",
    "@hint-swim-keys": "Tühik kalda ääres: roni välja",
    "@hint-swim-touch": "Hüppa kalda ääres: roni välja",
    "@hint-dive-keys": "Sukeldumiseks hoia S või ↓ · tühik kalda ääres: roni välja",
    "@hint-dive-touch": "Sukeldumiseks hoia pulka all · Hüppa kalda ääres: roni välja",
    "@hint-plunge-keys": "Sukeldumiseks hoia S või ↓",
    "@hint-plunge-touch": "Sukeldumiseks hoia pulka all",
    "@hint-under-keys": "Juhi klahvidega · lase lahti, et pinnale tõusta",
    "@hint-under-touch": "Juhi pulgaga · lase lahti, et pinnale tõusta",
    "@hint-laden-keys": "Käed täis: ujuda ei saa · E kuival maal: pane see maha",
    "@hint-laden-touch": "Käed täis: ujuda ei saa · Tegutse kuival maal: pane see maha",
    "@slipped": "Elli laseb lahti, et ujuda: {name} on tagasi seal, kust ta selle võttis.",
    "@resumed": "Tagasi sealt, kus pooleli jäi.",
    "@save-failed": "See seade ei hoia praegu sinu edenemist. Mäng jätkub.",
    "@turn-phone": "Pööra telefoni.",
    "@turn-phone-locked": "Kui pilt ei pöördu, lülita telefoni pöördelukk välja.",
    "menu.button": "Menüü (Esc)",
    "menu.title": "Paus",
    "menu.resume": "Jätka",
    "menu.readings": "Katkendid",
    "menu.controls": "Juhtimine",
    "menu.language": "Keeleseaded",
    "menu.fullscreen": "Täisekraan",
    "menu.leave-fullscreen": "Välju täisekraanist",
    "menu.dream-again": "Uus unenägu",
    "menu.back-to-dream": "Tagasi unenäkku",
    "menu.leave-question": "Uus unenägu?",
    "menu.leave-note": "See rännak lõpeb siin ja lõkke ääres algab uus unenägu.",
    "menu.back": "Tagasi",
    "menu.checkpoint": "Tagasi viimasesse turvalisse kohta",
    "menu.start-over": "Alusta taset uuesti",
    "menu.start-over-question": "Alustad taset uuesti?",
    "menu.start-over-note": "See läbimäng lõpeb siin ja tase algab uuesti algusest.",
    "menu.camp": "Tagasi lõkke juurde",
    "camp.paths": "Tuli on madalaks põlenud. Enne kui uinud, ütle mulle, mida loodad leida.",
    "camp.promise": "Selle öö lõpus ootab üks lugu:",
    "camp.sleep": "Jää magama",
    "camp.between": "Ärkad lõkke ääres. Öö pole veel läbi.",
    "camp.last": "Ärkad lõkke ääres. Järgmine lugu on see, mida lootsid.",
    "camp.unfinished": "Lugu ootab seal, kus see pooleli jäi.",
    "camp.sleep-again": "Jää uuesti magama",
    "camp.over": "Hommik on lähedal. Leidsid, mida lootsid.",
    "camp.again": "Vali lugu, et seda uuesti unes näha.",
    "camp.more": "Või looda midagi muud:",
    "camp.stars": "Unes nähtud lugusid: {done}/{all}.",
    "lang.draft": "Tõlke mustand, üle vaatamata",
    "lang.untranslated": "Veel tõlkimata",
    "lang.game": "Mäng",
    "quotes.title": "Katkendid muinasjutust",
    "quotes.both": "Seto keeles koos tõlkega",
    "quotes.seto": "Ainult seto keeles",
    "quotes.reading": "Ainult eesti keeles",
    "guide.walk": "kõnni",
    "guide.run": "jookse",
    "guide.jump": "hüppa",
    "guide.act": "tegutse kuju või asja kõrval",
    "guide.translate": "tõlgi raamatu rida",
    "guide.choose": "vali dialoogiribal",
    "guide.menu": "menüü",
    "guide.view": "vaheta vaadet",
    "guide.backdrop": "vaheta tausta, Shift+B tagasi",
    "guide.time": "muuda kellaaega, Shift+T tagasi",
    "guide.screen": "vaheta unenäo ja stseeni vahel",
    "key.hold": "hoia",
    "key.or": "või",
    "key.arrows": "nooled",
    "key.space": "tühik",
    "touch.stick": "pulk",
    "touch.stick-far": "pulk, kaugele lükatud",
    "touch.jump": "nupp Hüppa",
    "touch.act": "nupp Tegutse",
    "touch.line": "puudutus real",
    "key.pointer": "kursor real",
    "reading.new": "Muinasjutu katkend",
    "reading.empty": "Veel pole ühtegi. Muinasjutu katkend ilmub, kui Elli selle hetke läbi mängib või selle raamatust loeb.",
    "reading.book": "Raamat, mida Elli loeb",
    "reading.by-model": "Tõlkis tehisaru.",
    "reading.by-person": "Tõlkija tõlge.",
    "reading.unreviewed": "Keegi pole seda veel üle vaadanud.",
    "reading.reviewed": "Üle vaadanud {name}, {date}.",
    "reading.none": "Selles keeles tõlget veel pole.",
    "reading.invented": "Välja mõeldud asendustekst, mitte ühestki muinasjutust.",
    "reading.unavailable": "Selle katkendi teksti siin ei näidata: luba hõlmab ainult viidet.",
    "reading.source": "Allikas",
    "reading.credit": "Autorid",
  },
};

// Entirely Seto: prepared, not offered. Its interface waits for a Seto language specialist, so it
// has no strings, and every key falls back to English, marked.
const SETO: Copy = { by: "translator", on: "", reviewed: [], strings: {} };

/** The interface copy, by mode. English is the source every other language falls back to. */
export const INTERFACE: Readonly<Record<ModeId, Copy>> = { en: EN, et: ET, seto: SETO };

/** How `key` stands in `mode`'s copy. */
export function copyStatus(mode: ModeId, key: string, catalogue: Readonly<Record<ModeId, Copy>> = INTERFACE): CopyStatus {
  const copy = catalogue[mode];
  if (typeof copy.strings[key] !== "string") return "missing";
  if (mode === "en") return "source";
  return copy.reviewed.includes(key) ? "reviewed" : "unreviewed";
}

/** Whether any of `mode`'s strings awaits a review, so the menu marks the language as a draft. */
export function isDraft(mode: ModeId, catalogue: Readonly<Record<ModeId, Copy>> = INTERFACE): boolean {
  return Object.keys(catalogue[mode].strings).some((k) => copyStatus(mode, k, catalogue) === "unreviewed");
}
