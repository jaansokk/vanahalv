// The mill pond by the level's rules: all six at the water, the five asked to wait, the way past it
// alone, the gate by hand, the beam, and the culvert below the dam.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { SPEED } from "../../../locomotion";
import { NO_INTENT } from "../../../traversal/intent";
import { groundBelow } from "../../../traversal/terrain";
import { keys, play, simOn, untilHang } from "../../../traversal/testing";
import { BED, CULVERT, HALF, INVERT } from "../../../made/things/culvert";
import { BROOK_ON, HANG, downstream } from "../../../made/things/milldam";
import { RUNS_OUT, kneelers, outOf } from "../../../made/things/millpond";
import { gather, stepCompany } from "../../companions";
import { frame, type Outing } from "../../companionsTesting";
import { lengthOf, play as playOn, stage } from "../../moments";
import { givingWay, sunkBy } from "../../pulled";
import { worldTerrain } from "../../reach";
import { arrivalAt, objective } from "../../state";
import { begin, caught, comes, does, goes, offered, resumed } from "../../playTesting";
import { BEAM_STONE, GATE, PIPE, POND, STUMP, pondScene } from "./pond";
import { FIVE } from "./six";
import { SEAM } from "./way";

const on = (x: number, z: number): Place => ({ location: "pond", x, z });
const BY_THE_STUMP = on(STUMP.x, STUMP.z + 1.3);
const [AT_THE_WATER, BY_THE_GATE, UNDER_THE_BEAM] = [on(85.2, 1.6), on(90.1, -3), on(BEAM_STONE.x, BEAM_STONE.z)];
/** By the road past the pond, up over the culvert and down again. */
const ROAD = [on(82, 0.9), on(85.4, 1.7), on(88.4, 2.1), on(90.3, 1.9)];
const ON = [...ROAD, on(91.4, 1.9), on(93.3, 1.3), on(96, 0.1)];

