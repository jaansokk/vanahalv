// The field between the two houses as those cross it who go with Elli: from everywhere in it to the fire,
// to the rail and to the rich brother's door, and after her as she runs.
import { FIRE_FLIES } from "../../../made/things/fire";
import { describe, expect, it } from "vitest";
import type { LevelState, Spot } from "@vanahalv/level";
import level from "../mjp01007.level";
import { companyGround, freeAt, gather, stepCompany, type Company } from "../../companions";
import { ELLI } from "../../../traversal/body";
import { actOut, frame, outing, RUN, WALK, type Outing } from "../../companionsTesting";
import { hiddenBy, occluders, SEEN, stepConcealment } from "../../occlusion";
import { locationAt } from "../../place";
import { comes, offered } from "../../playTesting";
import { movementView, shotAt, shotPose } from "../../turns";
import { walkable } from "../../walking";
import { BY_THE_FIRE, FOLLOWS, waitsAt, type Who } from "./cast";
import { BEFORE_HIS_DOOR } from "./rich";
import { through } from "./through";
import { BEFORE_THEM, FENCE, FIELD, FIRE, fromTheFire, RICH, RICH_DOOR, SPRUCE } from "./way";
import { BEFORE_THE_RAIL } from "./yard";

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
/** As tall as either of them. */
const MAN = 1.68;
/** One brother told to go somewhere, or to follow her, and nobody else in the way but the two by the fire. */
const told = (s: LevelState, who: Who, change: ReturnType<typeof waitsAt>): LevelState => ({ ...s, world: { ...s.world, companions: { ...s.world.companions, [who]: { doing: change.doing!, ...(change.place ? { place: change.place } : {}) } } } }) as LevelState;

describe("the field by the forest", () => {
  // Every few metres of it, but for behind the house, where nobody can go.
  const span = ([from, to]: readonly [number, number]) => Array.from({ length: Math.floor((to - from - 1) / 2.5) + 1 }, (_, i) => from + 0.6 + 2.5 * i);
  const everywhere = span([FIELD.west, FIELD.east]).flatMap((x) => span([FIELD.back, FIELD.front]).map((z) => ({ x, z }))).filter(({ x, z }) => x > RICH.x + 10 || z > RICH.z);

  it.each([
    ["poor", "refused", BY_THE_FIRE.asks],
    ["poor", "the-gift", BEFORE_THE_RAIL],
    ["rich", "the-rail-for-him", BEFORE_THEM],
    ["rich", "the-second-gift", BEFORE_HIS_DOOR],
  ] as const)("lets the %s one, at %s, get from everywhere in it to %o", (who, name, to: Spot) => {
    const state = told(at(name), who, waitsAt(to));
    const ground = companyGround(level, state);
    // She is far off and in nobody's way.
    const her = { x: -40, y: 0, z: 2 };
    const lost: string[] = [];
    let free = 0;
    for (const from of everywhere) {
      let company: Company = gather(level, state, { location: "rich-yard", ...her }, state.checkpoint);
      if (!freeAt(ground, { x: from.x, y: 0, z: from.z }, MAN, [], 0.05)) continue;
      free++;
      company = { ...company, walkers: company.walkers.map((w) => (w.id === who ? { ...w, x: from.x, z: from.z, y: 0 } : w)) };
      const now = () => company.walkers.find((w) => w.id === who)!;
      for (let t = 0; t < 45 && Math.hypot(now().x - to.x, now().z - to.z) > 0.25; t += 1 / 30) company = stepCompany(level, company, 1 / 30, { state, elli: { feet: her, going: { x: 0, z: 0 }, held: null, ground: true }, others: [], seen: () => true });
      if (Math.hypot(now().x - to.x, now().z - to.z) > 0.25) lost.push(`from ${from.x.toFixed(1)}, ${from.z.toFixed(1)} only to ${now().x.toFixed(1)}, ${now().z.toFixed(1)}`);
    }
    expect(free).toBeGreaterThan(30);
    expect(lost).toEqual([]);
  }, 60_000);

  it("leaves nobody behind when she runs, from the porch to the fire and from there to the rail, or the other way round", () => {
    const FROM_THE_PORCH: readonly Spot[] = [{ x: -33.4, z: -9 }, { x: -29.5, z: -9.4 }, { x: -22, z: -12.4 }, { x: FIRE.x - 0.4, z: FIRE.z + 4 }];
    const ALONG_THE_FENCE: readonly Spot[] = [{ x: FENCE - 1.6, z: -14 }, { x: FENCE - 1.3, z: -3 }, { x: FENCE - 1.6, z: 1 }];
    const there = [...FROM_THE_PORCH, ...ALONG_THE_FENCE];
    for (const way of [there, [...there].reverse(), [...ALONG_THE_FENCE].reverse()]) {
      // Past the two at the fire without being spoken to.
      const state = told(at("refused"), "poor", FOLLOWS as ReturnType<typeof waitsAt>);
      const from = way[0]!;
      const o: Outing = { ...outing(level, "in-the-rich-yard", 852 / 393, state), feet: { x: from.x, y: 0, z: from.z } };
      o.company = gather(level, state, { location: FIELD.id, ...from }, "in-the-rich-yard");
      for (const to of way.slice(1))
        while (Math.hypot(to.x - o.feet.x, to.z - o.feet.z) > 0.15 && o.t < 40) {
          const [dx, dz] = [to.x - o.feet.x, to.z - o.feet.z];
          const far = Math.hypot(dx, dz);
          frame(o, (dx / far) * RUN(), (dz / far) * RUN());
        }
      expect(o.t).toBeLessThan(40);
      for (let i = 0; i < 6 * 60; i++) frame(o, 0, 0);
      const him = o.company.walkers.find((w) => w.id === "poor")!;
      expect(Math.hypot(him.x - o.feet.x, him.z - o.feet.z), `she is at ${o.feet.x.toFixed(1)}, ${o.feet.z.toFixed(1)}`).toBeLessThan(4);
      expect(o.wrong).toEqual([]);
    }
  });
});

