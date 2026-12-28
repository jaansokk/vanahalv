// The smithy by the level's rules: the hole, the answer, the tongue, the nail and the pulls, in order
// and out of it, that nothing solved is ever lost, and that who comes in never hides Elli at work.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { SPEED } from "../../../locomotion";
import { paced } from "../../../traversal/body";
import { gather, stepCompany } from "../../companions";
import { actOut } from "../../companionsTesting";
import { haulSpot } from "../../grapple";
import { lengthOf, seatIn } from "../../moments";
import { failStaged, objective, offerAt, waitingIn } from "../../state";
import { fairFrom, readSweeps, restartSweeps, stepSweeps, sweptBy, type Sweeps } from "../../sweeps";
import { comes } from "./coming";
import { begin, does, offered, reads, resumed, sweepsWhen } from "./playing";
import { BROTHERS, FIVE } from "./six";
import { BOOK as BOOK_AT, REAL_BENCH, SMITHY, smithyScene } from "./smithy";

const inside = (x: number, z: number): Place => ({ location: "smithy-room", x: SMITHY.x + x, y: 0.06, z: SMITHY.z + z });
const [HOLE, BOOK, BLOCK] = [inside(-0.95, 0.35), inside(BOOK_AT.x + 0.5, BOOK_AT.z), inside(1, -2.1)];
const BENCH: Place = { location: "smithy-yard", x: SMITHY.x + REAL_BENCH.x, z: SMITHY.z + 5.5 };
/** Where the tongue comes to rest at either side, and she stands beside it. */
const BESIDE = { forge: inside(-0.55, -1.75), door: inside(-0.55, 1.75) } as const;
type Side = keyof typeof BESIDE;
const SIDES = Object.keys(BESIDE) as Side[];
const TONGUE = level.sweeps!.find((s) => s.id === "tongue")!;

// The five are inside the devil when Elli comes here.
const START = begin(level, { checkpoint: "by-the-smithy" });
const doing = (s: LevelState, id: string) => s.world.companions?.[id]?.doing;
const state = (s: LevelState, id: string) => s.world.objects[id]!.state;
const lasts = (id: string) => lengthOf(level.moments!.find((m) => m.id === id)!);

/** Whether the tongue is in the room a few seconds on. */
function tongueOut(s: LevelState): boolean {
  let w = restartSweeps(level, s);
  for (let i = 0; i < 240; i++) w = stepSweeps(level, w, 1 / 60, s);
  return readSweeps(level, w, null).tongue!.out > 0;
}

const bored = () => does(level, does(level, START, "bore", HOLE), "bore", HOLE);
const answered = () => reads(level, bored(), "answer", BOOK);
const armed = () => does(level, answered(), "take:nail", BLOCK);
const resting = (s: LevelState, side: Side = "forge"): Sweeps => sweepsWhen(level, s, (w) => offered(level, s, BESIDE[side], w) === "strike-tongue");
const nailed = (side: Side = "forge") => {
  const s = armed();
  return does(level, s, "strike-tongue", BESIDE[side], resting(s, side));
};
const pull = (s: LevelState) => {
  const w = sweepsWhen(level, s, () => true);
  const at = readSweeps(level, w, BESIDE.forge).tongue!.near!;
  return does(level, s, "pull-tongue", { location: "smithy-room", x: at.x, y: 0.06, z: at.z + 0.4 }, w);
};

