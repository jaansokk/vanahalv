// The valley by the level's rules: that the five stay behind whether she asks or not, that a fall is
// only a slip, and that landing beyond the heap loses them, whatever she did before.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import { NO_INTENT } from "../../../traversal/intent";
import { terrainOf } from "../../../traversal/terrain";
import { keys, play, seconds, simOn, untilHang } from "../../../traversal/testing";
import level from "../mjp01006.level";
import { applyOutcome, arrivalAt, arrive, failAttempt, hazardAt, objective } from "../../state";
import { BED, DOWN, FOOTPRINTS } from "./forest";
import { after, begin, offered, resumed } from "./playing";
import { FIVE } from "./six";

const at = (x: number, y = 0): Required<Place> => ({ location: "valley", x, y, z: 0 });
/** Her feet while she hangs from the bough. */
const HANGING = DOWN + 0.8;
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const heap = (s: LevelState) => s.world.objects["valley-heap"]!.state;
const all = <T>(value: T) => FIVE.map(() => value);

// They come out of the clearing with her, all that was there solved.
const START = (["the-five-come", "plan-heard", "pond-asked", "pond-drained", "bench-asked", "bench-broken"] as const).reduce(
  (s, solve) => after(level, applyOutcome(level, s, { solve }, null, "before")),
  begin(level, { companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])) }),
);

/** What comes of her feet being there, on the ground or in the air, until nothing more does. */
function comes(s: LevelState, place: Place, standing: boolean): LevelState {
  for (let now = arrivalAt(level, s, place, standing); now; now = arrivalAt(level, s, place, standing)) s = after(level, arrive(level, s, now.id, place));
  return s;
}
const asked = () => comes(START, at(128.6), true);
/** Down the scar to the shelf, where the game is saved as she walks over it. */
const onShelf = (s: LevelState) => comes(comes(s, at(131, -0.2), true), at(137, DOWN), true);
const along = (s: LevelState, to: number) => {
  for (let x = BED - 2.2; x <= to; x += 0.1) s = comes(s, at(x, HANGING), false);
  return s;
};
const over = (s: LevelState) => comes(along(s, BED + 2.2), at(BED + 2.6, DOWN), true);

describe("the valley", () => {
  it("has her ask the five to wait, and has them stay on the brow whether she stops there or leaps over its edge", () => {
    expect(arrivalAt(level, START, at(128.6), true)?.id).toBe("valley-asks");
    expect(asked().checkpoint).toBe("valley-on-the-brow");
    for (const s of [onShelf(asked()), onShelf(START)]) {
      expect(doing(s)).toEqual(all("waiting"));
      expect(FIVE.every((id) => { const c = s.world.companions![id]!; return c.doing === "waiting" && (c.place?.x ?? 999) < 130.5; })).toBe(true);
      expect(objective(level, s)).toBe("forest-crossed");
    }
  });

  it("says that they let her go first only to one who leapt past where she asks them", () => {
    expect(arrivalAt(level, START, at(132, -1), true)?.id).toBe("valley-goes-first");
    expect(arrivalAt(level, asked(), at(132, -1), true)).toBeNull();
    expect(arrivalAt(level, asked(), at(128.6), true)).toBeNull();
  });

  it("has the heap stir, lie still, look up and gape as she goes along the bough", () => {
    const s = onShelf(asked());
    expect(heap(s)).toBe("still");
    expect([BED - 1.4, BED - 0.7, BED - 0.1, BED + 0.9].map((x) => heap(along(s, x)))).toEqual(["stirring", "still", "stirring", "gaping"]);
  });

  it("puts her back on the shelf from any fall, the heap still again and the five where they were", () => {
    const saved = onShelf(asked());
    expect(saved.checkpoint).toBe("valley-on-the-shelf");
    for (const x of [BED - 2.2, BED - 1.2, BED, BED + 1.2, BED + 2.2]) {
      const there = along(saved, x);
      expect(hazardAt(level, there, at(x, HANGING))).toBeNull();
      const caught = hazardAt(level, there, at(x, DOWN - 0.5));
      expect(caught?.id).toBe("valley-in-the-heap");
      const back = failAttempt(there, caught!.id, caught!.fail, { module: level }).state;
      expect([back.checkpoint, heap(back), objective(level, back)]).toEqual(["valley-on-the-shelf", "still", "forest-crossed"]);
      expect(doing(back)).toEqual(all("waiting"));
      expect(back.world.solved).toEqual(saved.world.solved);
      // And she can go on from there as before.
      expect(over(back).world.solved).toContain("forest-crossed");
    }
  });

  it("loses all five as she lands on the far bank, with the prints left and the game saved there", () => {
    for (const s of [over(onShelf(asked())), over(onShelf(START)), resumed(level, over(onShelf(START)))]) {
      expect(doing(s)).toEqual(all("away"));
      expect(heap(s)).toBe("gone");
      expect(FOOTPRINTS.every((id) => s.world.objects[id]!.state === "rest")).toBe(true);
      expect(s.world.solved).toContain("forest-crossed");
      expect(s.checkpoint).toBe("valley-far-side");
      expect(objective(level, s)).toBe("bore-the-hole");
      // Nothing is left to do or to fall into on the way back.
      expect(hazardAt(level, s, at(BED, DOWN - 0.9))).toBeNull();
      for (let x = 122; x < 160; x += 0.5) expect(offered(level, s, at(x, x < 131.4 ? 0 : DOWN))).toBeNull();
    }
  });

  it("happens only as she lands: not in the air over the bank, and not on the near side", () => {
    const s = along(onShelf(asked()), BED + 2.2);
    expect(arrivalAt(level, s, at(BED + 2.6, DOWN + 0.6), false)).toBeNull();
    expect(arrivalAt(level, s, at(138, DOWN), true)).toBeNull();
    // Nor on top of the bough's end, which reaches out over the bank.
    expect(arrivalAt(level, s, at(BED + 2.7, DOWN + 2.4), true)).toBeNull();
  });

  it("shows no print before that", () => {
    for (const id of FOOTPRINTS) expect(level.objects!.find((o) => o.id === id)!.hiddenIn).toContain(START.world.objects[id]!.state);
  });
});

