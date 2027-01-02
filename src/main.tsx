import { StrictMode, Suspense, lazy, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "./installing";
import { screenOf, type Screen } from "./lib/journey/address";
import { localStore, startLanguage } from "./lib/language/preference";
import { readLevelOptions } from "./lib/level/options";
import { onLost, tryAgain } from "./lost";
import { DreamTitle } from "./ui/DreamTitle";
import { LostPicture } from "./ui/LostPicture";
import { askForTypefaces } from "./ui/serif";
import "./styles.css";
import "./ending.css";

// Each screen loads only when the page's address opens it (./lib/journey/address.ts).
// The camp, where the game opens, and before it on a phone the question to install the game (./CampEntry.tsx).
const CampEntry = lazy(() => import("./CampEntry"));
// ?walk, or an option of its own, opens the search walk, which needs the service (./App.tsx).
const App = lazy(() => import("./App").then((m) => ({ default: m.App })));
// ?level=ID plays a level directly, and ?level alone lists them (./LevelApp.tsx).
const LevelApp = lazy(() => import("./LevelApp"));
const levelOptions = readLevelOptions(window.location.search);
// ?figures shows Elli beside the grown Elli, or a film strip of her motion (./FiguresApp.tsx).
const FiguresApp = lazy(() => import("./FiguresApp"));
// ?made=ID shows a made asset from several sides at once, to judge it by (./MadeApp.tsx).
const MadeApp = lazy(() => import("./MadeApp"));

// While the world loads, so that no word changes its typeface before the player's eyes.
askForTypefaces();

const SCREENS: Record<Screen, () => ReactElement> = {
  camp: () => <CampEntry />,
  walk: () => <App />,
  level: () => <LevelApp options={levelOptions} />,
  figures: () => <FiguresApp />,
  made: () => <MadeApp />,
};

/** The level whose tale's name stands on the dark until its world is there, in a dream. */
const titled = levelOptions.dream && levelOptions.level;

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
const page = createRoot(root);
page.render(
  <StrictMode>
    <Suspense fallback={null}>{SCREENS[screenOf(window.location.search)]()}</Suspense>
    {titled && <DreamTitle level={titled} lang={levelOptions.lang} />}
  </StrictMode>,
);
// The whole game makes way, and at once, so that nothing of it goes on unseen or asks for the graphics again: for
// the message, or for the dark that the page begins with, with the tale's name on it in a dream.
onLost((asks) => {
  const lang = new URLSearchParams(window.location.search).get("lang");
  const dark = titled ? <DreamTitle level={titled} lang={lang} /> : null;
  flushSync(() => page.render(asks ? <LostPicture mode={startLanguage(lang, localStore(), import.meta.env.DEV)} onAgain={tryAgain} /> : dark));
});
