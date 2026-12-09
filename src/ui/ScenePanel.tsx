import { useState } from "react";
import { nextInteraction, subjectName, type SceneSpec } from "../lib/sceneSpec";
import { affordances } from "../lib/stage";
import { useOverlay } from "./overlay";

interface ScenePanelProps {
  spec: SceneSpec;
  picks: string[];
}

/**
 * The excerpt: a light slideout with the Seto passage, its reading, why it matched and the reference.
 * Esc closes it before it opens the menu.
 */
export function Excerpt({ spec, onClose }: { spec: SceneSpec; onClose: () => void }) {
  const { episode, why } = spec;
  useOverlay(onClose);
  return (
    <aside className="excerpt" aria-label="The recorded episode">
      <button className="excerpt-close" onClick={onClose} aria-label="Close the excerpt">
        ×
      </button>
      <h2>The recorded episode</h2>
      <p className="excerpt-seto" lang="et">
        {episode.seto}
      </p>
      <p className="excerpt-translation">{episode.translation.text}</p>
      <p className="excerpt-note">
        {episode.translation.by === "model" ? "A model's reading, not reviewed." : "Reviewed reading."} The Seto is the source.
      </p>
      <h3>Why this scene</h3>
      <p>{why ? why.text_en : "The first scene of the dream, chosen for your goal."}</p>
      <p className="excerpt-ref">{episode.archive_ref}</p>
    </aside>
  );
}

/**
 * The scene's subtitle: where Elli is, what is asked, what her choice did, and what she can do.
 * Elli's actions in the clearing pick the options and take the exits; this only says so.
 */
export function ScenePanel({ spec, picks }: ScenePanelProps) {
  const [excerptOpen, setExcerptOpen] = useState(false);
  const interaction = nextInteraction(spec, picks);
  const outcomes = spec.interactions.flatMap((i) => i.options.filter((o) => picks.includes(o.id)));
  const subject = interaction?.with ? subjectName(spec, interaction.with) : "figure";
  const player = spec.cast.find((c) => c.id === spec.player);

  return (
    <>
      <section className="scene-panel" aria-label="The scene">
        <div className="scene-place">{spec.episode.place_en}</div>
        {player && <div className="scene-cast">Elli dreams she is {player.gloss_en}</div>}
        {interaction && <p className="scene-prompt">{interaction.prompt_en}</p>}
        {outcomes.map((o) => (
          <p key={o.id} className="scene-outcome">
            {o.outcome_en}
          </p>
        ))}
        <ul className="scene-affordances">
          {affordances(spec, picks, subject).map((line) => (
            <li key={line}>{line}</li>
          ))}
          {!interaction && <li>Walk onto a lit path to follow it</li>}
        </ul>
        <button className="scene-excerpt-toggle" onClick={() => setExcerptOpen((o) => !o)} aria-expanded={excerptOpen}>
          The recorded episode · {spec.episode.archive_ref}
        </button>
      </section>
      {excerptOpen && <Excerpt spec={spec} onClose={() => setExcerptOpen(false)} />}
    </>
  );
}
