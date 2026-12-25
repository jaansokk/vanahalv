// Movers: where one walking its way back and forth stands, the reaction window after a restart, and
// a catch within reach; a watcher's eyes on their rhythm, a mover that waits while they are open,
// a watcher that catches only movement, and one that only shows it saw her. A mover is a body: it
// stops short of Elli, a wall, a shut gate, a thing put down, a figure and another mover, waits,
// turns back if its way stays blocked and there is room to turn, and never comes into any of them.
import { describe, expect, it } from "vitest";
import { BODY, bodyOf, elliParts, nearest, type Part } from "./bodies";
import type { LevelModule, LevelState, MoverDef, ObjectDef, Spot, WorldState } from "./contract";
import trail from "./fixtures/encounter-trail.level";
import { along, caughtBy, freeRounds, eyesOpen, moverAt, MOVERS, REACTION_S, restartRounds, roundsAt, shutFor, stepRounds, watcherOf, type Rounds } from "./movers";
import { startLevel } from "./state";

const WAY = [
  { x: 0, z: 0 },
  { x: 4, z: 0 },
  { x: 4, z: 3 },
];

describe("a mover's way", () => {
  it("goes from the first point to the last and back, facing the way it walks", () => {
    expect(along(WAY, 0)).toMatchObject({ x: 0, z: 0, yaw: 90 });
    expect(along(WAY, 2)).toMatchObject({ x: 2, z: 0, yaw: 90 });
    expect(along(WAY, 5)).toMatchObject({ x: 4, z: 1, yaw: 0 });
    // 7 m long: at 9 m it is 2 m back from the end, walking towards the start.
    expect(along(WAY, 9)).toMatchObject({ x: 4, z: 1, yaw: 180 });
    expect(along(WAY, 14)).toMatchObject({ x: 0, z: 0 });
    expect(along(WAY, 16)).toMatchObject({ x: 2, z: 0 });
  });

  it("stands where a checkpoint puts it and waits through the reaction window", () => {
    const m: MoverDef = { id: "cart", name: "cart", location: "yard", path: WAY, speed: 2, boxes: [{ at: [0, 0, 0], size: [1, 1, 1] }], restart: { gate: 4 } };
    expect(moverAt(m, "gate", 0)).toMatchObject({ x: 4, z: 0 });
    expect(moverAt(m, "gate", REACTION_S)).toMatchObject({ x: 4, z: 0 });
    expect(moverAt(m, "gate", REACTION_S + 1)).toMatchObject({ x: 4, z: 2 });
    // Elsewhere, from the start of its way.
    expect(moverAt(m, "yard-start", REACTION_S + 1)).toMatchObject({ x: 2, z: 0 });
  });
});

describe("a watcher's eyes", () => {
  const owl: MoverDef = {
    id: "owl",
    name: "owl",
    location: "yard",
    path: [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ],
    speed: 0.1,
    boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }],
    eyes: { boxes: [{ at: [0, 0.3, 0.15], size: [0.05, 0.05, 0.02], glow: "#ffd25a" }], open: 2, shut: 3 },
    catches: { reach: 5, fail: "seen", moving: true },
  };
  const mouse: MoverDef = { id: "mouse", name: "mouse", location: "yard", path: [{ x: -4, z: 2 }, { x: 4, z: 2 }], speed: 1, waits: "owl", boxes: [{ at: [0, 0.05, 0], size: [0.1, 0.1, 0.2] }] };
  const yard = {
    format: 1,
    id: "test-yard",
    revision: 1,
    title: "t",
    languages: ["en"],
    strings: { en: { t: "Yard" } },
    locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
    movers: [owl, mouse],
    checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 6 } }],
    start: "start",
    endings: [{ id: "end", text: "t" }],
  } as LevelModule;
  const state = (startLevel(yard) as { state: LevelState }).state;

  it("open and close on a steady rhythm that starts shut at every restart", () => {
    expect([0, 2.9, 3, 4.9, 5, 7.9, 8].map((t) => eyesOpen(owl, t))).toEqual([false, false, true, true, false, false, true]);
    expect(shutFor(owl, 10)).toBe(6);
    expect(eyesOpen(mouse, 4)).toBe(false);
  });

  it("let a mover that waits for them move only while they are shut, the same way every retry", () => {
    expect(watcherOf(yard, mouse)).toBe(owl);
    // Shut from 1.5 s, the reaction window, to 3: it walks 1.5 m; open to 5: it stands; shut again: on.
    expect(moverAt(mouse, "start", 3, owl)).toMatchObject({ x: -2.5 });
    expect(moverAt(mouse, "start", 5, owl)).toMatchObject({ x: -2.5 });
    expect(moverAt(mouse, "start", 6, owl)).toMatchObject({ x: -1.5 });
    expect(moverAt(mouse, "start", 6, owl)).toEqual(moverAt(mouse, "start", 6, watcherOf(yard, mouse)));
  });

  it("catch only movement, and only while open", () => {
    const near = { location: "yard", x: 0, z: 3 };
    expect(caughtBy(yard, state, near, freeRounds(yard, "start", 4), true)).toEqual({ by: "owl", text: "seen" });
    expect(caughtBy(yard, state, near, freeRounds(yard, "start", 4), false)).toBeNull();
    expect(caughtBy(yard, state, near, freeRounds(yard, "start", 2), true)).toBeNull();
  });

  it("only show they saw her where the catch is harmless", () => {
    const safe = { ...yard, movers: [{ ...owl, catches: { ...owl.catches!, harmless: true } }] } as LevelModule;
    expect(caughtBy(safe, state, { location: "yard", x: 0, z: 3 }, freeRounds(safe, "start", 4), true)).toEqual({ by: "owl", text: "seen", harmless: true });
  });

  it("never let a harmless sighting hide a real catch in the same moment", () => {
    const hound: MoverDef = { ...owl, id: "hound", name: "hound", eyes: undefined, catches: { reach: 5, fail: "caught" } };
    const both = { ...yard, movers: [{ ...owl, catches: { ...owl.catches!, harmless: true } }, hound] } as LevelModule;
    expect(caughtBy(both, state, { location: "yard", x: 0, z: 3 }, freeRounds(both, "start", 4), true)).toEqual({ by: "hound", text: "caught" });
  });
});

