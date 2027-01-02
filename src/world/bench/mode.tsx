// The measuring mode's way into the game: ?bench, on the dev server or in a build made with
// VANAHALV_BENCH=1. Any other build leaves all of it out. See ./README.md.

import { Suspense, lazy, type ComponentType } from "react";
import type { LevelModule } from "../../lib/level/contract";
import { apartStore, nextPlace, openAtCheckpoint, readBenchOptions, readKept } from "../../lib/bench/options";
import { forgetShaders } from "./cold";

export const KEPT_KEY = "vanahalv:bench";

/** Loads one part of the mode by itself: waiting for it in the world's own Suspense would have React build the world again. */
function part(name: "Probe" | "Steps" | "Panel"): ComponentType {
  const Part = lazy(() => import("./Bench").then((m) => ({ default: m[name] })));
  return () => (
    <Suspense fallback={null}>
      <Part />
    </Suspense>
  );
}

function asked() {
  const { search } = window.location;
  const options = readBenchOptions(search);
  if (!options) return null;
  const kept = readKept(window.sessionStorage.getItem(KEPT_KEY), search);
  return {
    options,
    kept,
    /** The checkpoint this page opens at, or null where play opens as it would. */
    place: nextPlace(options, kept),
    /** The pixel ratio the canvas is to have, or null for the game's own. React sets the canvas's ratio again whenever it draws the page anew, so it has to ask. */
    ratio: { now: options.sharp },
    storage: apartStore,
    /** How many hidden pages make shaders, where another number than the game's own is asked for. */
    pages: options.pages ?? undefined,
    /** Called before the first shader is made. */
    forget: options.cold ? forgetShaders : () => {},
    open: (module: LevelModule, place: string, choices: Readonly<Record<string, string>>, now: Date, local: string | null) => openAtCheckpoint(module, place, options, choices, now, local),
    /** Goes among the canvas's things. */
    Probe: part("Probe"),
    /** Goes inside the physics. */
    Steps: part("Steps"),
    /** Goes on the page, outside the canvas. */
    Panel: part("Panel"),
  };
}

export const BENCH = __BENCH__ ? asked() : null;
