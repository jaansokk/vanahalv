// How far the page had come when it was last cut off. A phone's browser that runs out of memory, or whose
// graphics fail, starts the page anew without a word, so each load leaves a mark at every step and takes it
// away when it is left in an orderly way. A mark that is still there tells of a load that wasn't.

const KEY = "vanahalv-bench-trail";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface Trail {
  /** What the load before this one had come to when it was cut off, or null if it ended as it should. */
  before: string | null;
  /** Marks a step that is reached. */
  mark(step: string): void;
  /** The page is put away or left: what happens to it now is no fault. */
  rest(): void;
  /** The page is looked at again. */
  resume(): void;
}

export function trail(store: Store | null, now: () => number): Trail {
  const began = now();
  let last = "";
  const write = (value: string | null) => {
    // A browser can refuse to keep anything, as in a private window.
    try {
      if (value === null) store?.removeItem(KEY);
      else store?.setItem(KEY, value);
    } catch {}
  };
  let before: string | null = null;
  try {
    before = store?.getItem(KEY) ?? null;
  } catch {}
  return {
    before,
    mark: (step) => write((last = `${step}, ${((now() - began) / 1000).toFixed(1)} s after it began`)),
    rest: () => write(null),
    resume: () => void (last && write(last)),
  };
}
