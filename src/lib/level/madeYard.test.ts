// The invented yard of everything built in code: it is a sound level, holds all there is in the
// catalogue once, and every state of every thing can be reached in it.
import { describe, expect, it } from "vitest";
import { PEOPLE, THINGS, statesOf } from "../made/catalogue";
import type { LevelContext } from "./contract";
import yard from "./fixtures/made-yard.level";
import { initialWorld } from "./state";
import { validateLevel } from "./validate";

describe("the yard of everything built in code", () => {
  it("is a valid level", () => {
    expect(validateLevel(yard).problems).toEqual([]);
  });

  it("holds every made thing and person once", () => {
    const used = [...yard.objects!, ...yard.actors!].flatMap((o) => (o.asset?.startsWith("made:") ? [o.asset.slice(5)] : []));
    expect([...used].sort()).toEqual([...THINGS, ...PEOPLE].map((a) => a.id).sort());
  });

  it("puts what came later where it starts in an older save, and leaves the rest where it was left", () => {
    const { objects, ...world } = initialWorld(yard);
    const { "old-devil": heap, "short-bench": bench, ...before } = objects;
    const moved = { ...before, "plain-bench": { ...before["plain-bench"]!, yaw: 90 } };
    for (const from of [1, 2]) {
      const after = yard.restores!.find((r) => r.from === from)!.upgrade!({ ...world, objects: moved }).objects;
      expect(after).toEqual({ ...moved, "old-devil": heap, "short-bench": bench });
    }
  });

  it("can show every state of what she can't carry off", () => {
    for (const t of THINGS) {
      const states = Object.keys(statesOf(t));
      const o = yard.objects!.find((x) => x.id === t.id);
      if (!o || o.carry || states.length < 2) continue;
      // A book opens while she reads it, and at no other time.
      if (yard.books!.some((b) => b.object === t.id)) continue;
      const { act } = yard.interactions!.find((i) => i.id === `change-${t.id}`)!;
      let state = o.state!;
      const seen = new Set([state]);
      for (let n = 1; n < states.length; n++) {
        const world = { objects: { [t.id]: { state } } };
        state = act({ world } as unknown as LevelContext).objects![t.id]!.state!;
        seen.add(state);
      }
      expect([...seen].sort(), t.id).toEqual([...states].sort());
    }
  });
});