describe("a mover below her", () => {
  // Two that stand still: a hedgehog 0.3 m tall, and a bear 2 m tall, each with a reach of 1 m.
  const low: MoverDef = { id: "low", name: "t", location: "yard", path: [{ x: 0, z: 0 }], speed: 0, boxes: [{ at: [0, 0.15, 0], size: [0.3, 0.3, 0.4] }], catches: { reach: 1, fail: "caught" } };
  const tall: MoverDef = { ...low, id: "tall", boxes: [{ at: [0, 0.6, 0], size: [0.8, 1.2, 1] }, { at: [0, 1.6, 0.4], size: [0.5, 0.8, 0.5] }] };
  const by = (m: MoverDef, y: number, aloft: boolean) => {
    const yard = {
      format: 1,
      id: "test-yard",
      revision: 1,
      title: "t",
      languages: ["en"],
      strings: { en: { t: "Yard" } },
      locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
      movers: [m],
      checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 6 } }],
      start: "start",
      endings: [{ id: "end", text: "t" }],
    } as LevelModule;
    const { state } = startLevel(yard) as { state: LevelState };
    return caughtBy(yard, state, { location: "yard", x: 0.4, z: 0, y }, freeRounds(yard, "start", 4), true, aloft)?.by ?? null;
  };

  it("catches her as she hangs or stands above it only where it is tall enough to reach her", () => {
    // Her feet 0.9 m up, as under a bough 2.3 m up.
    expect(by(low, 0.9, true)).toBeNull();
    expect(by(tall, 0.9, true)).toBe("tall");
    expect(by(tall, 2.1, true)).toBeNull();
    // Hanging low, the same hedgehog reaches her feet.
    expect(by(low, 0.25, true)).toBe("low");
  });

  it("sees her wherever she hangs or stands, if it catches by sight", () => {
    // Open from the first second to long after.
    const watcher: MoverDef = { ...low, id: "watcher", eyes: { boxes: [{ at: [0, 0.2, 0.2], size: [0.1, 0.1, 0.1] }], open: 9, shut: 1 } };
    expect(by(watcher, 0.9, true)).toBe("watcher");
  });

  it("counts from the ground it stands on", () => {
    const raised = { ...low, path: [{ x: 0, z: 0, y: 0.8 }] };
    expect(by(raised, 0.9, true)).toBe("low");
  });

  it("catches her on the ground as ever, and in a jump whatever her height", () => {
    expect(by(low, 0, true)).toBe("low");
    expect(by(low, 0.9, false)).toBe("low");
  });
});

