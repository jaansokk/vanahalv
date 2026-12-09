// Whether each backdrop image has loaded, so that the move between scenes can hold its veil until the
// next scene's plate shows: on a slow connection, a plate of the next block's time of day could still
// be on its way when the time moves on. The wait is bounded, so an image that never comes can't keep
// the player under the veil. Pure, so it can be tested.

export type ImageState = "loading" | "loaded" | "failed";

/** How long the veil of a move waits at most for the next scene's plate. *Claude's choice, to revisit.* */
export const PLATE_WAIT_MS = 5000;

/** The state of each image a band has asked for, by its URL, with what waits for one to settle. */
export class ImageStates {
  private readonly states = new Map<string, ImageState>();
  private readonly waiters = new Map<string, Set<() => void>>();

  /** A band has started to load `url`. */
  loading(url: string): void {
    this.states.set(url, "loading");
  }

  /** `url` has loaded, or failed to. */
  settle(url: string, state: "loaded" | "failed"): void {
    this.states.set(url, state);
    const waiting = this.waiters.get(url);
    this.waiters.delete(url);
    waiting?.forEach((resolve) => resolve());
  }

  /**
   * The band that loaded `url` is gone, so a new one would load it again. An image that failed stays
   * failed, since the backdrop never asks for it again: the plate itself stands in.
   */
  forget(url: string): void {
    if (this.states.get(url) !== "failed") this.states.delete(url);
  }

  state(url: string): ImageState | undefined {
    return this.states.get(url);
  }

  /** How many images are known: those of the bands still standing. */
  get size(): number {
    return this.states.size;
  }

  /** Resolves once `url` has loaded or failed, or after `ms`, whichever comes first. */
  settled(url: string, ms: number): Promise<ImageState | "timeout"> {
    const now = this.states.get(url);
    if (now === "loaded" || now === "failed") return Promise.resolve(now);
    return new Promise((resolve) => {
      let set = this.waiters.get(url);
      if (!set) this.waiters.set(url, (set = new Set()));
      const done = () => {
        clearTimeout(timer);
        resolve(this.states.get(url) ?? "timeout");
      };
      const timer = setTimeout(() => {
        this.waiters.get(url)?.delete(done);
        resolve("timeout");
      }, ms);
      set.add(done);
    });
  }
}

/**
 * Resolves once the image at `url` shows, or, where it fails, the `fallback` that stands in for it,
 * to whether one loaded. Gives up after `ms` in all.
 */
export async function whenShown(images: ImageStates, url: string, fallback: string | null, ms: number): Promise<boolean> {
  const start = Date.now();
  const first = await images.settled(url, ms);
  if (first !== "failed" || fallback === null) return first === "loaded";
  return (await images.settled(fallback, Math.max(0, ms - (Date.now() - start)))) === "loaded";
}

/** The backdrop's images, which its bands report on and the move between scenes waits for. */
export const backdropImages = new ImageStates();
