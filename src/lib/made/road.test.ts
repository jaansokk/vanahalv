// What a road leads past that isn't what it seems (./things/roadside.ts, sixpond.ts, sluice.ts, seat.ts,
// heap.ts, bough.ts): the measures a level counts on, and that a pair of eyes is all that gives them away.
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { BodyBox } from "./contract";
import { bodyIn, findThing, layersOf, poseOf, statesOf } from "./catalogue";
import { EYES, eyes, shutEyes } from "./eyes";
import { during, changeOf, placing } from "./moving";
import { smithyLogTall } from "../walkIn/smithyLogTall";
import { BOUGH } from "./things/bough";
import { DOORWAY, HUT } from "./things/lakeside";
import { BANK } from "./things/scar";

const thing = (id: string) => findThing(id)!;
/** A part's points as a state has them. */
function points(id: string, state: string, part: string): Vector3[] {
  const { at, turn, scale } = placing(poseOf(thing(id), state, part));
  return layersOf(thing(id)).filter((l) => l.part === part).flatMap((l) => {
    const p = l.geometry.getAttribute("position");
    return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)).multiply(scale).applyQuaternion(turn).add(at));
  });
}
const boxOf = (ps: readonly Vector3[]) => new Box3().setFromPoints(ps as Vector3[]);
const solid = (b: BodyBox) => new Box3().setFromCenterAndSize(new Vector3(...b.at), new Vector3(...b.size));

describe("a pose with an arc", () => {
  it("goes that far off the straight line half-way, and starts and ends as any other", () => {
    const change = changeOf(placing(null), null, { at: [4, 0, 0], arc: [0, 2, 0] });
    expect(during(change, 0).at.toArray()).toEqual([0, 0, 0]);
    expect(during(change, 0.5).at.toArray()).toEqual([2, 2, 0]);
    expect(during(change, 1).at.toArray()).toEqual([4, 0, 0]);
  });

  it("takes along what only shows as it goes, if that says where it was", () => {
    const [hidden, to] = [{ at: [0, 0, 0], hidden: true }, { at: [4, 0, 0], arc: [0, 2, 0] }] as const;
    expect(during(changeOf(placing(hidden), hidden, to), 0.5).at.toArray()).toEqual([2, 2, 0]);
    expect(during(changeOf(placing({ hidden: true }), { hidden: true }, to), 0.5).at.toArray()).toEqual([4, 0, 0]);
  });
});

describe("the pair of eyes", () => {
  const pair = { size: 0.1, gap: 0.4, at: [1, 2, 3], way: [0, 0, 1] } as const;

  it("is two round eyes of one size, as far apart as it says, that look where it says", () => {
    const pale = eyes(pair).filter((d) => d.surface === "eyeEdge").map((d) => new Box3().setFromBufferAttribute(d.geometry.getAttribute("position") as never));
    expect(pale).toHaveLength(2);
    const [a, b] = pale.map((x) => x.getCenter(new Vector3()));
    expect(a!.distanceTo(b!)).toBeCloseTo(0.4, 2);
    for (const x of pale) {
      const size = x.getSize(new Vector3());
      expect(size.x).toBeCloseTo(0.2, 2);
      expect(size.y).toBeCloseTo(0.2, 2);
      expect(size.z).toBeLessThan(0.1);
    }
  });

  it("shuts from above and below, whichever way is up for it", () => {
    expect(shutEyes(pair)).toEqual({ scale: [1, 0.05, 1], about: [1, 2, 3], hidden: true });
    expect(shutEyes({ at: [0, 0, 0], up: [0, 0, -1] }).scale).toEqual([1, 1, 0.05]);
  });

  it.each([
    ["night-devil", ["awake"]],
    ["eyes-in-the-dark", ["tells", "to-the-left", "to-the-right", "stares-left", "stares-right", "stares"]],
    ["six-pond", ["watching", "closing", "draining"]],
    ["seat-for-six", ["reared"]],
    ["branch-heap", ["stirring", "gaping", "over"]],
  ])("shows in %s only while that watches", (id, open) => {
    const shown = Object.keys(statesOf(thing(id))).filter((s) => !poseOf(thing(id), s, EYES)?.hidden);
    expect(shown).toEqual(open);
    // Whoever it is, they are the same eyes.
    expect(layersOf(thing(id)).filter((l) => l.part === EYES).map((l) => l.surface).sort()).toEqual(["eyeEdge", "eyeHollow", "eyePale"]);
  });
});