describe("the smithy", () => {
  it("shows nobody and nothing of the Old Devil but his tongue", () => {
    const things = [...smithyScene.objects!, ...(smithyScene.actors ?? [])].map((o) => o.asset ?? "");
    for (const asset of things) expect(asset).not.toMatch(/devil|footprint/);
    expect(smithyScene.actors ?? []).toEqual([]);
  });

  it("says nothing by itself, in no outcome and no moment", () => {
    // Every line of its text is a name, a word on a button or the ending's.
    const used = new Set<string>([
      ...smithyScene.locations!.map((l) => l.name),
      ...smithyScene.objects!.map((o) => o.name),
      ...smithyScene.sweeps!.map((x) => x.name),
      ...smithyScene.interactions!.map((i) => i.prompt),
      ...smithyScene.endings!.map((e) => e.text!),
    ]);
    for (const key of Object.keys(smithyScene.text!)) expect(used, key).toContain(key);
    for (const m of smithyScene.moments!) for (const b of m.beats) expect(b).not.toHaveProperty("say");
  });

  it("stages every moment for 3 to 10 seconds, and a capture for 3 to 5", () => {
    for (const m of smithyScene.moments!) {
      expect(lengthOf(m), m.id).toBeGreaterThanOrEqual(3);
      expect(lengthOf(m), m.id).toBeLessThanOrEqual(10);
    }
    expect(lasts("in-its-coils")).toBeLessThanOrEqual(5);
    expect(lasts("it-falls-to-dust")).toBeGreaterThanOrEqual(6);
    expect(lasts("it-falls-to-dust")).toBeLessThanOrEqual(9);
  });

  it("has the book where nobody opens it by mistake: neither where she is put back nor where the tongue comes", () => {
    const back = level.checkpoints!.find((c) => c.id === "by-the-book")!.at;
    const s = answered();
    expect(offered(level, s, { location: "smithy-room", x: back.x, y: 0.06, z: back.z })).toBeNull();
    const with_ = armed();
    for (const w of [restartSweeps(level, with_), ...SIDES.map((side) => resting(with_, side))]) {
      const tip = readSweeps(level, w, inside(BOOK_AT.x, BOOK_AT.z)).tongue!.near;
      if (tip) expect(Math.hypot(tip.x - SMITHY.x - BOOK_AT.x, tip.z - SMITHY.z - BOOK_AT.z)).toBeGreaterThan(0.95);
    }
  });

  it("offers the auger and the nail at first, and no book", () => {
    expect(offered(level, START, HOLE)).toBe("bore");
    expect(offered(level, START, BLOCK)).toBe("try-the-nail");
    expect(offered(level, START, BOOK)).toBeNull();
    expect(tongueOut(START)).toBe(false);
  });

  it("lets her try the nail as often as she likes, before the hole and after it, and keeps it fast", () => {
    for (let s of [START, bored()]) {
      const seen = new Set<string>();
      for (let i = 0; i < 4; i++) {
        s = does(level, s, "try-the-nail", BLOCK);
        seen.add(state(s, "nail-in-block"));
        expect(s.world.carrying).toBeNull();
        expect(state(s, "nail")).toBe("unseen");
      }
      expect([...seen].sort()).toEqual(["leant", "stuck"]);
    }
  });

  it("darkens the hole and brings the book once the auger is through, and saves there", () => {
    const s = bored();
    expect([state(s, "board"), state(s, "answer")]).toEqual(["dark", "closed"]);
    expect(s.world.solved).toContain("bore-the-hole");
    expect(s.checkpoint).toBe("by-the-book");
    expect(offered(level, s, HOLE)).toBeNull();
    expect(offered(level, s, BOOK)).toBe("read:answer");
    // Out of a puff of smoke, before her eyes.
    expect(level.objects!.find((o) => o.id === "answer")!.appears).toBe(true);
  });

  it("brings the tongue only once the answer is read, with the nail to take", () => {
    expect(tongueOut(bored())).toBe(false);
    const s = answered();
    expect(tongueOut(s)).toBe(true);
    expect(offered(level, s, BLOCK)).toBe("take:nail");
    // Where a capture puts her back, the tongue doesn't reach.
    const back = level.checkpoints.find((c) => c.id === s.checkpoint)!;
    const { root } = TONGUE;
    expect(Math.hypot(back.at.x - root.x, back.at.z - root.z)).toBeGreaterThan(TONGUE.length + 0.3);
    for (const at of Object.values(BESIDE)) expect(Math.hypot(at.x - root.x, at.z - root.z)).toBeGreaterThan(fairFrom(TONGUE));
  });

  it("doesn't reach her where she has just read, as it comes in", () => {
    const s = answered();
    let w = restartSweeps(level, s);
    for (let i = 0; i < 60 * 6; i++) {
      w = stepSweeps(level, w, 1 / 60, s);
      expect(sweptBy(level, s, BOOK, w)).toBeNull();
    }
  });

  it("winds round her when it catches her, and puts her back by the book with the hole, the answer and the nail she took", () => {
    const { state: with_, happened } = comes(level, armed(), BLOCK);
    expect(happened).toContain("the-tongue-rests");
    const at = inside(0.2, 0);
    let w = restartSweeps(level, with_);
    for (let i = 0; i < 60 * 20 && !sweptBy(level, with_, at, w); i++) w = stepSweeps(level, w, 1 / 60, with_);
    const caught = sweptBy(level, with_, at, w)!;
    expect(caught).toMatchObject({ by: "tongue", stage: "in-its-coils" });
    const s = failStaged(with_, caught.by, caught.text, caught.stage!, at, "capture").state;
    expect(s.world.solved).toEqual(expect.arrayContaining(["bore-the-hole", "read-the-answer"]));
    expect(tongueOut(s)).toBe(true);
    // Not back on its block without a word: she still has it, and can strike.
    expect(s.world.carrying).toBe("nail");
    expect(offered(level, s, BESIDE.forge, resting(s))).toBe("strike-tongue");
  });

  it("keeps the prompt to strike in sight from the moment she has the nail, and until it is driven", () => {
    const waits = (s: LevelState, location = "smithy-room") => waitingIn(level, s, location)?.id ?? null;
    expect([bored(), answered()].map((s) => waits(s))).toEqual([null, null]);
    const s = armed();
    expect(waits(s)).toBe("strike-tongue");
    // Back after it has caught her, too, but not outside.
    expect(waits(failStaged(s, "tongue", true, "in-its-coils", BESIDE.forge, "capture").state)).toBe("strike-tongue");
    expect(waits(s, "smithy-yard")).toBeNull();
    for (const side of SIDES) expect(waits(nailed(side))).toBeNull();
    // It says the same as the offer it waits for.
    const w = resting(s);
    expect(offerAt(level, s, BESIDE.forge, { sweeps: w })?.prompt).toBe(waitingIn(level, s, "smithy-room")!.prompt);
  });

  it("lets her strike only with the nail in her hand", () => {
    const s = answered();
    const w = sweepsWhen(level, s, (x) => readSweeps(level, x, BESIDE.forge).tongue!.resting);
    expect(offered(level, s, BESIDE.forge, w)).not.toBe("strike-tongue");
  });

  it.each(SIDES)("keeps clear of her all who come in, as she pulls with the nail towards the %s", (side) => {
    let s = nailed(side);
    const { angle, along } = s.world.facts.nailed as { angle: number; along: number };
    expect(angle > 90).toBe(side === "forge");
    for (let i = 0; i < 3; i++) s = pull(s);
    const { stand } = haulSpot(TONGUE, angle);
    // The camera looks down at her from +x and +z.
    const [cx, cz, down] = [0.633, 0.774, (35 * Math.PI) / 180];
    for (const id of FIVE) {
      const p = s.world.companions![id]!.place!;
      const [dx, dz] = [p.x - stand.x, p.z - stand.z];
      const beside = Math.abs(dx * cz - dz * cx);
      const hides = 1.75 - (dx * cx + dz * cz) * Math.tan(down);
      // Either well to one side of her on the picture, or no higher on it than her shins.
      expect(beside > 0.55 || hides < 0.25, `${id}: ${beside.toFixed(2)} beside her, hides ${hides.toFixed(2)} m of her`).toBe(true);
      // And out of reach of the end that slaps about beyond the nail.
      const [nx, nz] = [TONGUE.root.x + Math.sin((angle * Math.PI) / 180) * along, TONGUE.root.z + Math.cos((angle * Math.PI) / 180) * along];
      expect(Math.hypot(p.x - nx, p.z - nz), id).toBeGreaterThan(TONGUE.length - along + 0.2);
    }
  });

  it("lets everyone out, a pull at a time, the elder brothers first, and leaves nothing of the tongue at the fourth", () => {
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
    expect(offered(level, s, BENCH)).toBeNull();
    s = pull(s);
    expect(state(s, "board")).toBe("split");
    expect(tongueOut(s)).toBe(false);
    expect(objective(level, s)).not.toBe("devil-broken");
    // Out in the yard the five stand by the bench, and leave room before it.
    // Wherever she comes out of the doorway to, she can sit down from there on, and nothing holds her.
    expect(offered(level, s, BENCH)).toBeNull();
    for (const at of [{ location: "smithy-yard", x: SMITHY.x, z: SMITHY.z + 5.2 }, { ...BENCH, z: BENCH.z + 1 }, BENCH]) expect(comes(level, s, at).happened).toEqual(["out-of-the-smithy"]);
    s = comes(level, s, { location: "smithy-yard", x: SMITHY.x, z: SMITHY.z + 6.4 }).state;
    expect(s.checkpoint).toBe("before-the-bench");
    const five = FIVE.map((id) => s.world.companions![id]!.place!);
    for (const p of five) expect(Math.hypot(p.x - BENCH.x, p.z - SMITHY.z - REAL_BENCH.z)).toBeLessThan(3.5);
    for (const p of five) expect(Math.hypot(p.x - BENCH.x, p.z - BENCH.z)).toBeGreaterThan(1);
    // And off her way out of the door.
    for (const p of five) expect(Math.abs(p.x - SMITHY.x)).toBeGreaterThan(1.5);
    // She can sit down from well before it, from where she comes up to them too.
    const elder = five[0]!;
    for (const at of [BENCH, { ...BENCH, x: BENCH.x + 1.6 }, { ...BENCH, x: elder.x + 0.6, z: elder.z + 1.2 }]) expect(offered(level, s, at), `${at.x}, ${at.z}`).toBe("sit-down");
    const before = s;
    s = does(level, s, "sit-down", BENCH);
    expect(s.world.ending).toBe("room-for-six");
    // The women come up to their seats, wherever Elli stands as she sits down.
    for (const her of [BENCH, { ...BENCH, x: BENCH.x - 0.6, z: BENCH.z + 0.9 }, { ...BENCH, x: BENCH.x + 1.2 }]) {
      const { walkers } = actOut(level, before, gather(level, before, her, "before-the-bench"), "round-the-bench", her).company;
      for (const w of walkers) if (w.sit) expect(Math.hypot(w.x - w.sit.x, w.z - w.sit.z), w.id).toBeLessThan(0.85);
    }
    // However they stand about as she does, and in each other's way: at the end nobody is left standing before it.
    const starts = gather(level, before, BENCH, "before-the-bench");
    const about = [[-1.9, 5.7], [-0.4, 5.6], [-1.2, 5.2], [-1.5, 6.1], [-0.8, 6.3]] as const;
    for (let turn = 0; turn < 5; turn++) {
      const jam = { ...starts, walkers: starts.walkers.map((w, i) => ({ ...w, x: SMITHY.x + about[(i + turn) % 5]![0], z: SMITHY.z + about[(i + turn) % 5]![1] })) };
      const { walkers } = actOut(level, before, jam, "round-the-bench", { ...BENCH, x: BENCH.x - 1.4, z: BENCH.z + 0.8 }).company;
      for (const w of walkers) {
        expect(w.walk, `${w.id} ${turn}`).toBeUndefined();
        if (w.sit) expect(Math.hypot(w.x - w.sit.x, w.z - w.sit.z), `${w.id} ${turn}`).toBeLessThan(1.1);
      }
    }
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

  const OUT = { x: SMITHY.x, z: SMITHY.z + 6.4 };
  it.each(SIDES.flatMap((side) => [[side, "runs ahead of them", SPEED.run, 0], [side, "walks", SPEED.walk, 0], [side, "stands in the doorway", SPEED.walk, 6]] as const))("has all five out and by the bench, from the %s, though Elli %s", (side, _how, pace, stands) => {
    let s = nailed(side);
    for (let i = 0; i < 3; i++) s = pull(s);
    const { stand } = haulSpot(TONGUE, (s.world.facts.nailed as { angle: number }).angle);
    let at: Place = { location: "smithy-room", y: 0.06, ...stand };
    let company = actOut(level, s, gather(level, s, at, "tongue-is-nailed"), "it-falls-to-dust", at).company;
    s = pull(s);
    // She goes out by the door, and up against none of them.
    const speed = paced(pace) / 60;
    let waits = 0;
    for (const to of [{ x: OUT.x, z: SMITHY.z + 4.2 }, { x: OUT.x, z: SMITHY.z + 4.9 }, OUT]) {
      for (let i = 0; i < 60 * 30; i++) {
        const [dx, dz] = [to.x - at.x, to.z - at.z];
        const d = Math.hypot(dx, dz);
        if (d < 0.02 && (to.z !== SMITHY.z + 4.9 || (waits += 1 / 60) > stands)) break;
        const k = d < 0.02 ? 0 : Math.min(1, speed / d);
        const next = { x: at.x + dx * k, z: at.z + dz * k };
        const free = company.walkers.every((w) => Math.hypot(w.x - next.x, w.z - next.z) > 0.42 || Math.hypot(w.x - next.x, w.z - next.z) > Math.hypot(w.x - at.x, w.z - at.z));
        const going = free ? { x: dx * k * 60, z: dz * k * 60 } : { x: 0, z: 0 };
        if (free) at = { location: next.z < SMITHY.z + 4.55 ? "smithy-room" : "smithy-yard", ...next, y: next.z < SMITHY.z + 4.55 ? 0.06 : 0 };
        const feet = { x: at.x, y: at.y ?? 0, z: at.z };
        company = stepCompany(level, company, 1 / 60, { state: s, elli: { feet, going, held: null, ground: true }, others: [], seen: () => true });
      }
    }
    expect(Math.hypot(at.x - OUT.x, at.z - OUT.z)).toBeLessThan(0.05);
    // She sits down at once, whoever is still on the way.
    company = actOut(level, s, company, "round-the-bench", at).company;
    for (const w of company.walkers) expect(w.z - SMITHY.z, w.id).toBeGreaterThan(4.7);
    for (const w of company.walkers) {
      const to = w.sit ?? s.world.companions![w.id]!.place!;
      expect(Math.hypot(w.x - to.x, w.z - to.z), w.id).toBeLessThan(1.8);
    }
  });
});
