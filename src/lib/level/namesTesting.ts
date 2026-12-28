// What a level's own functions ask for and answer with while it is played through, held against what the
// level has. A misspelt name in one of them breaks nothing that shows: a check is never true, or a thing
// never changes. The validator asks each function once, as the level begins, so it can't find those that
// depend on what has happened. This can, on the way that is played.

import type { Id, LevelContext, LevelModule, Outcome } from "./contract";
import type { Passed } from "./playTesting";
import { contextOf } from "./state";
import { readSweeps, stillSweeps } from "./sweeps";
import { unknownInOutcome } from "./validate";

/** The functions of a level that only ask about the world, and those that answer with an outcome. */
const ASKS = new Set(["active", "offered", "when", "keeps", "held"]);
const ANSWERS = new Set(["act", "read", "begin"]);

/**
 * The slips in the names `level` uses as `play` takes it from its start to an ending, one line for each:
 * a fact that isn't among its `facts`, solved work that nothing solves or asks for, an encounter left
 * unsolved, a thing, companion, sweep, arrival or state it doesn't have, and a thing that a moment leaves
 * in one state and its outcome in another, so that it jumps as play goes on.
 */
export function slipsIn(level: LevelModule, play: (level: LevelModule) => readonly Passed[]): string[] {
  const slips = new Set<string>();
  const asked = new Map<Id, string>();
  const solves = new Map<Id, string>();
  const checks: ((ctx: LevelContext) => unknown)[] = [];

  /** `of` as it is, noting each name asked of it that it doesn't have. */
  const known = <T extends object>(of: T, where: string, what: string): T =>
    new Proxy(of, {
      get(target, key) {
        if (typeof key === "string" && !(key in target)) slips.add(`${where} asks for ${what} "${key}", which the level doesn't have`);
        return Reflect.get(target, key) as unknown;
      },
    });
  /** A list of ids as it is, handing `ask` each that is looked for in it. */
  const list = (ids: readonly Id[], ask: (id: Id) => void) => Object.assign([...ids], { includes: (id: Id) => (ask(id), ids.includes(id)) });
  const among = (ids: readonly Id[] | undefined, where: string, what: string) => (id: Id) => {
    if (!ids?.includes(id)) slips.add(`${where} asks for ${what} "${id}", which the level doesn't have`);
  };

  const heard = (ctx: LevelContext, where: string): LevelContext => {
    const { world } = ctx;
    const asks = (id: Id) => void (asked.has(id) || asked.set(id, where));
    return {
      ...ctx,
      world: {
        ...world,
        facts: known(world.facts, where, "the fact"),
        objects: known(world.objects, where, "the object"),
        solved: list(world.solved, asks),
        ...(world.companions ? { companions: known(world.companions, where, "the companion") } : {}),
        ...(world.arrived ? { arrived: list(world.arrived, among(level.arrivals?.map((a) => a.id), where, "the arrival")) } : {}),
        ...(world.read ? { read: list(world.read, among(level.books?.map((b) => b.object), where, "the book")) } : {}),
      },
      variation: known(ctx.variation, where, "the variation"),
      solved: (id) => (asks(id), ctx.solved(id)),
      sweep: (id) => (among(level.sweeps?.map((s) => s.id), where, "the sweep")(id), ctx.sweep(id)),
      companion: (id) => (among(level.companions?.map((c) => c.id), where, "the companion")(id), ctx.companion(id)),
    };
  };

  const answered = (outcome: Outcome, ctx: LevelContext, where: string) => {
    const missing = unknownInOutcome(level, outcome);
    if (missing) slips.add(`${where} names ${missing}, which the level doesn't have`);
    for (const fact of Object.keys(outcome.facts ?? {})) if (!(fact in (level.facts ?? {}))) slips.add(`${where} sets the fact "${fact}", which isn't among the level's facts`);
    if (outcome.solve !== undefined) solves.set(outcome.solve, where);
    // A failure puts everything back.
    if (outcome.stage === undefined || outcome.fail !== undefined) return;
    const shown = Object.assign({}, ...(level.moments?.find((m) => m.id === outcome.stage)?.beats ?? []).map((b) => b.objects)) as Record<Id, { state: string }>;
    for (const [id, { state }] of Object.entries(shown)) {
      const left = outcome.objects?.[id]?.state ?? ctx.world.objects[id]?.state;
      if (left !== undefined && left !== state) slips.add(`${where} leaves "${id}" as "${left}", after the moment "${outcome.stage}" has shown it as "${state}"`);
    }
  };

  /** `value` with each function in it that asks or answers listened to. */
  const listen = (value: unknown, where: string, key = ""): unknown => {
    if (typeof value === "function") {
      const f = value as (ctx: LevelContext) => unknown;
      if (ASKS.has(key)) {
        const check = (ctx: LevelContext) => f(heard(ctx, where));
        checks.push(check);
        return check;
      }
      if (!ANSWERS.has(key)) return value;
      return (ctx: LevelContext) => {
        const outcome = f(heard(ctx, where)) as Outcome;
        answered(outcome, ctx, where);
        return outcome;
      };
    }
    if (Array.isArray(value)) return value.map((v: unknown, i) => listen(v, `${where} "${String((v as { id?: Id } | null)?.id ?? i)}"`));
    if (typeof value !== "object" || value === null) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, listen(v, where ? `${where}.${k}` : k, k)]));
  };

  const passed = play(listen(level, "") as LevelModule);
  // Play asks a check only where Elli is near it, and a light's not at all without a picture. So all are asked at every step.
  for (const { state } of passed) {
    const ctx = contextOf(state, null, readSweeps(level, stillSweeps(level, state), null));
    for (const check of checks) {
      try {
        check(ctx);
      } catch {
        // One that is only asked where something is so may not stand to be asked where it isn't.
      }
    }
  }
  const encounters = new Set(level.encounters?.map((e) => e.id));
  for (const [id, where] of asked) if (!solves.has(id) && !encounters.has(id)) slips.add(`${where} asks whether "${id}" is solved, which nothing solves`);
  for (const [id, where] of solves) if (!encounters.has(id) && !asked.has(id)) slips.add(`${where} solves "${id}", which is no encounter and nothing asks for`);
  for (const id of encounters) if (!solves.has(id)) slips.add(`encounters "${id}" is never solved`);
  return [...slips];
}