describe("the eyes in the dark", () => {
  it("are nothing but a pair of eyes, small enough that nobody is seen behind them", () => {
    const dark = thing("eyes-in-the-dark");
    expect(new Set(layersOf(dark).map((l) => l.part))).toEqual(new Set([EYES]));
    const size = boxOf(points("eyes-in-the-dark", "stares", EYES)).getSize(new Vector3());
    expect(size.x).toBeLessThan(0.6);
    expect(size.y).toBeLessThan(0.25);
  });
});

describe("the pond with six stones", () => {
  const pond = thing("six-pond");

  it("has the same firm way across in every state, wide and level enough for whoever follows", () => {
    for (const s of Object.keys(statesOf(pond))) expect(bodyIn(pond, s), s).toEqual(pond.body);
    const way = pond.body.filter((b) => b.at[2] === 0 && b.size[2] < 1.6);
    for (const b of way) expect(b.size[2]).toBeGreaterThanOrEqual(1.3);
    // From bank to bank along x, by its flat boxes and its two slopes, with no step.
    const flat = way.filter((b) => !b.slope).map(solid).sort((a, b) => a.min.x - b.min.x);
    expect(flat.map((b) => Math.round(b.max.y * 1000))).toEqual([0, -300, 0]);
    const slopes = way.filter((b) => b.slope);
    expect(slopes).toHaveLength(2);
    for (const b of slopes) {
      expect(b.slope!.degrees).toBeLessThan(15);
      expect(Math.sin((b.slope!.degrees * Math.PI) / 180) * b.size[0]).toBeCloseTo(0.3, 2);
    }
  });

  it("traps nobody who strays from the way: she walks out of its bed without a jump", () => {
    const flat = pond.body.filter((b) => !b.slope).map(solid);
    const high = (x: number, z: number) => Math.max(...flat.filter((b) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z).map((b) => b.max.y));
    for (let turn = 0; turn < 360; turn += 5) {
      const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      // Along the way itself, its slopes are what she walks on.
      if (Math.abs(s) < 0.4) continue;
      let last = high(c * 1.2, s * 1.2);
      for (let r = 1.2; r < 3.1; r += 0.05) {
        const here = high(c * r, s * r);
        // The highest sill she walks up.
        expect(here - last, `${turn} degrees, ${r.toFixed(2)} m out`).toBeLessThanOrEqual(0.15);
        last = here;
      }
    }
  });

  it("lets anybody walk to its rim and step in: nothing solid stands above the grass", () => {
    for (const b of pond.body) expect(solid(b).max.y).toBeLessThanOrEqual(0.02);
  });

  it("hides its bed until it is drained, and what lies in it lies below the grass", () => {
    const water = boxOf(points("six-pond", "full", "water"));
    expect(water.max.y).toBeLessThan(-0.05);
    expect(boxOf(points("six-pond", "draining", "water")).max.y).toBeLessThan(-0.6);
  });

  it("has its lids under the ground until they shut over it", () => {
    for (const part of ["lid-near", "lid-far"]) {
      expect(poseOf(pond, "full", part)?.hidden).toBe(true);
      expect(boxOf(points("six-pond", "full", part)).max.y).toBeLessThan(0.05);
      expect(boxOf(points("six-pond", "closing", part)).max.y).toBeGreaterThan(1.6);
    }
  });
});

