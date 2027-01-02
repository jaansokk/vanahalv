// How words are measured while the serif is still on its way, in a browser whose typefaces come when the test says.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** How wide a letter is, as the typefaces there now draw it. */
let wide = 0.5;
let faces: { load: () => Promise<unknown>; come: () => void; fail: () => void }[] = [];
const asked = vi.fn();

function face() {
  let come!: () => void;
  let fail!: () => void;
  const loaded = new Promise<void>((yes, no) => ([come, fail] = [yes, () => no(new Error("It never came"))]));
  return { load: () => (asked(), loaded), come, fail };
}
/** Once everything that waits for a face has heard of it. */
const heard = () => new Promise((r) => setTimeout(r));

async function opened() {
  vi.resetModules();
  return import("./serif");
}

beforeEach(() => {
  wide = 0.5;
  faces = [face(), face()];
  asked.mockClear();
  const pen = { font: "", measureText: (text: string) => ({ width: text.length * wide * 100 }) };
  vi.stubGlobal("document", { documentElement: {}, fonts: new Set(faces), createElement: () => ({ getContext: () => pen }) });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => '"Sorts Mill Goudy", serif' }));
});
afterEach(() => void vi.unstubAllGlobals());

describe("how wide words are", () => {
  it("is asked anew once the typeface has come, and whoever set lines is told", async () => {
    const { serif, watchSerif } = await opened();
    const told = vi.fn();
    watchSerif(told);
    const before = serif();
    expect(before("sõna")).toBe(2);
    // The same function for as long as the words stay as wide, so that nothing is set again for nothing.
    expect(serif()).toBe(before);
    wide = 0.4;
    faces[0]!.come();
    await heard();
    expect(told).toHaveBeenCalledTimes(1);
    expect(serif()).not.toBe(before);
    expect(serif()("sõna")).toBeCloseTo(1.6);
  });

  it("stays as it is for a part of a typeface that no word measured has a letter of, and for one that never comes", async () => {
    const { serif, watchSerif } = await opened();
    const told = vi.fn();
    const before = serif();
    before("sõna");
    watchSerif(told);
    faces[0]!.come();
    faces[1]!.fail();
    await heard();
    expect(told).not.toHaveBeenCalled();
    expect(serif()).toBe(before);
  });

  it("asks for each part once, and tells nobody who has stopped listening", async () => {
    const { askForTypefaces, serif, watchSerif } = await opened();
    const told = vi.fn();
    askForTypefaces();
    watchSerif(told)();
    serif()("sõna");
    expect(asked).toHaveBeenCalledTimes(2);
    wide = 0.4;
    faces[1]!.come();
    await heard();
    expect(told).not.toHaveBeenCalled();
    expect(serif()("sõna")).toBeCloseTo(1.6);
  });
});
