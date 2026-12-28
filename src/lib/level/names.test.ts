// Misspelt names in a level: those it states outright, which the validator refuses, and those its functions
// come out with as it is played, which slipsIn finds (namesTesting.ts). Each slip is planted in an
// invented yard: a board is broken by a moment, then its gate opens the way out.
import { describe, expect, it } from "vitest";
import { defineLevel, flat, placeMade, type InteractionDef, type LevelModule, type MomentDef } from "@vanahalv/level";
import { slipsIn } from "./namesTesting";
import { playthrough } from "./playTesting";
import { validateLevel } from "./validate";

const board = placeMade("bored-board", { id: "board", name: "t", location: "yard", at: { x: 2, z: -0.8 }, state: "whole" });
const breaks: InteractionDef = {
  id: "break-it",
  target: { object: "board" },
  prompt: "t",
  offered: (ctx) => !ctx.solved("board-broken"),
  act: () => ({ stage: "it-breaks", objects: { board: { state: "split" } }, facts: { by: "hand" }, solve: "board-broken", checkpoint: "broken" }),
};
const splits: MomentDef = { id: "it-breaks", beats: [{ seconds: 1, objects: { board: { state: "dark" } } }, { seconds: 1, objects: { board: { state: "split" } } }] };
const yard = (change: Partial<LevelModule> = {}): LevelModule =>
  defineLevel({
    format: 1,
    id: "names",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "An invented thing" } },
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-2, 10], z: [-4, 4] } }],
    shapes: [flat("ground", [-2, 10], [-4, 4])],
    objects: [board.object],
    interactions: [breaks],
    moments: [splits],
    encounters: [{ id: "board-broken", area: { x: [0, 4], z: [-2, 2] } }],
    arrivals: [{ id: "out", area: { x: [8, 10], z: [-4, 4] }, active: (ctx) => ctx.solved("board-broken") && ctx.world.facts.by === "hand", act: () => ({ end: "done" }) }],
    checkpoints: [
      { id: "start", location: "yard", at: { x: 0, z: 0 } },
      { id: "broken", location: "yard", at: { x: 2, z: 0 } },
    ],
    start: "start",
    endings: [{ id: "done", text: "t" }],
    facts: { by: null },
    ...change,
  });
const play = (level: LevelModule) => {
  const { walks, act, step, passed } = playthrough(level);
  step("start");
  walks([2, 0]);
  act("break-it");
  step("broken");
  walks([9, 0]);
  step("out");
  return passed;
};
const slips = (change: Partial<LevelModule>) => slipsIn(yard(change), play);
const acting = (more: ReturnType<InteractionDef["act"]>): Partial<LevelModule> => ({ interactions: [{ ...breaks, act: (ctx) => ({ ...breaks.act(ctx), ...more }) }] });
const asking = (offered: InteractionDef["offered"]): Partial<LevelModule> => ({ interactions: [breaks, { ...breaks, id: "again", offered }] });

describe("the names a level's functions use", () => {
  it("are all right in a level that has them all, whichever way it is played", () => {
    expect(validateLevel(yard()).problems).toEqual([]);
    expect(play(yard()).at(-1)!.state.world.ending).toBe("done");
    expect(slips({})).toEqual([]);
  });

  it("are found wrong where one asks for what the level doesn't have", () => {
    expect(slips(asking((ctx) => ctx.world.facts.buy === "hand"))).toEqual(['interactions "again".offered asks for the fact "buy", which the level doesn\'t have']);
    expect(slips(asking((ctx) => ctx.world.objects.bored?.state === "split"))).toEqual(['interactions "again".offered asks for the object "bored", which the level doesn\'t have']);
    expect(slips(asking((ctx) => ctx.solved("bord-broken")))).toEqual(['interactions "again".offered asks whether "bord-broken" is solved, which nothing solves']);
    expect(slips(asking((ctx) => ctx.world.solved.includes("bord-broken")))).toHaveLength(1);
    expect(slips(asking((ctx) => ctx.sweep("rope") !== null))).toEqual(['interactions "again".offered asks for the sweep "rope", which the level doesn\'t have']);
    // Asked nowhere near Elli, or with no picture to light, too.
    expect(slips({ lights: [{ id: "dusk", time: "evening", active: (ctx) => ctx.world.facts.buy === 1 }] })).toHaveLength(1);
  });

  it("are found wrong where one answers with what the level doesn't have", () => {
    expect(slips(acting({ facts: { bye: "hand" } }))).toContain('interactions "break-it".act sets the fact "bye", which isn\'t among the level\'s facts');
    expect(slips({ ...acting({ solve: "bord-broken" }), arrivals: [] })).toEqual([
      'interactions "break-it".act solves "bord-broken", which is no encounter and nothing asks for',
      'encounters "board-broken" is never solved',
    ]);
    // An outcome that comes only of what has happened, which the validator never sees.
    const later = (more: object): Partial<LevelModule> => ({ arrivals: [{ id: "out", area: { x: [8, 10], z: [-4, 4] }, act: (ctx) => ({ end: "done", ...(ctx.solved("board-broken") ? more : {}) }) }] });
    for (const [more, name] of [[{ objects: { board: { state: "splitt" } } }, 'the state "splitt" of "board"'], [{ say: "tt" }, 'the line "tt"']] as const) {
      expect(validateLevel(yard(later(more))).problems).toEqual([]);
      expect(slips(later(more))).toEqual([`arrivals "out".act names ${name}, which the level doesn't have`]);
    }
  });

  it("are found wrong where a thing would jump as a moment ends", () => {
    expect(slips(acting({ objects: { board: { state: "dark" } } }))).toEqual(['interactions "break-it".act leaves "board" as "dark", after the moment "it-breaks" has shown it as "split"']);
    expect(slips(acting({ objects: {} }))).toEqual(['interactions "break-it".act leaves "board" as "whole", after the moment "it-breaks" has shown it as "split"']);
  });
});

describe("the states a level names", () => {
  const problems = (change: Partial<LevelModule>) => validateLevel(yard(change)).problems.map((p) => [p.code, p.path, p.message]);
  const beat = (state: string): Partial<LevelModule> => ({ moments: [{ id: "it-breaks", beats: [{ seconds: 1, objects: { board: { state } } }] }] });

  it("are those the thing has, or that the level adds to it", () => {
    expect(problems(beat("splitt"))).toEqual([["unknown-reference", "moments[0].beats[0].objects.board", expect.stringContaining('"splitt" isn\'t a state of "board", which has whole')]]);
    expect(problems(acting({ objects: { board: { state: "splitt" } } }))).toEqual([["unknown-reference", "interactions[0].act", 'The level doesn\'t have the state "splitt" of "board".']]);
    expect(problems({ ...beat("unseen"), objects: [{ ...board.object, hiddenIn: ["unseen"] }] })).toEqual([]);
    const lamp = { id: "lamp", object: "board", colour: "#ffffff", strength: 1, reach: 3 };
    expect(problems({ sources: [{ ...lamp, states: { splitt: 0 } }] })).toEqual([["unknown-reference", "sources[0].states", expect.any(String)]]);
  });

  it("can be any for a thing that doesn't say which it has", () => {
    const plain = { id: "board", name: "t", boxes: [{ at: [0, 0.5, 0], size: [1, 1, 0.2] }], location: "yard", at: { x: 2, z: -0.8 } } as const;
    expect(problems({ ...beat("anything"), objects: [plain] })).toEqual([]);
  });
});
