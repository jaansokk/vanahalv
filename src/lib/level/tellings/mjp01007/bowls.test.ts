// The five bowls by the level's rules: in whatever order they come to the coals, five places get laid,
// and a bowl left lying anywhere can be fetched again.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import { findThing } from "../../../made/catalogue";
import { body } from "../../../traversal/body";
import { roomFor } from "../../../traversal/terrain";
import level from "../mjp01007.level";
import { comes, does, goes, offered, resumed } from "../../playTesting";
import { walkToward, worldTerrain } from "../../reach";
import { COALS as COALS_AT, SETS } from "./room";
import { STANDS, through } from "./through";
import { by } from "./way";

const at = (name: string): LevelState => through(level).find((s) => s.name === name)!.state;
const inRoom = ([x, z]: readonly [number, number]): Place => ({ location: "poor-room", x, z, y: 0.45 });
const [TABLE, PILE, ONE, COALS] = [STANDS.byTheBowl, STANDS.byThePile, STANDS.byTheOne, STANDS.byTheCoals].map(inRoom) as [Place, Place, Place, Place];
const NEW = at("the-new-house");

/** Takes a load by `take`, sets it among the coals, and lets come what comes. */
const TAKES = { "take:bowl": [TABLE, SETS.bowl], "take-the-top-one": [ONE, SETS["top-bowl"]], "take-them-all": [PILE, SETS.nest] } as const;
const brings = (s: LevelState, take: keyof typeof TAKES): LevelState => comes(level, does(level, does(level, s, take, TAKES[take][0]), TAKES[take][1], COALS), COALS).state;
const full = (s: LevelState) => ["at-host", "at-second", "at-third", "at-fourth", "at-guest"].filter((id) => ["full", "warm"].includes(s.world.objects[id]!.state)).length;

