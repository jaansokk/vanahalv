import { useState } from "react";
import { nextInteraction, openExits, type Exit, type SceneSpec } from "../lib/sceneSpec";

interface ScenePanelProps {
  spec: SceneSpec;
  onExit: (exit: Exit, chosen: string[]) => void;
}

/** The excerpt: a light slideout with the Seto passage, its reading, why it matched and the reference. */
function Excerpt({ spec, onClose }: { spec: SceneSpec; onClose: () => void }) {
  const { episode, why } = spec;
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

export function ScenePanel({ spec, onExit }: ScenePanelProps) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [excerptOpen, setExcerptOpen] = useState(false);
  const interaction = nextInteraction(spec, chosen);
  const exits = openExits(spec, chosen);
  const outcomes = spec.interactions.flatMap((i) => i.options.filter((o) => chosen.includes(o.id)));

  return (
    <>
      <section className="scene-panel" aria-label="The scene">
        <div className="scene-place">{spec.episode.place_en}</div>
        <div className="scene-cast">{spec.cast.filter((c) => c.id !== spec.player).map((c) => c.gloss_en).join(" · ")}</div>
        {outcomes.map((o) => (
          <p key={o.id} className="scene-outcome">
            {o.outcome_en}
          </p>
        ))}
        {interaction && (
          <>
            <p className="scene-prompt">{interaction.prompt_en}</p>
            <div className="scene-options">
              {interaction.options.map((o) => (
                <button key={o.id} onClick={() => setChosen((c) => [...c, o.id])}>
                  {o.label_en}
                </button>
              ))}
            </div>
          </>
        )}
        {exits.length > 0 && (
          <div className="scene-exits" aria-label="Exits">
            {exits.map((e) => (
              <button key={e.id} onClick={() => onExit(e, chosen)}>
                → {e.label_en}
              </button>
            ))}
          </div>
        )}
        <button className="scene-excerpt-toggle" onClick={() => setExcerptOpen((o) => !o)} aria-expanded={excerptOpen}>
          The recorded episode · {spec.episode.archive_ref}
        </button>
      </section>
      {excerptOpen && <Excerpt spec={spec} onClose={() => setExcerptOpen(false)} />}
    </>
  );
}
