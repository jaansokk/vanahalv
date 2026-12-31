// Every order of lifting, running off, waiting and coming back after a reload, by the level's rules: from
// wherever that takes her, there has to be a way on. A grown one who is told to go somewhere may be
// there by the time she does the next thing or not yet, and never gets past the rail while it is low.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01007.level";
import { comes, does, offered, resumed } from "../../playTesting";
import { checkpointsAt } from "../../place";
import { reach, type Stands } from "../../state";
import { FLOOR, ROOM } from "./room";
import { STANDS, through } from "./through";
import { FENCE, FIRE, HE_WAITS } from "./way";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const spot = (location: string, x: number, z: number): Place => ({ location, x, z });
const SPOTS: Readonly<Record<string, Place>> = {
  // Inside again after a reload, with the door still shut.
  inside: { ...spot(ROOM, ...STANDS.byTheDoor), y: FLOOR },
  porch: spot("poor-yard", -2.125, -3),
  him: spot("poor-yard", HE_WAITS.x + 0.2, HE_WAITS.z + 1),
  before: spot("poor-yard", ...STANDS.beforeTheRail),
  house: spot("poor-yard", ...STANDS.houseSide),
  lane: spot("poor-yard", ...STANDS.laneSide),
  past: spot("poor-yard", FENCE - 1.2, 1),
  far: spot("lane", -20, 0),
  fire: spot("field", FIRE.x - 0.6, FIRE.z + 2.6),
  yard: spot("rich-yard", -34.8, -4),
  door: { ...spot("rich-yard", ...STANDS.atTheDoor), y: 0.47 },
};
const BROTHERS = ["poor", "rich"] as const;

interface Node {
  state: LevelState;
  at: string;
  /** Where the brothers have got to. */
  stands: Stands;
}
const told = (state: LevelState, who: string, her: Place): Place | undefined => {
  const c = state.world.companions?.[who];
  return c?.doing === "following" ? her : c?.doing === "waiting" ? c.place : undefined;
};
/** Where they are once they have had the time, unless the rail bars the way. */
function arrived(state: LevelState, her: Place, before: Stands): Stands {
  const low = state.world.objects.rail!.state !== "high";
  return Object.fromEntries(
    BROTHERS.flatMap((who) => {
      const [to, from] = [told(state, who, her), before[who]];
      if (!to) return [];
      const barred = low && from !== undefined && to.x < FENCE !== from.x < FENCE;
      return [[who, barred ? from : to]];
    }),
  );
}
const others = (state: LevelState, her: Place): Stands => Object.fromEntries(Object.keys(state.world.companions ?? {}).filter((id) => !BROTHERS.includes(id as "poor")).flatMap((id) => { const p = told(state, id, her); return p ? [[id, p]] : []; }));

const worldKey = ({ solved, facts, objects, companions, arrived: happened }: LevelState["world"]) =>
  JSON.stringify([[...solved].sort(), facts, objects.rail!.state === "high", objects["poor-door"]!.state, BROTHERS.map((who) => [companions?.[who]?.doing, companions?.[who]?.place?.x]), [...(happened ?? [])].sort()]);
const keyOf = (n: Node) => `${worldKey(n.state.world)}|${n.at}|${BROTHERS.map((who) => n.stands[who]?.x.toFixed(1)).join()}`;

/** What is saved there is saved as she comes to it, before anything happens. */
const saves = (state: LevelState, to: Place): LevelState => checkpointsAt(level, to).reduce((s, id) => reach(level, s, id).state, state);

/** Where she comes back to: they are put where they were told to be. */
function back(from: LevelState, spots: readonly string[]): Node {
  const state = resumed(level, from);
  const checkpoint = level.checkpoints.find((c) => c.id === state.checkpoint)!;
  const place = { location: checkpoint.location, ...checkpoint.at };
  const near = spots.reduce((a, b) => (Math.hypot(SPOTS[b]!.x - place.x, SPOTS[b]!.z - place.z) < Math.hypot(SPOTS[a]!.x - place.x, SPOTS[a]!.z - place.z) ? b : a));
  return { at: near, state, stands: Object.fromEntries(BROTHERS.flatMap((who) => { const p = told(state, who, place); return p ? [[who, p]] : []; })) };
}

