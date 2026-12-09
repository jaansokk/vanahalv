// Where a scene's cast, items, hiding place and exit paths stand on its stage, and what Elli
// triggers by moving among them. Pure, so the rules can be tested without a renderer.

import { SIDE_PLANE_Z, type View } from "./controls";
import { openExits, subjectKey, type SceneSpec } from "./sceneSpec";
import { planInteraction, type InteractionPlan } from "./verbs";
import { nextInteraction } from "./sceneSpec";
import { NO_LAYOUT, type Layout } from "./stages";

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
  /** For an item: what casting reads to pick its model. */
  item?: { gloss_en: string; function: string };
}

export interface Stage {
  /** Where Elli starts. */
  start: Spot;
  figures: Placed[];
  /** Where the current interaction's subject stands, keyed as `subjectKey`. */
  spots: Record<string, Spot>;
  hiding: Spot | null;
  /** Each exit's path, and how high its label hangs over it, in metres. */
  exits: (Spot & { id: string; lift: number })[];
}

// The spots, one layout for each view, shared by every stage (./stages), before an episode's layout
// mirrors and offsets them. Every stage keeps its scenery, its ledges and its water outside the
// ground these spots reach in any layout, and the trees stand outside the clearing, a circle of
// 8.5 m, and the side lane's strip, so every spot stays reachable. Each exit stands farther from the
// subject than walking away reaches, plus a margin, so a walk away never lands on a path, and the
// hiding place stands closer than that, so walking into it doesn't count as walking away first.
// Items stand 1.5 m apart beside the subject, so neither they nor their labels overlap.
export const ISO = {
  start: { x: -3.2, z: 2.6 },
  subject: { x: 1.4, z: 1.2 },
  others: [
    { x: 4.6, z: -1.0 },
    { x: -1.4, z: 5.0 },
    { x: 5.2, z: 3.4 },
    { x: -6.0, z: 0.4 },
    { x: 2.6, z: 5.6 },
  ],
  /** Where items stand, from the subject. */
  items: [
    { x: 1.5, z: 0 },
    { x: -0.2, z: 1.6 },
    { x: 1.5, z: 1.6 },
    { x: -1.6, z: -0.4 },
    { x: 0.2, z: -1.6 },
  ],
  hiding: { x: -0.9, z: -0.2 },
  exits: [
    { x: 6.6, z: 6.0 },
    { x: -4.6, z: 7.8 },
    { x: -5.6, z: -1.6 },
    { x: -0.4, z: -5.0 },
  ],
};

/**
 * How high an exit's label hangs over its path, by the exit's spot. The third and fourth spots hang
 * theirs higher than the first two. In the side lane the first and third stand 1.5 m apart on one
 * side and the second and fourth 1.8 m apart on the other, so their labels would otherwise share a
 * line, and overlap once the screen's edge holds the farther one in (`./labels`).
 */
export const EXIT_LABEL_LIFT = [1.3, 1.3, 2.1, 2.1];

// The side lane, along x on the plane z = 0. Walking from the subject towards the exits on one side
// reaches the hiding place first; walking the other way is walking away. Figures other than the
// subject and the items stand just behind the lane, so Elli passes in front of them.
export const SIDE = {
  start: { x: -5.0, z: SIDE_PLANE_Z },
  subject: { x: -1.0, z: SIDE_PLANE_Z },
  // Close enough behind the lane for E: within `REACH.near` of it.
  others: [
    { x: 3.4, z: -1.5 },
    { x: -4.2, z: -1.5 },
    { x: 4.9, z: -1.5 },
    { x: -5.7, z: -1.5 },
    { x: 1.9, z: -1.5 },
  ],
  items: [
    { x: 1.5, z: -0.9 },
    { x: -1.5, z: -0.9 },
    { x: 3, z: -0.9 },
    { x: -3, z: -0.9 },
    { x: 4.5, z: -0.9 },
  ],
  hiding: { x: 1.6, z: SIDE_PLANE_Z },
  exits: [
    { x: 5.4, z: SIDE_PLANE_Z },
    { x: -7.4, z: SIDE_PLANE_Z },
    { x: 6.9, z: SIDE_PLANE_Z },
    { x: -9.2, z: SIDE_PLANE_Z },
  ],
};