describe("the bowls", () => {
  it.each<[(keyof typeof TAKES)[]]>([
    [["take:bowl", "take-the-top-one", "take-them-all"]],
    [["take:bowl", "take-them-all", "take-the-top-one"]],
    [["take-them-all", "take:bowl", "take-the-top-one"]],
    [["take-the-top-one", "take:bowl", "take-them-all"]],
    [["take-the-top-one", "take-them-all", "take:bowl"]],
  ])("lay five places, whichever comes first: %s", (order) => {
    const states = order.reduce<LevelState[]>((all, take) => [...all, brings(all.at(-1)!, take)], [NEW]);
    expect(states.map((s) => s.world.solved.includes("enough"))).toEqual(states.map((_, i) => i === order.length));
    expect(full(states.at(-1)!)).toBe(5);
    expect(states.at(-1)!.world.objects.coals!.state).toBe("cold");
  });

  it("are taken one alone or three at once by where she stands, and nothing else", () => {
    expect([ONE, PILE].map((p) => offered(level, NEW, p))).toEqual(["take-the-top-one", "take-them-all"]);
    expect(full(brings(NEW, "take-the-top-one"))).toBe(1);
    expect(full(brings(NEW, "take-them-all"))).toBe(3);
  });

  it("can be set down among the coals from anywhere round them, and put down only further off", () => {
    const holds = does(level, NEW, "take:bowl", TABLE);
    const round = (far: number) => Array.from({ length: 36 }, (_, i) => (i * Math.PI) / 18).map((a) => ({ x: COALS_AT.x + far * Math.sin(a), z: COALS_AT.z + far * Math.cos(a) })).filter((p) => p.x > -4.7 && p.z > -1.95 && p.z < 1.3).map((p) => inRoom([by(p.x, 0).x, by(0, p.z).z]));
    for (const far of [0.4, 1, 1.7, 2.28]) for (const p of round(far)) expect(offered(level, holds, p), `${far} m: ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(SETS.bowl);
    expect(offered(level, holds, inRoom(STANDS.byThePile))).toBe("put:bowl");
    // And he needn't be back by them.
    const away = brings(NEW, "take:bowl");
    expect(offered(level, does(level, away, "take-them-all", PILE), COALS)).toBe(SETS.nest);
  });

  it("go in sparks before a full one comes at its place, one place after the other, and nobody carries them", () => {
    for (const id of ["his-own", "fills-0-1", "fills-3-1", "fills-0-3", "fills-1-3"]) {
      const { beats } = level.moments!.find((m) => m.id === id)!;
      const [set, places] = [beats.map((b) => b.objects ?? {}), ["at-host", "at-second", "at-third", "at-fourth", "at-guest"]];
      const gone = set.findIndex((o) => ["bowl", "top-bowl", "nest"].some((l) => o[l]?.state === "none"));
      const comes = set.flatMap((o, i) => places.filter((p) => o[p]?.state === "coming").map((p) => ({ p, i })));
      expect(gone, id).toBeGreaterThan(0);
      expect(comes.map(({ i }) => i), id).toEqual([...new Set(comes.map(({ i }) => i))]);
      expect(comes[0]!.i, id).toBeGreaterThan(gone);
      expect(comes.length, id).toBe(id.endsWith("-3") ? 3 : 1);
      for (const { p, i } of comes) expect(set[i + 1]![p]?.state, id).toBe("landed");
      expect(beats.every((b) => !b.walk && !b.does), id).toBe(true);
      expect(beats.reduce((t, b) => t + b.seconds, 0), id).toBeLessThan(7);
    }
  });

  it("can be set among the coals from wherever that is offered, also with her back to a wall", () => {
    const holds = does(level, at("the-first-bowl"), "take-them-all", PILE);
    const terrain = worldTerrain(level, holds.world);
    const r = body.radius;
    const stands = (p: Place) => roomFor(terrain, { x: p.x - r, y: 0.5, z: p.z - r }, { x: p.x + r, y: 0.45 + body.height, z: p.z + r });
    const coals = by(COALS_AT.x, COALS_AT.z);
    let from = 0;
    const comes = (x: number, z: number) => {
      const p: Place = { location: "poor-room", ...by(x, z), y: 0.45 };
      if (!stands(p) || Math.hypot(p.x - coals.x, p.z - coals.z) < 1.1 || offered(level, holds, p) !== SETS.nest) return;
      from += 1;
      expect(walkToward(level, terrain, { x: p.x, y: 0.45, z: p.z }, coals, () => true), `${x.toFixed(2)}, ${z.toFixed(3)}`).not.toBeNull();
    };
    // As near the end wall as she can lean, and from beside the hearth to the front wall.
    for (let x = -4.68 + r + 0.005; x <= 0; x += 0.1) for (let z = -2.4; z <= 1.2; z += 0.05) comes(x, z);
    expect(from).toBeGreaterThan(600);
    // And as she slides along what stands there, such as the table's edge.
    const leans = (x: number, z: number) => [-0.01, 0.01].some((off) => !stands({ location: "poor-room", ...by(x, z + off) }));
    from = 0;
    for (let x = -2.5; x <= 0; x += 0.02) for (let z = -2.4; z <= 1.2; z += 0.005) if (leans(x, z)) comes(x, z);
    expect(from).toBeGreaterThan(100);
  });

  it("spark only as they go and come, and not again once they stand there, as after a reload", () => {
    for (const id of ["clean-bowl", "chipped-bowl"]) {
      const swarm = findThing(id)!.swarm!;
      const sparks = (state: string, seconds: number) => Array.from({ length: swarm.count }, (_, i) => i).filter((i) => i % swarm.kinds().length === 0 && (swarm.at(i, state, seconds).size as number) > 0.1).length;
      expect([sparks("going", 0.8), sparks("coming", 0.2), sparks("landed", 0.1)].every((n) => n > 20), id).toBe(true);
      for (const t of [0, 0.1, 0.5, 2]) expect(sparks("warm", t), id).toBe(0);
    }
    // What stands before the guest when all is over is as the last scene leaves it.
    const bread = level.arrivals!.find((a) => a.id === "the-bread-goes-round")!;
    expect(bread.act({} as never)).toMatchObject({ objects: { "at-guest": { state: "full" } } });
  });

  it("stand where she set them until the sparks take them", () => {
    const set = does(level, does(level, NEW, "take:bowl", TABLE), SETS.bowl, COALS);
    expect(set.world.carrying).toBeNull();
    expect(set.world.objects.bowl!.place).toMatchObject({ location: "poor-room", x: by(COALS_AT.x, 0).x, z: by(0, COALS_AT.z).z });
  });

  it("belong in the house: outside she keeps hers in her hands, and in the house she can put it down again", () => {
    const [porch, yard, lane] = ([[-2.125, -3, 0.45], [-3, 1, 0], [-9, 1, 0]] as const).map(([x, z, y]): Place => ({ location: "poor-yard", x, z, y }));
    for (const [take, from] of [["take:bowl", TABLE], ["take-them-all", PILE]] as const) {
      const out = goes(level, does(level, NEW, take, from), inRoom(STANDS.byTheDoor), porch!, yard!);
      for (const p of [yard!, lane!]) expect(offered(level, comes(level, out, p).state, p), JSON.stringify(p)).toBeNull();
      const back = goes(level, out, porch!, inRoom(STANDS.byTheDoor));
      expect(offered(level, back, inRoom([by(2.8, 0).x, by(0, 0.9).z]))).toMatch(/^put:/);
      // As often as she goes out and in.
      const [again, home] = [goes(level, back, porch!, yard!), goes(level, back, porch!, yard!, porch!, inRoom(STANDS.byTheDoor))];
      expect([offered(level, again, yard!), offered(level, home, inRoom([by(2.8, 0).x, by(0, 0.9).z]))]).toEqual([null, expect.stringMatching(/^put:/)]);
    }
  });

  it("can still be fetched from out there by whoever left one there earlier", () => {
    const { bowl } = NEW.world.objects;
    const left: LevelState = { ...NEW, world: { ...NEW.world, objects: { ...NEW.world.objects, bowl: { ...bowl!, place: { location: "poor-yard", x: -3, z: 1 } } } } };
    const beside: Place = { location: "poor-yard", x: -3.5, z: 1 };
    expect(offered(level, left, beside)).toBe("take:bowl");
    const again = comes(level, does(level, does(level, left, "take:bowl", beside), SETS.bowl, COALS), COALS).state;
    expect(again.world.solved).toContain("first-bowl");
  });

  it("are back where they stood once she is in the house without them", () => {
    const beside: Place = { location: "poor-yard", x: -14, z: 1 };
    const { bowl, nest } = NEW.world.objects;
    const out = (id: "bowl" | "nest", o: typeof bowl): LevelState => ({ ...NEW, world: { ...NEW.world, facts: { ...NEW.world.facts, where: "yard" }, objects: { ...NEW.world.objects, [id]: { ...o!, place: { location: "poor-yard", x: -14.4, z: 1 } } } } });
    for (const [id, o, stand] of [["bowl", bowl, TABLE], ["nest", nest, PILE]] as const) {
      // As the last safe place has it, which is in the house.
      const home = comes(level, resumed(level, out(id, o)), inRoom(STANDS.byTheDoor)).state;
      expect(home.world.objects[id]!.place, id).toEqual(o!.place);
      expect(offered(level, home, stand), id).toBe(id === "bowl" ? "take:bowl" : "take-them-all");
      // In her hands it stays there.
      expect(goes(level, does(level, out(id, o), `take:${id}`, beside), inRoom(STANDS.byTheDoor)).world.carrying, id).toBe(id);
    }
  });

  it("are among the coals for good once she has set them there, also after a reload", () => {
    for (const [take, from, load] of [["take:bowl", TABLE, "bowl"], ["take-them-all", PILE, "nest"], ["take-the-top-one", ONE, "top-bowl"]] as const) {
      const back = resumed(level, does(level, does(level, NEW, take, from), SETS[load], COALS));
      expect(back.world.objects[load]!.place, load).toMatchObject({ location: "poor-room", x: by(COALS_AT.x, 0).x });
      const { location, at } = level.checkpoints.find((c) => c.id === back.checkpoint)!;
      expect(full(comes(level, back, { location, ...at }).state), load).toBeGreaterThan(0);
    }
  });

  it("stay as they are for as long as she holds one of them", () => {
    const holds = does(level, NEW, "take:bowl", TABLE);
    expect([TABLE, PILE, ONE].map((p) => offered(level, holds, p))).toEqual(["put:bowl", "put:bowl", "put:bowl"]);
    expect(offered(level, holds, COALS)).toBe(SETS.bowl);
  });
});
