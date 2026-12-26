import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { readLevelOptions } from "./lib/level/options";
import "./styles.css";

// ?level=ID plays a level directly, and ?level alone lists them. The level runtime loads only then.
const LevelApp = lazy(() => import("./LevelApp"));
const levelOptions = readLevelOptions(window.location.search);
// ?figures shows Elli beside the grown Elli, or a film strip of her motion (./FiguresApp.tsx).
const FiguresApp = lazy(() => import("./FiguresApp"));
const figures = new URLSearchParams(window.location.search).has("figures");
// ?made=ID shows a made asset from several sides at once, to judge it by (./MadeApp.tsx).
const MadeApp = lazy(() => import("./MadeApp"));
const made = new URLSearchParams(window.location.search).has("made");

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(
  <StrictMode>
    {figures ? (
      <Suspense fallback={null}>
        <FiguresApp />
      </Suspense>
    ) : made ? (
      <Suspense fallback={null}>
        <MadeApp />
      </Suspense>
    ) : levelOptions.level === null ? (
      <App />
    ) : (
      <Suspense fallback={null}>
        <LevelApp options={levelOptions} />
      </Suspense>
    )}
  </StrictMode>,
);
