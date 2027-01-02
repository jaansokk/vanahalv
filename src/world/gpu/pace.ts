// How the pictures of play follow one another. On an iPhone 16 the graphics chip slows itself down to about a
// third, for as long as play goes on, once it is left waiting for a few ms between pictures, and Safari shows
// a picture black that isn't finished when its turn comes. So the chip is never left waiting for the game: the
// rules, the physics and all that moves are worked out for the next picture while the chip still draws this one.
// And each picture is drawn out of sight, and put on the canvas once it is finished.
//
// Nothing that goes wrong with one picture ends play. What is thrown in it is told, and the next one comes at the
// screen's next refresh. One that is never finished is left behind after a while.

/**
 * How many seconds a picture is waited for. The longest honest wait known is 1.8 s, for a shader that an iPhone 16
 * hadn't made yet. One given up too early costs only itself: the next is waited for, and the chip draws them in turn.
 */
export const PATIENCE = 10;
/**
 * After how many seconds without a finished picture the graphics count as gone. As a world opens, a picture can
 * wait for several shaders at once: 1.7 s on a Mac that had made none of them, which may be 15 s on a phone.
 */
export const GONE = 60;
/** How many different errors are told. */
const MOST_TOLD = 20;

/** What each picture of play took, for the measuring mode (../bench/README.md). */
export interface Shown {
  /** When it was put on the canvas, in ms. */
  at: number;
  /** ms of the game's work for the picture after it, while the chip drew this one. */
  work: number;
  /** ms of handing it to the chip and putting it on the canvas, while the chip waits. */
  waits: number;
  /** ms the chip went on with it after the work was done. */
  rest: number;
}

const watchers = new Set<(shown: Shown) => void>();

/** Calls `each` after every picture of play, until the function it returns is called. */
export function watchPictures(each: (shown: Shown) => void): () => void {
  watchers.add(each);
  return () => void watchers.delete(each);
}

export interface Pace {
  /** Hands the chip the picture as the world stands. */
  draw(): void;
  /** Resolves once the chip has finished what it was given. */
  drawn(): Promise<unknown>;
  /** Puts the finished picture on the canvas. */
  show(): void;
  /** Works out the next picture, `seconds` after the one before. */
  work(seconds: number): void;
  /** Resolves at the screen's next refresh. */
  refresh(): Promise<unknown>;
  now(): number;
  /** Calls `tick` once a second, until the function it returns is called. */
  everySecond(tick: () => void): () => void;
  /** Tells of what went wrong in a picture: the same once only, as it may go wrong in every one. */
  wrong(error: unknown): void;
  /** No picture has been finished for long, as if the chip had been taken away. Called each second from then on. */
  gone(): void;
  /** The least ms from one picture to the next, for a pace slower than the screen's. 0 is the screen's own. */
  apart?: number;
}

/**
 * Plays until the function it returns is called, no faster than the screen is refreshed. A picture shows the
 * world as it was worked out during the one before it, so what the player does shows one picture later.
 */
export function play({ draw, drawn, show, work, refresh, now, everySecond, wrong, gone, apart = 0 }: Pace): () => void {
  /** Counts the runs of the loop. One that isn't the last has been stopped, or left waiting for its picture. */
  let current = 0;
  /** Seconds that the picture under way has been waited for, or null while none is. */
  let waited: number | null = null;
  /** Whether a picture has failed since the last tick, and how many seconds have gone by without one that is finished. */
  let failed = false;
  let late = 0;

  const told = new Set<string>();
  const tell = (error: unknown) => {
    const what = String(error);
    if (told.has(what) || told.size === MOST_TOLD) return;
    told.add(what);
    wrong(error);
  };

  const run = async (mine: number) => {
    let last = now();
    while (mine === current) {
      const next = refresh();
      const from = now();
      let handed = from;
      let finished: Promise<unknown> | null = null;
      try {
        draw();
        handed = now();
        finished = drawn();
      } catch (e) {
        tell(e);
      }
      try {
        work((handed - last) / 1000);
      } catch (e) {
        tell(e);
      }
      last = handed;
      const worked = now();
      if (finished) waited = 0;
      try {
        await finished;
      } catch (e) {
        finished = null;
        tell(e);
      }
      // Play may have stopped meanwhile, and the canvas with it, or gone on without this picture.
      if (mine !== current) return;
      waited = null;
      if (!finished) failed = true;
      else {
        const over = now();
        try {
          show();
          late = 0;
          const at = now();
          for (const each of watchers) each({ at, work: worked - handed, waits: handed - from + at - over, rest: over - worked });
        } catch (e) {
          failed = true;
          tell(e);
        }
      }
      await next;
      // By whole refreshes: one that comes within a few ms of the time is on time.
      while (mine === current && now() - from < apart - 5) await refresh();
    }
  };

  // One timer for all of play. A page that is out of sight draws nothing, so nothing is late there.
  const quiet = everySecond(() => {
    if (waited === null && !failed) return;
    failed = false;
    late++;
    if (waited !== null && ++waited === PATIENCE) {
      tell(new Error(`A picture wasn't finished in ${PATIENCE} s`));
      waited = null;
      const mine = ++current;
      void refresh().then(() => run(mine));
    }
    if (late >= GONE) gone();
  });
  void run(current);
  return () => {
    current++;
    quiet();
  };
}
