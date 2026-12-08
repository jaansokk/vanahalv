// Where scenes come from: the live service of the selection prototype, or, only with ?fixtures,
// invented fixtures for development. Both speak the same small view, so the game doesn't care
// which it plays. The game never falls back to the fixtures when the service doesn't answer.
// The service owns retrieval, composition and the signals: the client only reports the options
// the player picks and the exits they take.

import { endingOf, recordVisit, type Ending, type Jumps, type Visit } from "./ending";
import { FIXTURE_CAP, FIXTURE_GOALS, FIXTURE_LINKS, FIXTURE_SCENES, FIXTURE_START } from "./fixtures";
import { openExits, type SceneSpec } from "./sceneSpec";

export interface GoalCard {
  card: string;
  label: string;
}

/** How the player rates the final tale against what they were looking for. */
export type ArrivalRating = "yes" | "partly" | "no";

/** The end of a quest: the service's message, its question about the final tale, and the walk. */
export interface OverView {
  phase: "over";
  /** The service's message, such as that the player reached a tale that fits their goal. */
  message: string;
  ending: Ending;
  /** The final scene, which the arrival question is about, or null if the quest ended in the dream. */
  index: number | null;
  final: SceneSpec | null;
  /** The question about the final tale, until the player answers or skips it. */
  arrival: string | null;
  jumps: Jumps | null;
  /** Each tale visited, in order, the final one last. */
  walk: Visit[];
}

export type GameView =
  | { phase: "dream"; reply: string; cards: GoalCard[] }
  | { phase: "scene"; index: number; spec: SceneSpec; picks: string[]; openExits: string[] }
  | OverView;

export interface Driver {
  /** "live" plays the service, "fixtures" the invented scenes. */
  source: "live" | "fixtures";
  /** Starts a new quest in the dream, also after one has ended. */
  start(): Promise<GameView>;
  goal(card: string): Promise<GameView>;
  pick(index: number, option: string): Promise<GameView>;
  exit(index: number, exit: string): Promise<GameView>;
  /** Answers the question about the final tale. With no answer and no rating, it skips it. */
  arrive(index: number, answer: string | null, rating: ArrivalRating | null): Promise<GameView>;
}

// The service's own view of a session, as service/app.py returns it, reduced to what's read here.
export interface ServiceView {
  session: string;
  over: string | null;
  phase: "dream" | "scene";
  dream?: { reply: string; cards: GoalCard[] };
  index?: number;
  spec?: SceneSpec;
  picks?: string[];
  open_exits?: string[];
  /** The jumps used and the quest's cap. */
  walk?: { jumps: number; cap: number };
  /** The goal meter, from the second scene on. Only its distance is read here. */
  meter?: { distance: number | null } | null;
  arrival?: { question: string } | null;
}

/** The client's view of the service's, with `walk`, the tales the client has seen in this quest. */
export function fromService(v: ServiceView, walk: readonly Visit[] = []): GameView {
  if (v.over) {
    const jumps = v.walk ? { used: v.walk.jumps, cap: v.walk.cap } : null;
    return {
      phase: "over",
      message: v.over,
      ending: endingOf(v.meter?.distance, jumps),
      index: v.phase === "scene" ? (v.index ?? null) : null,
      final: v.phase === "scene" ? (v.spec ?? null) : null,
      arrival: v.arrival?.question ?? null,
      jumps,
      walk: [...walk],
    };
  }
  if (v.phase === "dream") return { phase: "dream", reply: v.dream?.reply ?? "", cards: v.dream?.cards ?? [] };
  return { phase: "scene", index: v.index ?? 0, spec: v.spec!, picks: v.picks ?? [], openExits: v.open_exits ?? [] };
}

/** How long starting a session may take before the dream says the tales can't be reached. */
export const START_TIMEOUT_MS = 10_000;

/**
 * The answer to a call made before the latest start, such as an arrival answer still on its way
 * when the player dreamt again. It belongs to a quest the player has left, so it is dropped.
 */
export class Superseded extends Error {
  constructor(path: string) {
    super(`${path}: answered after a new quest began`);
    this.name = "Superseded";
  }
}

