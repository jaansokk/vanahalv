import { describe, expect, it } from "vitest";
import { GONE, PATIENCE, play, watchPictures, type Pace, type Shown } from "./pace";

/** A chip that takes `chip` ms a picture and a game that takes `code` ms of work, on a clock of their own. */
function stage(chip: number, code: number) {
  const did: string[] = [];
  let [time, free] = [0, 0];
  const until = (to: number) => Promise.resolve().then(() => void (time = Math.max(time, to)));
  const pace: Pace = {
    draw: () => (did.push("draw"), (free = time + chip)),
    drawn: () => {
      const over = free;
      return until(over).then(() => void (time = Math.max(time, over)));
    },
    show: () => void did.push("show"),
    work: (seconds) => (did.push(`work ${Math.round(seconds * 1000)}`), (time += code)),
    refresh: () => Promise.resolve(),
    now: () => time,
    everySecond: () => () => {},
    wrong: (e) => void did.push(String(e)),
    gone: () => void did.push("gone"),
  };
  return { pace, did };
}

const pictures = async (pace: Pace, count: number): Promise<Shown[]> => {
  const shown: Shown[] = [];
  let stop = () => {};
  const off = watchPictures((s) => shown.push(s) === count && stop());
  stop = play(pace);
  while (shown.length < count) await new Promise((r) => setTimeout(r));
  off();
  return shown;
};

describe("the pictures of play", () => {
  it("works out the next picture while the chip draws this one, and shows only what is finished", async () => {
    const { pace, did } = stage(20, 7);
    await pictures(pace, 2);
    expect(did.slice(0, 6)).toEqual(["draw", "work 0", "show", "draw", "work 20", "show"]);
  });

  it("takes as long as the chip alone when the work is the shorter", async () => {
    const shown = await pictures(stage(20, 7).pace, 4);
    expect(shown.map((s) => s.at)).toEqual([20, 40, 60, 80]);
    expect(shown[3]).toMatchObject({ work: 7, waits: 0, rest: 13 });
  });

  it("keeps to a slower pace when it is asked to, by whole refreshes of the screen", async () => {
    const { pace } = stage(10, 7);
    let time = 0;
    const clock = { ...pace, drawn: () => Promise.resolve(), work: () => {}, now: () => time, refresh: () => Promise.resolve().then(() => void (time += 1000 / 60)) };
    const apart = (shown: Shown[]) => shown.slice(1).map((s, i) => Math.round(s.at - shown[i]!.at));
    expect(apart(await pictures({ ...clock, apart: 1000 / 30 }, 5))).toEqual([33, 33, 33, 33]);
    expect(apart(await pictures(clock, 5))).toEqual([17, 17, 17, 17]);
  });

  it("stops when it is told to, without showing what was under way", async () => {
    const { pace, did } = stage(20, 7);
    play(pace)();
    await new Promise((r) => setTimeout(r));
    expect(did).toEqual(["draw", "work 0"]);
  });
});

/** A screen that is refreshed, a chip that finishes and a second that goes by only when the test says so. */
function byHand(change: Partial<Pace> = {}) {
  const did: string[] = [];
  const pictures: { finish: () => void; refuse: (e: Error) => void }[] = [];
  const refreshes: (() => void)[] = [];
  let tick: (() => void) | null = null;
  const pace: Pace = {
    draw: () => void did.push("draw"),
    drawn: () => new Promise<void>((finish, refuse) => pictures.push({ finish, refuse })),
    show: () => void did.push("show"),
    work: () => void did.push("work"),
    refresh: () => new Promise<void>((done) => refreshes.push(done)),
    now: () => 0,
    everySecond: (t) => ((tick = t), () => void (tick = null)),
    wrong: (e) => void did.push(String(e)),
    gone: () => void did.push("gone"),
    ...change,
  };
  const settled = () => new Promise((r) => setTimeout(r));
  return {
    did,
    pictures,
    stop: play(pace),
    ticking: () => tick !== null,
    settled,
    refreshed: () => (refreshes.splice(0).forEach((done) => done()), settled()),
    seconds: (n: number) => Array.from({ length: n }, () => tick?.()),
    /** What was done since this was last asked. */
    since: () => did.splice(0),
  };
}
const broken = (what: string) => () => {
  throw new Error(what);
};

