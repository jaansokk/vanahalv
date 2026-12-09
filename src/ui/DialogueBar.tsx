import { useEffect } from "react";
import { isTyping } from "../lib/controls";
import { choiceFor, type Dialogue } from "../lib/dialogue";
import { useOverlay } from "./overlay";

interface DialogueBarProps {
  dialogue: Dialogue;
  /** Picks an option, through the scene's guard against firing twice. */
  onChoose: (option: string) => void;
  onClose: () => void;
}

/**
 * The dialogue bar at the foot of the screen, which E at the figure opens: the scene's prompt and its
 * options in full, picked with their number keys or a click, and what Elli can do in the world
 * instead. Esc closes it before it opens the menu, and walking away closes it too.
 */
export function DialogueBar({ dialogue, onChoose, onClose }: DialogueBarProps) {
  useOverlay(onClose);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const option = choiceFor(e, dialogue);
      if (!option) return;
      e.preventDefault();
      onChoose(option);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [dialogue, onChoose]);

  return (
    <section className="dialogue-bar" aria-label="What to do">
      <p className="dialogue-prompt">{dialogue.prompt}</p>
      {dialogue.choices.length > 0 && (
        <ol className="dialogue-choices">
          {dialogue.choices.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onChoose(c.id)}>
                {c.key && <kbd>{c.key}</kbd>}
                <span>{c.label}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {dialogue.deeds.length > 0 && (
        <ul className="dialogue-deeds">
          {dialogue.deeds.map((d) => (
            <li key={d.id}>
              <span className="dialogue-how">{d.how}:</span> {d.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
