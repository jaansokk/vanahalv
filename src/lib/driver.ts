// Where scenes come from: the live service of the selection prototype, or, only with ?fixtures,
// invented fixtures for development. Both speak the same small view, so the game doesn't care
// which it plays. The game never falls back to the fixtures when the service doesn't answer.
// The service owns retrieval, composition and the signals: the client only reports the options
// the player picks and the exits they take.

import { endingOf, recordVisit, type Ending, type Jumps, type Visit } from "./ending";
import { FIXTURE_CAP, FIXTURE_CARRIES, FIXTURE_GOALS, FIXTURE_LINKS, FIXTURE_READINGS, FIXTURE_SCENES, FIXTURE_START } from "./fixtures";
import { readGoal, readMeter, type Goal, type Meter, type Trend } from "./meter";
import { openExits, type SceneSpec } from "./sceneSpec";
import type { TimeOfDay } from "./timeOfDay";
import { movedOn, troubleOfStatus, waitOf, type Standing, type TroubleKind } from "./trouble";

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
  /** The goal meter's reading at the final scene, or null if it has none. */
  meter: Meter | null;
  /** The question about the final tale, until the player answers or skips it. */
  arrival: string | null;
  jumps: Jumps | null;
  /** Each tale visited, in order, the final one last. */
  walk: Visit[];
  /**
   * Set when the service refused the call and this view came from asking it where the quest stands
   * instead. An answer about the final tale sent then wasn't kept: an earlier one had closed the
   * question.
   */
  recovered?: boolean;
}

export type GameView =
  | { phase: "dream"; reply: string; cards: GoalCard[] }
  | {
      phase: "scene";
      index: number;
      spec: SceneSpec;
      picks: string[];
      openExits: string[];
      /** The quest's goal, or null in a scene played without one. */
      goal: Goal | null;
      /** The goal meter's reading, from the second scene on, or null. */
      meter: Meter | null;
      /** The session's seed, which with the scene's index picks the backdrop its stage shows (./stages). */
      seed: number;
    }
  | OverView;

export interface Driver {
  /** "live" plays the service, "fixtures" the invented scenes. */
  source: "live" | "fixtures";
  /**
   * Starts a new quest in the dream, also after one has ended. `time` is the time of day the walk
   * starts in, which the service logs, so that with the session's seed the walk can be replayed.
   */
  start(time?: TimeOfDay): Promise<GameView>;
  goal(card: string): Promise<GameView>;
  pick(index: number, option: string): Promise<GameView>;
  exit(index: number, exit: string): Promise<GameView>;
  /** Answers the question about the final tale. With no answer and no rating, it skips it. */
  arrive(index: number, answer: string | null, rating: ArrivalRating | null): Promise<GameView>;
  /**
   * Ends the walk under way at the service, which logs that the player left it, before the game
   * starts a new quest. Its answer isn't played: it settles once the service has the walk ended.
   */
  leave(): Promise<void>;
}

// The service's own view of a session, as service/app.py returns it, reduced to what's read here.
export interface ServiceView {
  session: string;
  /** The session's seed. Never read from the page's address, which sends a `seed` to the text prototype. */
  seed?: number;
  over: string | null;
  phase: "dream" | "scene";
  dream?: { reply: string; cards: GoalCard[] };
  index?: number;
  spec?: SceneSpec;
  picks?: string[];
  open_exits?: string[];
  /** The jumps used and the quest's cap. */
  walk?: { jumps: number; cap: number };
  /** The quest's goal, once the player has chosen one. */
  goal?: Goal | null;
  /** The goal meter, from the second scene on. */
  meter?: Meter | null;
  arrival?: { question: string } | null;
}