describe("the same pond, to lie in a level's ground", () => {
  const [pond, sunk] = [thing("six-pond"), thing("six-pond-sunk")];

  it("is the pond itself, by its body and its states", () => {
    expect(sunk.body).toEqual(pond.body);
    expect(sunk.states).toEqual(pond.states);
    for (const part of ["water", "eyes", "cracks"]) expect(points("six-pond-sunk", "full", part)).toEqual(points("six-pond", "full", part));
  });

  it("has its turf and its road's ends under the ground round it, so that no edge of a square shows", () => {
    const on = (id: string, surface: string) => {
      const p = layersOf(thing(id)).find((l) => l.part === "body" && l.surface === surface)!.geometry.getAttribute("position");
      return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i));
    };
    const ends = (id: string) => on(id, "earthSandy").filter((p) => Math.abs(p.x) > 4.7).map((p) => p.y);
    expect(Math.max(...ends("six-pond"))).toBeGreaterThan(0);
    expect(Math.max(...ends("six-pond-sunk"))).toBeLessThan(-0.02);
    // Away from the outlet, whose banks go on to the square's edge in both.
    const rim = (id: string, turf: string) => on(id, turf).filter((p) => Math.abs(Math.max(Math.abs(p.x), Math.abs(p.z)) - 4.9) < 0.04 && Math.abs(p.y) < 0.05 && p.z > -4).length;
    expect(rim("six-pond", "grass")).toBeGreaterThan(100);
    expect(rim("six-pond-sunk", "turf")).toBeLessThan(10);
    // Where the level's own road comes up to it, the turf keeps under that.
    for (const p of on("six-pond-sunk", "turf")) if (Math.abs(p.z) < 0.45 && Math.abs(p.x) > 3.2) expect(p.y).toBeLessThan(-0.02);
    // What thins out over it has thinned out wholly before that, and lies on the grass.
    const edge = layersOf(thing("six-pond-sunk")).find((l) => l.surface === "turfEdge")!.geometry;
    const [at, tone] = [edge.getAttribute("position"), edge.getAttribute("grain")];
    for (let i = 0; i < at.count; i++) {
      const out = Math.max(Math.abs(at.getX(i)), Math.abs(at.getZ(i)));
      expect(out).toBeLessThan(4.85);
      expect(at.getY(i)).toBeLessThan(0.03);
      if (Math.abs(at.getZ(i)) < 0.45 && Math.abs(at.getX(i)) > 3.2) expect(tone.getW(i)).toBeLessThan(0.05);
      if (Math.hypot(at.getX(i), at.getZ(i)) > 4.75) expect(tone.getW(i)).toBeLessThan(0.05);
    }
  });
});

describe("the sluice", () => {
  const end = (state: string) => points("sluice-beam", state, "beam").filter((p) => p.x > 6.4);
  const top = (state: string, from: number, to: number) => Math.max(...points("sluice-beam", state, "beam").filter((p) => p.x >= from && p.x <= to).map((p) => p.y));

  it("dips its beam's end by no more than 0.12 m as its gate comes up clear of the water", () => {
    const middle = (s: string) => boxOf(end(s)).getCenter(new Vector3()).y;
    expect(middle("shut") - middle("lifted")).toBeGreaterThan(0.1);
    expect(middle("shut") - middle("lifted")).toBeLessThanOrEqual(0.121);
    expect(boxOf(points("sluice-beam", "shut", "gate")).min.y).toBeLessThan(-0.25);
    expect(boxOf(points("sluice-beam", "lifted", "gate")).min.y).toBeGreaterThan(0.05);
  });

  it("keeps the beam's top within reach of hands laid at 2.4 m, over 2 m of its end", () => {
    for (const s of ["shut", "lifted"]) for (const x of [4.6, 5.5, 6.3]) expect(Math.abs(top(s, x - 0.15, x + 0.15) - 2.4), `${s} ${x}`).toBeLessThan(0.075);
  });

  it("leaves room to hang there: nothing solid 0.42 m beside it or 1.45 m under it", () => {
    const room = new Box3(new Vector3(4.5, 2.4 - 0.2 - 1.45, -0.15 - 0.42), new Vector3(6.5, 2.2, 0.15 + 0.42));
    for (const s of ["shut", "lifted"]) for (const b of bodyIn(thing("sluice-beam"), s)) expect(solid(b).intersectsBox(room)).toBe(false);
  });
});

