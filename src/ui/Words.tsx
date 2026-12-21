import { MODES, type ModeId } from "../lib/language/modes";
import { plain, uiText, type Fill, type Words as WordRuns } from "../lib/language/text";

/**
 * Text in the player's language. A run that falls back to English for a missing translation keeps
 * its language and carries a small mark after it, "EN", which says on hover and to a screen reader
 * that it isn't translated yet. Nothing else about the text changes.
 */
export function Words({ words, mode }: { words: WordRuns; mode: ModeId }) {
  const own = MODES[mode].tag;
  return (
    <>
      {words.map((w, i) => {
        if (!w.fallback) return w.lang === own ? <span key={i}>{w.text}</span> : <span key={i} lang={w.lang}>{w.text}</span>;
        const noted = uiText(mode, "lang.untranslated");
        const note = plain(noted);
        return (
          <span key={i} className="fallback" lang={w.lang} title={note}>
            {w.text}
            <span className="fallback-mark" aria-hidden="true">
              {w.lang.split("-")[0]!.toUpperCase()}
            </span>
            <span className="unseen" lang={noted[0]?.lang ?? own}>
              {` (${note})`}
            </span>
          </span>
        );
      })}
    </>
  );
}

/** The interface's text for `k` in `mode`, as `Words` shows it. */
export function Ui({ k, mode, values }: { k: string; mode: ModeId; values?: Readonly<Record<string, Fill>> }) {
  return <Words words={uiText(mode, k, values)} mode={mode} />;
}
