import { describe, expect, it } from "vitest";
import { joinScenes, type Scene } from "./scenes";

const checkpoint = (id: string) => ({ id, location: "yard", at: { x: 0, z: 0 } });
const first: Scene = { text: { title: ["A title", "Pealkiri"] }, facts: { told: false }, checkpoints: [checkpoint("one")], land: { bounds: ["a"] } };
const second: Scene = { text: { yard: ["A yard", "Õu"] }, facts: { found: null }, checkpoints: [checkpoint("two")], land: { bounds: ["b"] } };

describe("a level's scenes, joined", () => {
  it("have their lists, lines, facts and land one after another, and no guidance where none has any", () => {
    const all = joinScenes([first, second]);
    expect(all.checkpoints.map((c) => c.id)).toEqual(["one", "two"]);
    expect(all.strings).toEqual({ en: { title: "A title", yard: "A yard" }, et: { title: "Pealkiri", yard: "Õu" } });
    expect(all.facts).toEqual({ told: false, found: null });
    expect(all.land.bounds).toEqual(["a", "b"]);
    expect(all.objects).toEqual([]);
    expect("guidance" in all).toBe(false);
  });

  it("have their guidance joined too", () => {
    const [guides, steps] = [[{ id: "hare" }], [{ id: "to-the-gate" }]] as unknown as [NonNullable<Scene["guidance"]>["guides"], NonNullable<Scene["guidance"]>["steps"]];
    expect(joinScenes([{ ...first, guidance: { guides, steps: [] } }, { ...second, guidance: { guides: [], steps } }]).guidance).toEqual({ guides, steps });
  });

  it("can't have one line or one fact twice", () => {
    expect(() => joinScenes([first, { text: { title: ["Another", "Teine"] } }])).toThrow('The line "title" is written twice');
    expect(() => joinScenes([first, { text: {}, facts: { told: true } }])).toThrow('The fact "told" is written twice');
  });
});
