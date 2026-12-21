import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { readLevelOptions } from "./lib/level/options";
import "./styles.css";

// ?level=ID plays a level directly, and ?level alone lists them. The level runtime loads only then.
const LevelApp = lazy(() => import("./LevelApp"));
const levelOptions = readLevelOptions(window.location.search);

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(
  <StrictMode>
    {levelOptions.level === null ? (
      <App />
    ) : (
      <Suspense fallback={null}>
        <LevelApp options={levelOptions} />
      </Suspense>
    )}
  </StrictMode>,
);
