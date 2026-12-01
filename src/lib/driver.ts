// Where scenes come from: the live service of the selection prototype, or invented fixtures when
// it doesn't answer. Both speak the same small view, so the game doesn't care which it plays.
// The service owns retrieval, composition and the signals: the client only reports the options
// the player picks and the exits they take.

import { FIXTURE_LINKS, FIXTURE_SCENES, FIXTURE_START } from "./fixtures";
import { openExits, type SceneSpec } from "./sceneSpec";

export interface GoalCard {
  card: string;
  label: string;
}

export type GameView =
  | { phase: "dream"; reply: string; cards: GoalCard[] }
  | { phase: "scene"; index: number; spec: SceneSpec; picks: string[]; openExits: string[] }
  | { phase: "over"; reason: string };

export interface Driver {
  /** "live" plays the service, "fixtures" the invented scenes. */
  source: "live" | "fixtures";
  start(): Promise<GameView>;
  goal(card: string): Promise<GameView>;
  pick(index: number, option: string): Promise<GameView>;
  exit(index: number, exit: string): Promise<GameView>;
}

// The service's own view of a session, as service/app.py returns it, reduced to what's read here.
interface ServiceView {
  session: string;
  over: string | null;
  phase: "dream" | "scene";
  dream?: { reply: string; cards: GoalCard[] };
  index?: number;
  spec?: SceneSpec;
  picks?: string[];
  open_exits?: string[];
}

export function fromService(v: ServiceView): GameView {
  if (v.over) return { phase: "over", reason: v.over };
  if (v.phase === "dream") return { phase: "dream", reply: v.dream?.reply ?? "", cards: v.dream?.cards ?? [] };
  return { phase: "scene", index: v.index ?? 0, spec: v.spec!, picks: v.picks ?? [], openExits: v.open_exits ?? [] };
}

/** The service behind the dev server's `/api` proxy. */
export function liveDriver(base = "/api"): Driver {
  let session = "";
  const call = async (path: string, body: unknown): Promise<GameView> => {
    const res = await fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    const v = (await res.json()) as ServiceView;
    session = v.session;
    return fromService(v);
  };
  return {
    source: "live",
    start: () => call("/sessions", { quest: true }),
    goal: (card) => call(`/sessions/${session}/goal`, { card }),
    pick: (index, option) => call(`/sessions/${session}/picks`, { scene: index, option }),
    exit: (index, exit) => call(`/sessions/${session}/exits`, { scene: index, exit }),
  };
}

/** Whether the service answers, so the game can fall back to fixtures when it doesn't. */
export async function serviceUp(base = "/api"): Promise<boolean> {
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

// Invented goal cards for the fixtures. No corpus text.
const FIXTURE_CARDS: GoalCard[] = [
  { card: "kindness", label: "A helper repaid for a kindness" },
  { card: "wit", label: "Someone small who outwits a stronger foe" },
  { card: "below", label: "A road that leads under the earth" },
];

export function fixtureDriver(): Driver {
  let id = FIXTURE_START;
  let index = 0;
  let picks: string[] = [];
  const scene = (): GameView => {
    const spec = FIXTURE_SCENES[id]!;
    return { phase: "scene", index, spec, picks: [...picks], openExits: openExits(spec, picks).map((e) => e.id) };
  };
  const dream = (): GameView => ({ phase: "dream", reply: "The fire has burnt low. Before you sleep, tell me what you hope to find.", cards: FIXTURE_CARDS });
  return {
    source: "fixtures",
    start: async () => dream(),
    goal: async () => {
      id = FIXTURE_START;
      index = 0;
      picks = [];
      return scene();
    },
    pick: async (_i, option) => {
      picks = [...picks, option];
      return scene();
    },
    exit: async (_i, exit) => {
      const to = FIXTURE_LINKS[exit] ?? null;
      if (!to) return dream();
      id = to;
      index += 1;
      picks = [];
      return scene();
    },
  };
}
