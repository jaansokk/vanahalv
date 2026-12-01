// Where a scene's cast, items, hiding place and exit paths stand in the clearing, and what Elli
// triggers by moving among them. Pure, so the rules can be tested without a renderer.

import { SIDE_PLANE_Z, type View } from "./controls";
import { openExits, subjectKey, type SceneSpec } from "./sceneSpec";
import { planInteraction, type InteractionPlan } from "./verbs";
import { nextInteraction } from "./sceneSpec";

export interface Spot {
  x: number;
  z: number;
}

export interface Placed extends Spot {
  key: string;
  label: string;
  kind: "character" | "item";
  /** For a character: what casting reads to pick its figure. */
  member?: { type_en: string; gloss_en: string; kind: string; role: string };
}

export interface Stage {
  /** Where Elli starts. */
  start: Spot;
  figures: Placed[];
  /** Where the current interaction's subject stands, keyed as `subjectKey`. */
  spots: Record<string, Spot>;
  hiding: Spot | null;
  exits: (Spot & { id: string })[];
}

// The clearing's fire is at (1.5, -1.6), the tent at (-3.6, -3.4), the ledges for jumping at
// (6.5, 0.1), (9.4, -0.6) and (3.9, -2.6), and a fallen log across the side lane at x = -8.5.
// Spots keep clear of them. Each exit stands farther from the subject than walking away reaches,
// plus a margin, so a walk away never lands on a path. Trees stand only outside the clearing and
// the side lane.
const ISO = {
  start: { x: -3, z: 1.5 },
  subject: { x: 1.8, z: 2.4 },
  others: [
    { x: 4.6, z: -0.2 },
    { x: -0.6, z: 4.8 },
    { x: 5.2, z: 3.6 },
    { x: -6.2, z: 2.4 },
    { x: 2.8, z: 5.6 },
  ],
  hiding: { x: -5.2, z: 4.2 },
  exits: [
    { x: 6, z: 7 },
    { x: -4.6, z: 8.4 },
    { x: -6.4, z: -0.6 },
    { x: -0.8, z: -5.2 },
  ],
};

// The side lane is free between the log and the first rock, from about x = -8 to 5. Walking
// right from the subject reaches the hiding place first; walking left is walking away. A third
// and fourth exit stand on the rock and behind the log, reached by jumping.
const SIDE = {
  start: -4.6,
  subject: -1.3,
  others: [2.6, -6.2, 3.8, -3.4, 0.4],
  hiding: 1.5,
  exits: [5, -7.6, 6.5, -9.6],
};

function iso(spec: SceneSpec): Stage {
  return build(spec, ISO.start, ISO.subject, ISO.others, ISO.hiding, ISO.exits);
}

function side(spec: SceneSpec): Stage {
  const at = (x: number): Spot => ({ x, z: SIDE_PLANE_Z });
  return build(spec, at(SIDE.start), at(SIDE.subject), SIDE.others.map(at), at(SIDE.hiding), SIDE.exits.map(at));
}

function build(spec: SceneSpec, start: Spot, subjectSpot: Spot, others: Spot[], hidingSpot: Spot, exitSpots: Spot[]): Stage {
  const subject = spec.interactions[0]?.with ?? null;
  const subjectKeyed = subject ? subjectKey(subject) : null;
  const figures: Placed[] = [];
  let next = 0;
  // Elli stands in for the player's character, so it gets no figure.
  for (const c of spec.cast) {
    if (c.id === spec.player) continue;
    const key = `character:${c.id}`;
    const spot = key === subjectKeyed ? subjectSpot : others[next++ % others.length]!;
    figures.push({ key, label: c.gloss_en, kind: "character", member: { type_en: c.type_en, gloss_en: c.gloss_en, kind: c.kind, role: c.role }, ...spot });
  }
  // An item stands by the subject when the interaction is about it, otherwise beside the subject.
  spec.items.forEach((item, i) => {
    const key = `item:${item.id}`;
    const spot = key === subjectKeyed ? subjectSpot : { x: subjectSpot.x + 0.7 * (i + 1), z: subjectSpot.z + (start.z === subjectSpot.z ? 0 : 0.5) };
    figures.push({ key, label: item.gloss_en, kind: "item", ...spot });
  });
  const spots: Record<string, Spot> = {};
  for (const f of figures) spots[f.key] = { x: f.x, z: f.z };
  const plans = spec.interactions.map(planInteraction);
  const needsHiding = plans.some((p) => p.kind === "verbs" && p.byVerb.hide);
  return {
    start,
    figures,
    spots,
    hiding: needsHiding ? hidingSpot : null,
    exits: spec.exits.map((e, i) => ({ id: e.id, ...exitSpots[i % exitSpots.length]! })),
  };
}