describe("the way into the field", () => {
  it("is taken from the lane beside the rail by only pushing up, seen from above all the while", () => {
    const state = at("refused");
    // Before the rail and beside its forks, as she comes out. Further along the lane is the lane's own view.
    for (const x of [-0.75, -1, -1.3])
      for (const z of [-0.6, 0, 0.4]) {
        const o: Outing = { ...outing(level, "beyond-the-rail", 852 / 393, state), feet: { x: FENCE + x, y: 0, z } };
        o.company = { ...o.company, walkers: [] };
        const views = new Set<string>();
        for (let i = 0; i < 6 * 60 && o.feet.z > FIELD.front - 1; i++) {
          frame(o, -0.633 * RUN(), -0.774 * RUN());
          views.add(movementView(shotAt(level, locationAt(level.locations, o.feet)!, o.feet)));
        }
        expect([o.feet.z <= FIELD.front - 1, ...views], `from ${(FENCE + x).toFixed(1)}, ${z}`).toEqual([true, "iso"]);
      }
  });
});

describe("her glow", () => {
  /** How often it turns as she walks along `way`, and whether she is hidden at each turn. */
  const turns = (way: readonly Spot[]) => {
    const { world } = at("refused");
    const sight = hiddenBy(occluders(level, world, new Map()));
    let c = SEEN;
    const seen: boolean[] = [];
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1]!, way[i]!];
      const steps = Math.ceil((Math.hypot(b.x - a.x, b.z - a.z) / WALK()) * 60);
      for (let k = 0; k < steps; k++) {
        const [x, z] = [a.x + ((b.x - a.x) * k) / steps, a.z + ((b.z - a.z) * k) / steps];
        const eye = shotPose(shotAt(level, FIELD.id, { x, y: 0, z }), { x, y: ELLI.center, z }).position;
        const points = [0.06, 0.25, 0.45, 0.65, 0.85, 1, 1.1].flatMap((y) => [-0.1, 0.1].map((out) => ({ x: x + 0.774 * out, y, z: z - 0.633 * out })));
        c = stepConcealment(c, { eye, points }, sight, 1 / 60);
        if (c.concealed !== (seen.at(-1) ?? false)) seen.push(c.concealed);
      }
    }
    return seen;
  };

  it("shows behind the tall spruce, whose lowest branches hang to the snow, and goes once as she comes out", () => {
    const S = SPRUCE;
    expect(turns([{ x: S.x - 2.1, z: S.z + 2.4 }, { x: S.x - 1.9, z: S.z }, { x: S.x - 1.1, z: S.z - 1.1 }, { x: S.x, z: S.z - 1.4 }, { x: S.x + 0.9, z: S.z - 0.6 }, { x: S.x + 1.6, z: S.z + 0.6 }])).toEqual([true, false]);
  });

  it("doesn't come before the forest, nor before the young trees by his house", () => {
    expect(turns([{ x: -22.6, z: -24.9 }, { x: -13.2, z: -24.9 }])).toEqual([]);
    expect(turns([{ x: -22.9, z: -24.8 }, { x: -22.9, z: -22.6 }])).toEqual([]);
  });
});

