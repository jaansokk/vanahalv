import { useState } from "react";
import type { ArrivalRating, OverView } from "../lib/driver";
import { Excerpt } from "./ScenePanel";

interface EndingProps {
  view: OverView;
  /** Sends the answer to the question about the final tale. Resolves to whether the service took it. */
  onArrive: (answer: string | null, rating: ArrivalRating | null) => Promise<boolean>;
  /** Starts a new quest in the dream. */
  onDreamAgain: () => void;
}

const RATINGS: [ArrivalRating, string][] = [
  ["yes", "Yes"],
  ["partly", "Partly"],
  ["no", "No"],
];

/**
 * The end of a quest, on the dream's night sky: how it ended, the dream's question about the final
 * tale, the walk that led there, and a way to dream again. Reaching the goal lights the star that
 * running out of jumps leaves dim. The question is worded as in the text prototype, and the player
 * can skip it.
 */
export function Ending({ view, onArrive, onDreamAgain }: EndingProps) {
  const { ending, message, arrival, walk, jumps, final } = view;
  const [text, setText] = useState("");
  const [rating, setRating] = useState<ArrivalRating | null>(null);
  const [sending, setSending] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [reading, setReading] = useState(false);

  const send = async (answer: string | null, given: ArrivalRating | null) => {
    setSending(true);
    try {
      if (await onArrive(answer, given)) setAnswered(answer !== null || given !== null);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <section className={`ending ending-${ending}${arrival ? " ending-asking" : ""}`} aria-label="The end of the walk">
        <div className="ending-star" aria-hidden="true">
          {ending === "goal" ? "✦" : "✧"}
        </div>
        <p className="ending-message">{message}</p>

        {arrival && (
          <form
            className="ending-arrival"
            onSubmit={(e) => {
              e.preventDefault();
              void send(text.trim() || null, rating);
            }}
          >
            <label htmlFor="arrival-answer" className="ending-question">
              {arrival}
            </label>
            <div role="group" aria-label="How well the tale matched" className="ending-ratings">
              {RATINGS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={rating === value} disabled={sending} onClick={() => setRating(value)}>
                  {label}
                </button>
              ))}
            </div>
            <textarea
              id="arrival-answer"
              aria-describedby="arrival-answer-notice"
              rows={2}
              maxLength={2000}
              value={text}
              placeholder="Your answer, if you like"
              onChange={(e) => setText(e.target.value)}
              disabled={sending}
            />
            <p id="arrival-answer-notice" className="ending-notice">
              Your answer is kept in the game’s log.
            </p>
            <div className="ending-actions">
              <button type="submit" className="ending-primary" disabled={sending}>
                Continue
              </button>
              <button type="button" disabled={sending} onClick={() => void send(null, null)}>
                Skip
              </button>
            </div>
          </form>
        )}
        {!arrival && answered && (
          <p className="ending-notice" role="status">
            Thanks for your answer.
          </p>
        )}

        {walk.length > 0 && (
          <section className="ending-walk" aria-labelledby="ending-walk-title">
            <h2 id="ending-walk-title">
              Your walk{jumps && ` · ${jumps.used} of ${jumps.cap} jumps used`}
            </h2>
            <ol>
              {walk.map((v) => (
                <li key={v.index}>
                  <span className="ending-place">{v.place}</span>
                  <span className="ending-ref">
                    {v.archiveRef}
                    {v.index === view.index && " · the final tale"}
                  </span>
                </li>
              ))}
            </ol>
            {final && (
              <button type="button" className="ending-read" aria-expanded={reading} onClick={() => setReading((r) => !r)}>
                Read the final tale
              </button>
            )}
          </section>
        )}

        <button type="button" className="ending-again" disabled={sending} onClick={onDreamAgain}>
          Dream again
        </button>
      </section>
      {reading && final && <Excerpt spec={final} onClose={() => setReading(false)} />}
    </>
  );
}