export function stageFor(spec: SceneSpec, view: View): Stage {
  return view === "side" ? side(spec) : iso(spec);
}

/** Distances in metres on the ground. */
export const REACH = {
  /** Close enough to press E at a figure. */
  near: 1.9,
  /** Close enough that walking away afterwards counts as leaving. */
  engage: 2.6,
  /** Far enough from the figure, once engaged, to have walked away. */
  leave: 4,
  /** Inside the hiding place. */
  hide: 1.2,
  /** On an exit path. */
  exit: 1.3,
};

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export interface PlayState {
  /** The options chosen in this scene. */
  chosen: string[];
  /** Whether Elli has come near the current subject, so walking away counts. */
  engaged: boolean;
}

export type PlayEvent =
  | { type: "pick"; option: string }
  | { type: "picker" }
  | { type: "exit"; id: string };

export interface Step {
  engaged: boolean;
  event: PlayEvent | null;
  /** What Elli can do where she stands, for the hint. */
  hint: string | null;
}

/** The interaction to play now and its plan, or null once every interaction is answered. */
export function currentPlan(spec: SceneSpec, chosen: readonly string[]): { plan: InteractionPlan; subject: string | null } | null {
  const interaction = nextInteraction(spec, chosen);
  if (!interaction) return null;
  return { plan: planInteraction(interaction), subject: interaction.with ? subjectKey(interaction.with) : null };
}

/**
 * One frame of play: what Elli's position and a press of E trigger. Exits are open only once
 * the service or the fixture says so (`open`).
 */
export function step(spec: SceneSpec, stage: Stage, state: PlayState, open: readonly string[], player: Spot, pressedE: boolean): Step {
  let engaged = state.engaged;
  const current = currentPlan(spec, state.chosen);
  if (current) {
    const subjectSpot = (current.subject && stage.spots[current.subject]) || stage.figures[0] || stage.start;
    const d = dist(player, subjectSpot);
    if (d < REACH.engage) engaged = true;
    const { plan } = current;
    if (plan.kind === "pick") {
      if (d < REACH.near) return { engaged, event: pressedE ? { type: "picker" } : null, hint: "E · choose what to do" };
    } else {
      const { approach, leave, hide } = plan.byVerb;
      if (hide && stage.hiding && dist(player, stage.hiding) < REACH.hide) return { engaged, event: { type: "pick", option: hide.id }, hint: null };
      if (approach && d < REACH.near) return { engaged, event: pressedE ? { type: "pick", option: approach.id } : null, hint: `E · ${approach.label_en}` };
      if (leave && engaged && d > REACH.leave) return { engaged, event: { type: "pick", option: leave.id }, hint: null };
    }
  }
  const exits = openExits(spec, state.chosen).filter((e) => open.includes(e.id));
  for (const e of exits) {
    const spot = stage.exits.find((s) => s.id === e.id);
    if (spot && dist(player, spot) < REACH.exit) return { engaged, event: { type: "exit", id: e.id }, hint: null };
  }
  return { engaged, event: null, hint: null };
}

/** "the fox", but not "the the marksman": the service's names often carry their article. */
const the = (name: string) => (/^(the|a|an)\s/i.test(name) ? name : `the ${name}`);

/** What the player can do now, for the scene's subtitle: the affordances, not buttons. */
export function affordances(spec: SceneSpec, chosen: readonly string[], name: string): string[] {
  const subjectName = the(name).replace(/^the the /i, "the ");
  const current = currentPlan(spec, chosen);
  if (!current) return [];
  const { plan } = current;
  if (plan.kind === "pick") return [`Go to ${subjectName} and press E to choose`];
  const lines: string[] = [];
  if (plan.byVerb.approach) lines.push(`Go to ${subjectName} and press E: ${plan.byVerb.approach.label_en}`);
  if (plan.byVerb.hide) lines.push(`Step into the hiding place: ${plan.byVerb.hide.label_en}`);
  if (plan.byVerb.leave) lines.push(`Walk away from ${subjectName}: ${plan.byVerb.leave.label_en}`);
  return lines;
}