/** The service behind the dev server's `/api` proxy. */
export function liveDriver(base = "/api", startTimeoutMs = START_TIMEOUT_MS): Driver {
  let session = "";
  // The tales of this quest so far, for the recap when it ends. The service lists only their ids.
  let walk: Visit[] = [];
  // The start in flight. Calls to start() while it runs share it, so React's StrictMode, which runs
  // the starting effect twice in development, opens one session rather than two racing for `session`.
  let starting: Promise<GameView> | null = null;
  // Counts the starts, so an answer to a call made before the latest one can be told apart.
  let generation = 0;
  const call = async (path: string, body: unknown, signal?: AbortSignal): Promise<GameView> => {
    const made = generation;
    const stale = () => made !== generation;
    let res: Response;
    try {
      res = await fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
    } catch (e) {
      throw stale() ? new Superseded(path) : e;
    }
    if (stale()) throw new Superseded(path);
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    const v = (await res.json()) as ServiceView;
    if (stale()) throw new Superseded(path);
    if (v.session !== session) walk = [];
    session = v.session;
    if (v.phase === "scene" && v.spec && v.index !== undefined) walk = recordVisit(walk, v.index, v.spec);
    return fromService(v, walk);
  };
  // A new start supersedes every call still on its way, from the quest before. Starting a session
  // doesn't call the model, so a stalled start means the service is stuck.
  const begin = () => {
    generation += 1;
    return call("/sessions", { quest: true }, AbortSignal.timeout(startTimeoutMs)).finally(() => {
      starting = null;
    });
  };
  return {
    source: "live",
    start: () => (starting ??= begin()),
    goal: (card) => call(`/sessions/${session}/goal`, { card }),
    pick: (index, option) => call(`/sessions/${session}/picks`, { scene: index, option }),
    exit: (index, exit) => call(`/sessions/${session}/exits`, { scene: index, exit }),
    arrive: (index, answer, rating) => call(`/sessions/${session}/arrival`, { scene: index, answer, rating }),
  };
}

// Invented goal cards for the fixtures. No corpus text.
const FIXTURE_CARDS: GoalCard[] = [
  { card: "kindness", label: "A helper repaid for a kindness" },
  { card: "wit", label: "Someone small who outwits a stronger foe" },
  { card: "below", label: "A road that leads under the earth" },
];

export function fixtureDriver(): Driver {
  let card = "";
  let id = FIXTURE_START;
  let index = 0;
  let picks: string[] = [];
  let walk: Visit[] = [];
  // Set when the invented walk ends, as the service ends a quest, with the question still to answer.
  let over: OverView | null = null;
  const scene = (): GameView => {
    const spec = FIXTURE_SCENES[id]!;
    return { phase: "scene", index, spec, picks: [...picks], openExits: openExits(spec, picks).map((e) => e.id) };
  };
  const dream = (): GameView => ({ phase: "dream", reply: "The fire has burnt low. Before you sleep, tell me what you hope to find.", cards: FIXTURE_CARDS });
  // The service's rules, with its messages: the goal is checked first, then the cap.
  const arriveAt = (to: string): GameView => {
    id = to;
    index += 1;
    picks = [];
    walk = recordVisit(walk, index, FIXTURE_SCENES[id]!);
    const goal = FIXTURE_GOALS[card] === id;
    if (!goal && index < FIXTURE_CAP) return scene();
    const label = FIXTURE_CARDS.find((c) => c.card === card)?.label ?? card;
    over = {
      phase: "over",
      message: goal ? "You reached a tale that fits your goal." : "You’ve used all your jumps.",
      ending: goal ? "goal" : "out_of_jumps",
      index,
      final: FIXTURE_SCENES[id]!,
      arrival: goal ? `You came looking for “${label}”. Was this the story you were looking for?` : "Was this the story you were looking for?",
      jumps: { used: index, cap: FIXTURE_CAP },
      walk: [...walk],
    };
    return over;
  };
  return {
    source: "fixtures",
    start: async () => {
      over = null;
      return dream();
    },
    goal: async (chosen) => {
      card = chosen;
      id = FIXTURE_START;
      index = 0;
      picks = [];
      walk = recordVisit([], 0, FIXTURE_SCENES[id]!);
      return scene();
    },
    pick: async (_i, option) => {
      picks = [...picks, option];
      return scene();
    },
    exit: async (_i, exit) => {
      const to = FIXTURE_LINKS[exit] ?? null;
      return to ? arriveAt(to) : dream();
    },
    arrive: async () => {
      if (!over) throw new Error("there is no arrival question to answer");
      over = { ...over, arrival: null };
      return over;
    },
  };
}
