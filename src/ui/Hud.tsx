import { useEffect, useState } from "react";
import { PLATES } from "../lib/backdrops";
import type { Mode, View } from "../lib/controls";
import { elliDebug } from "../world/ElliPlayer";

// Invented lines that stand in for the goal conversation. No corpus text.
const DREAM_LINE = "The fire has burnt low. Before you sleep, tell me what you hope to find.";
const DREAM_CHOICES = ["Someone small who outwits a stronger foe", "A helper repaid for a kindness", "A road that leads under the earth"];

interface HudProps {
  mode: Mode;
  view: View;
  plate: string;
  debug: boolean;
  onMode: (m: Mode) => void;
  onView: (v: View) => void;
  onPlate: (id: string) => void;
  /** Starts the first scene from the dream. */
  onBegin: () => void;
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function DebugReadout() {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 200);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="debug">
      {elliDebug.clip} · {elliDebug.speed.toFixed(1)} m/s · looking at {elliDebug.target || "nothing"}
    </div>
  );
}

export function Hud({ mode, view, plate, debug, onMode, onView, onPlate, onBegin }: HudProps) {
  return (
    <div className="hud">
      <header className="hud-top">
        <div className="title">Vanahalv</div>
        <div className="toggles">
          {mode === "scene" && (
            <label className="picker">
              <span>Backdrop</span>
              <select value={plate} onChange={(e) => onPlate(e.target.value)}>
                {PLATES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} · {p.setting}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mode === "scene" && <Segmented label="View" value={view} options={[["iso", "Isometric"], ["side", "Side"]]} onChange={onView} />}
          <Segmented label="Screen" value={mode} options={[["dream", "Dream"], ["scene", "Scene"]]} onChange={onMode} />
        </div>
      </header>

      {mode === "dream" ? (
        <section className="dream" aria-label="The dream">
          <p className="dream-line">{DREAM_LINE}</p>
          <div className="dream-choices">
            {DREAM_CHOICES.map((c) => (
              <button key={c} onClick={onBegin}>
                {c}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <footer className="keys">
          {debug && <DebugReadout />}
          <kbd>WASD</kbd> or arrows to walk · hold <kbd>Shift</kbd> to run · <kbd>Space</kbd> to jump · <kbd>V</kbd> switches the view ·{" "}
          <kbd>B</kbd> changes the backdrop · <kbd>M</kbd> returns to the dream
        </footer>
      )}
    </div>
  );
}
