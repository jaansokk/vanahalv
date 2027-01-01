// The level check on a valid level, broken ones and older ones. Every example is invented.
import { describe, expect, it } from "vitest";
import { placeMade } from "../made/place";
import type { LevelModule, ObjectDef } from "./contract";
import yard from "./fixtures/practice-yard.level";
import { startLevel } from "./state";
import { validateLevel, type LevelValidation, type ProblemCode } from "./validate";

/** A small valid level, with `change` applied to a copy. */
function level(change: (m: Record<string, unknown>) => void = () => {}): Record<string, unknown> {
  const m: Record<string, unknown> = {
    format: 1,
    id: "test-shed",
    revision: 1,
    title: "title",
    languages: ["en", "et"],
    strings: {
      en: { title: "Test shed", shed: "Shed", pail: "the pail", fill: "Fill", full: "Full.", wet: "Wet." },
      et: { title: "Proovikuur", shed: "Kuur", pail: "ämber", fill: "Täida", full: "Täis.", wet: "Märg." },
    },
    variations: [{ id: "time", scope: "playthrough", options: ["daytime", "night"], default: "daytime" }],
    locations: [{ id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] } }],
    shapes: [{ id: "floor", at: [2, -0.1, 2], size: [4, 0.2, 4], hiddenFrom: ["shed"] }],
    objects: [{ id: "pail", name: "pail", asset: "library:item_wooden_barrel", carry: true, location: "shed", at: { x: 1, z: 1 } }],
    interactions: [{ id: "fill", target: { object: "pail" }, prompt: "fill", act: () => ({ say: "full", end: "filled" }) }],
    hazards: [{ id: "puddle", area: { x: [3, 4], z: [3, 4] }, fail: "wet" }],
    checkpoints: [{ id: "door", location: "shed", at: { x: 2, z: 2 } }],
    start: "door",
    endings: [{ id: "filled", text: "full" }],
  };
  change(m);
  return m;
}

const codes = (v: LevelValidation) => v.problems.map((p) => p.code);
const problem = (v: LevelValidation, code: ProblemCode) => v.problems.find((p) => p.code === code);

describe("a valid level", () => {
  it("passes, and says what it supports", () => {
    const v = validateLevel(yard, { file: "practice-yard" });
    expect(v.problems).toEqual([]);
    expect(v).toMatchObject({
      level: "practice-yard",
      revision: 1,
      format: 1,
      ok: true,
      languages: ["en", "et"],
      variations: { time: ["daytime", "evening"], wind: ["east", "west"] },
      endings: ["bell-hung"],
    });
  });

  it("passes the small test level", () => {
    expect(validateLevel(level()).problems).toEqual([]);
  });
});

describe("an older or unknown format", () => {
  it("is refused plainly, without checking it against this format", () => {
    const older = validateLevel({ format: 0, id: "old-mill", revision: 4, scenes: [] });
    expect(older).toMatchObject({ ok: false, level: "old-mill", revision: 4, format: 0 });
    expect(older.problems).toEqual([{ code: "unsupported-format", path: "format", message: "old-mill is written for level format 0; this runtime reads format 1." }]);
    expect(validateLevel(level((m) => delete m.format)).problems[0]?.message).toBe("test-shed doesn't name its level format; this runtime reads format 1.");
    expect(validateLevel(level((m) => (m.format = 2))).problems).toHaveLength(1);
  });

  it("refuses a module that isn't an object", () => {
    expect(codes(validateLevel(undefined))).toEqual(["malformed"]);
  });
});

describe("revisions", () => {
  it("needs a whole revision from 1, and restores only earlier, distinct revisions", () => {
    expect(codes(validateLevel(level((m) => (m.revision = 0))))).toEqual(["bad-revision"]);
    expect(codes(validateLevel(level((m) => (m.revision = 1.5))))).toEqual(["bad-revision"]);
    const restores = validateLevel(level((m) => ((m.revision = 3), (m.restores = [{ from: 1 }, { from: 3 }, { from: 1, upgrade: "x" }]))));
    expect(restores.problems.map((p) => p.path)).toEqual(["restores[1].from", "restores[2].from", "restores[2].upgrade"]);
  });
});

describe("ids and references", () => {
  it("checks the id against its file and the id rule, never an episode number", () => {
    expect(problem(validateLevel(level(), { file: "other" }), "id-mismatch")?.message).toBe('The module\'s id "test-shed" must match its file\'s name, other.level.ts.');
    expect(codes(validateLevel(level((m) => (m.id = "12"))))).toEqual(["bad-id"]);
    expect(codes(validateLevel(level((m) => (m.id = "Test_Shed"))))).toEqual(["bad-id"]);
  });

  it("gives each thing one id across the level", () => {
    const v = validateLevel(level((m) => ((m.checkpoints as object[])[0] = { id: "pail", location: "shed", at: { x: 2, z: 2 } })));
    expect(problem(v, "duplicate-id")).toEqual({ code: "duplicate-id", path: "checkpoints[0].id", message: '"pail" already names objects[0].id.' });
  });

  it("knows the hat a companion takes off by its object and states", () => {
    const hats = (hat: unknown) => validateLevel(level((m) => void (m.companions = [{ id: "ann", name: "pail", asset: "library:girl", height: 1.3, hat }]))).problems.filter((p) => p.path.includes(".hat")).map((p) => [p.path, p.code]);
    expect(hats({ object: "pail", worn: ["rest"] })).toEqual([]);
    expect(hats({ object: "cap", worn: ["rest"] })).toEqual([["companions[0].hat.object", "unknown-reference"]]);
    expect(hats({ object: "pail", worn: [] })).toEqual([["companions[0].hat.worn", "malformed"]]);
    expect(hats({ object: "pail", worn: ["rest"], brings: { rest: "carry" } })).toEqual([["companions[0].hat.brings.rest", "unknown-reference"]]);
  });

  it("knows what a hat can be full of, and that its owner has it in its hands then", () => {
    const hats = (hat: object, asset = "made:boy") => validateLevel(level((m) => void (m.companions = [{ id: "ann", name: "pail", asset, height: 1.3, hat: { object: "pail", worn: ["rest"], ...hat } }]))).problems.filter((p) => p.path.includes(".hat")).map((p) => [p.path, p.code]);
    const brings = { rest: "bring-light" };
    expect(hats({ brings })).toEqual([]);
    for (const what of ["berries", "gold"]) expect(hats({ brings, full: { rest: what } })).toEqual([]);
    expect(hats({ brings, full: { rest: "mushrooms" } })).toEqual([["companions[0].hat.full.rest", "malformed"]]);
    expect(hats({ brings, full: "berries" })).toEqual([["companions[0].hat.full", "malformed"]]);
    expect(hats({ full: { rest: "berries" } })).toEqual([["companions[0].hat.full.rest", "unknown-reference"]]);
    expect(hats({ brings, full: { gone: "berries" } })).toEqual([["companions[0].hat.full.gone", "unknown-reference"]]);
  });

  it("knows what a companion bears by its object, its states and a movement done with both arms alone", () => {
    const bears = (b: unknown, more: object = {}) =>
      validateLevel(
        level((m) => {
          m.companions = [{ id: "ann", name: "pail", asset: "made:man-plain", height: 1.74, bears: b, ...more }, { id: "bob", name: "pail", asset: "made:man-old", height: 1.62, bears: { object: "coals", held: { bobs: "carry" } } }];
          (m.objects as object[]).push({ id: "coals", name: "pail", asset: "made:shirt-of-coals", location: "shed", at: { x: 1, z: 2 }, state: "lies", states: ["lies", "anns", "bobs"], boxes: [{ at: [0, 0.1, 0], size: [0.4, 0.2, 0.3], colour: "#000000" }] });
          (m.objects as object[]).push({ id: "plank", name: "pail", location: "shed", at: { x: 1, z: 3 }, states: ["rest", "borne"], boxes: [{ at: [0, 0.1, 0], size: [2, 0.2, 0.3], colour: "#000000" }] });
        }),
      ).problems.map((p) => [p.path, p.code]);
    const coals = { object: "coals", held: { anns: "carry" } };
    expect(bears(coals)).toEqual([]);
    expect(bears([coals])).toEqual([]);
    expect(bears({ object: "sack", held: { anns: "carry" } })).toEqual([["companions[0].bears.object", "unknown-reference"]]);
    expect(bears([coals, { object: "coals" }])).toEqual([["companions[0].bears[1].held", "malformed"]]);
    expect(bears({ object: "coals", held: {} })).toEqual([["companions[0].bears.held", "malformed"]]);
    expect(bears({ object: "coals", held: { full: "carry" } })).toEqual([["companions[0].bears.held.full", "unknown-reference"]]);
    expect(bears({ object: "coals", held: { anns: "juggle" } })).toEqual([["companions[0].bears.held.anns", "unknown-reference"]]);
    // Chopping has an axe in it, and drinking is done with the whole body.
    for (const how of ["chop", "drink", "walk"]) expect(bears({ object: "coals", held: { anns: how } })).toEqual([["companions[0].bears.held.anns", "malformed"]]);
    // In one state it is in one pair of hands.
    expect(bears({ object: "coals", held: { anns: "carry", bobs: "carry" } })).toEqual([["companions[1].bears.held.bobs", "malformed"]]);
    expect(bears({ object: "plank", held: { borne: "carry" } })).toEqual([["companions[0].bears", "bad-geometry"]]);
    expect(bears(coals, { asset: "library:girl" })).toContainEqual(["companions[0].bears.held.anns", "unknown-reference"]);
    expect(bears("coals")).toEqual([["companions[0].bears.object", "unknown-reference"]]);
  });

  it("knows the basket on her arm by its object and its states", () => {
    const basket = (on: unknown, over: object = {}) =>
      validateLevel(level((m) => ((m.basket = on), void (m.objects as object[]).push({ id: "basket", name: "pail", asset: "made:berry-basket", location: "shed", at: { x: 1, z: 2 }, state: "half", states: ["half", "full"], ...over })))).problems.filter((p) => p.path.includes("basket")).map((p) => [p.path, p.code]);
    expect(basket({ object: "basket", hung: ["half", "full"] })).toEqual([]);
    expect(basket({ object: "creel", hung: ["half"] })).toEqual([["basket.object", "unknown-reference"]]);
    expect(basket({ object: "pail", hung: ["rest"] })).toEqual([["basket.object", "malformed"], ["basket.object", "malformed"]]);
    expect(basket({ object: "basket", hung: ["half"] }, { carry: true })).toEqual([["basket.object", "malformed"]]);
    expect(basket({ object: "basket", hung: ["empty"] })).toEqual([["basket.hung", "unknown-reference"]]);
    expect(basket({ object: "basket", hung: [] })).toEqual([["basket.hung", "malformed"]]);
    expect(basket("basket")).toEqual([["basket.object", "unknown-reference"], ["basket.hung", "malformed"]]);
    // Set down, it is in a state of its own for each it hangs in.
    const down = { states: ["half", "full", "half-down"] };
    expect(basket({ object: "basket", hung: ["half", "full"], stands: { half: "half-down" } }, down)).toEqual([]);
    for (const stands of [{}, "half-down", { half: "full" }, { "half-down": "half-down" }]) expect(basket({ object: "basket", hung: ["half", "full"], stands }, down)).toEqual([["basket.stands", "malformed"]]);
    expect(basket({ object: "basket", hung: ["half", "full"], stands: { half: "gone" } }, down)).toEqual([["basket.stands", "unknown-reference"]]);
  });

  it("takes the way she faces at a checkpoint in degrees", () => {
    const faces = (yaw: unknown) => validateLevel(level((m) => void ((m.checkpoints as Record<string, unknown>[])[0]!.yaw = yaw))).problems.filter((p) => p.path.includes("yaw")).map((p) => p.code);
    expect(faces(270)).toEqual([]);
    expect(faces("west")).toEqual(["malformed"]);
  });

  it("reports every reference to something missing, where it is", () => {
    const v = validateLevel(
      level((m) => {
        m.interactions = [
          { id: "fill", target: { object: "bucket" }, prompt: "fill", act: () => ({}) },
          { id: "greet", target: { actor: "goat" }, prompt: "fill", act: () => ({}) },
          { id: "knock", target: { place: { location: "loft", x: 1, z: 1 } }, prompt: "fill", act: () => ({}) },
        ];
        (m.shapes as Record<string, unknown>[])[0]!.hiddenFrom = ["cellar"];
        (m.objects as Record<string, unknown>[])[0]!.location = "barn";
        (m.objects as Record<string, unknown>[])[0]!.hiddenFrom = ["attic"];
      }),
    );
    expect(v.problems.filter((p) => p.code === "unknown-reference").map((p) => [p.path, p.message])).toEqual([
      ["shapes[0].hiddenFrom", 'There is no location "cellar".'],
      ["objects[0].location", 'There is no location "barn".'],
      ["objects[0].hiddenFrom", 'There is no location "attic".'],
      ["interactions[0].target", 'There is no object "bucket".'],
      ["interactions[1].target", 'There is no actor "goat".'],
      ["interactions[2].target.place.location", 'There is no location "loft".'],
    ]);
  });
});

describe("assets", () => {
  it("reports a model the library lacks, or one that can't stand in for a figure", () => {
    const v = validateLevel(
      level((m) => {
        (m.objects as Record<string, unknown>[])[0]!.asset = "library:item_golden_teapot";
        m.actors = [
          { id: "goat", name: "pail", asset: "library:item_apple_red", location: "shed", at: { x: 2, z: 3 } },
          { id: "cat", name: "pail", asset: "models/cat.glb", location: "shed", at: { x: 3, z: 1 } },
        ];
      }),
    );
    expect(v.problems.filter((p) => p.code === "missing-asset").map((p) => p.message)).toEqual([
      '"item_apple_red" isn\'t a figure, which an actor needs.',
      '"models/cat.glb" isn\'t an asset reference: name a library model as library:ID, or a made asset as made:ID.',
      'The asset library has no model "item_golden_teapot".',
    ]);
  });

  it("needs an object to be a model or boxes, not both", () => {
    const v = validateLevel(level((m) => ((m.objects as Record<string, unknown>[])[0]!.boxes = [{ at: [0, 0, 0], size: [1, 1, 1] }])));
    expect(codes(v)).toEqual(["malformed"]);
  });
});

