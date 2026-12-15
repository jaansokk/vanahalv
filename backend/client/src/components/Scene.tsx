import type { ReactNode } from "react";
import { useGame } from "../store";
import { facetText } from "../text";
import type { Exit, SceneView } from "../types";
import { GoalDistance } from "./Quest";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-5 mt-6">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">{title}</h2>
      {children}
    </section>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full border border-line bg-white/60 px-2 py-0.5 text-xs text-ink">
      {children}
    </span>
  );
}

function Arrival({ view }: { view: SceneView }) {
  const why = view.spec.why;
  if (!why) return null;
  return (
    <aside aria-label="Why this tale" className="rounded-lg border border-accent/30 bg-white/70 p-4 mb-6">
      {view.thread_card && <p className="text-sm text-muted mb-2">{view.thread_card}</p>}
      <p className="font-medium">{why.text_en}</p>
      {why.matches.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {why.matches.map((match) => (
            <li key={`${match.facet.facet}:${match.facet.value}`} className="flex flex-wrap items-baseline gap-2">
              <Chip>{facetText(match.facet)}</Chip>
              {match.quote ? (
                <span className="font-serif italic">“{match.quote.text}”</span>
              ) : (
                <span className="text-muted">from a hook, with no Seto quote</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function Passage({ view }: { view: SceneView }) {
  const { episode } = view.spec;
  const reading = episode.translation.by === "model" ? "English by a language model, not reviewed" : "English reviewed";
  return (
    <article>
      {/* Players see the archival reference, which they can cite, and never the internal record ID (Kaisa Langer's request). */}
      <header>
        <h1 className="text-lg font-semibold">
          {episode.record_url ? (
            <a className="underline text-accent" href={episode.record_url} target="_blank" rel="noreferrer">
              {episode.archive_ref}
            </a>
          ) : (
            <span title="No public link to the record yet">{episode.archive_ref}</span>
          )}{" "}
          · Episode {episode.episode}
        </h1>
        {episode.page != null && <p className="text-sm text-muted">p. {episode.page}</p>}
      </header>
      {episode.place_en && (
        <p className="text-sm text-muted mt-1">
          {episode.place_en} · {episode.setting}
        </p>
      )}
      <blockquote className="font-serif text-xl leading-relaxed whitespace-pre-line mt-4">{episode.seto}</blockquote>
      <div className="mt-4 rounded-md bg-white/50 p-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Reading aid · {reading}</p>
        <p className="mt-1 text-sm leading-relaxed">{episode.translation.text}</p>
      </div>
    </article>
  );
}

function Cast({ view }: { view: SceneView }) {
  const { spec } = view;
  return (
    <Section title="Who and what is here">
      <ul className="grid gap-2 sm:grid-cols-2">
        {spec.cast.map((character) => (
          <li key={character.id} className="text-sm">
            <span className="font-serif">{character.seto_name}</span> · {character.gloss_en}{" "}
            <Chip>{character.role.replaceAll("_", " ")}</Chip>
            {character.id === spec.player && <strong className="ml-2 text-accent">you</strong>}
          </li>
        ))}
        {spec.items.map((item) => (
          <li key={item.id} className="text-sm">
            <span className="font-serif">{item.seto_name}</span> · {item.gloss_en} <Chip>{item.function}</Chip>
            {item.magic && <span className="ml-1 text-muted">magic</span>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Interactions({ view }: { view: SceneView }) {
  const { pick, status } = useGame();
  return (
    <>
      {view.spec.interactions.map((interaction) => {
        const picked = interaction.options.find((option) => view.picks.includes(option.id));
        return (
          <Section key={interaction.id} title="Your choice">
            <p className="mb-3">{interaction.prompt_en}</p>
            <div className="flex flex-wrap gap-2">
              {interaction.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={picked?.id === option.id}
                  disabled={Boolean(view.over) || status !== "idle"}
                  onClick={() => void pick(option.id)}
                  className="rounded-md border border-ink/30 px-4 py-2 text-left hover:bg-white aria-pressed:bg-ink aria-pressed:text-paper disabled:opacity-50"
                >
                  {option.label_en}
                </button>
              ))}
            </div>
            {picked && (
              <div className="mt-3 text-sm" role="status">
                <p>{picked.outcome_en}</p>
                {picked.as_recorded && picked.quote ? (
                  <p className="mt-1 text-muted">
                    As the tale tells it: <span className="font-serif italic text-ink">“{picked.quote.text}”</span>
                  </p>
                ) : (
                  <p className="mt-1 text-muted">The recorded tale doesn't show this.</p>
                )}
              </div>
            )}
          </Section>
        );
      })}
    </>
  );
}

function ExitFacets({ exit, episode }: { exit: Exit; episode: number }) {
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {exit.facets.map((facet) => (
        <Chip key={`${facet.facet}:${facet.value}`}>
          {facetText(facet)}
          {facet.from_episode !== episode && ` · from episode ${facet.from_episode}`}
        </Chip>
      ))}
    </span>
  );
}

function Exits({ view }: { view: SceneView }) {
  const { status, takeExit } = useGame();
  if (view.picks.length === 0) return null;

  const open = view.spec.exits.filter((exit) => view.open_exits.includes(exit.id));
  return (
    <Section title="Ways on">
      <div className="space-y-2">
        {open.map((exit) => (
          <button
            key={exit.id}
            type="button"
            disabled={status !== "idle" || Boolean(view.over)}
            onClick={() => void takeExit(exit.id)}
            className="block w-full rounded-md border border-line bg-white/40 p-3 text-left hover:bg-white disabled:opacity-50"
          >
            <span className="block">{exit.label_en}</span>
            <ExitFacets exit={exit} episode={view.spec.episode.episode} />
          </button>
        ))}
      </div>
    </Section>
  );
}

function Provenance({ view }: { view: SceneView }) {
  const { provenance } = view.spec;
  const made = provenance.composer
    ? `English and exits by ${provenance.composer.model} (${provenance.composer.prompt_version})${
        view.made.outcome === "repaired" ? ", repaired by the validator" : ""
      }`
    : "English and exits from the template's defaults, without a model";
  return (
    <footer className="mt-10 border-t border-line pt-4 text-xs text-muted space-y-1">
      <p>
        Scene {view.index + 1} · {view.spec.template} template · {made}.
      </p>
      <p>
        Annotations are model readings ({provenance.annotation_run}). The Seto passage is the archival text. Session
        seed {view.seed}.
      </p>
    </footer>
  );
}

export function Scene({ view }: { view: SceneView }) {
  return (
    <main>
      <GoalDistance view={view} />
      <Arrival view={view} />
      <Passage view={view} />
      <Cast view={view} />
      {!view.arrival && !view.survey && (
        <>
          <Interactions view={view} />
          <Exits view={view} />
        </>
      )}
      <Provenance view={view} />
    </main>
  );
}
