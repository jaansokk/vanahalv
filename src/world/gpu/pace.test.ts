import { describe, expect, it } from "vitest";
import { play, watchPictures, type Pace, type Shown } from "./pace";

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
