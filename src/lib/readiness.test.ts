import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageStates, whenShown } from "./readiness";

describe("ImageStates", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("answers at once for an image that has already loaded or failed", async () => {
    const images = new ImageStates();
    images.loading("a.jpg");
    images.settle("a.jpg", "loaded");
    images.settle("b.jpg", "failed");
    await expect(images.settled("a.jpg", 1000)).resolves.toBe("loaded");
    await expect(images.settled("b.jpg", 1000)).resolves.toBe("failed");
  });

  it("waits for an image still loading, or not yet asked for, until it settles", async () => {
    const images = new ImageStates();
    images.loading("a.jpg");
    const a = images.settled("a.jpg", 1000);
    const b = images.settled("b.jpg", 1000);
    vi.advanceTimersByTime(400);
    images.settle("a.jpg", "loaded");
    images.loading("b.jpg");
    images.settle("b.jpg", "failed");
    await expect(a).resolves.toBe("loaded");
    await expect(b).resolves.toBe("failed");
  });

  it("gives up after the time it was given, so the veil can't wait for ever", async () => {
    const images = new ImageStates();
    images.loading("slow.jpg");
    const waiting = images.settled("slow.jpg", 1000);
    vi.advanceTimersByTime(1000);
    await expect(waiting).resolves.toBe("timeout");
  });

  it("forgets an image whose band is gone, so a new band's load is waited for again", async () => {
    const images = new ImageStates();
    images.settle("a.jpg", "loaded");
    images.forget("a.jpg");
    expect(images.size).toBe(0);
    images.loading("a.jpg");
    const waiting = images.settled("a.jpg", 1000);
    vi.advanceTimersByTime(1000);
    await expect(waiting).resolves.toBe("timeout");
  });

  it("remembers an image that failed, since its band isn't made again", async () => {
    const images = new ImageStates();
    images.settle("night/lake.jpg", "failed");
    images.forget("night/lake.jpg");
    await expect(images.settled("night/lake.jpg", 1000)).resolves.toBe("failed");
  });
});

describe("whenShown", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits for the plate's variant to load", async () => {
    const images = new ImageStates();
    images.loading("night/lake.jpg");
    const shown = whenShown(images, "night/lake.jpg", "lake.jpg", 5000);
    vi.advanceTimersByTime(1200);
    images.settle("night/lake.jpg", "loaded");
    await expect(shown).resolves.toBe(true);
  });

  it("waits for the plate itself where its variant fails, within the same time in all", async () => {
    const images = new ImageStates();
    const shown = whenShown(images, "night/lake.jpg", "lake.jpg", 5000);
    vi.advanceTimersByTime(3000);
    images.settle("night/lake.jpg", "failed");
    images.loading("lake.jpg");
    await vi.advanceTimersByTimeAsync(1000);
    images.settle("lake.jpg", "loaded");
    await expect(shown).resolves.toBe(true);

    const late = whenShown(images, "evening/lake.jpg", "lake-old.jpg", 5000);
    vi.advanceTimersByTime(3000);
    images.settle("evening/lake.jpg", "failed");
    await vi.advanceTimersByTimeAsync(2000);
    await expect(late).resolves.toBe(false);
  });

  it("gives up when nothing loads in time", async () => {
    const images = new ImageStates();
    const shown = whenShown(images, "night/lake.jpg", null, 5000);
    vi.advanceTimersByTime(5000);
    await expect(shown).resolves.toBe(false);
  });
});
