import { useState } from "react";
import { useGame } from "../store";
import { facetText } from "../text";
import type { ArrivalRating, DreamView, GameView, SceneView, SurveyRatings } from "../types";

const primary = "rounded-md bg-accent px-4 py-2 text-paper disabled:opacity-50";
const secondary = "rounded-md border border-line bg-white/60 px-4 py-2 hover:bg-white disabled:opacity-50";
const field = "mt-1 w-full rounded-md border border-line bg-white p-2 text-sm disabled:opacity-50";

export function DreamOpening({ view }: { view: DreamView }) {
  const { status, answerDream, confirmGoal } = useGame();
  const [text, setText] = useState("");
  const { dream } = view;
  const disabled = status !== "idle" || Boolean(view.over);

  async function answer() {
    const words = text.trim();
    if (words && (await answerDream(words))) setText("");
  }

  return (
    <main>
      <p className="mb-4 font-serif italic">Elli sleeps in her tent under the stars.</p>
      {dream.turns.length > 0 && <p className="mb-4 font-serif text-lg">{dream.opening}</p>}
      {dream.turns.map((turn, index) => (
        <div key={index} className="mb-4 space-y-2">
          <p className="text-sm"><strong>You</strong> {turn.text}</p>
          {index < dream.turns.length - 1 && <p className="font-serif text-lg">{turn.reply}</p>}
        </div>
      ))}
      <p aria-live="polite" className="font-serif text-xl leading-relaxed">{dream.reply}</p>
      {!view.over && (
        <>
          {dream.proposal && (
            <section aria-label="Proposed goal" className="mt-4 rounded-md border border-line bg-white/60 p-4">
              <p className="font-medium">{dream.proposal.label}</p>
              <p className="mt-1 text-sm text-muted">{dream.proposal.facets.map(facetText).join(" · ")}</p>
              <button type="button" className={`mt-3 ${primary}`} disabled={disabled} onClick={() => void confirmGoal(null)}>
                Follow this goal
              </button>
            </section>
          )}
          {dream.free_text && (
            <form className="mt-4" onSubmit={(event) => {
              event.preventDefault();
              void answer();
            }}>
              <label htmlFor="dream-answer" className="text-sm font-medium">
                {dream.proposal ? "What would you change?" : "What are you looking for?"}
              </label>
              <textarea
                id="dream-answer"
                aria-describedby="dream-answer-notice"
                rows={2}
                maxLength={2000}
                value={text}
                onChange={(event) => setText(event.target.value)}
                disabled={disabled}
                className={field}
              />
              <p id="dream-answer-notice" className="mt-1 text-sm text-muted">
                Your words go to the model provider (OpenAI in the hosted demo) to find your goal.
                The game logs your words, your route, and any arrival answer for hackathon research.
                Please leave out personal details. You can choose a card instead.
              </p>
              <button type="submit" className={`mt-2 ${secondary}`} disabled={disabled || !text.trim()}>
                Answer
              </button>
            </form>
          )}
          {dream.cards.length > 0 && (
            <section className="mt-6 border-t border-line pt-4" aria-labelledby="goal-cards">
              <h2 id="goal-cards" className="mb-3 text-sm font-medium">Choose a goal</h2>
              <div className="flex flex-wrap gap-2">
                {dream.cards.map((goal) => (
                  <button
                    key={goal.card}
                    type="button"
                    className={secondary}
                    disabled={disabled}
                    onClick={() => void confirmGoal(goal.card)}
                  >
                    {goal.label}
                  </button>
                ))}
              </div>
            </section>
          )}
          {!dream.free_text && !dream.proposal && dream.cards.length === 0 && (
            <p className="mt-4 text-sm text-muted">There are no goals available for this search.</p>
          )}
        </>
      )}
    </main>
  );
}

const trends = {
  closer: "This jump brought you closer.",
  further: "This jump took you further away.",
  same: "Your distance stayed about the same.",
};

