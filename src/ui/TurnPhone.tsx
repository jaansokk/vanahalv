import { MODES, type ModeId } from "../lib/language/modes";
import { Ui } from "./Words";

/**
 * Asks the player to turn a phone held upright, over the level, which stands still under it as it does
 * under the menu. Turning the phone is all there is to do, so there is nothing to press. Where the page is
 * still laid out sideways, `across` is how wide the phone is as it is held, in pixels: only that much of the
 * page is in sight, from its left.
 */
export function TurnPhone({ mode, across }: { mode: ModeId; across?: number }) {
  return (
    <div className="turn-phone" role="alert" lang={MODES[mode].tag} style={{ width: across }}>
      <div>
        {/* A phone standing upright, and an arrow round it to the right. */}
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <rect x="41" y="26" width="38" height="68" rx="7" />
          <path d="M55 86.5h10" />
          <path d="M72.9 11.7A50 50 0 0 1 109.2 51.3" />
          <path d="M100.4 41.7l8.8 9.6 5-12" />
        </svg>
        <p>
          <Ui k="@turn-phone" mode={mode} />
        </p>
        <p className="turn-phone-locked">
          <Ui k="@turn-phone-locked" mode={mode} />
        </p>
      </div>
    </div>
  );
}
