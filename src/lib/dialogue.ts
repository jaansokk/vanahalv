// The dialogue bar, as Jaan decided on 8 December 2026: E at the figure opens a bar at the foot of
// the screen with the scene's prompt and its options in full, picked with 1 or 2 or a click. The
// figure itself shows only its name and E. Options that share a verb are picked in the bar, and so
// is going up to the figure. An option with a verb of its own, walking away or hiding, keeps its
// action in the world, and the bar lists it as what Elli can do (Claude's assumption, to revisit).
// Esc or walking away closes the bar (`./stage`). Pure, so it can be tested.

import { nextInteraction, subjectName, type SceneSpec } from "./sceneSpec";
import { the } from "./stage";
import { planInteraction } from "./verbs";

/** An option picked in the bar, with its key, "1" to "9", or null past the ninth. */
export interface Choice {
  id: string;
  key: string | null;
  label: string;
}

/** An option Elli picks by what she does in the world, and how she does it. */
export interface Deed {
  id: string;
  how: string;
  label: string;
}

export interface Dialogue {
  /** The interaction it is for, so a bar opened for one never shows the next. */
  interaction: string;
  prompt: string;
  choices: Choice[];
  deeds: Deed[];
}

/** What the bar shows for the interaction to play now, or null once every interaction is answered. */
export function dialogueFor(spec: SceneSpec, chosen: readonly string[]): Dialogue | null {
  const interaction = nextInteraction(spec, chosen);
  if (!interaction) return null;
  const plan = planInteraction(interaction);
  const picked = plan.kind === "pick" ? interaction.options : plan.byVerb.approach ? [plan.byVerb.approach] : [];
  const choices = picked.map((o, i) => ({ id: o.id, key: i < 9 ? String(i + 1) : null, label: o.label_en }));
  const deeds: Deed[] = [];
  if (plan.kind === "verbs") {
    const name = interaction.with ? the(subjectName(spec, interaction.with)) : "the figure";
    const { hide, leave } = plan.byVerb;
    if (hide) deeds.push({ id: hide.id, how: "Step into the hiding place", label: hide.label_en });
    if (leave) deeds.push({ id: leave.id, how: `Walk away from ${name}`, label: leave.label_en });
  }
  return { interaction: interaction.id, prompt: interaction.prompt_en, choices, deeds };
}

/** The parts of a key press the bar reads. */
export interface KeyPress {
  key: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

/**
 * The option a key press picks in the bar, or null. A key held down counts once, and with Ctrl, Cmd
 * or Alt it is left to the browser, as the menu leaves it.
 */
export function choiceFor(e: KeyPress, dialogue: Dialogue): string | null {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null;
  return dialogue.choices.find((c) => c.key === e.key)?.id ?? null;
}