export function GoalDistance({ view }: { view: SceneView }) {
  const { goal, meter } = view;
  if (!goal) return null;
  if (!meter) return <p className="mb-4 text-sm text-muted">Goal · {goal.label}</p>;

  const jumps = meter.distance === null ? null : Math.round(meter.distance * 10) / 10;
  let reading = "No distance estimate for this tale.";
  if (meter.distance === 0) reading = "This tale fits your goal.";
  else if (jumps !== null) reading = `About ${jumps} ${jumps === 1 ? "jump" : "jumps"} away.`;
  const chance =
    meter.distance !== 0 && meter.chance !== null
      ? `Up to ${Math.round(meter.chance * 100)}% chance of reaching it on the next jump.`
      : null;

  return (
    <aside aria-label="Goal distance" className="mb-6 rounded-lg border border-line bg-white/60 p-4">
      <p className="text-sm text-muted">Goal · {goal.label}</p>
      <p aria-live="polite" className="mt-1 font-medium">
        {reading} {meter.trend && trends[meter.trend]}
      </p>
      {chance && <p className="mt-1 text-sm">{chance}</p>}
      {meter.matches.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {meter.matches.map((match) => (
            <li key={`${match.facet.facet}:${match.facet.value}`}>
              {facetText(match.facet)}
              {match.quote && <span className="ml-2 font-serif italic">“{match.quote.text}”</span>}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function ArrivalQuestion({ question }: { question: string }) {
  const { status, answerArrival } = useGame();
  const [text, setText] = useState("");
  const [rating, setRating] = useState<ArrivalRating | null>(null);
  const disabled = status !== "idle";

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void answerArrival(text.trim() || null, rating);
      }}
    >
      <label htmlFor="arrival-answer" className="block font-serif text-lg">{question}</label>
      <div role="group" aria-label="How well the tale matched" className="flex flex-wrap gap-2">
        {(["yes", "partly", "no"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={rating === value}
            disabled={disabled}
            className={rating === value ? primary : secondary}
            onClick={() => setRating(value)}
          >
            {value === "yes" ? "Yes" : value === "partly" ? "Partly" : "No"}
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
        onChange={(event) => setText(event.target.value)}
        disabled={disabled}
        className={field}
      />
      <p id="arrival-answer-notice" className="mt-1 text-sm text-muted">
        Your answer is kept in the game’s log.
      </p>
      <button type="submit" className={primary} disabled={disabled}>Continue</button>
    </form>
  );
}

const questions = {
  control: "I felt I could steer which tale came next",
  understanding: "I understood why each tale came next",
  trust: "I trust the game to follow my choices",
} satisfies Record<keyof SurveyRatings, string>;

function EndSurvey() {
  const { status, submitSurvey } = useGame();
  const disabled = status !== "idle";
  return (
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      void submitSurvey({
        control: Number(data.get("control")),
        understanding: Number(data.get("understanding")),
        trust: Number(data.get("trust")),
      }, String(data.get("comment") ?? "").trim() || null);
    }}>
      <p className="text-sm text-muted">1 means strongly disagree. 5 means strongly agree.</p>
      {Object.entries(questions).map(([name, question]) => (
        <fieldset key={name} disabled={disabled}>
          <legend className="text-sm font-medium">{question}</legend>
          <div className="mt-1 grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((rating) => (
              <label key={rating} className="cursor-pointer">
                <input type="radio" name={name} value={rating} required className="peer sr-only" />
                <span className="block rounded-md border border-line bg-white/60 py-2 text-center text-sm peer-checked:bg-accent peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
                  {rating}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div>
        <label htmlFor="survey-comment" className="text-sm font-medium">Comment (optional)</label>
        <textarea id="survey-comment" name="comment" rows={2} maxLength={2000} disabled={disabled} className={field} />
        <p className="text-sm text-muted">Your responses are kept in the game’s log. Please leave out personal details.</p>
      </div>
      <button type="submit" className={primary} disabled={disabled}>Send feedback</button>
    </form>
  );
}

function TeamToggle({ view }: { view: GameView }) {
  const { status, setTeam } = useGame();
  return (
    <label className="flex items-start gap-2 border-t border-line pt-3 text-sm">
      <input
        type="checkbox"
        role="switch"
        checked={view.cohort === "team"}
        disabled={status !== "idle"}
        onChange={(event) => void setTeam(event.target.checked)}
        className="mt-0.5 accent-accent"
      />
      <span>
        <span className="font-medium">I’m on the team</span>
        <span className="block text-muted">Team plays are counted apart from newcomers’.</span>
      </span>
    </label>
  );
}

export function QuestSidebar({ view }: { view: GameView }) {
  const arrival = view.phase === "scene" ? view.arrival : null;
  const title = arrival ? "Final tale" : view.survey ? "End questions" : "Quest progress";
  return (
    <aside aria-label={title} className="lg:sticky lg:top-6 lg:self-start">
      <details key={title} open className="rounded-lg border border-line bg-white/60">
        <summary className="cursor-pointer rounded-lg px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-accent">
          {title}
        </summary>
        <div className="space-y-3 px-4 pb-4">
          {view.walk && <p className="text-sm text-muted">{view.walk.jumps} of {view.walk.cap} jumps used</p>}
          {arrival && <ArrivalQuestion question={arrival.question} />}
          {!arrival && view.survey === "pending" && <EndSurvey />}
          {view.survey === "submitted" && <p role="status" className="text-sm">Thanks for your feedback.</p>}
          {view.cohort && <TeamToggle view={view} />}
        </div>
      </details>
    </aside>
  );
}