describe("a picture that goes wrong", () => {
  it("in being drawn isn't shown, and play goes on with the next at the screen's next refresh", async () => {
    let times = 0;
    const p = byHand({ draw: () => void (times++ === 0 ? broken("no ink")() : p.did.push("draw")) });
    await p.settled();
    expect(p.since()).toEqual(["Error: no ink", "work"]);
    await p.refreshed();
    expect(p.since()).toEqual(["draw", "work"]);
    p.pictures[0]!.finish();
    await p.settled();
    expect(p.since()).toEqual(["show"]);
    p.stop();
  });

  it("in working out the next one, or in being shown, doesn't keep the one after from coming", async () => {
    for (const step of ["work", "show"] as const) {
      const p = byHand({ [step]: broken("a slip") });
      for (let i = 0; i < 3; i++) {
        await p.settled();
        expect(p.pictures, step).toHaveLength(i + 1);
        p.pictures[i]!.finish();
        await p.refreshed();
      }
      expect(p.since().filter((d) => d.startsWith("Error")), step).toEqual(["Error: a slip"]);
      p.stop();
    }
  });

  it("isn't shown if the chip refuses it, and the next one is", async () => {
    const p = byHand();
    p.pictures[0]!.refuse(new Error("Validation failure."));
    await p.settled();
    expect(p.since()).toEqual(["draw", "work", "Error: Validation failure."]);
    await p.refreshed();
    p.pictures[1]!.finish();
    await p.settled();
    expect(p.since()).toEqual(["draw", "work", "show"]);
    p.stop();
  });

  it("never has play go on without waiting for the screen", async () => {
    const all = broken("all of it");
    const p = byHand({ draw: all, work: all, show: all });
    await p.settled();
    await p.settled();
    expect(p.since()).toEqual(["Error: all of it"]);
    p.stop();
  });

  it("is told of once, however often the same happens, and no more than twenty kinds are", async () => {
    let n = 0;
    const same = byHand({ work: broken("again") });
    const other = byHand({ work: () => broken(`number ${n++}`)() });
    for (const p of [same, other]) {
      for (let i = 0; i < 40; i++) {
        p.pictures[i]!.finish();
        await p.refreshed();
      }
      p.stop();
    }
    expect(same.did.filter((d) => d.startsWith("Error"))).toHaveLength(1);
    expect(other.did.filter((d) => d.startsWith("Error"))).toHaveLength(20);
  });
});

describe("a picture that is never finished", () => {
  it("is left behind after a while, at the next refresh, and isn't shown if it comes after all", async () => {
    const p = byHand();
    p.seconds(PATIENCE - 1);
    await p.refreshed();
    expect(p.since()).toEqual(["draw", "work"]);
    p.seconds(1);
    await p.settled();
    expect(p.since()).toEqual([`Error: A picture wasn't finished in ${PATIENCE} s`]);
    await p.refreshed();
    expect(p.since()).toEqual(["draw", "work"]);
    p.pictures[0]!.finish();
    await p.settled();
    expect(p.since()).toEqual([]);
    p.pictures[1]!.finish();
    await p.settled();
    expect(p.since()).toEqual(["show"]);
    p.stop();
  });

  it("isn't one that only took its time, however many of those there are", async () => {
    const p = byHand();
    for (let i = 0; i < 2 * GONE; i++) {
      p.seconds(PATIENCE - 1);
      p.pictures[i]!.finish();
      await p.refreshed();
    }
    expect(p.did.filter((d) => d !== "draw" && d !== "work" && d !== "show")).toEqual([]);
    p.stop();
  });

  it("nor any after it, means that the graphics are gone", async () => {
    const p = byHand();
    for (let s = 1; s < GONE; s++) {
      p.seconds(1);
      await p.refreshed();
    }
    expect(p.did).not.toContain("gone");
    p.seconds(1);
    expect(p.since()).toContain("gone");
    p.stop();
  });

  it("means the same if each is refused, but not while the page is out of sight and nothing is drawn", async () => {
    const p = byHand({ drawn: () => Promise.reject(new Error("no device")) });
    await p.settled();
    p.seconds(2 * GONE);
    expect(p.did).not.toContain("gone");
    for (let s = 0; s < GONE; s++) {
      await p.refreshed();
      p.seconds(1);
    }
    expect(p.did).toContain("gone");
    p.stop();
    const left = byHand();
    left.seconds(2 * GONE);
    expect(left.did).not.toContain("gone");
    left.stop();
  });

  it("is nothing to play that was stopped meanwhile, and its timer stops with it", async () => {
    const p = byHand();
    p.seconds(PATIENCE);
    p.stop();
    expect(p.ticking()).toBe(false);
    p.since();
    p.pictures[0]!.finish();
    await p.refreshed();
    await p.refreshed();
    expect(p.since()).toEqual([]);
  });
});
