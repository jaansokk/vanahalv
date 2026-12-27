import { describe, expect, it } from "vitest";
import manifest from "../../assets/library/manifest.v1.schema.json";
import {
  ASSETS,
  CAST,
  DEFAULT_FIGURE,
  FIGURES,
  GENERIC_ITEM,
  ITEM_MODELS,
  ITEM_SIZES,
  castFigure,
  castItem,
  figureHeight,
  forms,
  headIndex,
  heightFor,
  itemSize,
  itemStandIn,
  madePerson,
  modelFor,
  wordForms,
} from "./casting";
import { PEOPLE } from "./made/catalogue";

const member = (type_en: string, gloss_en: string, kind = "human", role = "helper") => ({ type_en, gloss_en, kind, role });

describe("castFigure", () => {
  it("reads the library's character figures", () => {
    expect(FIGURES.length).toBeGreaterThanOrEqual(20);
    expect(FIGURES.filter((f) => f.character_kinds[0] !== "animal").map((f) => f.id)).toEqual(["human_king"]);
    expect(FIGURES.every((f) => f.path.startsWith("models/characters/"))).toBe(true);
  });

  it("names the people built in code as they are: each is there, as tall as it stands", () => {
    const people = CAST.filter((c) => madePerson(c.id) !== null);
    expect(people.length).toBeGreaterThan(10);
    for (const { id, tags } of people) {
      const person = PEOPLE.find((p) => p.id === madePerson(id));
      expect(person, id).toBeDefined();
      expect(figureHeight(id), id).toBe(person!.height);
      expect(tags.length, id).toBeGreaterThan(0);
    }
    // No word stands for two of them.
    const words = people.flatMap((p) => p.tags);
    expect(words.filter((w, i) => words.indexOf(w) !== i)).toEqual([]);
  });

  it("has somebody for every kind in every role, by a stand-in if nothing names them", () => {
    for (const kind of manifest.$defs.character_kind.enum) for (const role of manifest.$defs.role.enum) {
      expect(CAST.some((c) => c.stand_in && c.character_kinds.includes(kind) && c.suitable_roles.includes(role)), `${kind}, ${role}`).toBe(true);
    }
  });

  it("casts people as those built in code", () => {
    expect(castFigure(member("farmer", "a farmer"))).toBe("made:man-plain");
    expect(castFigure(member("soldier", "an old soldier"))).toBe("made:soldier");
    expect(castFigure(member("girl", "the youngest daughter"))).toBe("made:girl");
    expect(castFigure(member("witch", "a witch", "supernatural", "antagonist"))).toBe("made:witch-humped");
    expect(castFigure(member("devil", "the devil", "supernatural", "antagonist"))).toBe("made:devil");
    expect(castFigure(member("zzz", "zzz", "supernatural"))).toBe("made:man-plain");
  });

  it("casts by the type noun first", () => {
    expect(castFigure(member("fox", "fox", "animal"))).toBe("animal_fox");
    expect(castFigure(member("king", "the first king", "human", "princess_father"))).toBe("human_king");
    expect(castFigure(member("mouse", "the little mouse", "animal"))).toBe("animal_rat");
  });

  it("falls back to the gloss when the type names nothing", () => {
    expect(castFigure(member("animal", "the bear's two cubs", "animal"))).toBe("animal_bear");
  });

  it("lets a gloss say which animal or bird a general type means", () => {
    expect(castFigure(member("bird", "a black raven", "animal"))).toBe("animal_raven");
    expect(castFigure(member("animal", "a wild animal", "animal"))).toBe("animal_wolf");
  });

  it("prefers a longer tag", () => {
    expect(castFigure(member("person", "a wise woman", "human"))).toBe("made:witch");
  });

  it("keeps to the character's kind", () => {
    // "devil" tags both the devil built in code and the bull; an animal devil gets the bull.
    expect(castFigure(member("devil", "the devil", "animal", "antagonist"))).toBe("animal_bull");
  });

  it("uses a stand-in of the right kind when nothing matches", () => {
    const id = castFigure(member("zzz", "zzz", "animal", "helper"));
    expect(FIGURES.find((f) => f.id === id)).toMatchObject({ stand_in: true });
    expect(FIGURES.find((f) => f.id === id)!.character_kinds).toContain("animal");
    expect(castFigure(member("zzz", "zzz", "nonsense"))).toBe(DEFAULT_FIGURE);
  });
});

describe("heightFor", () => {
  it("makes giants taller than the figure", () => {
    expect(heightFor("made:strongman", member("giant", "the giant"))).toBeGreaterThan(heightFor("made:strongman", member("robber", "a robber")));
    // The devil built in code is as tall as one already.
    expect(heightFor("made:devil", member("devil", "the devil", "supernatural"))).toBe(figureHeight("made:devil"));
  });
});

