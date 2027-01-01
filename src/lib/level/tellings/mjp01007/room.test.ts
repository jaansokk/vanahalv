// The cold room by the level's rules: what is offered at its table and its hearth, before he is awake and after.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import { ISO_OFFSET } from "../../../controls";
import { madeCover } from "../../../made/cover";
import { ELLI } from "../../../traversal/body";
import level from "../mjp01007.level";
import { gather, join, standsOf } from "../../companions";
import { actOut, DT, frame, outing, walker } from "../../companionsTesting";
import { stepFades } from "../../fading";
import { CONCEALMENT, bodyHidden, hiddenBy, occluders } from "../../occlusion";
import { locationAt } from "../../place";
import { comes, does, offered } from "../../playTesting";
import { arrivalAt, arrive } from "../../state";
import { shotAt, shotPose } from "../../turns";
import { COALS, HEARTH as ASH, SHELF, TABLE } from "./room";
import { plays } from "./plays";
import { through } from "./through";
import { by, FENCE, POOR, POOR_DOOR } from "./way";

const at = (name: string): LevelState => through(level).find((s) => s.name === name)!.state;
const inRoom = (x: number, z: number): Place => ({ location: "poor-room", ...by(x, z), y: 0.45 });
const [ASLEEP, AWAKE] = [at("start"), at("he-is-awake")];
/** By the hearth on the room's side of it, and by the shutter. */
const HEARTH = inRoom(-2.9, -1.55);
/** Along the front of the table, and past its left end. */
const FRONT = [TABLE.left + 0.1, TABLE.left + 0.3, TABLE.left + 0.6].map((x) => inRoom(x, TABLE.z + 0.65));
const END = inRoom(TABLE.left - 0.35, TABLE.z);

describe("the table in the cold room", () => {
  it("has the book to read wherever she stands at it, until it is read to its end", () => {
    for (const p of [...FRONT, END]) expect(offered(level, ASLEEP, p), JSON.stringify(p)).toBe("read:book");
  });

  it("has the book along its front after that too, and nothing past its end: his bowl is empty, as he has shown, and nothing comes of it yet", () => {
    for (const p of FRONT) expect(offered(level, AWAKE, p), JSON.stringify(p)).toBe("read:book");
    expect(level.interactions!.filter((i) => "object" in i.target && i.target.object === "old-bowl")).toEqual([]);
  });
});

describe("the stick in the cold ash", () => {
  const held = (s: LevelState) => does(level, s, "light-the-stick", HEARTH);
  const isOffered = (s: LevelState) => offered(level, s, HEARTH) === "light-the-stick";

  it("can be held to it twice while he sleeps, or once when he is up, and lights nothing", () => {
    const [once, twice] = [held(ASLEEP), held(held(ASLEEP))];
    expect([ASLEEP, once, twice].map(isOffered)).toEqual([true, true, false]);
    expect([AWAKE, held(AWAKE)].map(isOffered)).toEqual([true, false]);
    for (const s of [once, twice, held(AWAKE)]) expect(s.world.objects.hearth!.state).toBe("stick");
  });

  it("has him make room for her as she comes to it, so far that neither his arms nor hers are in the other", () => {
    const lit = held(AWAKE);
    expect(lit.world.companions!.poor!.stays!.does).not.toBe("warm-hands");
    const { feet, company } = actOut(level, AWAKE, gather(level, AWAKE, HEARTH, AWAKE.checkpoint), "no-fire-for-him", HEARTH);
    const him = company.walkers.find((w) => w.id === "poor")!;
    expect(Math.hypot(him.x - feet.x, him.z - feet.z)).toBeGreaterThan(0.65);
    const { place } = lit.world.companions!.poor!;
    expect(Math.hypot(him.x - place!.x, him.z - place!.z)).toBeLessThan(0.1);
  });

  it("is what he goes to and looks at once the coals have gone cold", () => {
    const { place, stays } = at("the-coals-are-cold").world.companions!.poor!;
    const to = by(ASH.x, ASH.z);
    expect(Math.hypot(to.x - place!.x, to.z - place!.z)).toBeLessThan(1.5);
    expect(stays).toMatchObject({ does: "watch", yaw: expect.closeTo((Math.atan2(to.x - place!.x, to.z - place!.z) * 180) / Math.PI, 0) });
  });

  it("is offered again once the coals are in the room", () => {
    expect(isOffered(at("the-coals-are-cold"))).toBe(true);
    expect(held(at("the-coals-are-cold")).world.solved).toContain("fire-lit");
  });
});

