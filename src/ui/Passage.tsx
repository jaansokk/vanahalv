import type { ModeId } from "../lib/language/modes";
import { uiText } from "../lib/language/text";
import type { PassageView } from "../lib/level/passages";
import { Original } from "./Original";
import { Ui, Words } from "./Words";

// A passage of the tale, as a level shows it: the original exactly as the source spells it, its
// reading in the player's language with who made it and whether it is reviewed, and its source and
// credit. When its permission covers the reference only, what can be said of it instead, and why the
// text isn't shown.

/** Who made the reading, and whether a person has reviewed it: both, so a reviewed model reading still says it is a model's. */
function readingStatus(view: PassageView, mode: ModeId) {
  const r = view.reading;
  if (!r) return null;
  const who = uiText(mode, r.by === "model" ? "reading.by-model" : "reading.by-person");
  const review = r.review.status === "reviewed" ? uiText(mode, "reading.reviewed", { name: r.review.by, date: r.review.on }) : uiText(mode, "reading.unreviewed");
  return { who, review };
}

export function Passage({ view, mode }: { view: PassageView; mode: ModeId }) {
  const status = readingStatus(view, mode);
  return (
    <article className="passage" data-passage={view.id}>
      {view.invented && (
        <p className="passage-invented">
          <Ui k="reading.invented" mode={mode} />
        </p>
      )}
      {view.original ? (
        <>
          {/* The original as written: shown whole, with its spaces and line breaks. */}
          <p className="passage-original" lang={view.original.lang}>
            <Original text={view.original.text} />
          </p>
          {view.reading && (
            <p className="passage-reading">
              <Words words={[{ text: view.reading.text, lang: view.reading.lang, fallback: view.reading.fallback }]} mode={mode} />
            </p>
          )}
          {view.noReading && (
            <p className="passage-note">
              <Ui k="reading.none" mode={mode} />
            </p>
          )}
          {status && (
            <p className="passage-note">
              <Words words={status.who} mode={mode} /> <Words words={status.review} mode={mode} />
            </p>
          )}
        </>
      ) : (
        <p className="passage-unavailable">
          <Ui k="reading.unavailable" mode={mode} />
        </p>
      )}
      <dl className="passage-meta">
        <div>
          <dt>
            <Ui k="reading.source" mode={mode} />
          </dt>
          <dd>{view.ref}</dd>
        </div>
        <div>
          <dt>
            <Ui k="reading.credit" mode={mode} />
          </dt>
          <dd>{view.credit}</dd>
        </div>
      </dl>
    </article>
  );
}