/** Everything she can do next, and the time passing. */
function next(n: Node, spots: readonly string[]): Node[] {
  const her = SPOTS[n.at]!;
  const { state } = n;
  const all = (stands: Stands, to = her) => ({ ...others(state, to), ...stands });
  const out: Node[] = [];
  // They come to where they were told to, and what that brings about happens, also after a while.
  const there = arrived(state, her, n.stands);
  out.push({ ...n, stands: there });
  out.push({ ...n, state: comes(level, state, her, { stays: 9 }, all(n.stands)).state });
  for (const to of spots) if (to !== n.at) out.push({ at: to, stands: n.stands, state: comes(level, saves(state, SPOTS[to]!), SPOTS[to]!, "standing", all(n.stands, SPOTS[to]!)).state });
  const act = offered(level, state, her, undefined, all(n.stands));
  if (act) out.push({ ...n, state: does(level, state, act, her, undefined, all(n.stands)) });
  // Gone right after something is saved, and back: later she comes back to the same.
  return out.flatMap((m) => (m.state.saved === state.saved ? [m] : [m, back(m.state, spots)]));
}

/** Those of all that can come about from `starts` from which nothing leads to what is `done`, and what is done, one of each kind. */
function stuck(starts: readonly Node[], done: (s: LevelState) => boolean, spots: readonly string[]) {
  const nodes = new Map<string, Node>();
  const from = new Map<string, Set<string>>();
  const [open, ends] = [[...starts], new Map<string, Node>()];
  for (const n of starts) nodes.set(keyOf(n), n);
  while (open.length > 0) {
    const n = open.pop()!;
    const key = keyOf(n);
    if (done(n.state)) {
      ends.set(key, n);
      continue;
    }
    for (const m of next(n, spots)) {
      const to = keyOf(m);
      from.set(to, (from.get(to) ?? new Set()).add(key));
      if (nodes.has(to)) continue;
      nodes.set(to, m);
      open.push(m);
    }
    if (nodes.size > 60_000) throw new Error("too many ways");
  }
  const good = new Set(ends.keys());
  const back = [...good];
  while (back.length > 0) for (const k of from.get(back.pop()!) ?? []) if (!good.has(k)) good.add(k), back.push(k);
  return { ends: [...ends.values()], of: nodes.size, lost: [...nodes].filter(([k]) => !good.has(k)).map(([, n]) => `${n.at}: ${worldKey(n.state.world)} ${JSON.stringify(n.stands)}`) };
}

const begun = (name: string, place: string): Node => {
  const state = at(name);
  return { state, at: place, stands: arrived(state, SPOTS[place]!, {}) };
};

describe("whatever order she does it in", () => {
  it("he gets out to his brother's and to the fire, and home again with his shirt full", { timeout: 60_000 }, () => {
    const out = stuck([begun("the-door-is-open", "porch")], (s) => s.world.solved.includes("gift"), ["inside", "porch", "before", "house", "lane", "past", "far", "fire", "yard", "door"]);
    expect(out.lost.slice(0, 3)).toEqual([]);
    expect(out.ends.length).toBeGreaterThan(0);
    // From every way she can have got that far.
    const home = stuck(out.ends, (s) => s.world.solved.includes("rail-home"), ["before", "house", "lane", "past", "far", "fire", "door"]);
    expect(home.lost.slice(0, 3)).toEqual([]);
  });

  it("the other one gets out to the travellers, unless she chooses his stool", { timeout: 60_000 }, () => {
    const ways = stuck([begun("the-guests-come", "porch")], (s) => s.world.solved.includes("second-gift"), ["porch", "him", "before", "house", "lane", "past", "far", "fire", "door"]);
    expect(ways.lost.slice(0, 3)).toEqual([]);
    expect(ways.ends.length).toBeGreaterThan(0);
  });
});