/** From the board on the left of the gap in the gallery's side to its other end. */
const GALLERY = { x: [by(-1.5, 0).x, by(-1.0, 0).x] } as const;

describe("Elli in the room", () => {
  /** Her head, shoulders, hands, hips, knees and feet, as a grown body's, so far aside and so high, turned to the camera. */
  const JOINTS = [[0, 1.66], [0, 1.48], [-0.2, 1.36], [0.2, 1.36], [-0.24, 0.84], [0.24, 0.84], [-0.1, 0.92], [0.1, 0.92], [-0.1, 0.48], [0.1, 0.48], [-0.1, 0.08], [0.1, 0.08]] as const;
  /** What of her the camera doesn't see where she stands at `p`: how many of her points, and whether she counts as hidden. `wide` is 0.7 where she faces it or away, and less from the side. */
  const seenAt = (state: LevelState, p: Place, wide = 0.7) => {
    const feet = { x: p.x, y: 0.45, z: p.z };
    const shot = shotAt(level, p.location, feet);
    const eye = shotPose(shot, feet).position;
    const solids = hiddenBy(occluders(level, state.world, stepFades(level, state.world, shot)));
    const cover = madeCover(level, state.world);
    const sight = (from: typeof eye, to: typeof eye) => solids(from, to) || cover(from, to);
    const points = JOINTS.map(([aside, up]) => ({ x: p.x + aside * ELLI.scale * wide, y: 0.45 + up * ELLI.scale, z: p.z - aside * ELLI.scale * wide }));
    return { hidden: points.filter((to) => sight(eye, to)).length, concealed: bodyHidden({ eye, points }, sight, CONCEALMENT.enter) };
  };
  const along = (from: number, to: number) => Array.from({ length: Math.floor((to - from) / 0.4) + 1 }, (_, i) => from + i * 0.4);
  /** From the side, with her arms and legs a little apart. */
  const SIDEWAYS = 0.2;

  it.each(["start", "the-coals-are-cold", "the-new-house", "enough", "the-choice"])("is never taken for hidden on its floor, and nothing at all is before her in the front half: %s", (step) => {
    const state = at(step);
    const right = step === "start" || step === "the-coals-are-cold" ? -0.6 : 4.3;
    for (const x of along(-4.2, right)) {
      for (const z of along(-2.4, 1.1)) {
        // Where the shelf or the table stands she can't be.
        if (Math.abs(x - SHELF.x) < 0.8 && z > 0.6) continue;
        const { hidden, concealed } = seenAt(state, inRoom(x, z));
        expect(concealed, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
        expect(seenAt(state, inRoom(x, z), SIDEWAYS).concealed, `${x.toFixed(1)}, ${z.toFixed(1)}, from the side`).toBe(false);
        // But for the frame of the door, and the shelf.
        if (z > -0.3 && x > 1.6) expect(hidden, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(0);
      }
    }
  });

  it("is never hidden behind the frame of the door, in the doorway and wherever she can stand on the far side of it from the camera", () => {
    for (const step of ["start", "the-new-house"]) {
      const state = at(step);
      for (let x = -4; x <= -0.8; x += 0.1) {
        for (let z = -0.6; z <= 1.2; z += 0.1) {
          for (const wide of [0.7, SIDEWAYS]) expect(seenAt(state, inRoom(x, z), wide).concealed, `${step}: ${x.toFixed(1)}, ${z.toFixed(1)}, ${wide}`).toBe(false);
        }
      }
    }
  });

  it.each([[-3.5, 0.05], [-3.1, 0], [-2.8, -0.2], [-2.4, -0.8], [-3.9, -0.9], [-3.6, 0.3], [-2.2, 0.2]])("steps aside from what she has set among the coals to where she is seen, and hides neither it nor him: from %s, %s", (x, z) => {
    const state = at("the-first-bowl");
    const p = inRoom(x, z);
    const { feet, company } = actOut(level, state, gather(level, state, p, state.checkpoint), "fills-0-3", p);
    for (const wide of [0.7, SIDEWAYS]) expect(seenAt(state, { ...p, ...feet }, wide).hidden).toBeLessThanOrEqual(2);
    const him = company.walkers.find((w) => w.id === "poor")!;
    // She is before nobody and nothing that is aside of her as they are seen, nearer than she is, or so far behind her that the camera sees over her head.
    const flat = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
    const [cx, cz] = [ISO_OFFSET.x / flat, ISO_OFFSET.z / flat];
    for (const seen of [by(COALS.x, COALS.z), him]) {
      const [dx, dz] = [feet.x - seen.x, feet.z - seen.z];
      const [aside, before] = [Math.abs(dx * cz - dz * cx), dx * cx + dz * cz];
      expect(aside > 0.4 || before < 0 || (before * ISO_OFFSET.y) / flat > ELLI.height, `${feet.x - POOR.x}, ${feet.z - POOR.z}`).toBe(true);
    }
  });

  it("is seen all over the gallery and on the bank before it, as she comes in and as she goes out", () => {
    const state = at("the-choice");
    for (let x = GALLERY.x[0]; x <= GALLERY.x[1]; x += 0.1) {
      for (let z = POOR_DOOR.z + 0.3; z <= POOR_DOOR.z + 2.4; z += 0.1) {
        const { hidden, concealed } = seenAt(state, { location: "poor-yard", x, y: 0.45, z });
        expect(concealed || hidden > 9, `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
      }
    }
  });
});

describe("the coals he brings home", () => {
  it("are tipped out as soon as he is at the door, with her right before him inside, and she steps out of his way", () => {
    const home = at("he-is-through");
    const [inside, threshold] = [inRoom(-2.1, 1.05), { location: "poor-yard", x: POOR_DOOR.x + 0.1, z: POOR_DOOR.z + 0.55, y: 0.45 }];
    expect(comes(level, home, inside, "standing", { poor: { location: "poor-yard", x: -1.5, z: 0 } }).state.world.solved).not.toContain("coals-down");
    expect(comes(level, home, inside, "standing", { poor: threshold }).state.world.solved).toContain("coals-down");
    const company = gather(level, home, inside, home.checkpoint);
    const him = company.walkers.find((w) => w.id === "poor")!;
    const over = actOut(level, home, { ...company, walkers: [...company.walkers.filter((w) => w !== him), { ...him, ...threshold }] }, "coals-tipped-out", inside);
    const ends = over.company.walkers.find((w) => w.id === "poor")!;
    const { place } = at("the-coals-are-cold").world.companions!.poor!;
    expect(Math.hypot(ends.x - place!.x, ends.z - place!.z)).toBeLessThan(0.1);
    expect(over.seconds).toBeLessThan(20);
  });

  const D = POOR_DOOR;
  const before = by(COALS.x + 0.52, COALS.z - 0.35);
  /** As he comes from under the rail, behind her still. */
  const home: LevelState = (({ world, ...rest }: LevelState) => ({ ...rest, world: { ...world, arrived: world.arrived?.filter((id) => !id.startsWith("he-hurries")), companions: { ...world.companions, poor: { doing: "following" } } } }))(at("he-is-through"));
  const byTheRail = <W extends { id: string }>(w: W): W => (w.id === "poor" ? { ...w, x: FENCE + 1, y: 0, z: 0 } : w);
  it.each([
    ["just inside the doorway", { location: "poor-room", x: D.x, z: D.z - 0.6, y: 0.45 }, true],
    ["on the threshold", { location: "poor-room", x: D.x + 0.35, z: D.z, y: 0.45 }, true],
    ["on the porch", { location: "poor-yard", x: D.x + 0.3, z: D.z + 0.6, y: 0.45 }, true],
    ["where he is to tip them out", { location: "poor-room", ...before, y: 0.45 }, true],
    ["further along, out of his way", { location: "poor-room", ...before, z: before.z - 0.5, y: 0.45 }, false],
  ] as const)("get in and are tipped out with her %s, who steps aside only if she has to", { timeout: 60_000 }, (_, her, aside) => {
    const play = plays(home, her);
    play.o.company = { ...play.o.company, walkers: play.o.company.walkers.map(byTheRail) };
    play.runs(25, () => play.o.state.world.solved.includes("coals-down"));
    expect(play.o.state.world.solved).toContain("coals-down");
    expect(play.happened.filter((h) => h.id === "she-lets-him-in")).toHaveLength(aside ? 1 : 0);
  });

  it("get in too if she steps into his way only as he sets off", { timeout: 60_000 }, () => {
    const play = plays(home, { location: "poor-yard", x: 2, z: 2, y: 0 });
    play.o.company = { ...play.o.company, walkers: play.o.company.walkers.map(byTheRail) };
    play.runs(15, () => play.happened.some((h) => h.id === "he-hurries-in"));
    play.o.feet = { x: D.x, y: 0.45, z: D.z + 0.6 };
    play.runs(15, () => locationAt(level.locations, walker(play.o, "poor")) === "poor-room");
    expect(play.happened.map((h) => h.id).slice(0, 5)).toEqual(["he-hurries-home", "he-hurries-in", "he-tries-again", "she-lets-him-in", "he-hurries-in"]);
    expect(locationAt(level.locations, walker(play.o, "poor"))).toBe("poor-room");
  });

  it("don't have her step aside while she is out in the yard, and he goes in by himself", { timeout: 60_000 }, () => {
    const play = plays(home, { location: "poor-yard", x: 2, z: 2, y: 0 });
    play.o.company = { ...play.o.company, walkers: play.o.company.walkers.map(byTheRail) };
    play.runs(20);
    expect(play.happened.map((h) => h.id)).toEqual(["he-hurries-home", "he-hurries-in"]);
    expect(locationAt(level.locations, walker(play.o, "poor"))).toBe("poor-room");
  });

  it("go in ahead of her, and are tipped out once she is in too", () => {
    const out: Place = { location: "poor-yard", x: -7, z: 0.5 };
    const play = { ...outing(level, home.checkpoint, 1.6, home), feet: { x: out.x, y: 0, z: out.z } };
    play.company = { ...play.company, walkers: play.company.walkers.map((w) => (w.id === "poor" ? { ...w, x: FENCE + 1, y: 0, z: 0 } : w)) };
    let west = 0;
    for (let t = 0; t < 25; t += DT) {
      const next = arrivalAt(level, play.state, out, true, null, standsOf(level, play.company));
      if (next) {
        const step = arrive(level, play.state, next.id, out);
        [play.state, play.company] = [step.state, join(play.company, step.events)];
      }
      frame(play, 0, 0);
      const { x, z } = walker(play, "poor");
      if (z < POOR_DOOR.z + 0.5) west = Math.max(west, POOR_DOOR.x - x);
    }
    const him = walker(play, "poor");
    expect(locationAt(level.locations, him)).toBe("poor-room");
    // By the step, and not along the wall from outside.
    expect(west).toBeLessThan(1);
    const stands = { poor: { location: "poor-room", ...him } };
    expect(play.state.world.solved).not.toContain("coals-down");
    expect(comes(level, play.state, inRoom(-2.1, 1.05), "standing", stands).state.world.solved).toContain("coals-down");
  });
});