// Every gloss below is invented for the test.
const item = (gloss_en: string, fn = "other") => ({ gloss_en, function: fn });

describe("castItem", () => {
  it("reads the library's items and the setting props that declare item functions", () => {
    expect(ITEM_MODELS.filter((m) => m.category === "item")).toHaveLength(42);
    expect(ITEM_MODELS.some((m) => m.id === "forest_campfire_lit")).toBe(true);
    expect(ITEM_MODELS.every((m) => m.category !== "character")).toBe(true);
    expect(ITEM_MODELS.every((m) => m.category === "item" || m.item_functions.length > 0)).toBe(true);
  });

  it("casts by the noun the gloss names", () => {
    expect(castItem(item("a copper kettle", "container"))).toEqual({ id: "item_iron_pot", figure: null, by: "gloss" });
    expect(castItem(item("the miller's sack of flour", "container")).id).toBe("item_cloth_sack");
    expect(castItem(item("an old iron key", "token")).id).toBe("item_iron_key");
  });

  it("falls back to a tag elsewhere in the gloss when its noun names nothing", () => {
    expect(castItem(item("a crust of bread", "food")).id).toBe("item_roasted_meat");
  });

  it("reads a plural as its singular", () => {
    expect(castItem(item("two loaves", "food")).id).toBe("item_roasted_meat");
    expect(castItem(item("three rusty axes", "tool")).id).toBe("item_axe_hand");
  });

  it("prefers a model that declares the item's function, then the manifest's order", () => {
    expect(castItem(item("a smooth grey stone", "weapon")).id).toBe("item_rough_mineral");
    expect(castItem(item("a smooth grey stone", "obstacle")).id).toBe("forest_rock_moss");
  });

  it("lets the function outweigh a tag as written over a plural's singular, and nothing more", () => {
    // The padlock's tags name "chains" as written, the necklace's only "chain".
    expect(castItem(item("long chains", "other")).id).toBe("item_iron_padlock");
    expect(castItem(item("long chains", "gift")).id).toBe("item_silver_necklace");
    // A tag on the head beats one after it, whatever the function.
    expect(castItem(item("a sack of apples", "food")).id).toBe("item_cloth_sack");
  });

  it("casts setting props that declare item functions", () => {
    expect(castItem(item("a small campfire", "tool")).id).toBe("forest_campfire_lit");
    expect(castItem(item("the leaky rowboat", "tool")).id).toBe("water_rowboat");
  });

  it("casts an item that names an animal as an animal figure", () => {
    expect(castItem(item("a white goat", "gift"))).toEqual({
      id: "animal_sheep",
      figure: { type_en: "goat", gloss_en: "a white goat", kind: "animal", role: "other" },
      by: "gloss",
    });
    expect(castItem(item("a pair of oxen", "gift")).id).toBe("animal_ox_horned");
  });

  it("casts an item that names a person as a figure of that kind", () => {
    const cast = castItem(item("a hired servant", "gift"));
    expect(cast.id).toBe("made:man-plain");
    expect(cast.figure?.kind).toBe("human");
  });

  it("casts by the noun, not its owner, so a possessor makes no figure", () => {
    expect(castItem(item("the king's ring", "token"))).toEqual({ id: "item_gold_ring", figure: null, by: "gloss" });
    expect(castItem(item("the fox's tail", "trace")).figure).toBeNull();
  });

  it("casts by the noun before a participle or a clause, not the one after it", () => {
    expect(castItem(item("a crate holding three soldiers", "container"))).toEqual({ id: "item_wooden_box", figure: null, by: "gloss" });
    expect(castItem(item("a letter inviting the miller", "other")).id).toBe("item_rolled_scroll");
    expect(castItem(item("a ring used to call the fish", "tool")).id).toBe("item_gold_ring");
    expect(castItem(item("a tub full of coins", "treasure")).id).toBe("item_iron_pot");
    expect(castItem(item("pieces of gold stuck to the scales", "trace")).id).toBe("item_gold_ingots");
    expect(castItem(item("a pipe that calls the horses", "tool")).figure).toBeNull();
    // An adverb before the participle belongs to its phrase.
    expect(castItem(item("a sword newly forged by the smith", "weapon"))).toMatchObject({ id: "item_iron_sword", by: "gloss" });
  });

  it("keeps a participle that qualifies an animal with the animal", () => {
    expect(castItem(item("the circling hawk", "tool")).id).toBe("animal_raven");
    expect(castItem(item("the king's flying horse", "gift")).id).toBe("animal_horse");
    expect(castItem(item("a white-maned foal", "gift")).id).toBe("animal_horse");
    expect(castItem(item("the wolves' severed tails", "token")).figure).toBeNull();
    // After an adverb that follows an article, a participle still qualifies the noun.
    expect(castItem(item("a badly injured brown horse", "gift")).id).toBe("animal_horse");
    expect(castItem(item("a freshly cut birch staff", "tool")).id).toBe("item_wooden_staff_paddle");
  });

  it("doesn't take what an item is made of for what it is", () => {
    // A glass tower is no cup: a word before the noun doesn't name it.
    expect(castItem(item("a glass tower", "other")).by).toBe("stand-in");
  });

  it("lets an item's own word beat a figure's plural", () => {
    // "spirits" to drink, not a spirit: the bottle's tag is as written, the plain man's a singular.
    expect(castItem(item("strong spirits", "food"))).toEqual({ id: "item_bottle_brown", figure: null, by: "gloss" });
  });

  it("matches whole words only", () => {
    expect(castItem(item("a keyhole", "obstacle"))).toEqual({ id: itemStandIn("obstacle"), figure: null, by: "stand-in" });
  });

  it("uses the stand-in for its function when no tag names it", () => {
    const expected: Record<string, string> = {
      decoy: "item_bell_hand",
      token: "item_gold_ring",
      tool: "item_shovel_tool",
      weapon: "item_iron_sword",
      food: "item_roasted_meat",
      gift: "item_wrapped_gift",
      treasure: "item_treasure_chest_gold",
      trace: "item_white_bone",
      obstacle: "item_iron_padlock",
      disguise: "item_leather_tunic",
      container: "item_cloth_sack",
      clothing: "item_leather_tunic",
      material: "item_rough_mineral",
      other: "item_glowing_crystal",
    };
    for (const [fn, id] of Object.entries(expected)) {
      expect(castItem(item("a zzyzx", fn))).toEqual({ id, figure: null, by: "stand-in" });
      expect(ASSETS.find((a) => a.id === id)).toMatchObject({ stand_in: true });
      expect(ASSETS.find((a) => a.id === id)!.item_functions).toContain(fn);
    }
    expect(castItem(item("a zzyzx", "nonsense")).id).toBe(GENERIC_ITEM);
    expect(castItem(item("", "food")).id).toBe("item_roasted_meat");
  });

  it("always casts the same item the same way", () => {
    const a = item("a basket with eggs", "food");
    expect(castItem(a)).toEqual(castItem({ ...a }));
    expect(castItem(a).id).toBe("item_cloth_sack");
  });
});