describe("the scenes at the fire", () => {
  /** Every half metre round it that she can stand on, and how far to the right of it and how much nearer she is seen there. */
  const round = (state: LevelState) => walkable(level, state.world, { x: FIRE.x - 2, z: FIRE.z + 3 }, { x: [FIRE.x - 4, FIRE.x + 3.6], z: [FIRE.z - 3, FIRE.z + 5.4] }).filter((_, i) => i % 23 === 0).map((p) => ({ location: FIELD.id, x: p.x, z: p.z, ...fromTheFire(p) }));
  const hidden = ({ right, nearer }: { right: number; nearer: number }) => nearer < 0 && Math.abs(right - 0.3) < 0.8;

  it.each([
    ["poor", "refused", "asks", "he-asks-them"],
    ["rich", "the-rail-for-him", "his-turn", "he-steps-up"],
  ] as const)("begin with the %s one only where she is seen, and leave her where she is seen", (who, name, moment, arrival) => {
    const state = at(name);
    let begun = 0;
    for (const spot of round(state)) {
      const stands = { [who]: who === "rich" ? { location: FIELD.id, ...BEFORE_THEM } : { location: FIELD.id, x: spot.x - 1.5, z: spot.z + 0.5 } };
      const { happened } = comes(level, state, spot, "standing", stands);
      const where = `from ${spot.right.toFixed(1)} to the right and ${spot.nearer.toFixed(1)} nearer`;
      if (hidden(spot)) expect(happened, where).toEqual([]);
      if (!happened.includes(arrival)) continue;
      begun++;
      const company = gather(level, state, spot, "by-the-fire-again");
      const him = stands[who]!;
      const { feet } = actOut(level, state, { ...company, walkers: company.walkers.map((w) => (w.id === who ? { ...w, x: him.x, z: him.z, y: 0 } : w)) }, moment, spot, 1 / 30);
      const seen = fromTheFire(feet);
      expect(hidden(seen), `${where}, left at ${seen.right.toFixed(1)}, ${seen.nearer.toFixed(1)}`).toBe(false);
      // The hem is hers to hold out from wherever she is left.
      if (who === "poor") expect(offered(level, at("by-the-fire"), { location: FIELD.id, ...feet }), where).toBe("hold-out-the-hem");
    }
    expect(begun).toBeGreaterThan(8);
  }, 90_000);
});

