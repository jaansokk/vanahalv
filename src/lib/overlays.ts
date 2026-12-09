// The overlays open over the game, such as the excerpt. Esc closes them one at a time, the newest
// first, before it opens the menu. Each says how it closes while it is open. Pure, so it can be tested.

export interface Overlays {
  /** Registers an open overlay's close, and returns the call that takes it off the list. */
  add(close: () => void): () => void;
  /** Whether any overlay is open. */
  readonly open: boolean;
  /** Closes the newest overlay, if there is one. */
  closeNewest(): void;
}

export function createOverlays(): Overlays {
  const closes: (() => void)[] = [];
  return {
    add(close) {
      // Its own entry, so an overlay registered twice, as StrictMode does, is taken off once each time.
      const entry = () => close();
      closes.push(entry);
      return () => {
        const i = closes.lastIndexOf(entry);
        if (i >= 0) closes.splice(i, 1);
      };
    },
    get open() {
      return closes.length > 0;
    },
    closeNewest() {
      closes[closes.length - 1]?.();
    },
  };
}
