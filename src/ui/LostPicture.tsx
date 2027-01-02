import { MODES, type ModeId } from "../lib/language/modes";
import { Ui } from "./Words";

/**
 * Stands in the game's place where its graphics are gone and the page doesn't load itself again (../lib/lost.ts).
 * The button isn't given the focus, so that a key still being pressed doesn't press it.
 */
export function LostPicture({ mode, onAgain }: { mode: ModeId; onAgain: () => void }) {
  return (
    <div className="lost-picture" role="alert" lang={MODES[mode].tag}>
      <div>
        <p>
          <Ui k="lost.picture" mode={mode} />
        </p>
        <p className="lost-picture-note">
          <Ui k="lost.note" mode={mode} />
        </p>
        <button type="button" onClick={onAgain}>
          <Ui k="lost.again" mode={mode} />
        </button>
      </div>
    </div>
  );
}
