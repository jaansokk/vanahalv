import { useEffect, useMemo, useRef, useState } from "react";
import { campRoom, layoutPromise, type Screen } from "../lib/journey/page";
import type { ModeId } from "../lib/language/modes";
import { pageHeard, type PassageView } from "../lib/level/passages";
import { comeUp, planPage } from "../lib/level/reading";
import { Lines, createWordsUp } from "./BookPage";
import { useSerif } from "./serif";
import { Ui } from "./Words";

/** How long after the camp's line the passage's first words come, in seconds. */
const AFTER = 0.8;

interface CampPageProps {
  view: PassageView;
  screen: Screen;
  mode: ModeId;
  /** Whether the menu is open, which stops the words where they are. */
  paused: boolean;
}

/**
 * The passage a path promises, as a page of a book Elli reads (./BookPage.tsx): its words come up out of
 * smoke, and a line turns into its reading while the pointer is over it, by a tap, or by Tab. No reading
 * is seen until the player asks for one.
 */
export function CampPage({ view, screen, mode, paused }: CampPageProps) {
  const { width, height, sides, foot } = screen;
  const measure = useSerif();
  const layout = useMemo(() => layoutPromise(view, campRoom({ width, height, sides, foot }), measure), [view, width, height, sides, foot, measure]);
  const leaf = layout.leaves[0]!;
  const plan = useMemo(() => planPage(leaf.units.flat().flatMap((u) => u.original)), [leaf]);
  const views = useMemo(() => [view], [view]);
  const words = useMemo(createWordsUp, []);
  const [full, setFull] = useState(false);
  // How long the words have been coming. Set anew, as when a phone is turned round or the typeface comes, they go on from there.
  const t = useRef(-AFTER);
  useEffect(() => {
    if (paused) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      // A page out of sight draws no frames, and its words wait.
      t.current += Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      words.set(comeUp(plan, t.current));
      if (t.current >= plan.seconds) setFull(true);
      else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [plan, words, paused]);
  const heard = pageHeard(view);
  return (
    <div className="camp-page" data-paused={paused} style={{ fontSize: `${layout.size}px`, lineHeight: layout.lead }}>
      {heard && (
        <p className="unseen">
          <span lang={heard.lang}>{heard.text}</span>
          {heard.fallback && (
            <>
              {" ("}
              <Ui k="lang.untranslated" mode={mode} />)
            </>
          )}
        </p>
      )}
      {/* In other words, it starts afresh. */}
      <Lines key={`${view.original?.lang}:${view.reading?.lang}`} leaf={leaf} views={views} plan={plan} words={words} hurried={false} full={full} paused={paused} />
    </div>
  );
}