describe("the bench for six", () => {
  const seat = thing("seat-for-six");
  const long = (s: string) => boxOf([...points("seat-for-six", s, "left"), ...points("seat-for-six", s, "right")]).getSize(new Vector3()).x;

  it("grows by one more seat than its five", () => {
    expect(long("six") / long("five")).toBeCloseTo(6 / 5, 2);
    expect(statesOf(seat).six!.seconds).toBe(1.2);
  });

  it("stands on its feet as it grows and as it rears", () => {
    for (const [s, legs] of [["five", ["leg-left-front", "leg-left-back", "leg-right-front", "leg-right-back"]], ["six", ["leg-left-front", "leg-left-back", "leg-right-front", "leg-right-back"]], ["reared", ["leg-left-front", "leg-left-back"]]] as const) {
      for (const leg of legs) expect(Math.abs(boxOf(points("seat-for-six", s, leg)).min.y), `${s} ${leg}`).toBeLessThan(0.04);
    }
  });

  it("holds together while it rears: its legs and its eyes go with the seat", () => {
    // The middle of the seat over a leg, and that leg's top, half-way up.
    const midway = (part: string, p: Vector3) => {
      const [a, b] = [poseOf(seat, "six", part), poseOf(seat, "reared", part)];
      const { at, turn, scale } = during(changeOf(placing(a), a, b), 0.5);
      return p.clone().multiply(scale).applyQuaternion(turn).add(at);
    };
    const hip = midway("right", new Vector3(0.775, 0.39, 0));
    for (const leg of ["leg-right-front", "leg-right-back"]) expect(midway(leg, new Vector3(0.775, 0.39, 0)).distanceTo(hip), leg).toBeLessThan(0.09);
    const under = midway("right", new Vector3(0.62 / 1.2, 0.39, 0));
    expect(midway(EYES, new Vector3(0.62, 0.388, 0)).distanceTo(under)).toBeLessThan(0.05);
  });

  it("leaves a way at least 1.3 m wide between its halves once it is split", () => {
    const [a, b] = bodyIn(seat, "split").map(solid).sort((p, q) => p.min.x - q.min.x);
    expect(b!.min.x - a!.max.x).toBeGreaterThanOrEqual(1.3);
    // And nothing of what is drawn lies in the way.
    for (const part of ["left", "right", "leg-left-front", "leg-left-back", "leg-right-front", "leg-right-back"]) for (const p of points("seat-for-six", "split", part)) expect(Math.abs(p.x)).toBeGreaterThan(0.65);
  });
});

describe("the huge footprints", () => {
  const shade = (id: string) => {
    const g = layersOf(thing(id)).find((l) => l.surface === "printShade")!.geometry;
    const [p, tone] = [g.getAttribute("position"), g.getAttribute("grain")];
    return Array.from({ length: p.count }, (_, i) => ({ at: new Vector3().fromBufferAttribute(p, i), dark: tone.getW(i) })).filter((q) => q.dark > 0.5);
  };

  it("are a heel, a narrower arch and a tread with four toes, longer than Elli is tall", () => {
    const sole = shade("giant-footprint");
    const wide = (z: number) => {
      const row = sole.filter((q) => Math.abs(q.at.z - z) < 0.05).map((q) => q.at.x);
      return Math.max(...row) - Math.min(...row);
    };
    const size = boxOf(sole.map((q) => q.at)).getSize(new Vector3());
    expect(size.z).toBeGreaterThan(1.5);
    expect(wide(-0.6)).toBeGreaterThan(wide(-0.25) + 0.1);
    expect(wide(0.12)).toBeGreaterThan(wide(-0.25) + 0.2);
    // Across the toes, dark and clear take turns: four of each kind of step up.
    const row = [...new Set(sole.filter((q) => Math.abs(q.at.z - 0.48) < 0.014).map((q) => Math.round(q.at.x / 0.028)))].sort((a, b) => a - b);
    expect(1 + row.filter((x, i) => i > 0 && x - row[i - 1]! > 1).length).toBe(4);
  });

  it("are a right and a left one, each the other's mirror", () => {
    const [right, left] = [boxOf(shade("giant-footprint").map((q) => q.at)), boxOf(shade("giant-footprint-left").map((q) => q.at))];
    expect(left.min.x).toBeCloseTo(-right.max.x, 5);
    expect(left.max.x).toBeCloseTo(-right.min.x, 5);
    expect(Math.abs(right.min.x + right.max.x)).toBeGreaterThan(0.1);
  });
});