/**
 * Which of the view's exit spots each exit takes. In the isometric view, Elli can walk round one exit
 * to reach another, so they take the spots in order. In the side lane, walking to the farther of two
 * exits on one side of the subject crosses the nearer, which would take it. So an exit takes the side
 * its order gives it, the first and third spots on one side and the second and fourth on the other,
 * unless an exit already there can be open with it while the other side has none; then it takes the
 * other side. Two exits can be open together when either is always open, when they share an option,
 * or when their options belong to different interactions, which the player can both answer.
 */
export function exitSpotIndices(spec: Pick<SceneSpec, "exits" | "interactions">, view: View): number[] {
  if (view === "iso") return spec.exits.map((_, i) => i % ISO.exits.length);
  const interactionOf = new Map<string, string>();
  for (const i of spec.interactions) for (const o of i.options) interactionOf.set(o.id, i.id);
  const together = (a: SceneSpec["exits"][number], b: SceneSpec["exits"][number]) =>
    a.opened_by.length === 0 ||
    b.opened_by.length === 0 ||
    a.opened_by.some((o) => b.opened_by.includes(o) || b.opened_by.some((p) => interactionOf.get(p) !== interactionOf.get(o)));
  const sides: (0 | 1)[] = [];
  const used = [0, 0];
  return spec.exits.map((exit, i) => {
    if (i >= SIDE.exits.length) return i % SIDE.exits.length;
    const clash = (side: 0 | 1) => sides.some((s, j) => s === side && together(exit, spec.exits[j]!));
    const own = (i % 2) as 0 | 1;
    const other = (1 - own) as 0 | 1;
    const side = clash(own) && !clash(other) && used[other]! < 2 ? other : used[own]! < 2 ? own : other;
    sides.push(side);
    return side + 2 * used[side]!++;
  });
}

/** A spot moved by an episode's layout: mirrored across x = 0, then offset, across the lane only in the isometric view. */
export function place(spot: Spot, layout: Layout, view: View): Spot {
  const x = (layout.mirror ? -spot.x : spot.x) + layout.dx;
  return { x, z: spot.z + (view === "iso" ? layout.dz : 0) };
}

/** The spot of the side view's k-th item past its five beside the subject: on along the lane, a side at a time, 1.5 m apart. */
function sideItemBeyond(k: number): Spot {
  const step = Math.floor(k / 2) + 1;
  return k % 2 === 0 ? { x: -3 - 1.5 * step, z: SIDE.items[0]!.z } : { x: 4.5 + 1.5 * step, z: SIDE.items[0]!.z };
}

/** An offset from the subject, mirrored with it. */
function beside(subject: Spot, offset: Spot, layout: Layout): Spot {
  return { x: subject.x + (layout.mirror ? -offset.x : offset.x), z: subject.z + offset.z };
}

function build(spec: SceneSpec, view: View, layout: Layout): Stage {
  const base = view === "side" ? SIDE : ISO;
  const at = (s: Spot) => place(s, layout, view);
  const start = at(base.start);
  const subjectSpot = at(base.subject);
  const others = base.others.map(at);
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
  // An item stands at the subject's spot when the interaction is about it, otherwise beside the subject.
  let nextItem = 0;
  spec.items.forEach((item) => {
    const key = `item:${item.id}`;
    const n = nextItem;
    const spot = key === subjectKeyed ? subjectSpot : beside(subjectSpot, base.items[nextItem++ % base.items.length]!, layout);
    // Past the last spot beside the subject, items start a second ring, farther out. In the side view
    // they go on along the lane instead, alternating sides, since only distance along it keeps labels apart.
    const ring = Math.floor(n / base.items.length);
    const far =
      ring === 0 || key === subjectKeyed
        ? spot
        : view === "side"
          ? beside(subjectSpot, sideItemBeyond(n - base.items.length), layout)
          : { x: spot.x + (spot.x - subjectSpot.x) * ring, z: spot.z + (spot.z - subjectSpot.z) * ring };
    figures.push({ key, label: item.gloss_en, kind: "item", item: { gloss_en: item.gloss_en, function: item.function }, ...far });
  });
  const spots: Record<string, Spot> = {};
  for (const f of figures) spots[f.key] = { x: f.x, z: f.z };
  const exitSpot = exitSpotIndices(spec, view);
  const plans = spec.interactions.map(planInteraction);
  // A hide scene's hiding place stands at its spot, also when the player is the seeker and can't hide.
  const needsHiding = spec.template === "hide" || plans.some((p) => p.kind === "verbs" && p.byVerb.hide);
  return {
    start,
    figures,
    spots,
    hiding: needsHiding ? at(base.hiding) : null,
    exits: spec.exits.map((e, i) => ({ id: e.id, ...at(base.exits[exitSpot[i]!]!), lift: EXIT_LABEL_LIFT[exitSpot[i]! % EXIT_LABEL_LIFT.length]! })),
  };
}