/** The client's view of the service's, with `walk`, the tales the client has seen in this quest. */
export function fromService(v: ServiceView, walk: readonly Visit[] = []): GameView {
  // Read with care, so that a meter or a goal in another shape never stops the game.
  const meter = v.phase === "scene" ? readMeter(v.meter) : null;
  if (v.over) {
    const jumps = v.walk ? { used: v.walk.jumps, cap: v.walk.cap } : null;
    return {
      phase: "over",
      message: v.over,
      ending: endingOf(meter?.distance, jumps),
      index: v.phase === "scene" ? (v.index ?? null) : null,
      final: v.phase === "scene" ? (v.spec ?? null) : null,
      meter,
      arrival: v.arrival?.question ?? null,
      jumps,
      walk: [...walk],
    };
  }
  if (v.phase === "dream") return { phase: "dream", reply: v.dream?.reply ?? "", cards: v.dream?.cards ?? [] };
  const seed = typeof v.seed === "number" && Number.isFinite(v.seed) ? v.seed : 0;
  return { phase: "scene", index: v.index ?? 0, spec: v.spec!, picks: v.picks ?? [], openExits: v.open_exits ?? [], goal: readGoal(v.goal), meter, seed };
}

/** Where a view of the quest stands, to tell whether a refused call left the walk where it was. */
function standing(v: GameView): Standing {
  return { phase: v.phase, index: v.phase === "dream" ? null : v.index, asking: v.phase === "over" && v.arrival !== null };
}

/**
 * How long starting a session, asking the service where one stands, or a pick may take before the
 * tales count as unreachable. None of them waits for the model.
 */
export const QUICK_CALL_TIMEOUT_MS = 10_000;

/**
 * How long a goal or an exit may take before the tales count as unreachable. A goal can wait for the
 * service to compose the first scene with its model. An exit can wait for two calls to the model in
 * a row: one to compose the next scene, and, when that scene reaches the goal, one for the dream's
 * question about it. The service gives each call two minutes by default, as a limit on each wait
 * for the model's answer, and doesn't try again. This sits above two calls with a minute to spare,
 * so it never cuts off an answer that is still coming. A slow answer keeps the move between scenes
 * going until then. If the service is given longer for its model, this has to grow with it.
 */
export const MOVE_CALL_TIMEOUT_MS = 300_000;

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

/**
 * A call that came back without an answer to play, and why. The message keeps the request, its
 * status and the service's words, for the console only: the player sees a plain message instead
 * (`troubleText` in `./trouble`).
 */
export class Trouble extends Error {
  constructor(
    readonly kind: TroubleKind,
    detail: string,
    /** How many seconds the service asked to wait, when it is resting and said so. */
    readonly wait: number | null = null,
  ) {
    super(detail);
    this.name = "Trouble";
  }
}

const waitIn = (res: Response) => waitOf(res.headers.get("retry-after"));

