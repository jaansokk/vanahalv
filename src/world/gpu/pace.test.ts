import { describe, expect, it } from "vitest";
import { play, watchPictures, type Pace, type Shown } from "./pace";

/** A chip that takes `chip` ms a picture, and a game that takes `code` ms of work and `out` ms to write a picture out, on a clock of their own. */
function stage(chip: number, code: number, out = 3) {
  const did: string[] = [];
  let [time, free] = [0, 0];
  const until = (to: number) => Promise.resolve().then(() => void (time = Math.max(time, to)));
  const pace: Pace = {
    write: () => (did.push("write"), (time += out)),
    hand: () => (did.push("hand"), (free = time + chip)),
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
  it("works out the next picture and writes it out while the chip draws this one, and shows only what is finished", async () => {
    const { pace, did } = stage(20, 7);
    await pictures(pace, 2);
    expect(did.slice(0, 9)).toEqual(["write", "hand", "work 3", "write", "show", "hand", "work 20", "write", "show"]);
  });

  it("takes as long as the chip alone when the work is the shorter", async () => {
    const shown = await pictures(stage(20, 7).pace, 4);
    expect(shown.map((s) => s.at)).toEqual([23, 43, 63, 83]);
    expect(shown[3]).toMatchObject({ work: 7, writes: 3, waits: 0, rest: 10 });
  });

  it("stops when it is told to, without showing what was under way", async () => {
    const { pace, did } = stage(20, 7);
    play(pace)();
    await new Promise((r) => setTimeout(r));
    expect(did).toEqual(["write", "hand", "work 3", "write"]);
  });
});