describe("assets built in code", () => {
  const catalog = {
    library: new Map([["item_wooden_barrel", { figure: false }], ["human_king", { figure: true }]]),
    made: new Map<string, { figure: boolean; moves?: readonly string[]; lies?: readonly string[] }>([
      ["kettle", { figure: false }],
      ["miller", { figure: true, moves: ["stand", "sit", "lie"], lies: ["lie"] }],
    ]),
  };
  const box = { at: [0, 0.2, 0], size: [0.4, 0.4, 0.4] };
  const pail = (m: Record<string, unknown>) => (m.objects as Record<string, unknown>[])[0]!;
  const miller = { id: "miller", name: "pail", asset: "made:miller", height: 1.7, location: "shed", at: { x: 2, z: 3 } };
  const messages = (change: (m: Record<string, unknown>) => void) =>
    validateLevel(level(change), { catalog }).problems.map((p) => `${p.path}: ${p.message}`);

  it("give under her weight: from a shape she can hang from, into states they have", () => {
    const pulled = (v: unknown, asset = "made:kettle") =>
      messages((m) => {
        (m.shapes as unknown[]).push({ id: "bough", at: [2, 2.25, 2], size: [1, 0.1, 0.1], grip: "branch" });
        Object.assign(pail(m), { asset, states: asset === "made:kettle" ? ["upright", "tipped"] : undefined, boxes: [box], pulled: v });
      }).map((p) => p.split(":")[0]);
    expect(pulled({ by: "bough", states: { upright: "tipped" }, part: "lid" })).toEqual([]);
    expect(pulled({ by: "bough" })).toEqual(["objects[0].pulled"]);
    expect(pulled({ by: "bough", states: {} })).toEqual(["objects[0].pulled"]);
    expect(pulled({ by: "rail", states: { upright: "tipped" } })).toEqual(["objects[0].pulled.by"]);
    expect(pulled({ by: "floor", states: { upright: "tipped" } })).toEqual(["objects[0].pulled.by"]);
    expect(pulled({ by: "bough", states: { upright: "boiling" } })).toEqual(["objects[0].pulled.states"]);
    expect(pulled({ by: "bough", states: { upright: "tipped" }, part: 1 })).toEqual(["objects[0].pulled.part"]);
  });

  it("stand in a level: a thing with its body, and a figure doing one of its movements", () => {
    expect(
      messages((m) => {
        Object.assign(pail(m), { asset: "made:kettle", boxes: [box, { ...box, in: ["upright"] }] });
        m.actors = [{ ...miller, does: "sit", yaw: 90 }];
        (m.shapes as unknown[]).push({ id: "bank", at: [6, 0, 2], size: [1, 0.2, 1], undrawn: true });
      }),
    ).toEqual([]);
  });

  it("are refused by a name the catalogue lacks, and in the other kind's place", () => {
    expect(messages((m) => Object.assign(pail(m), { asset: "made:teapot", boxes: [box] }))).toEqual(['objects[0].asset: There is no made asset "teapot".']);
    expect(messages((m) => Object.assign(pail(m), { asset: "made:miller", boxes: [box] }))).toEqual(['objects[0].asset: "miller" is a made figure: put it in actors or companions.']);
    expect(messages((m) => (m.actors = [{ ...miller, asset: "made:kettle" }]))).toEqual(['actors[0].asset: "kettle" isn\'t a figure, which an actor needs.']);
  });

  it("carry what placeMade and placePerson write: a body, and the figure's own height", () => {
    expect(messages((m) => (pail(m).asset = "made:kettle"))).toEqual(["objects[0]: A made asset's boxes are its body: write it with placeMade."]);
    expect(messages((m) => (m.actors = [{ ...miller, height: undefined }]))).toEqual(["actors[0].height: A made figure has a height of its own: write it with placePerson."]);
  });

  it("say where a handle is with places on it and two ways square to each other, on something she carries and not both ways at once", () => {
    const haft = { grips: { l: [-0.2, 0, 0], r: [0, 0, 0] }, along: [1, 0, 0], edge: [0, 0, 1], lands: [0.25, 0, 0.1] };
    expect(messages((m) => Object.assign(pail(m), { haft }))).toEqual([]);
    expect(messages((m) => Object.assign(pail(m), { haft: { ...haft, swing: "stab" } }))).toEqual([]);
    expect(messages((m) => Object.assign(pail(m), { haft: { ...haft, lands: [1, 0] } }))).toEqual(["objects[0].haft: haft gives grips, with l and r, along, edge and lands, each as [x, y, z]."]);
    expect(messages((m) => Object.assign(pail(m), { haft: { ...haft, edge: [1, 0, 1] } }))).toEqual(["objects[0].haft: along and edge are two ways square to each other: along the handle to the end that strikes, and the side of it that leads."]);
    expect(messages((m) => Object.assign(pail(m), { haft: { ...haft, swing: "throw" } }))).toEqual(['objects[0].haft.swing: A tool is swung as "chop" or "stab".']);
    expect(messages((m) => Object.assign(pail(m), { haft, carry: undefined }))).toEqual(["objects[0].haft: Only something Elli can carry is held by its handle: give it carry: true, or leave haft out."]);
    expect(messages((m) => Object.assign(pail(m), { haft, hands: haft.grips }))).toEqual(["objects[0].haft: She holds it by her side in one hand, or before her in both: give haft or hands, not both."]);
  });

  it("say where her hands go only on something she can carry", () => {
    const hands = { l: [0.1, 0, 0], r: [-0.1, 0, 0] };
    expect(messages((m) => Object.assign(pail(m), { hands }))).toEqual([]);
    expect(messages((m) => Object.assign(pail(m), { hands: { l: [0.1, 0], r: hands.r } }))).toEqual(["objects[0].hands: hands gives two places on the thing, l and r, each as [x, y, z]."]);
    expect(messages((m) => Object.assign(pail(m), { hands, carry: undefined }))).toEqual(["objects[0].hands: Only something Elli can carry, or a companion bears, has places for hands: give it carry: true, or leave hands out."]);
  });

  it("do only what they can", () => {
    expect(messages((m) => (m.actors = [{ ...miller, does: "fly" }]))).toEqual(['actors[0].does: "fly" isn\'t one of its movements: stand, sit, lie.']);
    expect(messages((m) => (m.actors = [{ ...miller, asset: "library:human_king", does: "sit" }]))).toEqual(["actors[0].does: Only a made figure has movements to do: a library figure stands."]);
    expect(messages((m) => (m.actors = [{ ...miller, yaw: "east" }]))).toEqual(["actors[0].yaw: A yaw is a number of degrees."]);
  });

  it("can have done it before the level starts", () => {
    const body = [{ at: [0, 0.17, 0], size: [0.5, 0.34, 1.7] }];
    expect(messages((m) => (m.actors = [{ ...miller, does: "lie", done: true, yaw: 90, body }]))).toEqual([]);
    expect(messages((m) => (m.actors = [{ ...miller, done: true }]))).toEqual(["actors[0].done: done is true or false, for a figure that does something."]);
    expect(messages((m) => (m.actors = [{ ...miller, does: "sit", done: "yes" }]))).toEqual(["actors[0].done: done is true or false, for a figure that does something."]);
  });

  it("have their body where they lie, not a post over their hips", () => {
    const body = [{ at: [0, 0.17, 0], size: [0.5, 0.34, 1.7] }];
    expect(messages((m) => (m.actors = [{ ...miller, does: "lie", yaw: 90, body }]))).toEqual([]);
    expect(messages((m) => (m.actors = [{ ...miller, does: "lie", yaw: 90 }]))).toEqual(['actors[0].body: It ends on the ground, so its body is where it lies: write it with placePerson(id, "lie").']);
    expect(messages((m) => (m.actors = [{ ...miller, does: "lie", body: [] }]))).toEqual(["actors[0].body: List at least one box, or leave body out for an upright figure."]);
  });
});