/** The service behind the dev server's `/api` proxy. */
export function liveDriver(base = "/api", quickTimeoutMs = QUICK_CALL_TIMEOUT_MS, moveTimeoutMs = MOVE_CALL_TIMEOUT_MS): Driver {
  let session = "";
  // The tales of this quest so far, for the recap when it ends. The service lists only their ids.
  let walk: Visit[] = [];
  // The start in flight. Calls to start() while it runs share it, so React's StrictMode, which runs
  // the starting effect twice in development, opens one session rather than two racing for `session`.
  let starting: Promise<GameView> | null = null;
  // Counts the starts, so an answer to a call made before the latest one can be told apart.
  let generation = 0;
  const take = (v: ServiceView): GameView => {
    if (v.session !== session) walk = [];
    session = v.session;
    if (v.phase === "scene" && v.spec && v.index !== undefined) walk = recordVisit(walk, v.index, v.spec);
    return fromService(v, walk);
  };
  // One request, made in the quest of generation `made`. No answer at all means the tales can't be
  // reached, unless a new quest has begun since, which drops the request instead.
  const send = async (path: string, init: RequestInit, made: number): Promise<Response> => {
    let res: Response;
    try {
      res = await fetch(`${base}${path}`, init);
    } catch (e) {
      if (made !== generation) throw new Superseded(path);
      throw new Trouble("unreachable", `${path}: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (made !== generation) throw new Superseded(path);
    return res;
  };
  // An answer whose body can't be read, cut off or timed out, or not the service's at all, counts
  // as no answer. Either way, an answer from a quest the player has left is dropped.
  const read = async (path: string, res: Response, made: number): Promise<ServiceView> => {
    let v: ServiceView;
    try {
      v = (await res.json()) as ServiceView;
    } catch (e) {
      if (made !== generation) throw new Superseded(path);
      throw new Trouble("unreachable", `${path}: ${res.status}, unreadable: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (made !== generation) throw new Superseded(path);
    return v;
  };
  // `from` is where the quest stood when the call was made. Starting a session has nowhere to come from.
  const call = async (path: string, body: unknown, from?: Standing, signal?: AbortSignal): Promise<GameView> => {
    const made = generation;
    const init = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal };
    const res = await send(path, init, made);
    if (res.ok) return take(await read(path, res, made));
    const detail = `${path}: ${res.status} ${await res.text().catch(() => "")}`;
    if (made !== generation) throw new Superseded(path);
    // The time ran out while the refusal was read, so the call got no answer in time.
    if (signal?.aborted) throw new Trouble("unreachable", detail);
    const known = troubleOfStatus(res.status);
    if (known || from === undefined) throw new Trouble(known ?? "failed", detail, waitIn(res));
    // The service refused the call. Its own view of the session says whether the walk has ended,
    // as when it runs out of tales at an exit, has moved on, or is still where it was.
    const now = await send(`/sessions/${session}`, { signal: AbortSignal.timeout(quickTimeoutMs) }, made);
    if (!now.ok) throw new Trouble(troubleOfStatus(now.status) ?? "unreachable", detail, waitIn(now));
    const view = take(await read(path, now, made));
    if (!movedOn(standing(view), from)) throw new Trouble("failed", detail);
    return view.phase === "over" ? { ...view, recovered: true } : view;
  };
  // A new start supersedes every call still on its way, from the quest before. Starting a session
  // doesn't call the model, so a stalled start means the service is stuck. The game names itself as
  // the 3D client, so the service keeps its quests apart from the text prototype's, and says which
  // time of day the walk starts in, for the service's log. Nothing else about the player's clock or
  // place is sent.
  const begin = (time?: TimeOfDay) => {
    generation += 1;
    const body = time ? { quest: true, client: "3d", time_of_day: time } : { quest: true, client: "3d" };
    return call("/sessions", body, undefined, AbortSignal.timeout(quickTimeoutMs)).finally(() => {
      starting = null;
    });
  };
  return {
    source: "live",
    start: (time) => (starting ??= begin(time)),
    // A goal, a pick or an exit that gets no answer in time counts as unreachable, so the player
    // can try again. If it did take hold, the service refuses it then, and the walk goes on from
    // the service's view. The answer about the final tale has none: "Dream again" works while it
    // is on its way.
    goal: (card) => call(`/sessions/${session}/goal`, { card }, { phase: "dream" }, AbortSignal.timeout(moveTimeoutMs)),
    pick: (index, option) => call(`/sessions/${session}/picks`, { scene: index, option }, { phase: "scene", index }, AbortSignal.timeout(quickTimeoutMs)),
    exit: (index, exit) => call(`/sessions/${session}/exits`, { scene: index, exit }, { phase: "scene", index }, AbortSignal.timeout(moveTimeoutMs)),
    arrive: (index, answer, rating) => call(`/sessions/${session}/arrival`, { scene: index, answer, rating }, { phase: "over", index, asking: true }),
    // The service's way to give up. It never waits for the model. Its answer is the left quest's
    // view, so it never replaces the game's: the session, the walk and the quest's generation stay
    // as they are, and a new start can go ahead at once.
    leave: async () => {
      const path = `/sessions/${session}/end`;
      let res: Response;
      try {
        res = await fetch(`${base}${path}`, { method: "POST", signal: AbortSignal.timeout(quickTimeoutMs) });
      } catch (e) {
        throw new Trouble("unreachable", `${path}: ${e instanceof Error ? e.message : String(e)}`);
      }
      if (!res.ok) throw new Trouble(troubleOfStatus(res.status) ?? "failed", `${path}: ${res.status} ${await res.text().catch(() => "")}`);
    },
  };
}

// Invented goal cards for the fixtures, with invented facets. No corpus text.
const FIXTURE_CARDS: (GoalCard & { facets: Goal["facets"] })[] = [
  { card: "kindness", label: "A helper repaid for a kindness", facets: [{ facet: "action", value: "kindness" }, { facet: "role", value: "helper" }] },
  { card: "wit", label: "Someone small who outwits a stronger foe", facets: [{ facet: "action", value: "deception" }, { facet: "role", value: "hero" }] },
  { card: "below", label: "A road that leads under the earth", facets: [{ facet: "setting", value: "underworld" }] },
];

/** How a reading compares with the one before, as the service compares them. */
function trendOf(before: number | null, now: number | null): Trend {
  if (before === null) return now === null ? "same" : "closer";
  if (now === null) return "further";
  if (Math.abs(now - before) <= 1e-6) return "same";
  return now < before ? "closer" : "further";
}

/** The invented walk's seed, so that it shows the same backdrops each time it is played. */
export const FIXTURE_SEED = 1;

export function fixtureDriver(): Driver {
  let card = "";
  let id = FIXTURE_START;
  let index = 0;
  let picks: string[] = [];
  let walk: Visit[] = [];
  // The invented goal and the meter's reading at the current scene, which the first scene doesn't
  // show, as the service doesn't send it.
  let goal: Goal | null = null;
  let distance: number | null = null;
  let meter: Meter | null = null;
  // Set when the invented walk ends, as the service ends a quest, with the question still to answer.
  let over: OverView | null = null;
  const scene = (): GameView => {
    const spec = FIXTURE_SCENES[id]!;
    return { phase: "scene", index, spec, picks: [...picks], openExits: openExits(spec, picks).map((e) => e.id), goal, meter, seed: FIXTURE_SEED };
  };
  const dream = (): GameView => ({
    phase: "dream",
    reply: "The fire has burnt low. Before you sleep, tell me what you hope to find.",
    cards: FIXTURE_CARDS.map(({ card, label }) => ({ card, label })),
  });
  // The invented reading at the current scene: zero at the goal's scene, and the goal facets it carries.
  const measure = (atGoal: boolean) => {
    const before = distance;
    const reading = FIXTURE_READINGS[id]!;
    distance = atGoal ? 0 : reading.distance;
    const wanted = (f: { facet: string; value: string }) => goal?.facets.some((g) => g.facet === f.facet && g.value === f.value) ?? false;
    meter = {
      distance,
      chance: atGoal ? null : reading.chance,
      trend: trendOf(before, distance),
      matches: (FIXTURE_CARRIES[id] ?? []).filter(wanted).map((facet) => ({ facet })),
    };
  };
  // The service's rules, with its messages: the goal is checked first, then the cap.
  const arriveAt = (to: string): GameView => {
    id = to;
    index += 1;
    picks = [];
    walk = recordVisit(walk, index, FIXTURE_SCENES[id]!);
    const atGoal = FIXTURE_GOALS[card] === id;
    measure(atGoal);
    if (!atGoal && index < FIXTURE_CAP) return scene();
    const label = FIXTURE_CARDS.find((c) => c.card === card)?.label ?? card;
    over = {
      phase: "over",
      message: atGoal ? "You reached a tale that fits your goal." : "You’ve used all your jumps.",
      ending: atGoal ? "goal" : "out_of_jumps",
      index,
      final: FIXTURE_SCENES[id]!,
      meter,
      arrival: atGoal ? `You came looking for “${label}”. Was this the story you were looking for?` : "Was this the story you were looking for?",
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
      const found = FIXTURE_CARDS.find((c) => c.card === chosen);
      goal = found ? { label: found.label, facets: found.facets, card: found.card } : null;
      id = FIXTURE_START;
      index = 0;
      picks = [];
      walk = recordVisit([], 0, FIXTURE_SCENES[id]!);
      // The first scene's reading compares with the next, but isn't shown.
      distance = FIXTURE_READINGS[id]!.distance;
      meter = null;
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
    // The next start and goal begin the invented walk afresh, so leaving one keeps nothing.
    leave: async () => {
      over = null;
    },
  };
}
