import { afterEach, expect, it, vi } from "vitest";
import { picturesHere, surfaceMaterial } from "./surface";

afterEach(() => vi.unstubAllGlobals());

it("knows of a surface's picture from when its material is made until it has come, or can't be had", () => {
  const asked: Record<string, (() => void) | undefined>[] = [];
  vi.stubGlobal("document", {
    createElementNS: () => {
      const on: Record<string, () => void> = {};
      asked.push(on);
      return { addEventListener: (name: string, f: () => void) => (on[name] = f), removeEventListener() {} };
    },
  });
  expect(picturesHere()).toBe(true);
  const thatch = () => surfaceMaterial({ colors: ["#877d68", "#6d6452", "#989078"], straw: true, scale: 30, bump: 0.01 });
  thatch();
  thatch();
  expect(asked).toHaveLength(1);
  expect(picturesHere()).toBe(false);
  asked[0]!.load!();
  expect(picturesHere()).toBe(true);
});
