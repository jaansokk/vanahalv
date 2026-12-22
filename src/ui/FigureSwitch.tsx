import { useEffect } from "react";
import { isTyping } from "../lib/controls";
import { BUILDS_READY, FIGURES, OUTFITS, WEIGHTS, figureStore, nextBuild, nextFigure, nextOutfit, nextWeight, weighed, writeChoice, type Choice } from "../lib/figure";
import { useFigure } from "../world/useFigure";

// The switch between the figures of the character trial: the grown Elli or the child at 10, 8 and 6,
// what she wears, how a child's body is made and how full it is. C goes to the next figure, O to the
// next outfit, B to the other body and F to the other build, slight or fuller, which shows for a
// reshaped child only. A trial's control, shown only where ../lib/figure.ts says, so its few words
// are not in the interface's languages.

/** Puts a choice in play, and writes it into the page's address, so a link or a reload keeps it. */
function choose(next: Partial<Choice>) {
  figureStore.set(next);
  const search = writeChoice(window.location.search, figureStore.get());
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${search}${window.location.hash}`);
}

export function FigureSwitch() {
  const choice = useFigure();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (e.code === "KeyC") choose({ figure: nextFigure(figureStore.get().figure) });
      if (e.code === "KeyO") choose({ outfit: nextOutfit(figureStore.get().outfit) });
      if (e.code === "KeyB") choose({ build: nextBuild(figureStore.get().build) });
      if (e.code === "KeyF" && weighed(figureStore.get())) choose({ weight: nextWeight(figureStore.get().weight) });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="figure-switch" role="group" aria-label="Figure">
      <div role="group" aria-label="Age (C)">
        {FIGURES.map((f) => (
          <button key={f.id} type="button" aria-pressed={f.id === choice.figure} aria-label={`${f.age === null ? "Grown" : `Age ${f.age}`}, ${f.height.toFixed(2)} m`} onClick={() => choose({ figure: f.id })}>
            {f.age === null ? "Grown" : f.age}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Outfit (O)">
        {OUTFITS.map((o) => (
          <button key={o} type="button" aria-pressed={o === choice.outfit} onClick={() => choose({ outfit: o })}>
            {o === "dark" ? "Dark" : "Nightgown"}
          </button>
        ))}
      </div>
      {BUILDS_READY.length > 1 && (
        <div role="group" aria-label="Body (B)">
          {BUILDS_READY.map((b) => (
            <button key={b} type="button" aria-pressed={b === choice.build} onClick={() => choose({ build: b })}>
              {b === "mesh" ? "Child mesh" : "Reshaped"}
            </button>
          ))}
        </div>
      )}
      {weighed(choice) && (
        <div role="group" aria-label="Build (F)">
          {WEIGHTS.map((w) => (
            <button key={w} type="button" aria-pressed={w === choice.weight} onClick={() => choose({ weight: w })}>
              {w === "fuller" ? "Fuller" : "Slight"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
