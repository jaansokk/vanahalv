import { useEffect, useState } from "react";
import { PLATES } from "../lib/backdrops";
import type { Mode, View } from "../lib/controls";
import { devControls } from "../lib/dev";
import type { ArrivalRating, GameView, OverView } from "../lib/driver";
import type { Goal, Meter } from "../lib/meter";
import { UNREACHABLE } from "../lib/trouble";
import { elliDebug } from "../world/ElliPlayer";
import { Ending } from "./Ending";
import { GoalCorner } from "./GoalCorner";
import { Hints } from "./Hints";
import { TroubleNote, type TroubleState } from "./TroubleNote";

// The dream's opening line, kept over the service's own, as Jaan asked on 1 December 2026 (#36).
const DREAM_LINE = "The fire has burnt low. Before you sleep, tell me what you hope to find.";


interface HudProps {
  mode: Mode;
  view: View;
  plate: string;
  debug: boolean;
  /** Developer mode, from ?dev: the backdrop menu, the view and screen switches, and the gallery. */
  dev: boolean;
  onMode: (m: Mode) => void;
  onView: (v: View) => void;
  onPlate: (id: string) => void;
  onGallery: () => void;
  /** The dream's view: its line and goal cards, or null before the driver answers. */
  dream: Extract<GameView, { phase: "dream" }> | null;
  /** Where scenes come from, shown so nobody mistakes the invented scenes for the service. */
  source: "live" | "fixtures" | null;
  /** What went wrong with the last call, told plainly with a way on, or null. */
  trouble: TroubleState | null;
  /** The service didn't answer when the session started, so the dream offers to try again. */
  unreachable: boolean;
  onRetry: () => void;
  /** Confirms a goal card, which starts the first scene. */
  onGoal: (card: string) => void;
  /** The quest's end, shown on the dream's sky in place of the dream, or null while it goes on. */
  ending: OverView | null;
  /** Whether the arrival answer is on its way, and whether one was given. */
  arrival: { sending: boolean; answered: boolean };
  onArrive: (answer: string | null, rating: ArrivalRating | null) => void;
  onDreamAgain: () => void;
  /** Opens the menu, as Esc does. */
  onMenu: () => void;
  /** Elli can move in a scene, so the hints show and learn from her keys. */
  hints: boolean;
  /** The scene's goal and the meter's reading, for the corner under the title, or null outside a quest's scene. */
  quest: { goal: Goal; meter: Meter | null } | null;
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

/** The menu button: three lines, faint until hovered, which open the menu as Esc does. */
function MenuButton({ onMenu }: { onMenu: () => void }) {
  return (
    <button type="button" className="menu-button" aria-label="Menu (Esc)" title="Menu (Esc)" onClick={onMenu}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />
      </svg>
    </button>
  );
}

export function Hud({ mode, view, plate, debug, dev, dream, source, trouble, unreachable, onRetry, onMode, onView, onPlate, onGallery, onGoal, ending, arrival, onArrive, onDreamAgain, onMenu, hints, quest }: HudProps) {
  // A player sees none of the developer controls. ?dev shows them.
  const controls = devControls(dev, mode);
  return (
    <div className="hud">
      {trouble && <TroubleNote trouble={trouble} onDreamAgain={onDreamAgain} />}
      <header className="hud-top">
        <div className="hud-corner">
          <div className="title">
            Vanahalv{source === "fixtures" && <span className="source"> invented scenes</span>}
          </div>
          {mode === "scene" && quest && <GoalCorner goal={quest.goal} meter={quest.meter} />}
        </div>
        <div className="toggles">
          {controls.backdrop && (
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
          {controls.view && <Segmented label="View" value={view} options={[["iso", "Isometric"], ["side", "Side"]]} onChange={onView} />}
          {controls.screen && <Segmented label="Screen" value={mode} options={[["dream", "Dream"], ["scene", "Scene"]]} onChange={onMode} />}
          {controls.gallery && (
            <button className="dev-button" onClick={onGallery}>
              Gallery
            </button>
          )}
          <MenuButton onMenu={onMenu} />
        </div>
      </header>

      {mode === "dream" && ending ? (
        <Ending view={ending} sending={arrival.sending} answered={arrival.answered} onArrive={onArrive} onDreamAgain={onDreamAgain} />
      ) : mode === "dream" ? (
        <section className="dream" aria-label="The dream">
          <p className="dream-line">{DREAM_LINE}</p>
          <div className="dream-choices">
            {unreachable ? (
              <>
                <p className="dream-note" role="status">
                  {UNREACHABLE}
                </p>
                <button onClick={onRetry}>Try again</button>
              </>
            ) : (
              (dream?.cards ?? []).map((c) => (
                <button key={c.card} onClick={() => onGoal(c.card)}>
                  {c.label}
                </button>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* The controls bar is gone: hints stand in for it, and the menu lists every key. */}
      <footer className="hud-bottom">
        {mode === "scene" && debug && <DebugReadout />}
        <Hints active={hints} view={view} />
      </footer>
    </div>
  );
}