describe("the scar's turf", () => {
  const points = (surface: string) => layersOf(thing("sand-scar")).filter((l) => l.surface === surface).flatMap((l) => {
    const p = l.geometry.getAttribute("position");
    return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i));
  });

  it("is a hand thick and torn along its hem, and goes down into the ground at both ends", () => {
    const sod = points("earthDark");
    const thick = new Map<number, [number, number]>();
    for (const p of sod) {
      const x = Math.round(p.x * 40);
      const [a, b] = thick.get(x) ?? [Infinity, -Infinity];
      thick.set(x, [Math.min(a, p.y), Math.max(b, p.y)]);
    }
    const all = [...thick].sort(([a], [b]) => a - b).map(([, [a, b]]) => b - a);
    expect(Math.max(...all)).toBeLessThan(0.34);
    expect(all.at(0)).toBeLessThan(0.02);
    expect(all.at(-1)).toBeLessThan(0.02);
    // Torn: it steps up and down all along.
    const middle = all.slice(Math.round(all.length * 0.3), Math.round(all.length * 0.7));
    expect(Math.max(...middle) - Math.min(...middle)).toBeGreaterThan(0.08);
    const turf = points("turf");
    const top = Math.max(...turf.map((p) => p.y));
    expect(Math.max(...turf.filter((p) => p.x < -4.55).map((p) => p.y))).toBeLessThan(top - 0.6);
    expect(Math.max(...turf.filter((p) => p.x > 4.35).map((p) => p.y))).toBeLessThan(-0.3);
  });
});

describe("the broken edge of a bank", () => {
  it("hangs over the bed by sods of uneven length, a hand or two, and is worn through where the wheels went", () => {
    const out = (from: number, to: number) => Math.max(...points("torn-bank", "still", "body").filter((p) => p.z > from && p.z < to && p.y > -0.03).map((p) => -p.x));
    const sods = [out(-1.4, -1.1), out(-0.3, 0.2), out(1.1, 1.4)];
    for (const sod of sods) {
      expect(sod).toBeGreaterThan(0.1);
      expect(sod).toBeLessThan(BANK.out + 0.16);
    }
    for (const rut of [out(-0.77, -0.72), out(0.62, 0.68)]) expect(rut).toBeLessThan(0.14);
  });

  it("reaches down to a bed 0.95 m under it, and goes into the ground at both ends", () => {
    const all = points("torn-bank", "still", "body");
    expect(Math.min(...all.map((p) => p.y))).toBeLessThan(-BANK.high);
    for (const end of [-1, 1]) for (const p of all.filter((q) => q.z * end > BANK.half - 0.02)) expect(p.y).toBeLessThan(-0.05);
  });
});

describe("the fire by the road", () => {
  const of = (surface: string) => layersOf(thing("campfire")).filter((l) => l.surface === surface);
  const hidden = (state: string) => new Set(layersOf(thing("campfire")).map((l) => l.part).filter((part) => poseOf(thing("campfire"), state, part)?.hidden));

  it("is a few loose stones about 0.7 m across, none higher than a hand", () => {
    const stones = new Box3().setFromPoints(points("campfire", "lit", "body").filter((p) => Math.hypot(p.x, p.z) < 0.43));
    const size = stones.getSize(new Vector3());
    for (const across of [size.x, size.z]) expect(Math.abs(across - 0.75)).toBeLessThan(0.15);
    expect(new Box3().setFromBufferAttribute(of("fieldstone")[0]!.geometry.getAttribute("position") as never).max.y).toBeLessThan(0.16);
  });

  it("has the hearth's states: cold with its burnt ends, a stick laid across, and lit", () => {
    expect(Object.keys(statesOf(thing("campfire")))).toEqual(["cold", "stick", "lit"]);
    expect(hidden("cold")).toEqual(new Set(["stick", "wood", "hot", "flames"]));
    expect(hidden("stick")).toEqual(new Set(["wood", "hot", "flames"]));
    expect(hidden("lit")).toEqual(new Set(["ends", "stick"]));
  });
});

describe("the willow by the lake", () => {
  it("goes into the ground on every side of its trunk, with its roots", () => {
    const low = points("old-willow", "still", "body").filter((p) => p.y < -0.05);
    for (let k = 0; k < 8; k++) {
      const way = new Vector3(Math.cos((k * Math.PI) / 4), 0, Math.sin((k * Math.PI) / 4));
      expect(low.some((p) => new Vector3(p.x - 0.28, 0, p.z).dot(way) > 0.6), `side ${k}`).toBe(true);
    }
  });
});

