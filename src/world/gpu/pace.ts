// How the pictures of play follow one another. On an iPhone 16 the graphics chip slows itself down to about a
// third, for as long as play goes on, once it is left waiting for a few ms between pictures, and Safari shows
// a picture black that isn't finished when its turn comes. So the chip is never left waiting for the game: the
// rules, the physics and all that moves are worked out for the next picture while the chip still draws this one,
// and all it is to be told is written out by then too, which takes some ms by itself. And each picture is drawn
// out of sight, and put on the canvas once it is finished.

/** What each picture of play took, for the measuring mode (../bench/README.md). */
export interface Shown {
  /** When it was put on the canvas, in ms. */
  at: number;
  /** ms of the game's work for the picture after it, while the chip drew this one. */
  work: number;
  /** ms of writing that one out for the chip, in the same time. */
  writes: number;
  /** ms of handing it over and putting it on the canvas, while the chip waits. */
  waits: number;
  /** ms the chip went on with it after all that was done. */
  rest: number;
}

const watchers = new Set<(shown: Shown) => void>();

/** Calls `each` after every picture of play, until the function it returns is called. */
export function watchPictures(each: (shown: Shown) => void): () => void {
  watchers.add(each);
  return () => void watchers.delete(each);
}

export interface Pace {
  /** Writes out the picture as the world stands, for the chip to draw once it is handed over. */
  write(): void;
  /** Hands the chip what is written. */
  hand(): void;
  /** Resolves once the chip has finished what it was given. */
  drawn(): Promise<unknown>;
  /** Puts the finished picture on the canvas. */
  show(): void;
  /** Works out the next picture, `seconds` after the one before. */
  work(seconds: number): void;
  /** Resolves at the screen's next refresh. */
  refresh(): Promise<unknown>;
  now(): number;
}

/**
 * Plays until the function it returns is called, no faster than the screen is refreshed. A picture shows the
 * world as it was worked out during the one before it, so what the player does shows one picture later.
 */
export function play({ write, hand, drawn, show, work, refresh, now }: Pace): () => void {
  let on = true;
  const run = async () => {
    let last = now();
    write();
    while (on) {
      const next = refresh();
      const from = now();
      hand();
      const handed = now();
      const finished = drawn();
      work((handed - last) / 1000);
      last = handed;
      const worked = now();
      write();
      const written = now();
      await finished;
      // Play may have stopped meanwhile, and the canvas with it.
      if (!on) return;
      const over = now();
      show();
      const at = now();
      for (const each of watchers) each({ at, work: worked - handed, writes: written - worked, waits: handed - from + at - over, rest: over - written });
      await next;
    }
  };
  void run();
  return () => void (on = false);
}
