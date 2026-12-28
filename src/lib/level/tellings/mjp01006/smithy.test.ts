// The smithy by the level's rules: the hole, the answer, the tongue, the nail and the pulls, in order
// and out of it, and that nothing solved is ever lost.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { gather } from "../../companions";
import { actOut } from "../../companionsTesting";
import { seatIn } from "../../moments";
import { failAttempt, objective } from "../../state";
import { fairFrom, readSweeps, restartSweeps, stepSweeps, type Sweeps } from "../../sweeps";
import { comes } from "./coming";
import { begin, does, offered, reads, resumed, sweepsWhen } from "./playing";
import { BROTHERS, FIVE } from "./six";
import { BOOK as BOOK_AT, SMITHY } from "./smithy";

const inside = (x: number, z: number): Place => ({ location: "smithy-room", x: SMITHY.x + x, y: 0.06, z: SMITHY.z + z });
const [HOLE, BOOK, BLOCK] = [inside(-0.95, 0.35), inside(BOOK_AT.x + 0.5, BOOK_AT.z), inside(1, -2.1)];
const BENCH: Place = { location: "smithy-yard", x: SMITHY.x + 3.35, z: SMITHY.z + 5.5 };
/** Where the tongue comes to rest at its far side, and she stands beside it. */
const BESIDE = inside(-0.55, -1.75);

// The five are inside the devil when Elli comes here.
const START = begin(level, { checkpoint: "by-the-smithy" });
const doing = (s: LevelState, id: string) => s.world.companions?.[id]?.doing;
const state = (s: LevelState, id: string) => s.world.objects[id]!.state;

/** Whether the tongue is in the room a few seconds on. */
function tongueOut(s: LevelState): boolean {
  let w = restartSweeps(level, s);
  for (let i = 0; i < 240; i++) w = stepSweeps(level, w, 1 / 60, s);
  return readSweeps(level, w, null).tongue!.out > 0;
}

const bored = () => does(level, does(level, START, "bore", HOLE), "bore", HOLE);
const answered = () => reads(level, bored(), "answer", BOOK);
const resting = (s: LevelState): Sweeps => sweepsWhen(level, s, (w) => offered(level, s, BESIDE, w) === "strike-tongue");
const nailed = () => {
  const armed = does(level, answered(), "take:nail", BLOCK);
  return does(level, armed, "strike-tongue", BESIDE, resting(armed));
};
const pull = (s: LevelState) => {
  const w = sweepsWhen(level, s, () => true);
  const at = readSweeps(level, w, BESIDE).tongue!.near!;
  return does(level, s, "pull-tongue", { location: "smithy-room", x: at.x, y: 0.06, z: at.z + 0.4 }, w);
};