describe("a mover as a body on its rounds", () => {
  // A cart walking 8 m along z = 0 at 1 m/s, its body 0.6 m square.
  const cart: MoverDef = { id: "cart", name: "t", location: "yard", path: [{ x: -4, z: 0 }, { x: 4, z: 0 }], speed: 1, boxes: [{ at: [0, 0.5, 0], size: [0.6, 1, 0.6] }] };
  const yardWith = (extra: Partial<LevelModule> = {}, movers: MoverDef[] = [cart]): LevelModule =>
    ({
      format: 1,
      id: "test-yard",
      revision: 1,
      title: "t",
      languages: ["en"],
      strings: { en: { t: "Yard" } },
      locations: [{ id: "yard", name: "t", kind: "exterior", view: "iso", area: { x: [-10, 10], z: [-10, 10] } }],
      shapes: [{ id: "ground", at: [0, -0.25, 0], size: [20, 0.5, 20] }],
      movers,
      checkpoints: [{ id: "start", location: "yard", at: { x: 0, z: 6 } }],
      start: "start",
      endings: [{ id: "end", text: "t" }],
      ...extra,
    }) as LevelModule;
  const worldOf = (module: LevelModule): WorldState => (startLevel(module) as { state: LevelState }).state.world;
  /** Frames of 1/60 s for `seconds`, from `r`, with Elli standing at `elli` (or nowhere), checking each frame. */
  function play(module: LevelModule, r: Rounds, seconds: number, elli: Spot | null, world = worldOf(module), each?: (r: Rounds) => void): Rounds {
    const her: Part[] = elli ? elliParts({ x: elli.x, y: 0, z: elli.z }) : [];
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      r = stepRounds(module, r, 1 / 60, world, her);
      each?.(r);
    }
    return r;
  }
  const at = (module: LevelModule, r: Rounds, id = "cart") => roundsAt(module, r)[id]!;
  const body = (module: LevelModule, r: Rounds, id = "cart") => {
    const m = module.movers!.find((x) => x.id === id)!;
    const s = at(module, r, id);
    return bodyOf(id, m.boxes, s, s.yaw);
  };

  it("with nothing in its way, goes round exactly as the clock alone would put it, a watcher's rhythm included", () => {
    const yard = yardWith();
    const r = play(yard, restartRounds(yard, "start"), 9, null);
    expect(at(yard, r)).toMatchObject({ x: expect.closeTo(moverAt(cart, "start", 9).x, 3), z: 0 });
    // The mouse that crosses only while the owl's eyes are shut keeps to the same clock.
    const owl: MoverDef = { id: "owl", name: "t", location: "yard", path: [{ x: 0, z: -6 }, { x: 0, z: -6 }], speed: 0.1, boxes: [{ at: [0, 0.2, 0], size: [0.3, 0.4, 0.3] }], eyes: { boxes: [{ at: [0, 0.3, 0.15], size: [0.05, 0.05, 0.02] }], open: 2, shut: 3 } };
    const mouse: MoverDef = { id: "mouse", name: "t", location: "yard", path: [{ x: -4, z: 2 }, { x: 4, z: 2 }], speed: 1, waits: "owl", boxes: [{ at: [0, 0.05, 0], size: [0.1, 0.1, 0.2] }] };
    const wood = yardWith({}, [owl, mouse]);
    for (const t of [3, 5, 6, 9]) expect(at(wood, play(wood, restartRounds(wood, "start"), t, null), "mouse").x).toBeCloseTo(moverAt(mouse, "start", t, owl).x, 3);
  });

  it("stands where a checkpoint puts it through the reaction window, and a restart puts it back and forgets its wait", () => {
    const yard = yardWith({}, [{ ...cart, restart: { start: 2 } }]);
    const r = play(yard, restartRounds(yard, "start"), REACTION_S, { x: 0, z: 5 });
    expect(at(yard, r)).toMatchObject({ x: -2, z: 0 });
    expect(restartRounds(yard, "start")).toEqual({ restart: "start", seconds: 0, going: { cart: { lap: 2, waited: 0 } } });
  });

  it("stops short of Elli in its way, from the front, and goes on when she steps out of it", () => {
    const yard = yardWith();
    const her = { x: 0, z: 0 };
    let r = play(yard, restartRounds(yard, "start"), REACTION_S + 4.5, her, undefined, (r) => {
      expect(nearest(body(yard, r), elliParts({ ...her, y: 0 })[0]!)).toBeGreaterThan(0);
    });
    const stopped = at(yard, r).x;
    // Short of her by about the gap, not touching.
    const gap = nearest(body(yard, r), elliParts({ ...her, y: 0 })[0]!);
    expect(gap).toBeGreaterThan(BODY.gap - 0.03);
    expect(gap).toBeLessThan(BODY.gap + 0.03);
    expect(stopped).toBeLessThan(0);
    // She steps aside before it gives up: it walks on.
    r = play(yard, restartRounds(yard, "start"), REACTION_S + 3.6, her);
    expect(r.going.cart!.waited).toBeGreaterThan(0);
    r = play(yard, r, 0.5, { x: 0, z: 2 });
    expect(r.going.cart!.waited).toBe(0);
    expect(at(yard, r).x).toBeGreaterThan(stopped + 0.3);
  });

  it("turns back the way it came if she stays in its way past its patience, and a level can choose a shorter one", () => {
    const yard = yardWith();
    const her = { x: 0, z: 0 };
    // It meets her about 3.4 s after the reaction window, waits 2 s, then turns back.
    let r = play(yard, restartRounds(yard, "start"), REACTION_S + 3.4 + MOVERS.patience + 0.3, her);
    expect(at(yard, r).yaw).toBe(270);
    r = play(yard, r, 1, her);
    expect(at(yard, r).x).toBeLessThan(-1);
    // With no patience it turns back as soon as it is held up.
    const hasty = yardWith({}, [{ ...cart, patience: 0 }]);
    r = play(hasty, restartRounds(hasty, "start"), REACTION_S + 3.5, her);
    expect(at(hasty, r).yaw).toBe(270);
  });

  describe("turning back", () => {
    // The trail's goose, whose beak reaches further ahead of its spot than its tail does behind.
    const goose: MoverDef = { ...cart, id: "goose", boxes: trail.movers!.find((m) => m.id === "goose")!.boxes };
    // A cart with a long tail: 0.3 m ahead of its spot and 0.9 m behind.
    const wagon: MoverDef = { ...cart, id: "wagon", boxes: [{ at: [0, 0.5, -0.3], size: [0.6, 1, 1.2] }] };
    const crate: ObjectDef = { id: "crate", name: "t", location: "yard", at: { x: 0, z: 8 }, carry: true, boxes: [{ at: [0, 0.5, 0], size: [0.4, 1, 0.4] }] };
    const her = { x: 0, z: 0 };
    const elli = elliParts({ ...her, y: 0 })[0]!;

    it("waits on while what stands behind it leaves no room for its longer end, and turns as soon as there is", () => {
      const yard = yardWith({ objects: [crate] }, [goose]);
      const world = worldOf(yard);
      // Held up by Elli, it has a crate put down 5 cm behind its tail.
      let r = play(yard, restartRounds(yard, "start"), REACTION_S + 4, her, world);
      const stood = at(yard, r, "goose");
      expect(r.going.goose!.waited).toBeGreaterThan(0);
      const tail = 0.325;
      const place = { location: "yard", x: stood.x - tail - 0.05 - 0.2, z: 0 };
      const blocked: WorldState = { ...world, objects: { ...world.objects, crate: { ...world.objects.crate!, place } } };
      const behind = bodyOf("crate", crate.boxes!, place, 0)[0]!;
      r = play(yard, r, 6, her, blocked, (r) => {
        expect(at(yard, r, "goose")).toEqual(stood);
        expect(nearest(body(yard, r, "goose"), behind)).toBeCloseTo(0.05);
      });
      expect(r.going.goose!.waited).toBeGreaterThan(MOVERS.patience);
      // The crate taken away, it turns at once, its patience long spent, and walks off.
      r = play(yard, r, 1 / 60, her, world);
      expect(at(yard, r, "goose").yaw).toBe(270);
      expect(at(yard, play(yard, r, 1, her, world), "goose").x).toBeLessThan(stood.x - 0.5);
    });

    it("never swings a longer tail into Elli in front of it: it waits on, and walks on once she steps aside", () => {
      const yard = yardWith({}, [wagon]);
      let r = play(yard, restartRounds(yard, "start"), REACTION_S + 12, her, undefined, (r) => {
        expect(at(yard, r, "wagon").yaw).toBe(90);
        expect(nearest(body(yard, r, "wagon"), elli)).toBeGreaterThan(BODY.gap - 0.01);
      });
      const stood = at(yard, r, "wagon").x;
      expect(r.going.wagon!.waited).toBeGreaterThan(MOVERS.patience);
      r = play(yard, r, 1, { x: 0, z: 2 });
      expect(at(yard, r, "wagon").x).toBeGreaterThan(stood + 0.5);
      expect(r.going.wagon!.waited).toBe(0);
    });

    it("lets the one behind go first where two are held up in a row, neither turning into the other", () => {
      const follower: MoverDef = { ...cart, restart: { start: 0 } };
      const yard = yardWith({}, [{ ...goose, restart: { start: 1.5 } }, follower]);
      const turned: string[] = [];
      play(yard, restartRounds(yard, "start"), REACTION_S + 12, her, undefined, (r) => {
        for (const p of body(yard, r)) expect(nearest(body(yard, r, "goose"), p)).toBeGreaterThan(0);
        expect(nearest(body(yard, r, "goose"), elli)).toBeGreaterThan(0);
        for (const id of ["cart", "goose"]) if (at(yard, r, id).yaw === 270 && !turned.includes(id)) turned.push(id);
      });
      expect(turned).toEqual(["cart", "goose"]);
    });
  });

  it("from behind or from the side, never comes into her: it only stops", () => {
    const yard = yardWith();
    // She stands at its far end, where it turns, and then beside its way as it passes.
    for (const her of [{ x: 4.5, z: 0 }, { x: 0, z: 0.5 }, { x: -4.7, z: 0.2 }]) {
      play(yard, restartRounds(yard, "start"), REACTION_S + 20, her, undefined, (r) => {
        expect(nearest(body(yard, r), elliParts({ ...her, y: 0 })[0]!)).toBeGreaterThan(0);
      });
    }
  });

  it("stops at a wall, a shut gate, a thing put down and a figure, and walks through an open gate", () => {
    const gate: ObjectDef = { id: "gate", name: "t", location: "yard", at: { x: 1, z: 0 }, yaw: 90, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0.5, 0], size: [2, 1, 0.1] }] };
    const sack: ObjectDef = { id: "sack", name: "t", asset: "library:item_cloth_sack", size: 0.5, carry: true, location: "yard", at: { x: 1, z: 0 } };
    const cases: Partial<LevelModule>[] = [
      { shapes: [{ id: "ground", at: [0, -0.25, 0], size: [20, 0.5, 20] }, { id: "post", at: [1, 0.5, 0], size: [0.2, 1, 0.2] }] },
      { objects: [gate] },
      { objects: [sack] },
      { actors: [{ id: "dog", name: "t", asset: "library:animal_dog", location: "yard", at: { x: 1, z: 0 }, height: 0.6 }] },
    ];
    for (const extra of cases) {
      const yard = yardWith(extra);
      const r = play(yard, restartRounds(yard, "start"), REACTION_S + 6, null);
      expect(at(yard, r).x).toBeLessThan(1);
      expect(at(yard, r).x).toBeGreaterThan(-1);
    }
    const open = yardWith({ objects: [gate] });
    const world = worldOf(open);
    const opened = { ...world, objects: { ...world.objects, gate: { ...world.objects.gate!, state: "open" } } };
    expect(at(open, play(open, restartRounds(open, "start"), REACTION_S + 6, null, opened)).x).toBeGreaterThan(1.5);
  });

  it("stops short of another mover, and both turn back, never one inside the other", () => {
    const other: MoverDef = { ...cart, id: "barrow", path: [{ x: 4, z: 0 }, { x: -4, z: 0 }] };
    const yard = yardWith({}, [cart, other]);
    play(yard, restartRounds(yard, "start"), REACTION_S + 12, null, undefined, (r) => {
      expect(Math.min(...body(yard, r).map((p) => nearest(body(yard, r, "barrow"), p)))).toBeGreaterThan(0);
    });
    const r = play(yard, restartRounds(yard, "start"), REACTION_S + 4 + MOVERS.patience + 1, null);
    expect(at(yard, r).x).toBeLessThan(-0.5);
    expect(at(yard, r, "barrow").x).toBeGreaterThan(0.5);
  });

  it("walks off her if a restart leaves it against her, rather than staying stuck", () => {
    const yard = yardWith({}, [{ ...cart, restart: { start: 4 } }]);
    // Against its back: it walks on away from her.
    const her = { x: -0.3, z: 0 };
    const r = play(yard, restartRounds(yard, "start"), REACTION_S + 1, her);
    expect(at(yard, r).x).toBeGreaterThan(0.5);
  });

  it("catches by its own rule where it stands, and being in its way is no catch", () => {
    const yard = yardWith({}, [{ ...cart, catches: { reach: 0.4, fail: "t" } }]);
    const state = (startLevel(yard) as { state: LevelState }).state;
    const her = { location: "yard", x: 0, z: 0 };
    const r = play(yard, restartRounds(yard, "start"), REACTION_S + 6, her);
    // Held up short of her, beyond its reach of 0.4 m: no catch, though the clock alone would have it on her.
    expect(caughtBy(yard, state, her, r)).toBeNull();
    expect(caughtBy(yard, state, her, freeRounds(yard, "start", REACTION_S + 4))?.by).toBe("cart");
  });
});