describe("the way over the stream", () => {
  const terrain = terrainOf(level);
  const here = (x: number, y: number) => {
    const w = simOn(terrain, { x, y, z: 0 }, "side", { x: 1, z: 0 });
    w.safe = (feet) => hazardAt(level, START, feet) === null;
    return w;
  };
  const caught = (w: ReturnType<typeof here>) => w.drives.some((d) => d.place && hazardAt(level, START, d.place) !== null);

  it("is a jump up to the bough, along it, and down on the far bank", () => {
    const w = here(BED - 2.65, DOWN);
    play(w, keys("Space", "KeyD"), 1);
    untilHang(w, keys("KeyD"));
    expect(w.s.mode.kind).toBe("hang");
    play(w, keys("KeyD"), seconds(16));
    if (w.s.mode.kind === "hang") play(w, keys("KeyS"), 2);
    play(w, NO_INTENT, seconds(1));
    expect(w.feet.x).toBeGreaterThan(BED + 2.3);
    expect(w.feet.y).toBeCloseTo(DOWN, 1);
    expect(caught(w)).toBe(false);
  });

  it("keeps her hanging: she can't pull herself up onto the bough, where the heap would rise through her", () => {
    const w = here(BED - 2.65, DOWN);
    play(w, keys("Space", "KeyD"), 1);
    untilHang(w, keys("KeyD"));
    play(w, keys("KeyW"), seconds(2));
    play(w, keys("Space"), seconds(1));
    expect(w.feet.y).toBeLessThan(DOWN + 1.5);
  });

  it("is too wide to jump without the bough", () => {
    const w = here(BED - 4, DOWN);
    w.t = { ...terrain, grips: terrain.grips.filter((g) => g.shape !== "valley-bough") };
    // Off the very edge, at a run.
    for (let i = 0; i < seconds(3) && w.feet.y > DOWN - 0.3; i++) play(w, keys("KeyD", ...(w.feet.x > BED - 2.4 ? ["Space"] : [])), 1);
    expect(w.feet.y).toBeLessThan(DOWN - 0.25);
    expect(w.feet.x).toBeLessThan(BED + 2.3);
  });

  it("has a slope down to it that she can't climb again", () => {
    const w = here(136, DOWN);
    play(w, keys("KeyA"), seconds(8));
    expect(w.feet.y).toBeLessThan(DOWN + 1);
  });
});
