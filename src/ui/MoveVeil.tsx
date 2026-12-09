import { useEffect, useState } from "react";
import { readingLine, readingOf, type Departure, type Landing } from "../lib/meter";
import { MOVE_FADE_MS } from "../lib/move";
import { Constellation, ReadingText } from "./Constellation";

/** The goal meter's constellation on the veil: where the move set out from, and where it landed once its answer came. */
export interface VeilSky {
  departure: Departure;
  landing: Landing | null;
}

interface MoveVeilProps {
  /** The line to show while a move between scenes is on, or null when there is none. */
  line: string | null;
  /** The constellation, in a quest, or null without a goal. */
  sky: VeilSky | null;
}

/**
 * The veil of a move between scenes: the screen fades to the night with a short line, and covers
 * everything, so nothing can be clicked until the next scene shows. In a quest it shows the goal
 * meter's constellation, and once a new reading has come, the reading in words in place of the line.
 * It stays in the page, so it fades both in and out, and keeps what it last showed while it fades out.
 */
export function MoveVeil({ line, sky }: MoveVeilProps) {
  const on = line !== null;
  const [shown, setShown] = useState<{ line: string; sky: VeilSky | null }>({ line: line ?? "", sky });
  useEffect(() => {
    if (line) setShown({ line, sky });
  }, [line, sky]);
  const now = on ? { line, sky } : shown;
  const landing = now.sky?.landing ?? null;
  const reading = landing?.meter ? readingOf(landing.meter, landing.ended) : null;
  const status = reading ? [readingLine(reading), reading.carries].filter(Boolean).join(". ") : (line ?? "");
  return (
    <div className="move" data-on={on} style={{ transitionDuration: `${MOVE_FADE_MS}ms` }}>
      <div className="move-content" aria-hidden="true">
        {now.sky && <Constellation departure={now.sky.departure} landing={now.sky.landing} />}
        {reading ? (
          <div className="move-reading">
            <p className="move-reading-line">
              <ReadingText reading={reading} />
            </p>
            {reading.carries && <p className="move-carries">{reading.carries}</p>}
          </div>
        ) : (
          <p className="move-line">{now.line}</p>
        )}
      </div>
      <p className="move-status" role="status">
        {on ? status : ""}
      </p>
    </div>
  );
}