describe("the smithy", () => {
  it("has the book where nobody opens it by mistake: neither where she is put back nor where the tongue comes", () => {
    const back = level.checkpoints!.find((c) => c.id === "by-the-book")!.at;
    const s = answered();
    expect(offered(level, s, { location: "smithy-room", x: back.x, y: 0.06, z: back.z })).toBeNull();
    const armed = does(level, s, "take:nail", BLOCK);
    for (const w of [restartSweeps(level, armed), resting(armed)]) {
      const tip = readSweeps(level, w, inside(BOOK_AT.x, BOOK_AT.z)).tongue!.near;
      if (tip) expect(Math.hypot(tip.x - SMITHY.x - BOOK_AT.x, tip.z - SMITHY.z - BOOK_AT.z)).toBeGreaterThan(0.95);
    }
  });

  it("offers only the auger at first: not the nail, and no book", () => {
    expect(offered(level, START, HOLE)).toBe("bore");
    expect(offered(level, START, BLOCK)).toBeNull();
    expect(offered(level, START, BOOK)).toBeNull();
    expect(tongueOut(START)).toBe(false);
  });

  it("brings the eye, the question and the book once the hole is through, and saves there", () => {
    const s = bored();
    expect([state(s, "board"), state(s, "old-devil"), state(s, "answer")]).toEqual(["eyed", "leaning", "closed"]);
    expect(s.world.solved).toContain("bore-the-hole");
    expect(s.checkpoint).toBe("by-the-book");
    expect(offered(level, s, HOLE)).toBeNull();
    expect(offered(level, s, BOOK)).toBe("read:answer");
  });

  it("brings the tongue only once the answer is read, with the nail to take", () => {
    expect(tongueOut(bored())).toBe(false);
    const s = answered();
    expect(tongueOut(s)).toBe(true);
    expect(offered(level, s, BLOCK)).toBe("take:nail");
    // Where a capture puts her back, the tongue doesn't reach.
    const back = level.checkpoints.find((c) => c.id === s.checkpoint)!;
    const root = level.sweeps![0]!.root;
    expect(Math.hypot(back.at.x - root.x, back.at.z - root.z)).toBeGreaterThan(level.sweeps![0]!.length + 0.3);
    expect(Math.hypot(BESIDE.x - root.x, BESIDE.z - root.z)).toBeGreaterThan(fairFrom(level.sweeps![0]!));
  });

  it("puts her back by the book when the tongue catches her, with the hole, the answer and the nail she took", () => {
    const { state: armed, happened } = comes(level, does(level, answered(), "take:nail", BLOCK), BLOCK);
    expect(happened).toContain("the-tongue-rests");
    const step = failAttempt(armed, "tongue", "tongue-catches", { as: "capture", encounter: "tongue-nailed", module: level });
    const s = step.state;
    expect(s.world.solved).toEqual(expect.arrayContaining(["bore-the-hole", "read-the-answer"]));
    expect(tongueOut(s)).toBe(true);
    // Not back on its block without a word: she still has it, and can strike.
    expect(s.world.carrying).toBe("nail");
    expect(offered(level, s, BESIDE, resting(s))).toBe("strike-tongue");
  });

  it("lets her strike only with the nail in her hand", () => {
    const s = answered();
    const w = sweepsWhen(level, s, (x) => readSweeps(level, x, BESIDE).tongue!.resting);
    expect(offered(level, s, BESIDE, w)).not.toBe("strike-tongue");
  });

  it("lets everyone out, a pull at a time, the elder brothers first, and breaks the devil at the fourth", () => {
    let s = nailed();
    expect(s.checkpoint).toBe("tongue-is-nailed");
    const out: string[][] = [];
    for (let i = 0; i < 3; i++) {
      s = pull(s);
      out.push(FIVE.filter((id) => doing(s, id) === "waiting"));
      // Coming back later, she finds as many out as there were.
      expect(FIVE.filter((id) => doing(resumed(level, s), id) === "waiting")).toEqual(out[i]);
    }
    expect(out).toEqual([FIVE.slice(0, 2), FIVE.slice(0, 4), [...FIVE]]);
    // She doesn't sit down before it is over.
    expect(does(level, s, "not-yet", BENCH).world.ending).toBeNull();
    s = pull(s);
    expect([state(s, "old-devil"), state(s, "board")]).toEqual(["broken", "burst"]);
    expect(tongueOut(s)).toBe(false);
    expect(objective(level, s)).not.toBe("devil-broken");
    // Out in the morning the five lead her to the bench, and leave room before it.
    s = comes(level, s, { ...BENCH, x: SMITHY.x }).state;
    expect(s.checkpoint).toBe("before-the-bench");
    const five = FIVE.map((id) => s.world.companions![id]!.place!);
    for (const p of five) expect(Math.hypot(p.x - SMITHY.x - 3.35, p.z - SMITHY.z - 4.95)).toBeLessThan(3.5);
    for (const p of five) expect(Math.hypot(p.x - BENCH.x, p.z - BENCH.z)).toBeGreaterThan(1);
    // She can sit down from well before it, from her way out of the door too.
    expect(offered(level, s, { ...BENCH, x: BENCH.x - 1.6 })).toBe("sit-down");
    const before = s;
    s = does(level, s, "sit-down", BENCH);
    expect(s.world.ending).toBe("room-for-six");
    // Four of the six sit, side by side on the bench with Elli between them, and the brothers stand.
    const at: Place = { ...BENCH, z: BENCH.z + 0.3 };
    const company = actOut(level, before, gather(level, before, at, "before-the-bench"), "round-the-bench", at).company;
    const seats = company.walkers.flatMap((w) => (w.sit ? [w.sit] : []));
    expect(company.walkers.filter((w) => !w.sit).map((w) => w.id).sort()).toEqual([...BROTHERS].sort());
    const hers = seatIn(level, { moment: "round-the-bench", beat: 1, at: 0, ran: 0 })!;
    const along = [...seats, hers].map((p) => p.x - BENCH.x).sort((a, b) => a - b);
    expect(along).toHaveLength(4);
    expect(along.indexOf(hers.x - BENCH.x)).toBeGreaterThan(0);
    expect(along.indexOf(hers.x - BENCH.x)).toBeLessThan(3);
    along.reduce((a, b) => (expect(b - a).toBeGreaterThan(0.4), b));
    expect(Math.max(...along.map(Math.abs))).toBeLessThan(0.7);
  });
});
