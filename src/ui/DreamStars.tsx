import { useState } from "react";
import type { Id } from "../lib/level/contract";
import type { ModeId } from "../lib/language/modes";
import { plain } from "../lib/language/text";
import { lineText } from "../lib/journey/words";
import type { Star } from "../lib/journey/stars";

const WIDTH = 420;
const HEIGHT = 76;
/** Without names under them. */
const BARE = 56;
/** How far each star stands from the middle of the sky's height, in turn, so that they lie like a constellation and not on a line. */
const LIFTS = [8, -10, 2, -6] as const;
const SIZES = { done: 4.5, next: 4, ahead: 4, promised: 7, reached: 7 } as const;
const KINDS = { done: "walked", next: "seeking", ahead: "ahead", promised: "goal", reached: "reached" } as const;

/**
 * A dream's tellings as stars: those played are lit and named, the one ahead breathes, and the last,
 * which the path promised, shines from the beginning under the path's own name. The sky is drawn for the
 * eye only: the camp says in words how far the dream has come. Over each star that has been played lies
 * a button that opens how its tale ended. Without `named`, what stands under them names them, in as many
 * columns, and does the same, so there the keyboard and a screen reader pass over the stars.
 */
export function DreamStars({ stars, language, named = true, onReached }: { stars: readonly Star[]; language: ModeId; named?: boolean; onReached?: (telling: Id) => void }) {
  // The star under the mouse or with the focus, which its button lies over.
  const [lit, setLit] = useState<Id | null>(null);
  const height = named ? HEIGHT : BARE;
  const step = WIDTH / stars.length;
  const at = stars.map((_, i) => ({ x: step * (i + 0.5), y: 30 + LIFTS[i % LIFTS.length]! }));
  const sky = (
    <svg className="sky dream-stars" viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true">
      {at.slice(1).map((to, i) => (
        <line key={stars[i + 1]!.id} className={stars[i]!.kind === "done" ? "sky-link sky-link-walked" : "sky-link"} x1={at[i]!.x} y1={at[i]!.y} x2={to.x} y2={to.y} />
      ))}
      {stars.map((s, i) => (
        <g key={s.id} className={`sky-star sky-${KINDS[s.kind]}`} data-star={s.kind} data-lit={lit === s.id || undefined} transform={`translate(${at[i]!.x} ${at[i]!.y})`}>
          {(s.kind === "promised" || s.kind === "reached") && <circle className="sky-glow" r={18} />}
          <circle className="sky-core" r={SIZES[s.kind]} />
          {/* A path's name can be wider than its star's share of the sky, and ends at its edge. */}
          {named && s.name && (
            <text className={s.kind === "done" ? "sky-here-label" : "sky-goal-label"} y={height - 6 - at[i]!.y} {...(s.kind === "promised" ? { x: WIDTH - at[i]!.x, textAnchor: "end" } : { textAnchor: "middle" })}>
              {plain(lineText(s.name, language))}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
  if (!onReached) return sky;
  return (
    <div className="dream-sky">
      {sky}
      {stars.map(
        (s, i) =>
          (s.kind === "done" || s.kind === "reached") && (
            <button
              key={s.id}
              type="button"
              className="dream-star"
              data-reached={s.id}
              style={{ left: `${(100 * i) / stars.length}%`, width: `${100 / stars.length}%` }}
              tabIndex={named ? undefined : -1}
              aria-hidden={named ? undefined : true}
              aria-label={plain(lineText(s.name!, language))}
              onClick={() => onReached(s.id)}
              onPointerEnter={() => setLit(s.id)}
              onPointerLeave={() => setLit(null)}
              onFocus={() => setLit(s.id)}
              onBlur={() => setLit(null)}
            />
          ),
      )}
    </div>
  );
}
