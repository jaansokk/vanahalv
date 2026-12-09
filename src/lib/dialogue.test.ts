import { describe, expect, it } from "vitest";
import { choiceFor, dialogueFor } from "./dialogue";
import { FIXTURE_SCENES } from "./fixtures";
import type { Option, SceneSpec } from "./sceneSpec";

const forest = FIXTURE_SCENES["fx-forest"]!;
const road = FIXTURE_SCENES["fx-road"]!;
const castle = FIXTURE_SCENES["fx-castle"]!;

const press = (key: string, more: Partial<{ repeat: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({
  key,
  repeat: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...more,
});

/** The castle's scene with its options' labels replaced, all still sharing a verb. */
function castleWith(labels: string[]): SceneSpec {
  const [first] = castle.interactions[0]!.options;
  const options: Option[] = labels.map((label_en, i) => ({ ...first!, id: `o${i}`, label_en }));
  return { ...castle, interactions: [{ ...castle.interactions[0]!, options }] };
}

describe("dialogueFor", () => {
  it("shows the prompt and both options in full, numbered, when they share a verb", () => {
    expect(dialogueFor(castle, [])).toEqual({
      interaction: "gate",
      prompt: "The guard asks what you bring.",
      choices: [
        { id: "gate-tell", key: "1", label: "Tell the truth" },
        { id: "gate-trick", key: "2", label: "Trick him" },
      ],
      deeds: [],
    });
  });

  it("never cuts a label short", () => {
    const long = "Give him the last loaf of bread from your bag before he speaks";
    expect(dialogueFor(castleWith([long, "Ask him the way"]), [])!.choices[0]!.label).toBe(long);
  });

  it("picks going up to the figure in the bar, and lists walking away as what Elli can do", () => {
    expect(dialogueFor(forest, [])).toEqual({
      interaction: "share",
      prompt: "The fox asks for your bread.",
      choices: [{ id: "share-yes", key: "1", label: "Share the bread" }],
      deeds: [{ id: "share-no", how: "Walk away from the fox", label: "Keep it" }],
    });
  });

  it("lists hiding and walking away, with nothing to pick in the bar, when neither is going up to the figure", () => {
    expect(dialogueFor(road, [])).toEqual({
      interaction: "hide",
      prompt: "Heavy steps come up the road behind you.",
      choices: [],
      deeds: [
        { id: "hide-ditch", how: "Step into the hiding place", label: "Hide in the ditch" },
        { id: "hide-run", how: "Walk away from the giant", label: "Run ahead" },
      ],
    });
  });

  it("is null once every interaction is answered", () => {
    expect(dialogueFor(forest, ["share-yes"])).toBeNull();
  });

  it("numbers the first nine options, and leaves the rest to a click", () => {
    const keys = dialogueFor(castleWith(Array.from({ length: 10 }, (_, i) => `Option ${i + 1}`)), [])!.choices.map((c) => c.key);
    expect(keys).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", null]);
  });
});

describe("choiceFor", () => {
  const dialogue = dialogueFor(castle, [])!;

  it("picks the option a number key names", () => {
    expect(choiceFor(press("1"), dialogue)).toBe("gate-tell");
    expect(choiceFor(press("2"), dialogue)).toBe("gate-trick");
    expect(choiceFor(press("3"), dialogue)).toBeNull();
    expect(choiceFor(press("e"), dialogue)).toBeNull();
  });

  it("takes a key held down once, and leaves one with Ctrl, Cmd or Alt to the browser", () => {
    expect(choiceFor(press("1", { repeat: true }), dialogue)).toBeNull();
    expect(choiceFor(press("1", { ctrlKey: true }), dialogue)).toBeNull();
    expect(choiceFor(press("1", { metaKey: true }), dialogue)).toBeNull();
    expect(choiceFor(press("1", { altKey: true }), dialogue)).toBeNull();
  });

  it("picks nothing by key where the bar only lists what Elli can do", () => {
    expect(choiceFor(press("1"), dialogueFor(road, [])!)).toBeNull();
  });
});