describe("the second gift, which is his own fire", () => {
  it("begins once he is there, also where she has stopped further off", () => {
    const state = at("the-rail-for-him");
    const stands = { rich: { location: FIELD.id, ...BEFORE_THEM } };
    for (const [x, z] of [[-17, -15.3], [-14.5, -13.5], [-20.5, -13], [-24, -11], [-13, -10.5]] as const)
      expect(comes(level, state, { location: FIELD.id, x, z }, "standing", stands).happened, `${x}, ${z}`).toContain("he-steps-up");
    // Not before he is.
    expect(comes(level, state, { location: FIELD.id, x: -17, z: -15.3 }, "standing", { rich: { location: FIELD.id, x: -13.5, z: -8 } }).happened).toEqual([]);
  });

  const beatsOf = (id: string) => level.moments!.find((m) => m.id === id)!.beats;
  const shown = (id: string, object: string) => beatsOf(id).flatMap((b) => b.objects?.[object]?.state ?? []);

  it("puts his windows out one after the other, has their fire fly into his shirt at once, and lights them again in that order as it flies back", () => {
    expect([...new Set(shown("his-turn", "windows"))]).toEqual(["one-out", "two-out", "dark"]);
    expect(shown("his-own-fire", "windows")).toEqual(["one-back", "two-back", "lit"]);
    // None goes out before the coals fall, and none comes back before they are on his floor.
    const first = (id: string, object: string, state: string) => beatsOf(id).findIndex((b) => b.objects?.[object]?.state === state);
    expect(first("his-turn", "his-shirt", "empty")).toBeLessThan(first("his-turn", "windows", "one-out"));
    expect(first("his-turn", "windows", "dark")).toBeLessThan(first("his-turn", "his-shirt", "full"));
    expect(first("his-own-fire", "his-shirt", "tipped")).toBeLessThan(first("his-own-fire", "windows", "one-back"));
    // One burst each way, there as the last window goes dark, and back before the first lights up.
    for (const [moment, fire] of [["his-turn", "his-fire"], ["his-own-fire", "fire-back"]] as const) expect(beatsOf(moment).filter((b) => b.glides?.[fire]).map((b) => b.seconds)).toEqual([FIRE_FLIES]);
    expect(beatsOf("his-turn").find((b) => b.glides?.["his-fire"])!.objects!.windows!.state).toBe("dark");
    expect(beatsOf("his-own-fire").findIndex((b) => b.glides?.["fire-back"])).toBeLessThan(first("his-own-fire", "windows", "one-back"));
  });

  it("shows the shirt and all three windows in one picture that keeps still, and Elli looking over to them", () => {
    const beats = beatsOf("his-turn");
    // From the first beat to the last, which gives it back to her.
    expect(beats.flatMap((b, i) => (b.away === undefined ? [] : [[i, b.away !== null]]))).toEqual([[0, true], [beats.length - 1, false]]);
    const dark = beats.findIndex((b) => b.objects?.windows);
    expect(beats.slice(0, dark).some((b) => b.elli?.face && b.elli.face.x < RICH.x + 11)).toBe(true);
    // He has eyes only for his coals.
    expect(beats.slice(dark, dark + 4).every((b) => b.face!.rich!.x > FIRE.x)).toBe(true);
  });

  it("has him go home on the near side of the spruce, where his glow is seen all the way", () => {
    const o = outing(level, "by-the-fire-again", 852 / 393, at("the-second-gift"));
    o.company = { ...o.company, walkers: o.company.walkers.map((w) => (w.id === "rich" ? { ...w, ...BEFORE_THEM, y: 0 } : w)) };
    let passed = false;
    for (let i = 0; i < 20 * 60 && !passed; i++) {
      frame(o, 0, 0);
      const now = o.company.walkers.find((w) => w.id === "rich")!;
      if (Math.abs(now.x - SPRUCE.x) < 0.1) {
        passed = true;
        expect(now.z).toBeGreaterThan(SPRUCE.z + 0.6);
      }
    }
    expect(passed).toBe(true);
    expect(beatsOf("his-turn").at(-1)!.walk!.rich).toEqual(BEFORE_THEM);
  }, 60_000);

  it("holds the last picture long enough to compare", () => {
    const beats = beatsOf("his-own-fire");
    const lit = beats.findIndex((b) => b.objects?.windows?.state === "lit");
    expect(beats.slice(lit).reduce((n, b) => n + b.seconds, 0)).toBeGreaterThanOrEqual(5);
    // Only as he shows his empty hand does it draw nearer, with the two windows beside him still in it, and then it stays.
    const [last] = beats.slice(-1);
    expect(beats.slice(lit, -1).every((b) => b.away === undefined)).toBe(true);
    expect([last!.does!.rich, last!.seconds >= 4.5]).toEqual(["empty-palm", true]);
    expect(last!.away!.at!.x).toBeGreaterThan(RICH_DOOR.x + 2);
  });
});