describe("initial state and geometry", () => {
  it("reports a spot outside its location and a broken area or box", () => {
    const v = validateLevel(
      level((m) => {
        (m.objects as Record<string, unknown>[])[0]!.at = { x: 9, z: 1 };
        (m.locations as Record<string, unknown>[])[0]!.view = "top";
        (m.shapes as Record<string, unknown>[])[0]!.size = [4, 0, 4];
        (m.hazards as Record<string, unknown>[])[0]!.area = { x: [4, 3], z: [3, 4] };
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["malformed", "locations[0].view"],
      ["bad-geometry", "shapes[0]"],
      ["bad-geometry", "objects[0].at"],
      ["bad-geometry", "hazards[0].area"],
    ]);
  });

  it("refuses facts that a save couldn't hold", () => {
    expect(codes(validateLevel(level((m) => (m.facts = { when: () => 1 }))))).toEqual(["bad-initial-state"]);
    expect(codes(validateLevel(level((m) => (m.facts = { far: Infinity }))))).toEqual(["bad-initial-state"]);
  });

  it("sets up each variation and checks the world it makes", () => {
    const v = validateLevel(
      level((m) => {
        m.begin = (ctx: { variation: Record<string, string> }) => (ctx.variation.time === "night" ? { objects: { pail: { place: { location: "shed", x: 8, z: 8 } } } } : {});
      }),
    );
    expect(v.problems).toEqual([{ code: "bad-initial-state", path: "begin", message: '"pail" starts outside "shed" with time night.' }]);
    const throwing = validateLevel(level((m) => (m.begin = () => { throw new Error("no lamp"); })));
    expect(codes(throwing)).toEqual(["behaviour-error"]);
  });

  it("sets up every combination of variations, which a playthrough can choose", () => {
    const v = validateLevel(
      level((m) => {
        (m.variations as object[]).push({ id: "weather", scope: "playthrough", options: ["fog", "rain"], default: "fog" });
        m.begin = (ctx: { variation: Record<string, string> }) =>
          ctx.variation.time === "night" && ctx.variation.weather === "rain" ? { objects: { pail: { place: { location: "shed", x: 8, z: 8 } } } } : {};
      }),
    );
    expect(v.problems).toEqual([{ code: "bad-initial-state", path: "begin", message: '"pail" starts outside "shed" with time night, weather rain.' }]);
  });

  it("reports facts that contain themselves rather than failing", () => {
    const facts: Record<string, unknown> = { lamp: { lit: false } };
    (facts.lamp as Record<string, unknown>).shed = facts;
    expect(codes(validateLevel(level((m) => (m.facts = facts))))).toEqual(["bad-initial-state"]);
  });

  it("asks every check about the initial state", () => {
    const v = validateLevel(
      level((m) => {
        m.interactions = [{ id: "fill", target: { object: "pail" }, prompt: "fill", offered: (ctx: { world: { facts: { tap: { open: boolean } } } }) => ctx.world.facts.tap.open, act: () => ({}) }];
        (m.hazards as Record<string, unknown>[])[0]!.active = () => "yes";
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["behaviour-error", "interactions[0].offered"],
      ["behaviour-error", "hazards[0].active"],
    ]);
  });
});

describe("checkpoints and endings", () => {
  it("needs the start to be a checkpoint, and no checkpoint in a hazard", () => {
    const v = validateLevel(
      level((m) => {
        m.start = "gate";
        (m.checkpoints as object[]).push({ id: "corner", location: "shed", at: { x: 3.5, z: 3.5 } });
      }),
    );
    expect(v.problems).toEqual([
      { code: "bad-checkpoint", path: "checkpoints[1].at", message: 'Restoring to "corner" would put Elli in the hazard at hazards[0].' },
      { code: "bad-checkpoint", path: "start", message: 'The start "gate" isn\'t a checkpoint.' },
    ]);
  });

  it("allows a checkpoint over a hazard that catches only lower down", () => {
    const v = validateLevel(
      level((m) => {
        (m.hazards as Record<string, unknown>[])[0]!.below = -0.5;
        (m.checkpoints as object[]).push({ id: "corner", location: "shed", at: { x: 3.5, z: 3.5 } });
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("needs an ending", () => {
    expect(validateLevel(level((m) => (m.endings = [])))).toMatchObject({ ok: false, problems: [{ code: "no-ending", path: "endings" }] });
  });
});

describe("variations", () => {
  it("needs a default among its options, and options the runtime can show for its own", () => {
    const v = validateLevel(level((m) => (m.variations = [{ id: "time", scope: "playthrough", options: ["daytime", "teatime"], default: "dawn" }])));
    expect(v.problems.map((p) => p.message)).toEqual(['The default "dawn" isn\'t one of its options.', '"teatime" isn\'t a time of day the runtime can show.']);
  });

  it("supports only variations chosen once per playthrough", () => {
    expect(codes(validateLevel(level((m) => (m.variations = [{ id: "mood", scope: "encounter", options: ["calm"], default: "calm" }]))))).toEqual(["bad-variation"]);
  });
});

describe("language references", () => {
  it("reports a key missing from the default language where it is used, and from every listed language", () => {
    const v = validateLevel(
      level((m) => {
        const strings = m.strings as Record<string, Record<string, string>>;
        delete strings.en!.shed;
        delete strings.et!.wet;
        strings.en!.spare = "Unused in data, as a line an outcome says.";
      }),
    );
    expect(v.problems).toEqual([
      { code: "missing-string", path: "locations[0].name", message: '"shed" has no en text.' },
      { code: "missing-string", path: "hazards[0].fail", message: '"wet" has no et text.' },
      { code: "missing-string", path: "strings.en", message: '"spare" has no et text.' },
    ]);
  });

  it("needs a language list and strings for each", () => {
    expect(codes(validateLevel(level((m) => (m.languages = []))))).toContain("malformed");
    expect(codes(validateLevel(level((m) => (m.languages = ["en", "et", "fi"]))))).toContain("malformed");
  });
});

it("types a valid module as a LevelModule", () => {
  const typed: LevelModule = yard;
  expect(validateLevel(typed).ok).toBe(true);
});

describe("traversal terrain and paces", () => {
  const shapes = (...extra: Record<string, unknown>[]) => level((m) => (m.shapes = [{ id: "floor", at: [2, -0.1, 2], size: [4, 0.2, 4] }, ...extra]));
  const at = { at: [2, 1, 2], size: [1, 1, 1] };

  it("passes water, edges, branches, slopes and slides that the runtime can play", () => {
    const v = validateLevel(
      shapes(
        // Aside from the checkpoint, which no level with a thing to carry has in water deep enough to swim in.
        { id: "pond", at: [3, 1, 1], size: [1, 1, 1], water: true },
        { id: "rock", ...at, grip: "ledge" },
        { id: "bough", ...at, grip: "branch" },
        { id: "bank", ...at, slope: { down: "+x", degrees: 40 } },
        { id: "chute", ...at, slope: { down: "-z", degrees: 60 }, slippery: true },
      ),
    );
    expect(v.problems).toEqual([]);
  });

  it("refuses water that is solid, caught or sloped, a grip that can't hold, and a slide without a slope", () => {
    const v = validateLevel(
      shapes(
        { id: "pond", ...at, water: true, solid: true },
        { id: "pool", ...at, water: true, grip: "ledge", slope: { down: "+x", degrees: 10 } },
        { id: "mist", ...at, solid: false, grip: "ledge" },
        { id: "ramp", ...at, grip: "ledge", slope: { down: "+x", degrees: 10 } },
        { id: "ice", ...at, slippery: true },
        { id: "ghost", ...at, solid: false, slope: { down: "+x", degrees: 10 }, slippery: true },
      ),
    );
    expect(v.problems.filter((p) => p.code === "bad-terrain").map((p) => p.path)).toEqual([
      "shapes[1].solid",
      "shapes[2].grip",
      "shapes[2].slope",
      "shapes[3].grip",
      "shapes[4].grip",
      "shapes[5].slippery",
      "shapes[6].slippery",
    ]);
    expect(problem(v, "bad-terrain")?.message).toBe("Water isn't solid: leave solid out, and put solid ground under it.");
  });

  describe("ice", () => {
    const puddle = { id: "frozen-puddle", at: [2, -0.04, 2], size: [3, 0.08, 2] };
    const terrain = (...extra: Record<string, unknown>[]) => validateLevel(shapes(...extra)).problems.map((p) => [p.code, p.path]);

    it("passes as a thin sheet level with the ground, or a little over it", () => {
      expect(terrain({ ...puddle, ice: true })).toEqual([]);
      expect(terrain({ ...puddle, at: [2, -0.02, 2], ice: { leaf: { x: 2.4, z: 2.2 } } })).toEqual([]);
    });

    it("is refused where nobody would walk on it, or would trip over it", () => {
      expect(terrain({ ...puddle, at: [2, -0.06, 2], ice: true })).toEqual([["bad-terrain", "shapes[1].ice"]]);
      expect(terrain({ ...puddle, at: [2, 0.02, 2], ice: true })).toEqual([["bad-terrain", "shapes[1].ice"]]);
      expect(terrain({ ...puddle, size: [3, 0.08, 0.4], ice: true })).toEqual([["bad-terrain", "shapes[1].ice"]]);
    });

    it("is refused as anything but a level solid sheet", () => {
      for (const other of [{ solid: false }, { slope: { down: "+x", degrees: 10 } }, { grip: "ledge" }, { size: [3, 0.5, 2], at: [2, -0.25, 2] }]) {
        expect(terrain({ ...puddle, ...other, ice: true }).map(([code]) => code), JSON.stringify(other)).toContain("bad-terrain");
      }
      expect(terrain({ ...puddle, ice: "thin" })).toEqual([["malformed", "shapes[1].ice"]]);
    });

    it("gives back only light sources there are, and few of them", () => {
      expect(terrain({ ...puddle, ice: { mirrors: ["no-such-lamp"] } })).toEqual([["unknown-reference", "shapes[1].ice.mirrors[0]"]]);
      const five = ["a", "b", "c", "d", "e"];
      expect(terrain({ ...puddle, ice: { mirrors: five } }).filter(([code]) => code === "bad-terrain")).toEqual([["bad-terrain", "shapes[1].ice.mirrors"]]);
    });

    it("has its leaf within its edge", () => {
      expect(terrain({ ...puddle, ice: { leaf: { x: 3.45, z: 2.95 } } })).toEqual([["bad-terrain", "shapes[1].ice.leaf"]]);
    });
  });

  it("refuses badly shaped terrain, and slopes too steep to walk or slide", () => {
    const v = validateLevel(
      shapes(
        { id: "pond", ...at, water: "yes" },
        { id: "rock", ...at, grip: "handle" },
        { id: "ramp", ...at, slope: { down: "up", degrees: 10 } },
        { id: "flat", ...at, slope: { down: "+x", degrees: 0 } },
        { id: "steep", ...at, slope: { down: "+x", degrees: 45 } },
        { id: "cliff", ...at, slope: { down: "+x", degrees: 70 }, slippery: true },
      ),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["malformed", "shapes[1].water"],
      ["malformed", "shapes[2].grip"],
      ["malformed", "shapes[3].slope"],
      ["bad-geometry", "shapes[4].slope.degrees"],
      ["bad-geometry", "shapes[5].slope.degrees"],
      ["bad-geometry", "shapes[6].slope.degrees"],
    ]);
  });

  it("needs a slope in a side view to fall along the lane", () => {
    const v = validateLevel(
      level((m) => {
        m.locations = [{ id: "shed", name: "shed", kind: "interior", view: "side", lane: 2, area: { x: [0, 4], z: [0, 4] } }];
        m.shapes = [{ id: "bank", ...at, slope: { down: "+z", degrees: 20 } }, { id: "ramp", ...at, slope: { down: "-x", degrees: 20 } }];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([["bad-terrain", "shapes[0].slope.down"]]);
  });

  it("checks each pace's id, kind, area and check like any other", () => {
    const v = validateLevel(
      level((m) => {
        m.paces = [
          { id: "chase", area: { x: [0, 2], z: [0, 4] }, pace: "pursuit" },
          { id: "chase", area: { x: [2, 4], z: [0, 4] }, pace: "stealth" },
          { id: "Hush 1", area: { x: [0, 4], z: [0, 4] }, pace: "tiptoe" },
          { id: "far", area: { x: [10, 12], z: [0, 4] }, pace: "stealth" },
          { id: "odd", area: { x: [0, 4], z: [0, 4] }, pace: "stealth", active: true },
        ];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["duplicate-id", "paces[1].id"],
      ["bad-id", "paces[2].id"],
      ["malformed", "paces[2].pace"],
      ["bad-geometry", "paces[3].area"],
      ["malformed", "paces[4].active"],
    ]);
    const thrown = validateLevel(
      level((m) => {
        m.paces = [{ id: "chase", area: { x: [0, 4], z: [0, 4] }, pace: "pursuit", active: () => { throw new Error("no"); } }];
      }),
    );
    expect(problem(thrown, "behaviour-error")?.path).toBe("paces[0].active");
  });
});

describe("passages and review", () => {
  const passage = (over: Record<string, unknown> = {}) => ({
    id: "spill",
    after: { failed: "puddle" },
    original: "INVENTED original",
    readings: { en: { text: "An invented reading.", by: "model", review: { status: "unreviewed" } } },
    ref: "INVENTED 1",
    credit: "Invented for tests",
    permission: "text",
    invented: true,
    ...over,
  });

  it("passes a passage with its text and readings, one with its reference alone, and reviews of the level's strings", () => {
    const v = validateLevel(
      level((m) => {
        m.review = { en: { status: "reviewed", by: "Invented Reviewer", on: "2026-12-21" }, et: { status: "unreviewed" } };
        m.passages = [
          passage(),
          { id: "filled-up", after: { ending: "filled" }, ref: "INVENTED 2", credit: "Invented for tests", permission: "reference" },
          passage({ id: "pail-solved", after: { solved: "pail-filled" }, readings: undefined }),
        ];
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("keeps text out of a passage whose permission covers the reference only", () => {
    const v = validateLevel(level((m) => (m.passages = [passage({ permission: "reference" })])));
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["bad-passage", "passages[0].original"],
      ["bad-passage", "passages[0].readings"],
    ]);
  });

  it("needs the original where the permission allows the text, and a source, a credit and a known permission", () => {
    expect(problem(validateLevel(level((m) => (m.passages = [passage({ original: "  \n" })]))), "bad-passage")?.path).toBe("passages[0].original");
    expect(problem(validateLevel(level((m) => (m.passages = [passage({ original: undefined })]))), "bad-passage")?.path).toBe("passages[0].original");
    expect(codes(validateLevel(level((m) => (m.passages = [passage({ ref: "", credit: 3 })]))))).toEqual(["bad-passage", "bad-passage"]);
    expect(problem(validateLevel(level((m) => (m.passages = [passage({ permission: "public" })]))), "bad-passage")?.path).toBe("passages[0].permission");
  });

  it("takes a passage that stays longer, by more than nothing", () => {
    expect(problem(validateLevel(level((m) => (m.passages = [passage({ longer: 2 })]))), "bad-passage")).toBeUndefined();
    for (const longer of [0, -1, "2"]) expect(problem(validateLevel(level((m) => (m.passages = [passage({ longer })]))), "bad-passage")?.path).toBe("passages[0].longer");
  });

  it("checks each reading and review", () => {
    const v = validateLevel(
      level((m) => {
        m.passages = [passage({ readings: { en: { text: "", by: "machine", review: { status: "reviewed" } }, et: "Tekst" } })];
        m.review = { fi: { status: "unreviewed" }, en: { status: "done" } };
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["unknown-reference", "review.fi"],
      ["bad-passage", "review.en"],
      ["bad-passage", "passages[0].readings.en.text"],
      ["bad-passage", "passages[0].readings.en.by"],
      ["bad-passage", "passages[0].readings.en.review"],
      ["bad-passage", "passages[0].readings.et"],
    ]);
  });

  it("needs the action that enacts a passage to be in the level", () => {
    const after = (a: unknown) => validateLevel(level((m) => (m.passages = [passage({ after: a })]))).problems.map((p) => [p.code, p.path]);
    expect(after({ ending: "spilt" })).toEqual([["unknown-reference", "passages[0].after.ending"]]);
    expect(after({ failed: "shed" })).toEqual([["unknown-reference", "passages[0].after.failed"]]);
    expect(after({ failed: "fill" })).toEqual([]);
    expect(after({ solved: "Not An Id" })).toEqual([["bad-id", "passages[0].after.solved"]]);
    expect(after({ solved: "a", ending: "filled" })).toEqual([["malformed", "passages[0].after"]]);
  });

  it("gives a passage an id of its own in the level", () => {
    expect(problem(validateLevel(level((m) => (m.passages = [passage({ id: "pail" })]))), "duplicate-id")?.path).toBe("passages[0].id");
  });
});

describe("encounters, movers and kinds of failure", () => {
  const goose = (change: Record<string, unknown> = {}) => ({
    id: "goose",
    name: "pail",
    location: "shed",
    path: [
      { x: 1, z: 1 },
      { x: 3, z: 1 },
    ],
    speed: 1,
    boxes: [{ at: [0, 0.3, 0], size: [0.4, 0.4, 0.6] }],
    restart: { door: 1 },
    catches: { reach: 0.5, fail: "wet", active: () => true },
    ...change,
  });

  it("passes encounters in a location, a mover with its way, and a hazard's kind of failure", () => {
    const v = validateLevel(
      level((m) => {
        m.encounters = [{ id: "filling", area: { x: [0, 2], z: [0, 4] } }];
        m.movers = [goose()];
        m.hazards = [{ id: "puddle", area: { x: [3, 4], z: [3, 4] }, fail: "wet", as: "capture" }];
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("refuses an encounter outside every location, a mover that can't walk or catch, and an unknown kind of failure", () => {
    const v = validateLevel(
      level((m) => {
        m.encounters = [{ id: "faraway", area: { x: [10, 12], z: [10, 12] } }, { id: "pail", area: { x: [0, 1], z: [0, 1] } }];
        m.movers = [
          goose({ path: [{ x: 1, z: 1 }] }),
          goose({ id: "drifter", speed: 0, boxes: [], restart: { porch: 1 }, catches: { reach: -1, fail: "wet", active: "always" } }),
          goose({ id: "stray", path: [{ x: 1, z: 1 }, { x: 9, z: 1 }] }),
        ];
        m.hazards = [{ id: "puddle", area: { x: [3, 4], z: [3, 4] }, fail: "wet", as: "trip" }];
      }),
    );
    const at = v.problems.map((p) => `${p.code} ${p.path}`);
    expect(at).toEqual(
      expect.arrayContaining([
        "bad-geometry encounters[0].area",
        "duplicate-id encounters[1].id",
        "bad-geometry movers[0].path",
        "bad-geometry movers[1].speed",
        "bad-geometry movers[1].boxes",
        "bad-geometry movers[1].catches.reach",
        "malformed movers[1].catches.active",
        "unknown-reference movers[1].restart",
        "bad-geometry movers[2].path[1].at",
        "malformed hazards[0].as",
      ]),
    );
  });

  it("refuses a mover's way its body can't walk, through a wall or a figure, and a patience out of range", () => {
    const wall = { id: "wall", at: [2, 1, 1], size: [0.2, 2, 1] };
    const v = validateLevel(
      level((m) => {
        m.shapes = [...(m.shapes as unknown[]), wall];
        m.actors = [{ id: "keeper", name: "pail", asset: "library:human_king", location: "shed", at: { x: 2, z: 3 } }];
        m.movers = [goose(), goose({ id: "gander", path: [{ x: 1, z: 3 }, { x: 3, z: 3 }] })];
      }),
    );
    expect(v.problems.map((p) => `${p.code} ${p.path}`)).toEqual(["bad-mover movers[0].path", "bad-mover movers[1].path"]);
    expect(v.problems.map((p) => p.message)).toEqual([expect.stringContaining('"wall"'), expect.stringContaining('"keeper"')]);
    const impatient = validateLevel(level((m) => (m.movers = [goose({ patience: 11 }), goose({ id: "gander", patience: -1 })])));
    expect(impatient.problems.map((p) => `${p.code} ${p.path}`)).toEqual(["bad-mover movers[0].patience", "bad-mover movers[1].patience"]);
    // Beside the wall, clear of its body, the way is fine, and so is a patience of 0.
    const beside = validateLevel(
      level((m) => {
        m.shapes = [...(m.shapes as unknown[]), wall];
        m.movers = [goose({ path: [{ x: 1, z: 2 }, { x: 3, z: 2 }], patience: 0 })];
      }),
    );
    expect(beside.problems).toEqual([]);
  });

  it("refuses a ceiling outside a room's range or on an exterior, and light sources it can't draw", () => {
    const room = (ceiling: unknown) => ({ id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] }, ceiling });
    // Outside the room, so that no more of them are in it than shine at once.
    const fire = (more: Record<string, unknown> = {}) => ({ id: "fire", at: { x: 6, z: 3 }, colour: "#ff9a4a", strength: 6, reach: 5, ...more });
    expect(validateLevel(level((m) => ((m.locations = [room(2.4)]), (m.sources = [fire(), fire({ id: "pail-light", object: "pail", at: undefined, states: { full: 0.5 }, window: true })])))).problems).toEqual([]);
    const ceilings = validateLevel(level((m) => (m.locations = [room(0.2), { id: "yard", name: "shed", kind: "exterior", view: "iso", area: { x: [4, 8], z: [0, 4] }, ceiling: 3 }])));
    expect(ceilings.problems.map((p) => `${p.code} ${p.path}`)).toEqual(["bad-geometry locations[0].ceiling", "bad-geometry locations[1].ceiling"]);
    const sources = validateLevel(
      level((m) => {
        m.locations = [room(2.4)];
        m.sources = [
          fire({ id: "a", colour: "orange" }),
          fire({ id: "b", strength: 21 }),
          fire({ id: "c", reach: 0.2 }),
          fire({ id: "d", object: "kettle" }),
          fire({ id: "e", states: { lit: 1 } }),
          fire({ id: "f", at: undefined }),
          fire({ id: "g", object: "pail", states: { full: 2 } }),
          fire({ id: "h", rises: 0.2, falls: 30 }),
        ];
      }),
    );
    expect(sources.problems.map((p) => `${p.code} ${p.path}`)).toEqual([
      "malformed sources[0].colour",
      "malformed sources[1].strength",
      "malformed sources[2].reach",
      "unknown-reference sources[3].object",
      "malformed sources[4].states",
      "bad-geometry sources[5]",
      "malformed sources[6].states",
      "malformed sources[7].rises",
      "malformed sources[7].falls",
    ]);
  });

  it("lets the light an asset lays down shine with a light source, and refuses one that names no source", () => {
    const patch = (glowsWith: string) =>
      validateLevel(
        level((m) => {
          m.sources = [{ id: "fire", at: { x: 6, z: 3 }, colour: "#ff9a4a", strength: 6, reach: 5 }];
          m.objects = [...(m.objects as ObjectDef[]), { ...placeMade("window-light", { id: "patch", name: "pail", location: "shed", at: { x: 1, z: 1 }, solidIn: [], glowsWith }).object }];
        }),
      ).problems.map((p) => `${p.code} ${p.path.replace(/\d+/, "n")}`);
    expect(patch("fire")).toEqual([]);
    expect(patch("candle")).toEqual(["unknown-reference objects[n].glowsWith"]);
  });

  it("lets a box glow with a light source, and refuses one that names no source or has no glow", () => {
    const fire = { id: "fire", at: { x: 6, z: 3 }, colour: "#ff9a4a", strength: 6, reach: 5 };
    const pane = (more: Record<string, unknown>) => ({ at: [0, 0.2, 0], size: [0.2, 0.2, 0.2], glow: "#ffd38a", ...more });
    const lit = validateLevel(
      level((m) => {
        m.sources = [fire];
        m.shapes = [{ id: "floor", at: [2, -0.1, 2], size: [4, 0.2, 4] }, { id: "grate", ...pane({ glowsWith: "fire" }), solid: false }];
        m.objects = [{ id: "pail", name: "pail", carry: true, location: "shed", at: { x: 1, z: 1 }, boxes: [pane({ glowsWith: "fire" })] }];
      }),
    );
    expect(lit.problems).toEqual([]);
    const wrong = validateLevel(
      level((m) => {
        m.sources = [fire];
        m.objects = [{ id: "pail", name: "pail", carry: true, location: "shed", at: { x: 1, z: 1 }, boxes: [pane({ glowsWith: "candle" }), pane({ glowsWith: "pail" }), pane({ glowsWith: "fire", glow: undefined })] }];
      }),
    );
    expect(wrong.problems.map((p) => `${p.code} ${p.path}`)).toEqual([
      "malformed objects[0].boxes[2].glowsWith",
      "unknown-reference objects[0].boxes[0].glowsWith",
      "unknown-reference objects[0].boxes[1].glowsWith",
    ]);
  });

  it("refuses more light sources in a room than shine at once, and asks a source's check about the initial state", () => {
    const fire = (id: string, x: number) => ({ id, at: { x, z: 2 }, colour: "#ff9a4a", strength: 4, reach: 3 });
    const crowded = validateLevel(
      level((m) => {
        m.locations = [{ id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] }, ceiling: 2.4 }];
        m.sources = [fire("a", 0.5), fire("b", 1), fire("c", 1.5), fire("d", 2), fire("e", 2.5), fire("outside", 6)];
      }),
    );
    expect(crowded.problems.map((p) => `${p.code} ${p.path}`)).toEqual(["bad-geometry sources[4]"]);
    const asked = validateLevel(level((m) => (m.sources = [{ ...fire("a", 1), active: () => "yes" }])));
    expect(asked.problems.map((p) => `${p.code} ${p.path}`)).toEqual(["behaviour-error sources[0].active"]);
  });

  it("counts a light source in the room it shines in as play does: below its ceiling, and from an object's glowing boxes where it starts", () => {
    const fire = (id: string, x: number, more: Record<string, unknown> = {}) => ({ id, at: { x, z: 2 }, colour: "#ff9a4a", strength: 4, reach: 3, ...more });
    const four = [fire("a", 0.5), fire("b", 1), fire("c", 1.5), fire("d", 2)];
    // A room 2.4 m high with four sources, and `fifth`, with the lamp it may shine from.
    const shed = (fifth: Record<string, unknown>, lamp: Record<string, unknown> = {}, more: Record<string, unknown> = {}) =>
      validateLevel(
        level((m) => {
          m.locations = [
            { id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] }, ceiling: 2.4 },
            { id: "yard", name: "shed", kind: "exterior", view: "iso", area: { x: [4, 8], z: [0, 4] } },
          ];
          (m.objects as unknown[]).push({ id: "lamp", name: "pail", location: "shed", at: { x: 3, z: 1 }, boxes: [{ at: [0, 0.6, 0], size: [0.2, 0.2, 0.2], glow: "#ffd38a", glowsWith: "e" }], ...lamp });
          m.sources = [...four, fire("e", 2.5, fifth)];
          Object.assign(m, more);
        }),
      ).problems.map((p) => `${p.code} ${p.path}`);
    const crowded = ["bad-geometry sources[4]"];
    // Under the ceiling it is the room's, and on the roof above it, outside.
    expect(shed({ at: { x: 2.5, z: 2, y: 2.3 } })).toEqual(crowded);
    expect(shed({ at: { x: 2.5, z: 2, y: 2.9 } })).toEqual([]);
    // An object's light shines from its pane, 0.6 m up: a lamp on the rafters lights the roof.
    const lit = { at: undefined, object: "lamp" };
    expect(shed(lit)).toEqual(crowded);
    expect(shed(lit, { at: { x: 3, z: 1, y: 2 } })).toEqual([]);
    // Turned, its pane can stand past the wall.
    const pane = { at: { x: 3.9, z: 1 }, boxes: [{ at: [0, 0.6, 0.3], size: [0.2, 0.2, 0.2], glow: "#ffd38a", glowsWith: "e" }] };
    expect(shed(lit, pane)).toEqual(crowded);
    expect(shed(lit, { ...pane, yaw: 90 })).toEqual([]);
    // Where it starts is where the playthrough's variations put it.
    const begin = (ctx: { variation: Record<string, string> }) => ({ objects: { lamp: { place: ctx.variation.time === "night" ? { location: "shed", x: 3, z: 1 } : { location: "yard", x: 6, z: 1 } } } });
    expect(shed(lit, {}, { begin })).toEqual(crowded);
    expect(shed(lit, {}, { begin: () => begin({ variation: {} }) })).toEqual([]);
  });

  it("asks a mover's catch about the initial state", () => {
    const v = validateLevel(level((m) => (m.movers = [goose({ catches: { reach: 0.5, fail: "wet", active: () => "yes" } })])));
    expect(problem(v, "behaviour-error")?.path).toBe("movers[0].catches.active");
  });
});

describe("lanes, the camera's distance and turns", () => {
  /** The small level with a yard beside it in the isometric view and a lane east of the shed in the side view. */
  const continuous = (change: (m: Record<string, unknown>) => void = () => {}) =>
    level((m) => {
      (m.locations as unknown[]).push(
        { id: "yard", name: "shed", kind: "exterior", view: "iso", area: { x: [-6, 0], z: [0, 4] } },
        { id: "lane", name: "shed", kind: "exterior", view: "side", lane: 2, area: { x: [4, 12], z: [1, 3] } },
      );
      m.turns = [{ id: "onto-the-lane", from: "shed", to: "lane", area: { x: [2, 6], z: [0.5, 2.9] }, begins: { x: 2.5, z: 2 }, settles: { x: 5, z: 2 } }];
      change(m);
    });

  it("passes a lane, a closer interior and a turn onto the lane over clear ground", () => {
    const v = validateLevel(continuous((m) => ((m.locations as Record<string, unknown>[])[0]!.distance = 0.8)));
    expect(v.problems).toEqual([]);
  });

  it("keeps a lane within its side view's area, and a camera's distance within reach", () => {
    const v = validateLevel(
      continuous((m) => {
        const [shed, yard, lane] = m.locations as Record<string, unknown>[];
        lane!.lane = 5;
        yard!.lane = 1;
        shed!.distance = 0.2;
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual(
      expect.arrayContaining([
        ["bad-geometry", "locations[0].distance"],
        ["bad-geometry", "locations[1].lane"],
        ["bad-geometry", "locations[2].lane"],
      ]),
    );
  });

  it("names two locations it turns between, begins and settles in each, and settles on a side view's lane", () => {
    const v = validateLevel(
      continuous((m) => {
        m.turns = [{ id: "onto-the-lane", from: "shed", to: "nowhere", area: { x: [2, 6], z: [0.5, 2.9] }, begins: { x: 5, z: 2 }, settles: { x: 5, z: 2 } }];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["bad-geometry", "turns[0].begins"],
      ["unknown-reference", "turns[0].to"],
      ["bad-geometry", "turns[0].settles"],
    ]);
    const off = validateLevel(continuous((m) => ((m.turns as Record<string, unknown>[])[0]!.settles = { x: 5, z: 1.5 })));
    expect(off.problems.map((p) => [p.code, p.path, p.message])).toEqual([["bad-geometry", "turns[0].settles", 'In the side view of "lane" the turn settles on its lane, at z 2.']]);
  });

  it("refuses a change of view over a hazard, water or an encounter, or overlapping another turn", () => {
    const v = validateLevel(
      continuous((m) => {
        (m.hazards as Record<string, unknown>[])[0]!.area = { x: [3, 4], z: [1, 2] };
        (m.shapes as unknown[]).push({ id: "pond", at: [5, -0.5, 1], size: [1, 1, 1], water: true });
        m.encounters = [{ id: "crossing", area: { x: [5.5, 8], z: [1, 3] } }];
        (m.turns as unknown[]).push({ id: "again", from: "shed", to: "lane", area: { x: [5, 7], z: [1, 3] }, begins: { x: 3.9, z: 2 }, settles: { x: 6, z: 2 } });
      }),
    );
    const messages = v.problems.filter((p) => p.path === "turns[0].area").map((p) => p.message);
    expect(messages).toEqual([
      "A turn of the view is clear ground, but water at shapes[1] lies on it.",
      "A turn of the view is clear ground, but a hazard at hazards[0] lies on it.",
      "A turn of the view is clear ground, but an encounter at encounters[0] lies on it.",
    ]);
    expect(v.problems.some((p) => p.path === "turns[1].area" && p.message.startsWith("It overlaps the turn at turns[0]"))).toBe(true);
  });

  it("lets a turn within one view, as over a sill, cross a challenge", () => {
    const v = validateLevel(
      continuous((m) => {
        m.turns = [{ id: "into-the-shed", from: "yard", to: "shed", area: { x: [-1, 1], z: [1, 3] }, begins: { x: -0.5, z: 2 }, settles: { x: 0.5, z: 2 } }];
        m.encounters = [{ id: "inside", area: { x: [-2, 2], z: [0, 4] } }];
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("puts a checkpoint in a side view on its lane, where a restore puts Elli", () => {
    const v = validateLevel(continuous((m) => (m.checkpoints as unknown[]).push({ id: "on-the-lane", location: "lane", at: { x: 8, z: 1.4 } })));
    expect(v.problems.map((p) => [p.code, p.path, p.message])).toEqual([["bad-checkpoint", "checkpoints[1].at", 'In the side view of "lane" a checkpoint stands on its lane, at z 2.']]);
    expect(validateLevel(continuous((m) => (m.checkpoints as unknown[]).push({ id: "on-the-lane", location: "lane", at: { x: 8, z: 2 } }))).problems).toEqual([]);
  });

  it("keeps an encounter in one view", () => {
    const v = validateLevel(continuous((m) => (m.encounters = [{ id: "across", area: { x: [3, 6], z: [1, 3] } }])));
    expect(v.problems.map((p) => [p.code, p.path])).toContainEqual(["bad-geometry", "encounters[0].area"]);
  });
});

describe("lights and the local time", () => {
  it("passes an event's light and a landmark's", () => {
    const v = validateLevel(
      level((m) => {
        m.lights = [
          { id: "dusk", later: 1, active: () => false },
          { id: "shade", area: { x: [0, 2], z: [0, 2] }, dim: 0.4 },
          { id: "night-falls", time: "night", over: 45, area: { x: [2, 4], z: [2, 4] }, active: () => true },
        ];
        (m.variations as Record<string, unknown>[])[0]!.localTime = true;
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("refuses a time of day that comes in less than 10 seconds, or a pace for a shade alone", () => {
    const over = (light: Record<string, unknown>) => validateLevel(level((m) => (m.lights = [{ id: "dusk", active: () => false, ...light }]))).problems.map((p) => [p.code, p.path]);
    expect(over({ later: 1, over: 10 })).toEqual([]);
    for (const seconds of [9.9, 121, "20", NaN]) expect(over({ later: 1, over: seconds })).toEqual([["malformed", "lights[0].over"]]);
    expect(over({ dim: 0.3, over: 20 })).toEqual([["malformed", "lights[0].over"]]);
  });

  it("refuses a light with no event or landmark, an unknown or doubled time, or too deep a shade", () => {
    const v = validateLevel(
      level((m) => {
        m.lights = [{ id: "always", dim: 0.2 }, { id: "noon", time: "noon", area: { x: [0, 1], z: [0, 1] } }, { id: "both", time: "night", later: 1, active: () => true }, { id: "dark", dim: 0.95, area: { x: [9, 10], z: [9, 10] } }];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["malformed", "lights[0]"],
      ["malformed", "lights[1].time"],
      ["malformed", "lights[2].later"],
      ["malformed", "lights[3].dim"],
      ["bad-geometry", "lights[3].area"],
    ]);
  });

  it("checks a light's event on the initial state", () => {
    const v = validateLevel(level((m) => (m.lights = [{ id: "dusk", later: 1, active: () => "yes" }])));
    expect(problem(v, "behaviour-error")?.path).toBe("lights[0].active");
  });

  it("lets only the time of day follow the player's local time", () => {
    const v = validateLevel(level((m) => (m.variations = [{ id: "wind", scope: "playthrough", options: ["west"], default: "west", localTime: true }])));
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([["bad-variation", "variations[0].localTime"]]);
  });
});

describe("carrying and what it rules out", () => {
  const object = (m: Record<string, unknown>) => (m.objects as Record<string, unknown>[])[0]!;

  it("accepts what a carried thing rules out, and a consequential interaction", () => {
    const v = validateLevel(
      level((m) => {
        object(m).prevents = ["climb"];
        (m.interactions as Record<string, unknown>[])[0]!.consequential = true;
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("refuses an unknown restriction, one on a thing Elli can't carry, and a consequential that isn't true or false", () => {
    expect(problem(validateLevel(level((m) => (object(m).prevents = ["swim"]))), "malformed")?.path).toBe("objects[0].prevents");
    // A dive needs no ruling out, and can't be: she never swims with her hands full.
    expect(problem(validateLevel(level((m) => (object(m).prevents = ["dive"]))), "malformed")).toMatchObject({ path: "objects[0].prevents", message: expect.stringContaining('only "climb" can be') });
    expect(problem(validateLevel(level((m) => (object(m).keeps = true))), "malformed")?.path).toBe("objects[0].keeps");
    expect(problem(validateLevel(level((m) => Object.assign(object(m), { carry: false, keeps: () => true }))), "malformed")?.path).toBe("objects[0].keeps");
    const fixed = validateLevel(level((m) => Object.assign(object(m), { carry: false, prevents: ["climb"] })));
    expect(problem(fixed, "malformed")).toMatchObject({ path: "objects[0].prevents", message: expect.stringContaining("Only something Elli can carry") });
    expect(problem(validateLevel(level((m) => ((m.interactions as Record<string, unknown>[])[0]!.consequential = "yes"))), "malformed")?.path).toBe("interactions[0].consequential");
  });

  it("refuses a carryable thing that starts in water, or high above anything under it", () => {
    const wet = validateLevel(
      level((m) => {
        (m.shapes as unknown[]).push({ id: "tub", at: [1, 0.3, 1], size: [1, 0.6, 1], water: true });
      }),
    );
    expect(wet.problems).toEqual([{ code: "bad-initial-state", path: "begin", message: '"pail" can be carried but starts in water, where it would be lost.' }]);
    const high = validateLevel(level((m) => (object(m).at = { x: 1, z: 1, y: 2.5 })));
    expect(high.problems).toEqual([{ code: "bad-initial-state", path: "begin", message: '"pail" can be carried but starts out of reach of anything under it.' }]);
    // Her reach is Elli's: on her toes she takes a thing up to 1.35 m above the ground she stands on, where a grown woman's 1.9 m would not do.
    const at = (y: number) => validateLevel(level((m) => (object(m).at = { x: 1, z: 1, y }))).problems.map((p) => p.code);
    expect([1.3, 1.34, 1.36, 1.8].map(at)).toEqual([[], [], ["bad-initial-state"], ["bad-initial-state"]]);
  });

  it("refuses a checkpoint in water deep enough to swim in, where a restore with something in her hands would have her let go of it", () => {
    /** The test level with a pool `depth` metres deep sunk in its floor under the checkpoint, at (2, 2). */
    const pooled = (depth: number, change: (m: Record<string, unknown>) => void = () => {}) =>
      validateLevel(
        level((m) => {
          m.shapes = [
            { id: "floor-west", at: [0.5, -1, 2], size: [1, 2, 4] },
            { id: "floor-east", at: [3.5, -1, 2], size: [1, 2, 4] },
            { id: "pool-bed", at: [2, -1 - depth / 2, 2], size: [2, 2 - depth, 4] },
            { id: "pool", at: [2, -depth / 2, 2], size: [2, depth, 4], water: true },
          ];
          (m.objects as Record<string, unknown>[])[0]!.at = { x: 0.5, z: 1 };
          m.hazards = [];
          change(m);
        }),
      );
    // She swims from 0.83 m: a checkpoint in water she wades is fine, and one in deeper water is not.
    expect(pooled(0.5).problems).toEqual([]);
    expect(pooled(0.8).problems).toEqual([]);
    expect(pooled(0.9).problems).toEqual([{ code: "bad-checkpoint", path: "checkpoints[0].at", message: 'Restoring to "door" would put Elli in water deep enough to swim in, where she lets go of what she carries.' }]);
    // Nor with a basket on her arm, whatever there is to carry.
    const hung = (m: Record<string, unknown>) => {
      for (const o of m.objects as Record<string, unknown>[]) if (o.id !== "basket") delete o.carry;
      (m.objects as object[]).push(placeMade("berry-basket", { id: "basket", name: "pail", location: "shed", at: { x: 0.5, z: 3 }, state: "half-full" }).object);
      m.basket = { object: "basket", hung: ["half-full"] };
    };
    expect(pooled(0.6, hung).problems.map((p) => p.message)).toEqual(['Restoring to "door" would put Elli in water that the basket on her arm hangs in.']);
    expect(pooled(0.4, hung).problems).toEqual([]);
    // A checkpoint on a jetty over the same water stands dry.
    expect(pooled(1.5, (m) => (m.shapes as unknown[]).push({ id: "jetty", at: [2, -0.05, 2], size: [1, 0.1, 1] })).problems.map((p) => p.code)).toEqual([]);
    // With nothing to carry in the level, a checkpoint afloat costs her nothing, and stays.
    expect(pooled(1.5, (m) => ((m.objects as Record<string, unknown>[])[0]!.carry = false)).problems).toEqual([]);
  });
});

/** A small valid level with a yard, a room in it and a door in the room's south wall, with `change` applied. */
function withRoom(change: (m: Record<string, unknown>) => void = () => {}): Record<string, unknown> {
  return level((m) => {
    m.locations = [
      { id: "yard", name: "shed", kind: "exterior", view: "iso", area: { x: [-6, 10], z: [-6, 10] } },
      { id: "shed", name: "shed", kind: "interior", view: "iso", distance: 0.8, area: { x: [0, 4], z: [0, 4] }, doors: ["hatch"], needs: ["library:house_oven_stove"] },
    ];
    m.shapes = [{ id: "ground", at: [2, -0.1, 2], size: [16, 0.2, 16] }];
    m.objects = [
      { id: "pail", name: "pail", asset: "library:item_wooden_barrel", carry: true, location: "shed", at: { x: 1, z: 1 } },
      { id: "hatch", name: "pail", location: "shed", at: { x: 2, z: 4, y: 0.7 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0.35, 0], size: [1, 2, 0.08] }] },
    ];
    m.interactions = [
      { id: "fill", target: { object: "pail" }, prompt: "fill", act: () => ({ say: "full", end: "filled" }) },
      { id: "open-hatch", target: { object: "hatch" }, prompt: "fill", act: () => ({ objects: { hatch: { state: "open" } } }) },
    ];
    m.hazards = [];
    change(m);
  });
}
const room = (m: Record<string, unknown>) => (m.locations as Record<string, unknown>[])[1]!;
const hatch = (m: Record<string, unknown>) => (m.objects as Record<string, unknown>[])[1]!;

describe("doors and interiors", () => {
  it("passes a room with a door in its wall and a model it needs", () => {
    expect(validateLevel(withRoom()).problems).toEqual([]);
  });

  it("gives doors and needs to interiors only, and needs a door to a room that needs models", () => {
    expect(codes(validateLevel(withRoom((m) => ((m.locations as Record<string, unknown>[])[0]!.doors = ["hatch"]))))).toContain("bad-door");
    expect(codes(validateLevel(withRoom((m) => delete room(m).doors)))).toEqual(["bad-door"]);
    expect(codes(validateLevel(withRoom((m) => (room(m).needs = ["library:no_such_model"]))))).toEqual(["missing-asset"]);
    expect(codes(validateLevel(withRoom((m) => (room(m).doors = ["nothing"]))))).toEqual(["unknown-reference"]);
  });

  it("needs a door written shut, of boxes, that can't be carried and belongs to one room", () => {
    expect(problem(validateLevel(withRoom((m) => (hatch(m).state = "open"))), "bad-door")?.message).toMatch(/written shut/);
    expect(codes(validateLevel(withRoom((m) => (hatch(m).carry = true))))).toEqual(["bad-door"]);
    expect(codes(validateLevel(withRoom((m) => (hatch(m).solidIn = undefined))))).toEqual(["bad-door"]);
    const twice = validateLevel(
      withRoom((m) => {
        (m.locations as Record<string, unknown>[]).push({ id: "loft", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [4, 6] }, doors: ["hatch"] });
      }),
    );
    expect(problem(twice, "bad-door")?.message).toMatch(/already a door/);
  });

  it("refuses a door that gives, spends or leaves, a door outside the room's wall, and nowhere to stand outside it", () => {
    expect(codes(validateLevel(withRoom((m) => ((m.interactions as Record<string, unknown>[])[1]!.consequential = true))))).toEqual(["bad-door"]);
    expect(problem(validateLevel(withRoom((m) => (hatch(m).at = { x: 2, z: 2, y: 0.7 }))), "bad-door")?.message).toMatch(/isn't in a wall/);
    // Outside the door, a hazard where Elli would be put.
    expect(problem(validateLevel(withRoom((m) => (m.hazards = [{ id: "puddle", area: { x: [1, 3], z: [4.6, 6] }, fail: "wet" }]))), "bad-door")?.message).toMatch(/can't stand/);
  });

  it("refuses a door between two rooms in a wall that goes from either, and takes it in one that stays or leads outside", () => {
    // The room's south wall, with the door in it, on the camera's side; and a second room beyond it, or none.
    const south = (hiddenFrom: string[], beyond = true) => (m: Record<string, unknown>) => {
      const wall = (id: string, x: number) => ({ id, at: [x, 1.2, 4], size: [1.5, 2.4, 0.2], ...(hiddenFrom.length ? { hiddenFrom } : {}) });
      (m.shapes as unknown[]).push(wall("south-a", 0.75), wall("south-b", 3.25));
      if (beyond) (m.locations as unknown[]).push({ id: "store", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [4, 8] } });
    };
    for (const from of ["shed", "store"]) expect(problem(validateLevel(withRoom(south([from]))), "bad-door")?.message, from).toMatch(new RegExp(`a wall hidden from "${from}".*leave the doorway open`));
    expect(validateLevel(withRoom(south([]))).problems).toEqual([]);
    expect(validateLevel(withRoom(south(["shed"], false))).problems).toEqual([]);
  });

  it("puts the spot outside a side view's door on its lane, and refuses a door that leads nowhere from it", () => {
    const side = (lane: number) => (m: Record<string, unknown>) => {
      for (const l of m.locations as Record<string, unknown>[]) Object.assign(l, { view: "side", lane });
      m.checkpoints = [{ id: "door", location: "shed", at: { x: 2, z: lane } }];
    };
    // The lane runs through the room, and the door is in a wall along it: outside it, Elli would be back inside.
    const v = validateLevel(withRoom(side(2)));
    expect(codes(v)).toEqual(["bad-door"]);
    expect(problem(v, "bad-door")?.message).toMatch(/no other location/);
  });

  it("still accepts fades, which no longer does anything, checks it, and refuses a checkpoint partway through a turn, as on a sill", () => {
    expect(validateLevel(withRoom((m) => ((hatch(m).fades = false), ((m.shapes as Record<string, unknown>[])[0]!.fades = true)))).problems).toEqual([]);
    expect(codes(validateLevel(withRoom((m) => (hatch(m).fades = "no"))))).toEqual(["malformed"]);
    expect(codes(validateLevel(withRoom((m) => ((m.shapes as Record<string, unknown>[])[0]!.fades = 0))))).toEqual(["malformed"]);
    const sill = { id: "sill", from: "yard", to: "shed", area: { x: [1.4, 2.6], z: [2.6, 4.2] }, begins: { x: 2, z: 4.1 }, settles: { x: 2, z: 2.7 } };
    expect(validateLevel(withRoom((m) => (m.turns = [sill]))).problems).toEqual([]);
    const v = validateLevel(withRoom((m) => ((m.turns = [sill]), (m.checkpoints = [{ id: "door", location: "shed", at: { x: 2, z: 3.4 } }]))));
    expect(codes(v)).toEqual(["bad-checkpoint"]);
    expect(problem(v, "bad-checkpoint")?.message).toMatch(/partway through the turn/);
  });
});

describe("guidance, watchers and what a variation may change", () => {
  const owl = { id: "owl", name: "shed", location: "shed", path: [{ x: 3, z: 1 }, { x: 3, z: 1 }], speed: 0.1, boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }] };
  /** The small level with a step to guide, a clue, a guide and a discovery. */
  const guided = (change: (m: Record<string, unknown>) => void = () => {}) =>
    level((m) => {
      m.encounters = [{ id: "fill-it", area: { x: [0, 4], z: [0, 4] } }];
      m.shapes = [...(m.shapes as unknown[]), { id: "mark", at: [1, 0.05, 2], size: [0.2, 0.1, 0.2], solid: false, glow: "#ffcc66" }, { id: "wall", at: [2, 0.5, 3], size: [0.2, 1, 0.4] }];
      m.guidance = {
        guides: [{ id: "wren", boxes: [{ at: [0, 0.1, 0], size: [0.1, 0.1, 0.2] }], path: [{ x: 0.5, z: 0.5 }, { x: 1, z: 1.5 }], leave: [{ x: 0.5, z: 3.5 }], speed: 2 }],
        steps: [
          {
            id: "to-pail",
            objective: "fill-it",
            target: { object: "pail" },
            clue: ["mark"],
            stir: { location: "shed", at: { x: 1, z: 1.4 } },
            guides: ["wren"],
            discoveries: [{ id: "corner", area: { x: [0, 1], z: [3, 4] } }],
          },
        ],
      };
      change(m);
    });
  const guidance = (m: Record<string, unknown>) => m.guidance as { guides: Record<string, unknown>[]; steps: Record<string, unknown>[]; timing?: unknown };

  it("passes a level's guidance, a glowing box, a watcher with eyes and a mover that waits for it", () => {
    const v = validateLevel(
      guided((m) => {
        m.movers = [
          { ...owl, eyes: { boxes: [{ at: [0, 0.3, 0.15], size: [0.05, 0.05, 0.02], glow: "#ffd25a" }], open: 2, shut: 3 }, catches: { reach: 2, fail: "wet", moving: true, harmless: true } },
          { id: "mouse", name: "shed", location: "shed", path: [{ x: 0.5, z: 2 }, { x: 3.5, z: 2 }], speed: 1, waits: "owl", boxes: [{ at: [0, 0.05, 0], size: [0.1, 0.1, 0.2] }] },
        ];
      }),
    );
    expect(v.problems).toEqual([]);
  });

  it("refuses a cue for a step the level lacks, a guide or clue it doesn't have, and a target nothing ever offers", () => {
    const v = validateLevel(
      guided((m) => {
        const g = guidance(m);
        g.steps.push({ id: "elsewhere", objective: "no-such-step", target: { object: "pail" }, clue: ["nothing"], stir: { location: "shed", at: { x: 1, z: 1 } }, guides: ["no-guide"] });
        g.steps.push({ id: "to-mark", objective: "fill-it", target: { object: "lid" }, clue: [], stir: { location: "shed", at: { x: 1, z: 1 } }, guides: [], discoveries: [{ id: "late", when: () => true, after: 3 }] });
        m.objects = [...(m.objects as unknown[]), { id: "lid", name: "pail", location: "shed", at: { x: 2, z: 1 }, boxes: [{ at: [0, 0.05, 0], size: [0.3, 0.1, 0.3] }] }];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["unknown-reference", "guidance.steps[1].objective"],
      ["unknown-reference", "guidance.steps[1].clue"],
      ["unknown-reference", "guidance.steps[1].guides"],
      ["bad-guidance", "guidance.steps[2].target"],
      ["bad-guidance", "guidance.steps[2].clue"],
      ["bad-guidance", "guidance.steps[2].discoveries[0].after"],
    ]);
  });

  it("refuses a guide's way through a wall, over a hazard or outside every location, and a stop beyond its way", () => {
    const v = validateLevel(
      guided((m) => {
        const wren = guidance(m).guides[0]!;
        wren.path = [{ x: 0.5, z: 0.5 }, { x: 1, z: 2.5 }, { x: 3, z: 3.5 }, { x: 3.5, z: 3.2 }];
        wren.stops = [7];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([["bad-guidance", "guidance.guides[0].stops"]]);
    const walls = validateLevel(guided((m) => (guidance(m).guides[0]!.path = [{ x: 0.5, z: 0.5 }, { x: 1, z: 2.5 }, { x: 3, z: 3.5 }, { x: 3.5, z: 3.2 }])));
    expect(walls.problems.map((p) => [p.code, p.path, p.message])).toEqual([
      ["bad-guidance", "guidance.guides[0].path[2]", '"wren" would run from (1, 2.5) to (3, 3.5) through "wall".'],
      ["bad-guidance", "guidance.guides[0].path[3]", '"wren" would run from (3, 3.5) to (3.5, 3.2) over the hazard "puddle".'],
      ["bad-guidance", "guidance.guides[0].leave[0]", '"wren" would run from (3.5, 3.2) to (0.5, 3.5) over the hazard "puddle".'],
    ]);
    for (const waits of [0, "long"]) expect(validateLevel(guided((m) => Object.assign(guidance(m).guides[0]!, { waits }))).problems.map((p) => [p.code, p.path])).toEqual([["bad-geometry", "guidance.guides[0].waits"]]);
    // A bird flies over both.
    expect(validateLevel(guided((m) => Object.assign(guidance(m).guides[0]!, { flies: true, path: [{ x: 1, z: 2.5, y: 1.5 }, { x: 3.5, z: 3.5, y: 1.5 }], leave: [{ x: 0.5, z: 3.5, y: 1.5 }] }))).problems).toEqual([]);
    // Only a bird lands.
    for (const lands of [true, "often"]) expect(validateLevel(guided((m) => Object.assign(guidance(m).guides[0]!, { lands }))).problems.map((p) => [p.code, p.path])).toEqual([["malformed", "guidance.guides[0].lands"]]);
    const outside = validateLevel(guided((m) => (guidance(m).guides[0]!.leave = [{ x: 9, z: 9 }])));
    expect(codes(outside)).toEqual(["bad-geometry"]);
    // A hazard narrower than any sampling, across the way, is still found.
    const crack = validateLevel(guided((m) => ((m.hazards as unknown[]).push({ id: "crack", area: { x: [0.69, 0.71], z: [0, 4] }, fail: "wet" }))));
    expect(crack.problems.map((p) => [p.path, p.message])).toEqual([
      ["guidance.guides[0].path[1]", '"wren" would run from (0.5, 0.5) to (1, 1.5) over the hazard "crack".'],
      ["guidance.guides[0].leave[0]", '"wren" would run from (1, 1.5) to (0.5, 3.5) over the hazard "crack".'],
    ]);
  });

  it("keeps the cues' timings in order", () => {
    expect(validateLevel(guided((m) => (guidance(m).timing = { stir: 20, guide: 15 }))).problems.map((p) => p.code)).toEqual(["bad-guidance"]);
    expect(codes(validateLevel(guided((m) => (guidance(m).timing = { grace: -1, wait: 3 }))))).toEqual(["bad-guidance", "malformed"]);
    expect(validateLevel(guided((m) => (guidance(m).timing = { stir: 10, postpone: 0 }))).problems).toEqual([]);
  });

  it("asks a step's and a discovery's checks about the initial state", () => {
    const v = validateLevel(
      guided((m) => {
        const step = guidance(m).steps[0]!;
        step.when = () => {
          throw new Error("no");
        };
        step.discoveries = [{ id: "corner", when: () => "yes" }];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["behaviour-error", "guidance.steps[0].when"],
      ["behaviour-error", "guidance.steps[0].discoveries[0].when"],
    ]);
  });

  it("refuses a variation that would change an essential character, or that changes what it doesn't list", () => {
    const keeper = { id: "keeper", name: "shed", asset: "library:human_king", location: "shed", at: { x: 3, z: 1 } };
    const moved = (changes: string[]) =>
      level((m) => {
        m.actors = [keeper];
        m.variations = [{ id: "pail-spot", scope: "playthrough", options: ["left", "right"], default: "left", changes }];
        m.begin = (ctx: { variation: Record<string, string> }) => (ctx.variation["pail-spot"] === "right" ? { objects: { pail: { place: { location: "shed", x: 2.5, z: 1 } } } } : {});
      });
    expect(validateLevel(moved(["pail"])).problems).toEqual([]);
    expect(validateLevel(moved([])).problems.map((p) => [p.code, p.message])).toEqual([["bad-variation", '"pail" starts differently, though "pail-spot" doesn\'t list it in its changes, with pail-spot right.']]);
    expect(validateLevel(moved(["pail", "keeper", "nothing"])).problems.map((p) => p.message)).toEqual([
      '"keeper" is an actor, an essential character, which no variation changes.',
      '"nothing" isn\'t a mover or an object, which a variation may change.',
    ]);
    // A mover's catch too: one that catches only in one option must be listed.
    const enemy = (changes: string[]) =>
      level((m) => {
        m.variations = [{ id: "dog", scope: "playthrough", options: ["tied", "loose"], default: "tied", changes }];
        m.movers = [{ ...owl, catches: { reach: 1, fail: "wet", active: (ctx: { variation: Record<string, string> }) => ctx.variation.dog === "loose" } }];
      });
    expect(codes(validateLevel(enemy([])))).toEqual(["bad-variation"]);
    expect(validateLevel(enemy(["owl"])).problems).toEqual([]);
  });

  it("holds a listed variation to its changes in every combination, solved work and facts included", () => {
    // Moving the pail may not also solve the step, or set a fact that changes the challenge.
    const solving = level((m) => {
      m.encounters = [{ id: "fill-it", area: { x: [0, 4], z: [0, 4] } }];
      m.variations = [{ id: "pail-spot", scope: "playthrough", options: ["left", "right"], default: "left", changes: ["pail"] }];
      m.begin = (ctx: { variation: Record<string, string> }) => (ctx.variation["pail-spot"] === "right" ? { objects: { pail: { place: { location: "shed", x: 2.5, z: 1 } } }, solve: "fill-it", facts: { easy: true } } : {});
    });
    expect(validateLevel(solving).problems.map((p) => p.message)).toEqual([
      'The facts start differently, though "pail-spot" may change only movers and objects, with pail-spot right.',
      'Solved work starts differently, though "pail-spot" may change only movers and objects, with pail-spot right.',
    ]);
    // A change only in combination with another variation's option, one that lists nothing, is caught too.
    const mixed = level((m) => {
      m.variations = [
        { id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" },
        { id: "pail-spot", scope: "playthrough", options: ["left", "right"], default: "left", changes: [] },
      ];
      m.begin = (ctx: { variation: Record<string, string> }) =>
        ctx.variation["pail-spot"] === "right" && ctx.variation.time === "evening" ? { objects: { pail: { place: { location: "shed", x: 2.5, z: 1 } } } } : {};
    });
    expect(validateLevel(mixed).problems.map((p) => p.message)).toEqual(['"pail" starts differently, though "pail-spot" doesn\'t list it in its changes, with time evening, pail-spot right.']);
  });

  it("refuses eyes without a rhythm, and a mover that waits for one without eyes", () => {
    const v = validateLevel(
      level((m) => {
        m.movers = [
          { ...owl, eyes: { boxes: [], open: 0, shut: 3 } },
          { ...owl, id: "mouse", waits: "pail" },
          { ...owl, id: "vole", waits: "vole", catches: { reach: 1, fail: "wet", moving: "yes" } },
        ];
      }),
    );
    expect(v.problems.map((p) => [p.code, p.path])).toEqual([
      ["malformed", "movers[0].eyes"],
      ["bad-geometry", "movers[0].eyes.boxes"],
      ["malformed", "movers[2].catches.moving"],
      ["unknown-reference", "movers[1].waits"],
      ["unknown-reference", "movers[2].waits"],
    ]);
  });
});

describe("companions, arrivals and staged moments", () => {
  /** The small level's shed and a yard with a lane beyond it, with two companions, an arrival and a moment they act. */
  const joined = (change: (m: Record<string, unknown>) => void = () => {}) =>
    level((m) => {
      m.locations = [
        { id: "shed", name: "shed", kind: "interior", view: "iso", area: { x: [0, 4], z: [0, 4] } },
        { id: "lane", name: "shed", kind: "exterior", view: "side", lane: 2, area: { x: [4, 16], z: [0, 4] } },
      ];
      m.shapes = [{ id: "floor", at: [8, -0.1, 2], size: [16, 0.2, 4] }];
      m.checkpoints = [{ id: "door", location: "shed", at: { x: 2, z: 2 } }, { id: "far-end", location: "lane", at: { x: 12, z: 2 } }];
      m.companions = [
        { id: "ash", name: "shed", asset: "library:human_king" },
        { id: "birch", name: "shed", asset: "made:man-young", height: 1.5, starts: "waiting", waits: { location: "lane", x: 8, z: 0.8 } },
      ];
      m.arrivals = [{ id: "at-the-end", area: { x: [14, 16], z: [0, 4] }, landed: true, act: () => ({ stage: "they-leap", companions: { ash: { doing: "away" }, birch: { doing: "away" } } }) }];
      m.moments = [{ id: "they-leap", beats: [{ seconds: 1, say: "wet", walk: { ash: { x: 10, z: 0.8 } } }, { seconds: 1, leap: { ash: { x: 2, z: 0 }, birch: { x: 2, z: 0, height: 0.8 } }, vanish: ["ash", "birch"] }] }];
      change(m);
    });
  type Loose = Record<string, unknown>;
  const at = (m: Loose, key: string, i = 0) => (m[key] as Loose[])[i]!;
  const beat = (m: Loose, j = 0) => (at(m, "moments").beats as Loose[])[j]!;
  const found = (change: (m: Loose) => void) => validateLevel(joined(change)).problems.map((p) => [p.code, p.path]);

  it("passes companions with room at every checkpoint, an arrival and a moment that finishes", () => {
    expect(validateLevel(joined()).problems).toEqual([]);
  });

  it("refuses a companion that isn't a figure, has no name, or starts as nothing the runtime knows", () => {
    expect(found((m) => (at(m, "companions").asset = "library:item_wooden_barrel"))).toEqual([["missing-asset", "companions[0].asset"]]);
    expect(found((m) => (at(m, "companions").name = "nobody"))).toContainEqual(["missing-string", "companions[0].name"]);
    expect(found((m) => (at(m, "companions").starts = "asleep"))).toContainEqual(["bad-companion", "companions[0].starts"]);
    expect(found((m) => (at(m, "companions").starts = "waiting"))).toContainEqual(["bad-companion", "companions[0].waits"]);
    expect(found((m) => (at(m, "companions").id = "pail"))).toContainEqual(["duplicate-id", "companions[0].id"]);
    expect(found((m) => (at(m, "companions").walks = "always"))).toEqual([["malformed", "companions[0].walks"]]);
    expect(found((m) => (at(m, "companions").walks = true))).toEqual([]);
    for (const wades of [-0.1, 0.4, "deep"]) expect(found((m) => (at(m, "companions").wades = wades))).toEqual([["bad-geometry", "companions[0].wades"]]);
    expect(found((m) => (at(m, "companions").wades = 0.05))).toEqual([]);
  });

  it("takes one that starts asleep or seated, and refuses what it can't do, or doesn't start waiting for", () => {
    const seat = { x: 8, y: 0.4, z: 0.6, yaw: 0 };
    const stays = (how: unknown) => found((m) => (at(m, "companions", 1).stays = how));
    expect(stays({ sit: seat })).toEqual([]);
    expect(stays({ does: "stand" })).toEqual([]);
    expect(stays({ does: "melts" })).toEqual([["unknown-reference", "companions[1].stays"]]);
    expect(stays({ sit: seat, does: "stand" })).toEqual([["unknown-reference", "companions[1].stays"]]);
    expect(stays("asleep")).toContainEqual(["malformed", "companions[1].stays"]);
    expect(found((m) => (at(m, "companions").stays = { sit: seat }))).toContainEqual(["bad-companion", "companions[0].stays"]);
    const started = startLevel(joined((m) => (at(m, "companions", 1).stays = { sit: seat })) as unknown as LevelModule);
    expect(started.ok && started.state.world.companions!.birch).toEqual({ doing: "waiting", place: { location: "lane", x: 8, z: 0.8 }, stays: { sit: seat } });
  });

  it("refuses a checkpoint without room beside it for everyone", () => {
    // The lane's end walled into a cell that holds Elli and nobody else.
    const cell = (m: Loose) =>
      (m.shapes = [...(m.shapes as unknown[]), { id: "west", at: [11.2, 1, 2], size: [0.4, 2, 4] }, { id: "east", at: [12.8, 1, 2], size: [0.4, 2, 4] }, { id: "north", at: [12, 1, 1.2], size: [2, 2, 0.4] }, { id: "south", at: [12, 1, 2.8], size: [2, 2, 0.4] }]);
    const v = validateLevel(joined(cell));
    expect(problem(v, "bad-companion")).toMatchObject({ path: "checkpoints[1].at" });
    expect(problem(v, "bad-companion")!.message).toMatch(/"ash", "birch"/);
  });

  it("refuses a companion that waits in a wall, over a hazard, outside or on Elli's lane", () => {
    const waits = (p: Loose) => found((m) => (at(m, "companions", 1).waits = { location: "lane", ...p }));
    expect(waits({ x: 8, z: 2 })).toEqual([["bad-companion", "companions[1].waits"]]);
    expect(waits({ x: 40, z: 2 })).toHaveLength(1);
    expect(found((m) => (m.shapes = [...(m.shapes as unknown[]), { id: "block", at: [8, 1, 0.8], size: [1, 2, 1] }]))).toEqual([["bad-companion", "companions[1].waits"]]);
    expect(found((m) => (m.hazards = [{ id: "puddle", area: { x: [7, 9], z: [0, 1.2] }, fail: "wet" }]))).toEqual([["bad-companion", "companions[1].waits"]]);
  });

  it("refuses an arrival nowhere in the level, without an act, or that names what the level lacks", () => {
    expect(found((m) => (at(m, "arrivals").area = { x: [50, 52], z: [0, 4] }))).toEqual([["bad-geometry", "arrivals[0].area"]]);
    expect(found((m) => delete at(m, "arrivals").act)).toEqual([["malformed", "arrivals[0].act"]]);
    // What happens every time has to say when it can, or it would never stop.
    expect(found((m) => (at(m, "arrivals").again = true))).toEqual([["malformed", "arrivals[0].again"]]);
    expect(found((m) => Object.assign(at(m, "arrivals"), { again: true, active: () => true }))).toEqual([]);
    for (const [outcome, what] of [
      [{ stage: "no-moment" }, /moment "no-moment"/],
      [{ companions: { oak: { doing: "away" } } }, /companion "oak"/],
      [{ checkpoint: "nowhere" }, /checkpoint "nowhere"/],
      [{ objects: { lid: { state: "open" } } }, /object "lid"/],
      [{ end: "none" }, /ending "none"/],
    ] as const) {
      const v = validateLevel(joined((m) => (at(m, "arrivals").act = () => outcome)));
      expect(v.problems).toEqual([expect.objectContaining({ code: "unknown-reference", path: "arrivals[0].act", message: expect.stringMatching(what) })]);
    }
  });

  it("refuses an interaction, and a companion's place or doorway, that names what the level lacks", () => {
    const missing = (change: (m: Loose) => void) => validateLevel(joined(change)).problems.map((p) => [p.code, p.path, p.message]);
    const nowhere = { location: "attic", x: 1, z: 1 };
    for (const companions of [{ ash: { doing: "waiting", place: nowhere } }, { ash: { doing: "following", from: nowhere } }]) {
      expect(missing((m) => (at(m, "arrivals").act = () => ({ companions })))).toEqual([["unknown-reference", "arrivals[0].act", expect.stringMatching(/location "attic"/)]]);
    }
    const does = (outcome: Loose) => missing((m) => (m.interactions = [{ id: "whistle", target: { place: { location: "shed", x: 1, z: 1 } }, prompt: "shed", act: () => outcome }]));
    expect(does({ stage: "they-leap" })).toEqual([]);
    expect(does({ stage: "no-moment" })).toEqual([["unknown-reference", "interactions[0].act", expect.stringMatching(/moment "no-moment"/)]]);
    expect(does({ companions: { oak: { doing: "away" } } })).toEqual([["unknown-reference", "interactions[0].act", expect.stringMatching(/companion "oak"/)]]);
    expect(does({ companions: { ash: { doing: "waiting", place: nowhere } } })).toEqual([["unknown-reference", "interactions[0].act", expect.stringMatching(/location "attic"/)]]);
  });

  it("asks an arrival's rules with Elli in its area, as play does", () => {
    expect(found((m) => (at(m, "arrivals").active = (ctx: { at: { x: number } | null }) => ctx.at!.x > 13))).toEqual([]);
    const seen: unknown[] = [];
    found((m) => (at(m, "arrivals").act = (ctx: { at: unknown }) => (seen.push(ctx.at), {})));
    expect(seen[0]).toEqual({ location: "lane", x: 15, z: 2 });
  });

  it("refuses two that come in on the same spot at once", () => {
    const enter = (birch: Loose) => found((m) => (beat(m).enter = { ash: { x: 10, z: 0.8 }, birch }));
    expect(enter({ x: 10.2, z: 0.8 })).toEqual([["bad-moment", "moments[0].beats[0].enter.birch"]]);
    expect(enter({ x: 11, z: 0.8 })).toEqual([]);
  });

  it("refuses a moment that can't finish, or holds Elli longer than any may", () => {
    expect(found((m) => (at(m, "moments").beats = []))).toEqual([["bad-moment", "moments[0].beats"]]);
    for (const seconds of [0, -1, Infinity, NaN, undefined, "2"]) expect(found((m) => (beat(m).seconds = seconds))).toEqual([["bad-moment", "moments[0].beats[0].seconds"]]);
    expect(found((m) => (beat(m).seconds = 25))).toEqual([["bad-moment", "moments[0].beats"]]);
  });

  it("refuses a beat for a companion the level lacks, or that has one walk and leap at once, or stand where it can't", () => {
    expect(found((m) => (beat(m, 1).vanish = ["oak"]))).toEqual([["unknown-reference", "moments[0].beats[1].vanish[0]"]]);
    expect(found((m) => (beat(m).enter = { oak: { x: 10, z: 0.8 } }))).toEqual([["unknown-reference", "moments[0].beats[0].enter.oak"]]);
    expect(found((m) => (beat(m, 1).walk = { ash: { x: 10, z: 0.8 } }))).toEqual([["bad-moment", "moments[0].beats[1].leap.ash"]]);
    expect(found((m) => (beat(m).say = "nothing"))).toContainEqual(["missing-string", "moments[0].beats[0].say"]);
    // On her lane, and in a wall.
    expect(found((m) => (beat(m).walk = { ash: { x: 10, z: 2 } }))).toEqual([["bad-moment", "moments[0].beats[0].walk.ash"]]);
    expect(found((m) => (m.shapes = [...(m.shapes as unknown[]), { id: "block", at: [10, 1, 0.8], size: [0.5, 2, 1] }]))).toEqual([["bad-moment", "moments[0].beats[0].walk.ash"]]);
  });

  it("has a beat have Elli do something where she stands, with empty hands and nothing else to do", () => {
    const of = (...elli: Loose[]) => found((m) => ((at(m, "moments").beats as unknown[]) = elli.map((e) => ({ seconds: 1, ...e }))));
    expect(of({ elli: { does: "hem" } }, {}, { elli: { does: null } }, { elli: { does: "beckon", face: { x: 12, z: 3 } } })).toEqual([]);
    expect(of({ elli: { does: "bow" } })).toEqual([["malformed", "moments[0].beats[0].elli.does"]]);
    const onto = { area: { x: [11, 13], z: [2, 4] }, y: 0.4 };
    expect(of({ elli: { does: "hem" } }, { elli: { onto } })).toEqual([["bad-moment", "moments[0].beats[1].elli.does"]]);
    expect(of({ elli: { does: "hem" } }, { elli: { does: null, onto } })).toEqual([]);
    expect(of({ elli: { does: "beckon" } }, { elli: { onto } })).toEqual([]);
  });

  it("has a beat turn companions and Elli to water, into a water whose height it knows", () => {
    const of = (extra: Loose) => found((m) => Object.assign(beat(m), extra));
    const pool = { x: 12, y: -0.1, z: 3 };
    expect(of({ clear: ["ash"], melt: { birch: pool }, elli: { clear: true, melt: pool } })).toEqual([]);
    expect(of({ clear: "ash" })).toEqual([["malformed", "moments[0].beats[0].clear"]]);
    expect(of({ clear: ["oak"] })).toEqual([["unknown-reference", "moments[0].beats[0].clear[0]"]]);
    expect(of({ melt: ["ash"] })).toContainEqual(["malformed", "moments[0].beats[0].melt"]);
    expect(of({ melt: { oak: pool } })).toEqual([["unknown-reference", "moments[0].beats[0].melt.oak"]]);
    expect(of({ melt: { ash: { x: 12, z: 3 } } })).toEqual([["bad-geometry", "moments[0].beats[0].melt.ash"]]);
    expect(of({ elli: { melt: { x: 12, z: 3 } } })).toEqual([["bad-geometry", "moments[0].beats[0].elli.melt"]]);
    expect(of({ elli: { clear: "yes" } })).toEqual([["malformed", "moments[0].beats[0].elli.clear"]]);
  });

  it("has only an arrival by hanging take a time to hang, and no longer than a moment", () => {
    const hung = (extra: Loose) =>
      found((m) => {
        (m.shapes as unknown[]).push({ id: "bough", at: [14.5, 2.25, 2], size: [1, 0.1, 0.1], grip: "branch" });
        const { landed: _, ...by } = at(m, "arrivals");
        m.arrivals = [{ ...by, ...extra }];
      });
    expect(hung({ hangs: "bough", hangsFor: 5 })).toEqual([]);
    expect(hung({ hangsFor: 5 })).toEqual([["malformed", "arrivals[0].hangsFor"]]);
    for (const hangsFor of [0, -1, 60, "5"]) expect(hung({ hangs: "bough", hangsFor })).toEqual([["bad-geometry", "arrivals[0].hangsFor"]]);
    // One that waits a while says for how long, and by hanging it has a time of its own.
    expect(hung({ after: 5 })).toEqual([]);
    for (const after of [0, -1, "5"]) expect(hung({ after })).toEqual([["malformed", "arrivals[0].after"]]);
    expect(hung({ hangs: "bough", after: 5 })).toEqual([["malformed", "arrivals[0].after"]]);
  });

  it("lets a beat change what an object shows and where Elli looks, and nothing else of theirs", () => {
    const of = (extra: Loose) => found((m) => Object.assign(beat(m), extra));
    expect(of({ objects: { pail: { state: "tipped" } }, elli: { face: { x: 10, y: 1, z: 2 } } })).toEqual([]);
    expect(of({ objects: { lid: { state: "open" } } })).toEqual([["unknown-reference", "moments[0].beats[0].objects.lid"]]);
    expect(of({ objects: ["pail"] })).toEqual([["malformed", "moments[0].beats[0].objects"]]);
    for (const change of [{}, { state: 1 }, "tipped", { state: "tipped", place: "gone" }, { state: "tipped", yaw: 90 }]) expect(of({ objects: { pail: change } })).toEqual([["malformed", "moments[0].beats[0].objects.pail"]]);
    expect(of({ elli: {} })).toEqual([["bad-geometry", "moments[0].beats[0].elli.face"]]);
    expect(of({ elli: { face: { x: 1 } } })).toEqual([["bad-geometry", "moments[0].beats[0].elli.face"]]);
    for (const elli of ["face", { face: { x: 1, z: 1 }, walk: { x: 2, z: 2 } }]) expect(of({ elli })).toEqual([["malformed", "moments[0].beats[0].elli"]]);
  });

  it("lets a beat have her step off ground and wait for it, and refuses it with a seat or with nowhere to go", () => {
    const of = (extra: Loose) => found((m) => Object.assign(beat(m), extra));
    const hers = "moments[0].beats[0].elli.leaves";
    const leaves = { x: [9, 10], z: [1, 3] };
    expect(of({ elli: { leaves } })).toEqual([]);
    expect(of({ elli: { face: { x: 9, z: 2 }, leaves }, walk: undefined, waits: 3 })).toEqual([]);
    expect(of({ elli: { face: { x: 9, z: 2 } }, walk: undefined, waits: 3 })).toEqual([["bad-moment", "moments[0].beats[0].waits"]]);
    for (const bad of [{ x: [10, 9], z: [1, 3] }, { x: [9, 10] }, "door"]) expect(of({ elli: { leaves: bad } })).toEqual([["bad-geometry", hers]]);
    expect(of({ elli: { leaves, sit: { x: 9, y: 0.3, z: 2, yaw: 0 } } })).toContainEqual(["bad-moment", hers]);
    // From its middle the whole of it is farther than she looks.
    expect(of({ elli: { leaves: { x: [0, 16], z: [0, 4] } } })).toEqual([["bad-moment", hers]]);
  });

  it("lets a beat have her get up onto something low, by itself", () => {
    const of = (extra: Loose) => found((m) => Object.assign(beat(m), extra));
    const hers = "moments[0].beats[0].elli.onto";
    const onto = { area: { x: [9, 10], z: [1, 3] }, y: 0.2 };
    expect(of({ elli: { onto } })).toEqual([]);
    expect(of({ elli: { face: { x: 9, z: 2 }, onto } })).toEqual([]);
    for (const bad of ["raft", { area: onto.area }, { y: 0.2 }]) expect(of({ elli: { onto: bad } }).map(([, path]) => path!.startsWith(hers))).toEqual([true]);
    expect(of({ elli: { onto, leaves: { x: [9, 10], z: [1, 3] } } })).toContainEqual(["bad-moment", hers]);
  });

  it("lets a beat have her haul at a sweep or be taken by one, and shake the place, and refuses what is none", () => {
    const rope = { id: "rope", name: "t", location: "lane", root: { x: 5, y: 0.25, z: 2 }, length: 2, from: 60, to: 120 };
    const of = (extra: Loose) => found((m) => (Object.assign(beat(m), extra), (m.sweeps = [rope]))).filter(([, path]) => path!.startsWith("moments"));
    const hers = "moments[0].beats[0].elli";
    for (const elli of [{ haul: { sweep: "rope" } }, { haul: { sweep: "rope", hard: true }, face: { x: 10, z: 2 } }, { haul: null }, { taken: "rope" }]) expect(of({ elli })).toEqual([]);
    expect(of({ elli: { haul: { sweep: "chain" } } })).toEqual([["unknown-reference", `${hers}.haul.sweep`]]);
    expect(of({ elli: { taken: "chain" } })).toEqual([["unknown-reference", `${hers}.taken`]]);
    for (const haul of ["rope", { sweep: "rope", hard: "very" }]) expect(of({ elli: { haul } })).toEqual([["malformed", `${hers}.haul`]]);
    expect(of({ elli: { taken: "rope", haul: { sweep: "rope" } } })).toEqual([["bad-moment", hers]]);
    expect(of({ shake: 0.6 })).toEqual([]);
    for (const shake of [0, -1, 1.5, NaN, true]) expect(of({ shake })).toEqual([["malformed", "moments[0].beats[0].shake"]]);
  });

  it("lets a prompt wait for its moment only where that is a sweep's", () => {
    const of = (waits: unknown, target?: unknown) => found((m) => Object.assign(at(m, "interactions"), { waits }, target ? { target } : {})).map(([code, path]) => [code, path!.replace(/^interactions\[\d+\]/, "")]);
    expect(of(false)).toEqual([]);
    expect(of(true)).toEqual([["malformed", ".waits"]]);
    expect(of("yes")).toEqual([["malformed", ".waits"]]);
  });

  it("lets a thing appear, at once or over a few seconds, and refuses what is no time", () => {
    const of = (appears: unknown) => found((m) => (at(m, "objects").appears = appears)).map(([code, path]) => [code, path!.replace(/^objects\[\d+\]/, "")]);
    for (const good of [true, false, { seconds: 2.5 }]) expect(of(good)).toEqual([]);
    for (const bad of ["slowly", {}, { seconds: 0 }, { seconds: 7 }, { seconds: 60 }]) expect(of(bad)).toEqual([["malformed", ".appears"]]);
  });

  it("has her set down her basket, or take it up, where she can stand and within her reach", () => {
    const of = (sets: unknown, stands: unknown = { full: "full-down" }, extra: Loose = {}) =>
      found((m) => {
        (m.objects as object[]).push(placeMade("berry-basket", { id: "basket", name: "pail", location: "lane", at: { x: 13, z: 0.4 }, state: "full", solidIn: [] }).object);
        m.basket = { object: "basket", hung: ["full"], ...(stands ? { stands } : {}) };
        Object.assign(beat(m), { basket: sets }, extra);
      });
    const path = "moments[0].beats[0].basket";
    const [stand, down] = [{ x: 13, z: 0.9 }, { x: 13, y: 0.5, z: 0.5, yaw: 90 }];
    expect(of({ stand, down })).toEqual([]);
    expect(of({ stand })).toEqual([]);
    expect(of({ stand, down }, null)).toEqual([["bad-moment", path]]);
    for (const sets of [null, true, { stand, on: down }, { stand, down: { ...down, yaw: "east" } }]) expect(of(sets)).toEqual([["malformed", path]]);
    expect(of({ down })).toEqual([["bad-geometry", `${path}.stand`]]);
    expect(of({ stand, down: { x: 13 } })).toEqual([["bad-geometry", `${path}.down`]]);
    expect(of({ stand, down: { ...down, z: 0.2 } })).toEqual([["bad-moment", `${path}.down`]]);
    expect(of({ stand, down }, undefined, { elli: { sit: { x: 12.7, y: 0.45, z: 0.46, yaw: 0 } } }).map(([, at]) => at)).toContain(path);
    // Nowhere to stand: no ground there.
    expect(of({ stand: { x: 13, z: 40 } }).map(([, at]) => at)).toContain(`${path}.stand`);
  });

  it("has Elli and a companion who can sit down on a seat they can get to, and refuses one they can't", () => {
    // A bench beyond the lane, which only birch, a made person, can sit on beside her.
    const bench = { id: "bench", at: [13, 0.225, 0.3], size: [1.6, 0.45, 0.3] };
    const seat = { x: 12.7, y: 0.45, z: 0.46, yaw: 0 };
    const of = (extra: Loose, high = 0.45) =>
      found((m) => {
        m.shapes = [...(m.shapes as unknown[]), { ...bench, at: [13, high / 2, 0.3], size: [1.6, high, 0.3] }];
        Object.assign(beat(m), { walk: { birch: { x: 13.2, z: 0.9 } } }, extra);
        delete (beat(m, 1).leap as Loose).ash;
      });
    const hers = "moments[0].beats[0].elli.sit";
    const its = "moments[0].beats[0].sit";
    expect(of({ elli: { sit: seat }, sit: { birch: { ...seat, x: 13.2 } } })).toEqual([]);
    expect(of({ elli: { sit: seat, face: { x: 12, z: 3 } } })).toEqual([]);
    // She eats where she sits, and the same beat says so.
    const eats = "moments[0].beats[0].elli.eats";
    expect(of({ elli: { sit: seat, eats: true } })).toEqual([]);
    expect(of({ elli: { eats: true } })).toEqual([["bad-moment", eats]]);
    expect(of({ elli: { face: { x: 12, z: 3 }, eats: true } })).toEqual([["bad-moment", eats]]);
    for (const no of [false, "bread", 1]) expect(of({ elli: { sit: seat, eats: no } })).toEqual([["malformed", eats]]);
    for (const sit of [null, {}, { x: 1, z: 1 }, { ...seat, yaw: "south" }]) expect(of({ elli: { sit } })).toEqual([["bad-geometry", hers]]);
    // In the bench, and on one too high to get up onto.
    expect(of({ elli: { sit: { ...seat, z: 0.2 } } })).toEqual([["bad-moment", hers]]);
    expect(of({ elli: { sit: { ...seat, y: 0.9 } } }, 0.9)).toEqual([["bad-moment", hers]]);
    expect(of({ sit: ["birch"] })).toEqual([["malformed", its]]);
    expect(of({ sit: { oak: seat } })).toEqual([["unknown-reference", `${its}.oak`]]);
    // A library figure has no such movement, and nobody sits down far from where they stand.
    expect(of({ sit: { ash: seat } })).toEqual([["bad-moment", `${its}.ash`]]);
    expect(of({ sit: { birch: { ...seat, x: 11.9 } } })).toEqual([["bad-moment", `${its}.birch`]]);
    expect(of({ walk: undefined, sit: { birch: seat } })).toEqual([["bad-moment", `${its}.birch`]]);
    expect(of({ sit: { birch: { ...seat, x: 13.2, y: 0.3 } } }, 0.3)).toEqual([["bad-moment", `${its}.birch`]]);
  });

  it("refuses an arrival by hanging from what isn't there or can't be held, or where her feet never hang", () => {
    const bough = { id: "bough", at: [15, 2.3, 2], size: [2, 0.12, 0.12], grip: "branch" };
    const hangs = (shape: Loose, change: Loose = {}) =>
      found((m) => {
        m.shapes = [...(m.shapes as unknown[]), shape];
        const a = at(m, "arrivals");
        delete a.landed;
        Object.assign(a, { hangs: "bough" }, change);
      });
    expect(hangs(bough)).toEqual([]);
    expect(hangs(bough, { landed: true })).toEqual([["malformed", "arrivals[0].hangs"]]);
    expect(hangs(bough, { hangs: "twig" })).toEqual([["unknown-reference", "arrivals[0].hangs"]]);
    expect(hangs(bough, { hangs: 3 })).toEqual([["unknown-reference", "arrivals[0].hangs"]]);
    expect(hangs({ ...bough, grip: undefined })).toEqual([["bad-terrain", "arrivals[0].hangs"]]);
    expect(hangs({ ...bough, at: [6, 2.3, 2] })).toEqual([["bad-geometry", "arrivals[0].area"]]);
  });

  it("lets an interaction say how she does it, by the ways there are", () => {
    // A jump for what is over her is from a spot on the ground, and nothing her hands do there.
    const jumps = (over: object) => found((m) => Object.assign(at(m, "interactions"), { target: { place: { location: at(m, "locations").id, x: 0, z: 0 } }, gesture: undefined, jumps: true }, over)).map(([code, path]) => `${code} ${path}`);
    expect(jumps({})).toEqual([]);
    expect(jumps({ gesture: "heave" })).toContain("malformed interactions[0].jumps");
    expect(jumps({ target: { object: "any" } })).toContain("malformed interactions[0].jumps");
    // She walks up to a spot for a reach, and not for work or a jump.
    const walksUp = (over: object) => found((m) => Object.assign(at(m, "interactions"), { gesture: undefined, walksUp: true }, over)).map(([code, path]) => `${code} ${path}`);
    expect(walksUp({})).toEqual([]);
    const holdsOn = (over: object) => found((m) => Object.assign(at(m, "interactions"), { gesture: undefined }, over)).map(([code, path]) => `${code} ${path}`);
    expect(holdsOn({ stays: 0.6 })).toEqual([]);
    for (const over of [{ stays: 0 }, { stays: 3 }, { stays: 0.6, gesture: "heave" }]) expect(holdsOn(over)).toEqual(["malformed interactions[0].stays"]);
    expect(holdsOn({ gesture: "eat", bite: "bread-piece" })).toEqual([]);
    // Whom she waves in, where the level has a place for them, and only as she waves.
    expect(holdsOn({ gesture: "beckon", calls: { x: 1, z: 1 } })).toEqual([]);
    expect(holdsOn({ gesture: "knock", calls: { x: 1, z: 1 } })).toEqual(["malformed interactions[0].calls"]);
    expect(holdsOn({ gesture: "beckon", calls: { x: 1 } })).toEqual(["malformed interactions[0].calls"]);
    expect(holdsOn({ gesture: "beckon", calls: { x: 900, z: 1 } })).toEqual(["bad-geometry interactions[0].calls"]);
    for (const over of [{ gesture: "eat", bite: "nothing-such" }, { bite: "bread-piece" }]) expect(holdsOn(over)).toEqual(["malformed interactions[0].bite"]);
    for (const over of [{ walksUp: 1 }, { gesture: "heave" }]) expect(walksUp(over)).toEqual(["malformed interactions[0].walksUp"]);
    const by = (gesture: unknown) => found((m) => (at(m, "interactions").gesture = gesture));
    for (const gesture of [undefined, "strike", "heave", "bore", "eat", "scoop", "pick", "knock", "hem", "beckon", "hoist", "latch"]) expect(by(gesture)).toEqual([]);
    for (const gesture of ["squat", "", true, null]) expect(by(gesture)).toEqual([["malformed", "interactions[0].gesture"]]);
    const onto = (over: object) => found((m) => Object.assign(at(m, "interactions"), { gesture: "hoist", onto: { area: { x: [1, 2], z: [1, 2] }, y: 0.4 } }, over)).map(([code, path]) => `${code} ${path}`);
    expect(onto({})).toEqual([]);
    expect(onto({ gesture: undefined })).toEqual(["malformed interactions[0].onto"]);
    expect(onto({ onto: { area: { x: [1, 2], z: [1, 2] } } })).toEqual(["malformed interactions[0].onto"]);
  });

  it("has a thing she hoists by one end say where it turns and where she holds it", () => {
    const by = (hoisted: unknown) => found((m) => Object.assign(at(m, "objects"), { carry: undefined, hoisted })).map(([code, path]) => `${code} ${path!.replace(/^objects\[\d+\]/, "")}`);
    const good = { pin: [1, 1, 0], grip: [-1, 0.7, 0] };
    expect(by(good)).toEqual([]);
    expect(by({ ...good, grip: { low: [-1, 0.7, 0], high: [-1, 1.5, 0] } })).toEqual([]);
    for (const bad of [true, {}, { pin: [1, 1], grip: [0, 0, 0] }, { ...good, grip: {} }, { ...good, grip: { low: [1] } }]) expect(by(bad)).toEqual(["malformed .hoisted"]);
    expect(by({ ...good, part: "arm" })).toEqual(["malformed .hoisted.part"]);
    const rail = (part: unknown) => found((m) => Object.assign(at(m, "objects"), { asset: "made:lane-rail", state: "low", states: undefined, carry: undefined, hoisted: { ...good, part } })).filter(([, path]) => path!.endsWith(".hoisted.part")).map(([code]) => code);
    expect(rail("rail")).toEqual([]);
    expect(rail(["rail", "strip"])).toEqual([]);
    expect(rail(["rail", "arm"])).toEqual(["unknown-reference"]);
    expect(rail([])).toEqual(["malformed"]);
  });

  it("refuses a variation that lists what it changes and changes who starts with her too", () => {
    const by = (changes?: string[]) =>
      found((m) => {
        m.variations = [{ id: "who", scope: "playthrough", options: ["both", "one"], default: "both", ...(changes && { changes }) }];
        m.begin = (ctx: { variation: Record<string, string> }) => (ctx.variation.who === "one" ? { companions: { ash: { doing: "away" } } } : {});
      });
    expect(by()).toEqual([]);
    expect(by(["pail"])).toEqual([["bad-variation", "variations"]]);
  });
});
