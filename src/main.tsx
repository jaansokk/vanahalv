import { StrictMode, Suspense, lazy, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import "./installing";
import { screenOf, type Screen } from "./lib/journey/address";
import { localStore, startLanguage } from "./lib/language/preference";
import { readLevelOptions } from "./lib/level/options";
import { onAsk, tryAgain } from "./lost";
import { DreamTitle } from "./ui/DreamTitle";
import { LostPicture } from "./ui/LostPicture";
import "./styles.css";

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

const SCREENS: Record<Screen, () => ReactElement> = {
  camp: () => <CampEntry />,
  walk: () => <App />,
  level: () => <LevelApp options={levelOptions} />,
  figures: () => <FiguresApp />,
  made: () => <MadeApp />,
};

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
const page = createRoot(root);
page.render(
  <StrictMode>
    <Suspense fallback={null}>{SCREENS[screenOf(window.location.search)]()}</Suspense>
    {levelOptions.dream && levelOptions.level && <DreamTitle level={levelOptions.level} lang={levelOptions.lang} />}
  </StrictMode>,
);
// The whole game makes way, so that nothing of it goes on or asks for the graphics behind the message.
onAsk(() => {
  const language = startLanguage(new URLSearchParams(window.location.search).get("lang"), localStore(), import.meta.env.DEV);
  page.render(<LostPicture mode={language} onAgain={tryAgain} />);
});
