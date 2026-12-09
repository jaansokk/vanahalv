import { useEffect, useState } from "react";
import { isTyping } from "../lib/controls";
import { controlsGuide } from "../lib/dev";
import { HINT_LINES, MORE_HINT_MS, NO_PROGRESS, hintStep, learn } from "../lib/hints";
import { Keys } from "./Menu";

/**
 * The hints in place of the controls bar, at the foot of a scene while Elli can move: the keys to walk
 * and to open the menu until she first walks, then the keys to run and jump for a while. It stays
 * mounted on every screen, so what the player has learnt holds for the page, across quests.
 */
export function Hints({ active }: { active: boolean }) {
  const [progress, setProgress] = useState(NO_PROGRESS);
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (!active) return;
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const at = performance.now();
      setProgress((p) => learn(p, e.code, at));
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [active]);

  const step = hintStep(progress, now);
  // The keys to run and jump give way after a while, even if they go unused.
  useEffect(() => {
    if (step !== "more" || progress.walkedAt === null) return;
    const id = window.setTimeout(() => setNow(performance.now()), Math.max(0, progress.walkedAt + MORE_HINT_MS - performance.now()));
    return () => window.clearTimeout(id);
  }, [step, progress.walkedAt]);

  if (!active || step === "done") return null;
  const guide = controlsGuide(false);
  return (
    <p className="hints" key={step}>
      {HINT_LINES[step].map((id) => {
        const line = guide.find((l) => l.id === id);
        return (
          line && (
            <span key={id} className="hint">
              <Keys line={line} /> · {line.action}
            </span>
          )
        );
      })}
    </p>
  );
}