const START = begin(level, { solve: "the-five-come" }, { solve: "plan-heard", companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" }])), checkpoint: "to-the-pond" });
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const state = (s: LevelState, id: string) => s.world.objects[id]!.state;
const asked = () => does(level, START, "ask-at-the-pond", BY_THE_STUMP);
const drained = () => comes(level, asked(), { ...UNDER_THE_BEAM, y: 1 }, { hangs: "pond-beam" }).state;
const moment = (id: string) => pondScene.moments!.find((m) => m.id === id)!;

describe("the mill pond", () => {
  it("takes all six, and gives them back to try again", () => {
    const { state: s, happened } = comes(level, START, AT_THE_WATER);
    expect(happened).toEqual(["six-at-the-pond"]);
    expect(s.kept.attempts["six-at-the-pond"]).toBe(1);
    expect(s.checkpoint).toBe("to-the-pond");
    expect(state(s, "mill-pond")).toBe("full");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
  });

  it("can't be come to or passed with the five behind her", () => {
    expect(caught(level, START, ROAD[1]!)).toBe(true);
    // From the side of the stump too, straight to the shore.
    expect(caught(level, START, on(81.8, -4))).toBe(true);
  });

  it("turns whoever drinks to water, all five, each off a stone of its own and into the pond", () => {
    for (const id of ["six-drink", "five-drink"]) {
      const m = moment(id);
      // Longer than any other: Jaan asked for 1.4 times the 9.6 seconds it took.
      expect(lengthOf(m)).toBeGreaterThanOrEqual(13);
      expect(lengthOf(m)).toBeLessThanOrEqual(14);
      const beats = m.beats;
      expect(beats.flatMap((b) => b.clear ?? [])).toEqual(FIVE);
      const melt = beats.find((b) => b.melt)!.melt!;
      expect(Object.keys(melt)).toEqual(FIVE);
      for (const [who, to] of Object.entries(melt)) {
        expect(outOf(to.x - POND.x, to.z - POND.z), who).toBeLessThan(-0.4);
        const from = beats[0]!.walk![who]!;
        expect(outOf(from.x - POND.x, from.z - POND.z), who).toBeGreaterThan(0.2);
      }
      expect(beats.some((b) => b.run)).toBe(false);
    }
    const walks = Object.values(moment("six-drink").beats[0]!.walk!);
    for (const a of walks) for (const b of walks) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.75);
    expect(kneelers).toHaveLength(6);
  });

  it("gives them time to walk to their stones before the ice takes them, but for the last two's last steps", () => {
    // They come behind Elli to the water by the grass or the road, or from where they wait.
    const ways: readonly [string, LevelState, readonly Place[]][] = [
      ["six-drink", START, [on(78.5, 0), on(81.7, -2.3)]],
      ["six-drink", START, [on(78.5, 0), on(82, 0.9), on(84, 0.9)]],
      ["five-drink", asked(), [on(82.2, 0.9), ...ROAD, on(91.4, 1.9), on(93, 1.4)]],
    ];
    const late: string[] = [];
    for (const [id, s, way] of ways) {
      const from = way[0]!;
      const o: Outing = { module: level, state: s, feet: { x: from.x, y: 0, z: from.z }, company: gather(level, s, from, s.checkpoint), others: [], aspect: 1.6, wrong: [], t: 0, going: { x: 0, z: 0 } };
      for (const to of way.slice(1))
        while (Math.hypot(to.x - o.feet.x, to.z - o.feet.z) > 0.1 && o.t < 40) {
          const [dx, dz] = [to.x - o.feet.x, to.z - o.feet.z];
          const far = Math.hypot(dx, dz);
          frame(o, (dx / far) * SPEED.walk, (dz / far) * SPEED.walk);
        }
      const stones = moment(id).beats[0]!.walk!;
      const off = (w: { id: string; x: number; z: number }) => Math.hypot(w.x - stones[w.id]!.x, w.z - stones[w.id]!.z);
      let now = stage(level, s, o.company, id)!;
      while (!now.over) {
        const company = stepCompany(level, now.company, 1 / 60, { state: s, elli: { feet: o.feet, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true }, true);
        for (const w of company.walkers) {
          if (w.clear && w.clear.at < 0.02 && off(w) > (FIVE.findIndex((f) => f === w.id) < 3 ? 0.2 : 1)) late.push(`${id} ${w.id}: ${off(w).toFixed(2)} m`);
        }
        now = playOn(level, s, company, now.staging, 1 / 60);
      }
    }
    expect(late).toEqual([]);
  });

  it("has a stump to ask them by before any of it", () => {
    expect(offered(level, START, BY_THE_STUMP)).toBe("ask-at-the-pond");
    expect(caught(level, START, BY_THE_STUMP)).toBe(false);
    const s = asked();
    expect(doing(s)).toEqual(FIVE.map(() => "waiting"));
    expect(s.checkpoint).toBe("by-the-stump");
    expect(objective(level, s)).toBe("pond-drained");
    expect(offered(level, s, BY_THE_STUMP)).toBeNull();
    expect(doing(resumed(level, s))).toEqual(FIVE.map(() => "waiting"));
  });

  it("lets Elli go by it alone, with its eyes open", () => {
    const s = goes(level, asked(), ...ROAD, BY_THE_GATE);
    expect(s.kept.restored).toBe(0);
    expect(state(s, "mill-pond")).toBe("watching");
  });

  it("takes her if she wades in, and she is back by the stump with the five still waiting", () => {
    const { state: s, happened } = comes(level, asked(), on(POND.x - 1, POND.z + 1.4));
    expect(happened).toContain("into-the-water");
    expect(s.checkpoint).toBe("by-the-stump");
    expect(s.world.solved).toContain("pond-asked");
    expect(state(s, "mill-pond")).toBe("full");
    const long = lengthOf(moment("elli-melts"));
    expect(long).toBeGreaterThanOrEqual(3);
    expect(long).toBeLessThanOrEqual(7);
  });

  it("doesn't let her leave the five behind with it", () => {
    // On the culvert and to both sides of the road there she can look round, and turn back.
    for (const [x, z] of [[92.4, 1.7], [93.2, 1.4], [94, -0.1], [94.6, 2]] as const) expect(caught(level, asked(), on(x, z)), `${x}`).toBe(false);
    const { state: s, happened } = comes(level, asked(), on(95.8, 1.2));
    expect(happened).toEqual(["on-without-them"]);
    expect(s.checkpoint).toBe("by-the-stump");
    expect(doing(s)).toEqual(FIVE.map(() => "waiting"));
  });

  it("doesn't let her jump past it either, wherever she takes off, nor save beyond it", () => {
    const s = asked();
    const terrain = worldTerrain(level, s.world);
    const runs = keys("KeyD", "KeyS", "ShiftLeft");
    let furthest = 0;
    for (let from = 91.6; from < 95; from += 0.1) {
      const w = simOn(terrain, { x: from, y: groundBelow(terrain, from, 0.4, 1), z: 0.4 }, "iso", { x: 1, z: 0 });
      play(w, runs, 24);
      const off = w.feet.x;
      play(w, keys("KeyD", "KeyS", "ShiftLeft", "Space"), 6);
      for (let i = 0; i < 120 && w.s.mode.kind !== "ground"; i++) play(w, runs, 1);
      furthest = Math.max(furthest, w.feet.x - off);
      const at: Place = { location: w.feet.x > SEAM.clearing ? "clearing" : "pond", ...w.feet };
      if (w.feet.x < 95.6) continue;
      expect(arrivalAt(level, s, at, true)?.id, `off at ${off.toFixed(1)}, down at ${w.feet.x.toFixed(1)}`).toBe("on-without-them");
    }
    // She does jump as far as that, and further than the strip was deep before.
    expect(furthest).toBeGreaterThan(2.5);
    for (const x of [97.6, 99.6, 101]) {
      const { state: after, happened } = comes(level, s, { location: "clearing", x, z: 0.4 });
      expect(happened).toEqual(["on-without-them"]);
      expect(after.checkpoint).toBe("by-the-stump");
    }
    // With the pond dry she comes by freely, and it saves there.
    const { state: free } = comes(level, drained(), { location: "clearing", x: 99.6, z: 0.4 });
    expect([free.checkpoint, free.kept.restored]).toEqual(["to-the-clearing", 0]);
  });

  it("has a gate too heavy for her hands, that shows what lifts it, before and after", () => {
    expect(offered(level, START, BY_THE_GATE)).toBeNull();
    const s = does(level, asked(), "lift-the-gate", BY_THE_GATE);
    expect([state(s, "sluice"), state(s, "mill-pond")]).toEqual(["shut", "full"]);
    expect(offered(level, s, BY_THE_GATE)).toBe("lift-the-gate");
    expect(offered(level, drained(), BY_THE_GATE)).toBeNull();
    expect(moment("gate-tried").beats.map((b) => b.objects?.sluice?.state)).toEqual(["tried", "shut"]);
  });

  it("has a beam she catches by jumping under it, off the stone and beside it", () => {
    const terrain = worldTerrain(level, asked().world);
    for (const z of [HANG.from + 0.12, (HANG.from + HANG.to) / 2, HANG.to - 0.12]) {
      const w = simOn(terrain, { x: BEAM_STONE.x, y: 0.2, z: GATE.z + z }, "iso", { x: 1, z: 0 });
      play(w, NO_INTENT, 5);
      play(w, keys("Space"), 1);
      untilHang(w, NO_INTENT);
      expect(w.s.mode, `${z}`).toMatchObject({ kind: "hang", hold: { shape: "pond-beam" } });
    }
  });

  it("gives under her while she hangs there, and only then: the beam goes down with her, the gate up and the pond out", () => {
    const s = goes(level, asked(), ...ROAD);
    const held = { x: BEAM_STONE.x, y: HANG.top, z: BEAM_STONE.z };
    expect(givingWay(level, s.world, null)).toBe(s.world);
    const under = givingWay(level, s.world, "pond-beam");
    expect([under.objects.sluice!.state, under.objects["mill-pond"]!.state]).toEqual(["lifted", "draining"]);
    const down = (t: number) => sunkBy(level, s.world, "pond-beam", held, t);
    expect(down(0)).toBeCloseTo(0, 5);
    expect(down(0.3)).toBeGreaterThan(0.05);
    // Low enough to be plain, and her feet still clear of the stone.
    expect(down(5)).toBeGreaterThan(0.6);
    expect(down(5)).toBeLessThan(0.8);
    const w = simOn(worldTerrain(level, s.world), { x: BEAM_STONE.x, y: 0.2, z: BEAM_STONE.z }, "iso", { x: 1, z: 0 });
    play(w, keys("Space"), 1);
    untilHang(w, NO_INTENT);
    // Once it has run dry the beam stays low, and her hands on it: she is as far down, still hanging or caught anew.
    expect(sunkBy(level, drained().world, "pond-beam", held, 5)).toBeCloseTo(down(5), 2);
    expect(w.feet.y - down(5) - groundBelow(worldTerrain(level, s.world), BEAM_STONE.x, BEAM_STONE.z, 1)).toBeGreaterThan(0.05);
  });

  it("takes as long to run out as she holds on, and nothing comes of letting go before", () => {
    const s = goes(level, asked(), ...ROAD);
    const hangs = (time: number) => arrivalAt(level, s, { ...UNDER_THE_BEAM, y: 1 }, false, { shape: "pond-beam", time, still: true })?.id ?? null;
    expect(RUNS_OUT).toBeGreaterThanOrEqual(4);
    expect(RUNS_OUT).toBeLessThanOrEqual(6);
    expect(hangs(RUNS_OUT - 0.1)).toBeNull();
    expect(hangs(RUNS_OUT)).toBe("beam-pulled");
  });

  it("runs dry once she has held on: the five come, and nothing here takes anyone again", () => {
    const { state: s, happened } = comes(level, asked(), { ...UNDER_THE_BEAM, y: 1 }, { hangs: "pond-beam" });
    expect(happened.at(-1)).toBe("beam-pulled");
    expect([state(s, "sluice"), state(s, "mill-pond")]).toEqual(["jammed", "dry"]);
    expect(s.checkpoint).toBe("past-the-pond");
    expect(doing(s)).toEqual(FIVE.map(() => "following"));
    for (const at of [AT_THE_WATER, on(POND.x, POND.z), on(POND.x, POND.z + 2), ...ON]) expect(caught(level, s, at), `${at.x}, ${at.z}`).toBe(false);
    const later = resumed(level, s);
    expect([state(later, "sluice"), state(later, "mill-pond")]).toEqual(["jammed", "dry"]);
  });

  it("can't be drained before the five are asked to wait", () => {
    expect(comes(level, START, { ...UNDER_THE_BEAM, y: 1 }, { hangs: "pond-beam" }).happened).not.toContain("beam-pulled");
  });

  it("has no line in it: nothing told, nothing said", () => {
    expect(JSON.stringify(pondScene.moments)).not.toContain('"say"');
    for (const x of [...pondScene.arrivals!, ...pondScene.interactions!]) expect(x.act.toString()).not.toMatch(/say/);
  });

  it("has firm ground under the whole way on, up over the culvert and down, with nothing to fall through", () => {
    for (const s of [asked(), drained()]) {
      const terrain = worldTerrain(level, s.world);
      let last: number | null = null;
      ON.slice(1).forEach((to, i) => {
        const from = ON[i]!;
        for (let t = 0; t <= 1; t += 0.02) {
          const y = groundBelow(terrain, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, 0.5);
          expect(y, `${to.x}, ${to.z}`).toBeGreaterThan(-0.01);
          expect(y, `${to.x}, ${to.z}`).toBeLessThan(CULVERT.crest + 0.01);
          if (last !== null) expect(Math.abs(y - last), `${to.x}, ${to.z}`).toBeLessThan(0.05);
          last = y;
        }
      });
    }
  });

  it("lets the brook go under the road in its pipe, with room for it, and nobody down to it", () => {
    const terrain = worldTerrain(level, drained().world);
    // A well ring: a metre across inside and 10 cm thick.
    expect([2 * CULVERT.inner, CULVERT.wall]).toEqual([1, 0.1]);
    expect(groundBelow(terrain, PIPE.x, PIPE.z, 1)).toBeCloseTo(CULVERT.crest, 5);
    expect(CULVERT.y + CULVERT.inner + CULVERT.wall).toBeLessThan(CULVERT.crest - 0.1);
    // The brook is in the pipe from end to end, with air over it, and never runs uphill.
    const line = BROOK_ON.map(([x, z]) => ({ x: GATE.x + x, z: GATE.z + z, y: downstream(z) }));
    line.slice(1).forEach((p, i) => expect(p.y).toBeLessThanOrEqual(line[i]!.y));
    const inside = line.filter((p) => Math.abs(p.z - PIPE.z) <= HALF);
    expect(inside.length).toBeGreaterThan(1);
    for (const p of inside) {
      expect(p.x).toBeCloseTo(PIPE.x, 5);
      expect(p.y).toBeGreaterThan(INVERT + 0.1);
      expect(p.y).toBeLessThan(CULVERT.y);
      expect(p.y).toBeGreaterThan(BED);
    }
    // To either side she is stopped at the road's edge.
    for (const way of [1, -1]) {
      const w = simOn(terrain, { x: PIPE.x, y: CULVERT.crest, z: PIPE.z }, "iso", { x: 1, z: 0 });
      play(w, way === 1 ? keys("KeyS", "KeyA") : keys("KeyW", "KeyD"), 200);
      expect(w.feet.y).toBeGreaterThan(-0.01);
      expect(Math.abs(w.feet.z - PIPE.z)).toBeLessThan(CULVERT.road);
    }
  });

  it("lets her walk up out of the empty pond on the side of the road", () => {
    const terrain = worldTerrain(level, drained().world);
    for (const x of [83.6, 85.7, 87.6]) {
      const w = simOn(terrain, { x, y: -0.5, z: POND.z + 1 }, "iso", { x: 0, z: 1 });
      play(w, keys("KeyS", "KeyA"), 200);
      expect(w.feet.y, `${x}`).toBeCloseTo(0, 1);
    }
  });

  it("is flat and clear at both ends, for what comes before and after", () => {
    const terrain = worldTerrain(level, START.world);
    for (const x of [SEAM.pond + 0.5, SEAM.clearing - 0.5]) for (const z of [-4.5, -2, 0, 2, 4.5]) {
      const w = simOn(terrain, { x, y: 0, z }, "iso", { x: 1, z: 0 });
      play(w, NO_INTENT, 5);
      expect(w.feet.y, `${x}, ${z}`).toBeCloseTo(0, 2);
    }
  });
});
