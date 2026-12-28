// The bridge by the level's rules: the trunk across the bed, the book on the stone, and the five, who
// come once, whether she reads it or climbs to the road without it.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { START as AT, STONE, TRUNK } from "./bridge";
import { arrivalAt, arrive, lightAt } from "../..";
import { companyGround, heightIn, NO_COMPANY } from "../../companions";
import { actOut } from "../../companionsTesting";
import { WALKS } from "../../ground";
import { groundBelow } from "../../../traversal/terrain";
import { worldTerrain } from "../../reach";
import { after, begin, offered, reads, resumed } from "./playing";
import { FIVE } from "./six";

const BY_THE_STONE: Place = { location: "stream", x: STONE.x, y: -2, z: 0 };
const TOP: Place = { location: "stream", x: 21, y: 0, z: 0 };
const START = begin(level);
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
/** Elli's feet come to `at`: what arrives there does. */
const comes = (s: LevelState, at: Place): LevelState => {
  const a = arrivalAt(level, s, at, true);
  return a ? comes(after(level, arrive(level, s, a.id, at)), at) : s;
};

describe("under the bridge", () => {
  it("starts with her alone, standing in the dry bed", () => {
    expect(level.checkpoints.find((c) => c.id === level.start)!.at).toEqual(AT);
    expect(groundBelow(worldTerrain(level, START.world), AT.x, AT.z, AT.y + 0.5)).toBe(AT.y);
    expect(doing(START)).toEqual(FIVE.map(() => "away"));
    expect(lightAt(level, START, null).time).toBe("evening");
  });

  it("lays a trunk over her way that she has to jump, and jumps with ease", () => {
    const terrain = worldTerrain(level, START.world);
    const high = (x: number) => groundBelow(terrain, x, 0, TRUNK.y + 3) - TRUNK.y;
    expect(high(TRUNK.x)).toBeGreaterThan(WALKS.rise + 0.1);
    expect(high(TRUNK.x)).toBeLessThan(0.6);
    // She stands clear of it on both sides, on level ground.
    for (const x of [AT.x, TRUNK.x - 1, TRUNK.x + 1, BY_THE_STONE.x]) expect(high(x), `at ${x}`).toBe(0);
  });

  it("brings the five once the book is read, and saves by it", () => {
    expect(offered(level, START, BY_THE_STONE)).toBe("read:stream-book");
    const s = reads(level, START, "stream-book", BY_THE_STONE);
    expect(s.world.solved).toContain("the-five-come");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
    expect(s.checkpoint).toBe("stream-by-the-stone");
    expect(lightAt(level, s, null).time).toBe("evening");
    expect(doing(resumed(level, s))).toEqual(FIVE.map(() => "following"));
    // Up on the road they don't come a second time.
    expect(arrivalAt(level, s, TOP, true)).toBeNull();
  });

  it("brings them on the road where the book is left unread, which she can still go back to", () => {
    const s = comes(START, TOP);
    expect(s.world.solved).toContain("the-five-come");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
    expect(s.checkpoint).toBe("stream-on-the-road");
    expect(offered(level, s, BY_THE_STONE)).toBe("read:stream-book");
    const read = reads(level, s, "stream-book", BY_THE_STONE);
    expect(read.world.read).toContain("stream-book");
    expect(read.world.solved).toEqual(s.world.solved);
    expect(read.checkpoint).toBe("stream-on-the-road");
  });

  it("leaves the five a way over the bridge and down to her", () => {
    const ground = companyGround(level, START);
    for (const id of FIVE) expect(heightIn(level, id)).toBeGreaterThan(1.4);
    for (const line of [{ from: 2, to: 14, z: -6 }, { from: 22, to: 11, z: -0.8 }]) {
      let y = 0;
      const step = Math.sign(line.to - line.from) * 0.2;
      for (let x = line.from; Math.abs(x - line.to) > 0.1; x += step) {
        const at = ground.room(x, line.z, y);
        expect(at, `at ${x.toFixed(1)}, ${line.z}`).not.toBeNull();
        y = at!;
      }
    }
  });

  it("has all five walk the whole way they are sent, in one file and in ten seconds", () => {
    for (const [moment, at] of [["stream-they-come", BY_THE_STONE], ["stream-they-catch-up", { ...TOP, x: 20.5 }]] as const) {
      const { beats } = level.moments!.find((m) => m.id === moment)!;
      expect(beats.some((b) => b.run || b.say), moment).toBe(false);
      const { company, seconds } = actOut(level, START, NO_COMPANY, moment, at);
      expect(seconds, moment).toBeLessThan(10.1);
      const last = beats[beats.length - 1]!.walk!;
      for (const w of company.walkers) expect(Math.hypot(w.x - last[w.id]!.x, w.z - last[w.id]!.z), `${w.id} in ${moment}`).toBeLessThan(1.2);
    }
  });
});