describe("the smithy far off", () => {
  const hut = (surface: string) => {
    const p = layersOf(thing("far-smithy")).find((l) => l.surface === surface)!.geometry.getAttribute("position");
    return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i));
  };

  it("has the measures of the smithy she comes to: its walls, its roof with hipped ends, and its door", () => {
    const door = smithyLogTall.doorways[0]!.panel;
    const roof = smithyLogTall.roof!;
    const half = roof.depth / 2;
    const own = boxOf(hut("shingle"));
    expect(own.max.x).toBeCloseTo(half, 1);
    expect(own.max.z - own.min.z).toBeCloseTo(roof.length, 1);
    expect(own.max.z).toBeCloseTo(roof.cx + roof.length / 2 - door.at, 1);
    expect(HUT.eave).toBeCloseTo(roof.eave, 1);
    expect(HUT.ridge).toBeCloseTo(roof.ridge, 1);
    // Hipped: over the door its ridge begins well behind its eave, over a gable as wide as there.
    expect(HUT.gable.half).toBeCloseTo(half * roof.gablet, 1);
    expect(HUT.front - HUT.gable.front).toBeCloseTo(half * (1 - roof.gablet), 1);
    expect([2 * DOORWAY.half, DOORWAY.high]).toEqual([door.to - door.from, door.top]);
  });

  it("stands with its whole foot on its knoll, which goes down to the land from there", () => {
    const ground = hut("grass");
    const under = ground.filter((p) => Math.abs(p.x) < HUT.half + 0.4 && p.z < 0.4 && p.z > -HUT.long - 0.4);
    expect(under.length).toBeGreaterThan(100);
    for (const p of under) expect(Math.abs(p.y)).toBeLessThan(0.15);
    expect(boxOf(ground).min.y).toBeLessThan(-2);
  });
});

