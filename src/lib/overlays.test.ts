import { describe, expect, it, vi } from "vitest";
import { createOverlays } from "./overlays";

describe("createOverlays", () => {
  it("is empty until an overlay opens, and again once it is taken off", () => {
    const o = createOverlays();
    expect(o.open).toBe(false);
    const remove = o.add(() => {});
    expect(o.open).toBe(true);
    remove();
    expect(o.open).toBe(false);
  });

  it("closes the newest overlay first, and leaves taking it off to the overlay", () => {
    const o = createOverlays();
    const first = vi.fn();
    const second = vi.fn();
    o.add(first);
    const removeSecond = o.add(second);
    o.closeNewest();
    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
    removeSecond();
    o.closeNewest();
    expect(first).toHaveBeenCalledOnce();
  });

  it("takes off only its own entry, so one added again, as StrictMode does, stays once", () => {
    const o = createOverlays();
    const close = vi.fn();
    const removeFirst = o.add(close);
    removeFirst();
    removeFirst();
    const removeAgain = o.add(close);
    expect(o.open).toBe(true);
    removeAgain();
    expect(o.open).toBe(false);
  });

  it("does nothing when asked to close with none open", () => {
    expect(() => createOverlays().closeNewest()).not.toThrow();
  });
});
