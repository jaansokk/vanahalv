import { useEffect, useState } from "react";
import { MOVE_FADE_MS } from "../lib/move";

interface MoveVeilProps {
  /** The line to show while a move between scenes is on, or null when there is none. */
  line: string | null;
}

/**
 * The veil of a move between scenes: the screen fades to the night with a short line, and covers
 * everything, so nothing can be clicked until the next scene shows. It stays in the page, so it
 * fades both in and out, and keeps its last line while it fades out.
 */
export function MoveVeil({ line }: MoveVeilProps) {
  const [shown, setShown] = useState(line ?? "");
  useEffect(() => {
    if (line) setShown(line);
  }, [line]);
  const on = line !== null;
  return (
    <div className="move" data-on={on} style={{ transitionDuration: `${MOVE_FADE_MS}ms` }}>
      <p className="move-line" aria-hidden="true">
        {line ?? shown}
      </p>
      <p className="move-status" role="status">
        {line ?? ""}
      </p>
    </div>
  );
}