describe("words for casting", () => {
  it("gives a plural the singulars it may stand for", () => {
    expect(forms("berries")).toContain("berry");
    expect(forms("loaves")).toEqual(expect.arrayContaining(["loaf"]));
    expect(forms("knives")).toEqual(expect.arrayContaining(["knife"]));
    expect(forms("mice")).toContain("mouse");
    expect(forms("glass")).toEqual(["glass"]);
  });

  it("finds the head noun before of, with and the like", () => {
    const head = (gloss: string) => wordForms(gloss)[headIndex(wordForms(gloss))]?.[0];
    expect(head("a bag of oats")).toBe("bag");
    expect(head("the old man's walking stick")).toBe("stick");
    expect(head("bread and salt")).toBe("bread");
    expect(head("a piece of dry bread")).toBe("bread");
    expect(head("a pair of mittens for the road")).toBe("mittens");
    expect(head("a golden spinning wheel")).toBe("wheel");
    expect(head("a sack hidden under the hay")).toBe("sack");
    expect(head("the ox-hide strap")).toBe("strap");
    expect(wordForms("the ox-hide")[1]).toContain("hide");
    expect(wordForms("the wolves' den").map((w) => w[0])).toEqual(["the", "wolves", "s", "den"]);
    expect(head("")).toBeUndefined();
  });
});

describe("item sizes", () => {
  it("has a size for every model an item can be cast as, readable but not huge", () => {
    for (const m of ITEM_MODELS) expect(ITEM_SIZES[m.id], m.id).toBeDefined();
    for (const [id, size] of Object.entries(ITEM_SIZES)) {
      expect(ITEM_MODELS.some((m) => m.id === id), id).toBe(true);
      expect(size).toBeGreaterThanOrEqual(0.35);
      expect(size).toBeLessThanOrEqual(2.6);
    }
    expect(itemSize("item_gold_ring")).toBeLessThan(itemSize("item_wooden_barrel"));
  });
});

describe("modelFor", () => {
  it("stands a cast member as its figure, an item as its model, and an animal item as a figure", () => {
    expect(modelFor({ member: { type_en: "fox", gloss_en: "fox", kind: "animal", role: "helper" } })).toEqual({ as: "figure", id: "animal_fox", kind: "animal", height: 0.55 });
    expect(modelFor({ item: item("a copper kettle", "container") })).toEqual({ as: "prop", id: "item_iron_pot", size: itemSize("item_iron_pot") });
    expect(modelFor({ item: item("a white goat", "gift") })).toEqual({ as: "figure", id: "animal_sheep", kind: "animal", height: 0.75 });
    expect(modelFor({})).toBeNull();
  });
});