/** Where a scene's figures, hiding place and exits stand in `view`, in its episode's layout. */
export function stageFor(spec: SceneSpec, view: View, layout: Layout = NO_LAYOUT): Stage {
  return build(spec, view, layout);
}

/** Distances in metres on the ground. */
export const REACH = {
  /** Close enough to press E at a figure, which opens the dialogue bar. */
  near: 1.9,
  /** Close enough that walking away afterwards counts as leaving. */
  engage: 2.6,
  /** Far enough from the figure that the dialogue bar closes: walking away, short of leaving. */
  bar: 2.6,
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
  /** Whether the dialogue bar is open. */
  bar: boolean;
}

export type PlayEvent = { type: "pick"; option: string } | { type: "exit"; id: string };

export interface Step {
  engaged: boolean;
  /** Whether the dialogue bar is open after this frame. */
  bar: boolean;
  event: PlayEvent | null;
  /** Whether E shows by the figure: Elli stands near it, it has something to choose, and the bar is closed. */
  e: boolean;
}

/** The interaction to play now and its plan, or null once every interaction is answered. */
export function currentPlan(spec: SceneSpec, chosen: readonly string[]): { plan: InteractionPlan; subject: string | null } | null {
  const interaction = nextInteraction(spec, chosen);
  if (!interaction) return null;
  return { plan: planInteraction(interaction), subject: interaction.with ? subjectKey(interaction.with) : null };
}

/**
 * The figure that stands for the current interaction's subject: its own, or the first figure when
 * it has none on the stage, such as an interaction with no subject. Null when the stage has no figure.
 */
export function subjectFigure(stage: Stage, subject: string | null): string | null {
  if (subject && stage.spots[subject]) return subject;
  return stage.figures[0]?.key ?? null;
}

/**
 * One frame of play: what Elli's position and a press of E trigger. E near the subject opens the
 * dialogue bar, and walking away from it closes the bar again. The options picked in the bar are
 * picked there (`./dialogue`); walking away and hiding are picked here, where Elli does them. Exits
 * are open only once the service or the fixture says so (`open`).
 */
export function step(spec: SceneSpec, stage: Stage, state: PlayState, open: readonly string[], player: Spot, pressedE: boolean): Step {
  let engaged = state.engaged;
  let bar = false;
  let e = false;
  let event: PlayEvent | null = null;
  const current = currentPlan(spec, state.chosen);
  if (current) {
    const figure = subjectFigure(stage, current.subject);
    const subjectSpot = (figure && stage.spots[figure]) || stage.start;
    const d = dist(player, subjectSpot);
    if (d < REACH.engage) engaged = true;
    const near = d < REACH.near;
    bar = (state.bar && d <= REACH.bar) || (near && pressedE);
    e = near && !bar;
    const { plan } = current;
    if (plan.kind === "verbs") {
      const { leave, hide } = plan.byVerb;
      if (hide && stage.hiding && dist(player, stage.hiding) < REACH.hide) event = { type: "pick", option: hide.id };
      else if (leave && engaged && d > REACH.leave) event = { type: "pick", option: leave.id };
    }
  }
  if (!event) {
    const exits = openExits(spec, state.chosen).filter((x) => open.includes(x.id));
    for (const x of exits) {
      const spot = stage.exits.find((s) => s.id === x.id);
      if (spot && dist(player, spot) < REACH.exit) {
        event = { type: "exit", id: x.id };
        break;
      }
    }
  }
  return { engaged, bar, event, e };
}

/** "the fox", but not "the the marksman": the service's names often carry their article. */
export const the = (name: string) => (/^(the|a|an)\s/i.test(name) ? name : `the ${name}`);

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