describe("the heap of branches and the bough over it", () => {
  const heap = thing("branch-heap");
  const parts = [...new Set(layersOf(heap).map((l) => l.part!))];

  it("stops nobody, in any state", () => {
    for (const s of Object.keys(statesOf(heap))) for (const b of bodyIn(heap, s)) expect(solid(b).max.y).toBeLessThan(-1.6);
  });

  it("stays under the feet of whoever hangs over its middle, lying still or parted", () => {
    // Her feet are 1.39 m under the bough's top.
    for (const s of ["still", "stirring", "gaping"]) for (const part of parts) {
      const high = points("branch-heap", s, part).filter((p) => Math.abs(p.z) < 0.25 && Math.abs(p.x) < 2.3).reduce((y, p) => Math.max(y, p.y), -9);
      expect(high, `${s} ${part}`).toBeLessThan(BOUGH.top - 1.39);
    }
  });

  it("goes 5 m along and 3.5 m up over whoever stands on the far bank", () => {
    const middle = (s: string) => boxOf(points("branch-heap", s, "back")).getCenter(new Vector3());
    const by = middle("over").sub(middle("still"));
    expect(by.x).toBeGreaterThan(4.5);
    expect(by.y).toBeGreaterThan(3.2);
    // It clears Elli's head where she lands, and stands on its legs.
    const above = parts.filter((p) => !p.startsWith("leg")).flatMap((p) => points("branch-heap", "over", p)).filter((p) => Math.abs(p.x - 3.3) < 0.4 && Math.abs(p.z) < 0.4);
    expect(Math.min(...above.map((p) => p.y))).toBeGreaterThan(1.3);
    // One of its feet is still down in the bed, the others are on the bank.
    const feet = parts.filter((p) => p.startsWith("leg")).map((leg) => boxOf(points("branch-heap", "over", leg)).min.y).sort((a, b) => a - b);
    expect(feet[0]).toBeGreaterThan(-1.65);
    expect(feet[0]).toBeLessThan(-1);
    for (const y of feet.slice(1)) expect(Math.abs(y)).toBeLessThan(0.45);
  });

  it("clears the bough it lies under, and goes round whoever stands on the edge of the bank", () => {
    const [cut, near] = [0.1, 0.2];
    for (const [from, to] of [["shut", "over"], ["over", "gone"]] as const) for (const part of parts) {
      const [a, b] = [poseOf(heap, from, part), poseOf(heap, to, part)];
      const change = changeOf(placing(a), a, b);
      const own = layersOf(heap).filter((l) => l.part === part).flatMap((l) => {
        const p = l.geometry.getAttribute("position");
        return Array.from({ length: Math.floor(p.count / 5) }, (_, i) => new Vector3(p.getX(i * 5), p.getY(i * 5), p.getZ(i * 5)));
      });
      // Lying still it reaches over the bank, so it has to draw off first.
      for (let u = from === "shut" ? 0.15 : 0; u <= 1; u += 0.05) {
        const { at, turn, scale } = during(change, u);
        const now = own.map((p) => p.clone().multiply(scale).applyQuaternion(turn).add(at));
        expect(now.some((q) => q.y > 0.1 && q.y < 1.15 && Math.hypot(q.x - 2.75, q.z) < near), `${part} through her, ${from} to ${to}, ${u}`).toBe(false);
        const through = now.filter((q) => q.x > BOUGH.from && q.x < BOUGH.to && Math.hypot(q.y - BOUGH.top + 0.12, q.z) < cut);
        expect(through.length / own.length, `${part} through the bough, ${from} to ${to}, ${u}`).toBeLessThan(0.002);
      }
    }
  });

  it("goes up before it goes along, so that it never sweeps through whoever stands on the bank", () => {
    const steps = Array.from({ length: 21 }, (_, i) => i / 20);
    for (const part of parts.filter((p) => !p.startsWith("leg") && p !== EYES)) {
      const [a, b] = [poseOf(heap, "shut", part), poseOf(heap, "over", part)];
      const own = layersOf(heap).filter((l) => l.part === part).flatMap((l) => {
        const p = l.geometry.getAttribute("position");
        return Array.from({ length: Math.floor(p.count / 7) }, (_, i) => new Vector3(p.getX(i * 7), p.getY(i * 7), p.getZ(i * 7)));
      });
      for (const t of steps) {
        const { at, turn, scale } = during(changeOf(placing(a), a, b), t);
        // Somebody 1.15 m tall, a metre and more from the edge.
        const hit = own.some((p) => {
          const q = p.clone().multiply(scale).applyQuaternion(turn).add(at);
          return Math.abs(q.x - 3.8) < 0.25 && Math.abs(q.z) < 0.25 && q.y < 1.15 && q.y > 0;
        });
        expect(hit, `${part} at ${t}`).toBe(false);
      }
    }
  });

  it("holds together on its way over, whatever it was doing before", () => {
    const at = (part: string, from: string, u: number, p: Vector3) => {
      const [a, b] = [poseOf(heap, from, part), poseOf(heap, "over", part)];
      const { at, turn, scale } = during(changeOf(placing(a), a, b), u);
      return p.clone().multiply(scale).applyQuaternion(turn).add(at);
    };
    const middle = new Vector3(0, -0.6, 0);
    const eye = new Vector3(-0.1, 0.44, -0.6);
    // How far a point of a part has come from the same point of the heap's back, which only goes over.
    const off = (part: string, from: string, u: number, p: Vector3) => at(part, from, u, p).distanceTo(at("back", from, u, p));
    for (const from of ["still", "stirring", "gaping", "shut"]) for (const u of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      for (const part of parts.filter((p) => !p.startsWith("leg") && p !== EYES)) expect(off(part, from, u, middle), `${part}, ${from}, ${u}`).toBeLessThanOrEqual(off(part, from, 0, middle) + 0.05);
      expect(off(EYES, from, u, eye), `eyes, ${from}, ${u}`).toBeLessThanOrEqual(off(EYES, from, 1, eye) + 0.05);
    }
    // Half-way it is well above the straight line from the bed to where it stands.
    const [a, half, b] = [0, 0.5, 1].map((u) => at("back", "shut", u, new Vector3(0, -0.6, 0)));
    expect(half!.y - (a!.y + b!.y) / 2).toBeCloseTo(1.65, 2);
  });

  it("has a bough straight and high enough to hang along from bank to bank", () => {
    const bark = layersOf(thing("hanging-bough")).filter((l) => l.surface === "barkGrey").flatMap((l) => {
      const p = l.geometry.getAttribute("position");
      return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
    });
    for (let x = BOUGH.from + 0.1; x < BOUGH.to - 0.1; x += 0.25) {
      const here = bark.filter((p) => Math.abs(p.x - x) < 0.12 && Math.abs(p.z) < 0.09 && p.y > 1.5 && p.y < 2.6);
      const high = Math.max(...here.map((p) => p.y));
      expect(Math.abs(high - BOUGH.top), `at ${x.toFixed(2)}`).toBeLessThan(0.06);
    }
    // Only its trunk is solid, and that stands clear of those who follow behind the lane.
    for (const b of thing("hanging-bough").body) expect(solid(b).max.z).toBeLessThan(-1.8);
  });
});
