import { useEffect, useState } from "react";
import { PLATES } from "../lib/backdrops";
import type { Mode, View } from "../lib/controls";
import { devControls } from "../lib/dev";
import type { ArrivalRating, GameView, OverView } from "../lib/driver";
import { MODES, type ModeId } from "../lib/language/modes";
import { uiPlain } from "../lib/language/text";
import type { Goal, Meter } from "../lib/meter";
import { TIMES_OF_DAY, TIME_LABELS, WEATHERS, WEATHER_LABELS, isTimeOfDay, isWeather, type Moment } from "../lib/timeOfDay";
import { elliDebug } from "../world/ElliPlayer";
import { Ending } from "./Ending";
import { GoalCorner } from "./GoalCorner";
import { Hints } from "./Hints";
import { Logo } from "./Logo";
import { TroubleNote, type TroubleState } from "./TroubleNote";

// The dream's opening line, kept over the service's own, as Jaan asked on 1 December 2026.
const DREAM_LINE = "The fire has burnt low. Before you sleep, tell me what you hope to find.";


interface HudProps {
  mode: Mode;
  view: View;
  plate: string;
  debug: boolean;
  /** Developer mode, from ?dev: the backdrop menu, the time of day, the view and screen switches, and the gallery. */
  dev: boolean;
  /** The time of day and its weather, which light a scene. */
  moment: Moment;
  onMode: (m: Mode) => void;
  onView: (v: View) => void;
  onPlate: (id: string) => void;
  onMoment: (m: Moment) => void;
  onGallery: () => void;
  /** The dream's view: its line and goal cards, or null before the driver answers. */
  dream: Extract<GameView, { phase: "dream" }> | null;
  /** Where scenes come from, shown so nobody mistakes the invented scenes for the service. */
  source: "live" | "fixtures" | null;
  /** What went wrong with the last call, told plainly with a way on, or null. */
  trouble: TroubleState | null;
  /** Why the quest couldn't start, in plain words, so the dream offers to try again, or null. */
  noStart: string | null;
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
  /** The language of the menu and the hints. The rest of the walk's text stays in English. */
  language: ModeId;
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
export function MenuButton({ onMenu, language }: { onMenu: () => void; language: ModeId }) {
  const name = uiPlain(language, "menu.button");
  return (
    <button type="button" className="menu-button" lang={MODES[language].tag} aria-label={name} title={name} onClick={onMenu}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />
      </svg>
    </button>
  );
}

export function Hud({ mode, view, plate, debug, dev, moment, dream, source, trouble, noStart, onRetry, onMode, onView, onPlate, onMoment, onGallery, onGoal, ending, arrival, onArrive, onDreamAgain, onMenu, hints, quest, language }: HudProps) {
  // A player sees none of the developer controls. ?dev shows them.
  const controls = devControls(dev, mode);
  return (
    <div className="hud">
      {trouble && <TroubleNote trouble={trouble} onDreamAgain={onDreamAgain} />}
      <header className="hud-top">
        <div className="hud-corner">
          <div className="title">
            <Logo />
            {source === "fixtures" && <span className="source">invented scenes</span>}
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
          {controls.light && (
            <div className="picker" role="group" aria-label="Light">
              <span>Light</span>
              <select
                aria-label="Time of day"
                value={moment.time}
                onChange={(e) => isTimeOfDay(e.target.value) && onMoment({ ...moment, time: e.target.value })}
              >
                {TIMES_OF_DAY.map((t) => (
                  <option key={t} value={t}>
                    {TIME_LABELS[t]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Weather"
                value={moment.weather}
                onChange={(e) => isWeather(e.target.value) && onMoment({ ...moment, weather: e.target.value })}
              >
                {WEATHERS.map((w) => (
                  <option key={w} value={w}>
                    {WEATHER_LABELS[w]}
                  </option>
                ))}
              </select>
            </div>
          )}
          {controls.view && <Segmented label="View" value={view} options={[["iso", "Isometric"], ["side", "Side"]]} onChange={onView} />}
          {controls.screen && <Segmented label="Screen" value={mode} options={[["dream", "Dream"], ["scene", "Scene"]]} onChange={onMode} />}
          {controls.gallery && (
            <button className="dev-button" onClick={onGallery}>
              Gallery
            </button>
          )}
          <MenuButton onMenu={onMenu} language={language} />
        </div>
      </header>

      {mode === "dream" && ending ? (
        <Ending view={ending} sending={arrival.sending} answered={arrival.answered} onArrive={onArrive} onDreamAgain={onDreamAgain} />
      ) : mode === "dream" ? (
        <section className="dream" aria-label="The dream">
          <p className="dream-line">{DREAM_LINE}</p>
          <div className="dream-choices">
            {noStart ? (
              <>
                <p className="dream-note" role="status">
                  {noStart}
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
        <Hints active={hints} view={view} language={language} />
      </footer>
    </div>
  );
}
