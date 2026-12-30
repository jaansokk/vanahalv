// The table as they eat at it: the hands of both, on their own bones as each dish is eaten, come down on
// that dish, nothing on it overlaps, and nothing on it moves while the picture shows it.
import { readFileSync } from "node:fs";
import { Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import { rigFor, sourceOf, type Source } from "../../../figures/frame";
import { Performer } from "../../../figures/performer";
import { makePerson } from "../../../figures/person";
import { pose } from "../../../figures/tables";
import { PEOPLE } from "../../../made/catalogue";
import { sized } from "../../../traversal/body";
import type { LevelState, MomentDef, Place, SeatDef, WorldState } from "../../contract";
import { shownIn } from "../../moments";
import { comes, does, resumed } from "../../playTesting";
import { boxesIn } from "../../reach";
import { EATS, UPRIGHT, beforeSeat, seatAhead, seatedAt, stepSeated, tableBefore } from "../../sitting";
import { PALM } from "../../work";
import level from "../mjp01100.level";
import { STANDS, through } from "./through";

const read = (name: string) => {
  const bytes = readFileSync(new URL(`../../../../../assets/elli/${name}`, import.meta.url));
  return new Promise<{ scene: Object3D; animations: AnimationClip[] }>((ok, no) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "", ok, no));
};
let source: Source;
let clips: AnimationClip[];
beforeAll(async () => {
  source = sourceOf((await read("elli-body.glb")).scene);
  clips = (await read("elli-clips.glb")).animations;
});

const steps = through(level);
const at = (name: string): LevelState => steps.find((s) => s.name === name)!.state;
const here = ([x, z]: readonly [number, number]) => ({ location: "room", x, y: 0, z });
const moment = (id: string): MomentDef => level.moments!.find((m) => m.id === id)!;
/** The bird is eaten between two of the steps on the way through. */
const birdEaten = does(level, at("the-twig-is-shown"), "eat-the-bird", here(STANDS.beyondTheTable));

/** What stands on the table in `world`: how far round its middle each reaches, as the largest of its boxes in it has it. */
function laid({ objects }: WorldState) {
  return ["bowl", "bird", "pie", "hat", "basket"].flatMap((id) => {
    const { state, place } = objects[id]!;
    const def = level.objects!.find((o) => o.id === id)!;
    if (typeof place !== "object" || (place.y ?? 0) < 0.7 || def.hiddenIn?.includes(state)) return [];
    return [{ id, x: place.x, z: place.z, r: Math.max(...boxesIn(def, state).map((b) => Math.max(b.size[0], b.size[2]) / 2)) }];
  });
}
const top = (() => {
  const { place } = at("in-the-house").world.objects.table! as { place: { x: number; z: number } };
  const [size] = level.objects!.find((o) => o.id === "table")!.boxes!.map((b) => b.size).sort((a, b) => b[0] * b[2] - a[0] * a[2]);
  return { x: [place.x - size![0] / 2, place.x + size![0] / 2], z: [place.z - size![2] / 2, place.z + size![2] / 2] };
})();

const MEALS = [
  ["bowl", "they-empty-the-bowl", at("in-the-house")],
  ["bird", "they-eat-the-bird", at("the-twig-is-shown")],
  ["pie", "she-comes-anyway", at("the-bone-is-shown")],
] as const;

describe.each(MEALS)("as they eat of the %s", (dish, id, { world }) => {
  const eaten = laid(world).find((d) => d.id === dish)!;
  const off = (p: { x: number; z: number }) => Math.hypot(p.x - eaten.x, p.z - eaten.z) - eaten.r;

  it("the boy's hands come down on it each time he reaches out", () => {
    const boy = PEOPLE.find((p) => p.id === "boy")!;
    const person = makePerson(boy.design, clips, source);
    const rig = rigFor(person.design.build, source);
    const performer = new Performer(person.tables, person.design.moves);
    const { place, stays } = world.companions!.boy!;
    const { sit } = stays as { sit: SeatDef };
    const w = { ...(place as Place), y: 0, yaw: sit.yaw, sit };
    const seated = stepSeated(UPRIGHT, w, level.companions!.find((c) => c.id === "boy")!.height!, sit.y, 10);
    const ahead = seatAhead(sit);
    const reached: number[] = [];
    for (let i = 0; i <= 120; i++) {
      performer.step(0, { does: "eat-sitting", speed: 0, at: i / 120 });
      pose(rig, performer.pose);
      for (const s of ["l", "r"]) {
        const p = new Vector3().setFromMatrixPosition(rig.bones.get(`fingers_${s}`)!.matrixWorld);
        // Far out and low, he takes of it. Nearer, his hand is at his mouth or beside the dish.
        if (p.z > 0.38 && p.y < 0.86) reached.push(off({ x: w.x + seated.off.x + ahead.x * p.z + ahead.z * p.x, z: w.z + seated.off.z + ahead.z * p.z - ahead.x * p.x }));
      }
    }
    expect(reached.length).toBeGreaterThan(6);
    expect(Math.max(...reached)).toBeLessThan(0);
  });

  it("Elli's palms come down over it, or a finger's length before it at most", () => {
    const seat = moment(id).beats.find((b) => b.elli?.eats)!.elli!.sit!;
    const table = tableBefore(level, world, seat)!;
    const stands = beforeSeat(seat);
    const down: number[] = [];
    for (let t = 0; t < EATS.round; t += 0.05) {
      const p = seatedAt(seat, 0, 1, { t, weight: 1 }, table, false);
      for (const s of ["l", "r"] as const) {
        const { wrist, along, mouth } = p.hands[s];
        const k = sized(PALM.out) / Math.hypot(along.x, along.y, along.z);
        const palm = { x: stands.x + wrist.x + along.x * k, y: wrist.y + along.y * k, z: stands.z + wrist.z + along.z * k };
        if (mouth!.by < 0.02 && palm.y > table.y && palm.y < table.y + 0.07 && palm.z > table.z + 0.02) down.push(off(palm));
      }
    }
    expect(down.length).toBeGreaterThan(4);
    expect(Math.max(...down)).toBeLessThan(0.03);
  });
});

describe("the table", () => {
  const all = [...["in-the-house", "the-bowl-is-empty", "the-twig-is-shown", "the-bone-is-shown", "the-witch-is-in"].map((n) => [n, at(n)] as const), ["the bird is eaten", birdEaten] as const];

  it.each(all)("has nothing on it overlap, nor stick out over its edge: %s", (_, state) => {
    for (const { world } of [state, resumed(level, state)]) {
      const things = laid(world);
      expect(things.length).toBeGreaterThanOrEqual(4);
      things.forEach((a, i) => {
        for (const b of things.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r, `${a.id} and ${b.id}`).toBeGreaterThan(0);
        // The brim of his hat may.
        if (a.id === "hat") return;
        expect(Math.min(a.x - a.r - top.x[0]!, top.x[1]! - a.x - a.r, a.z - a.r - top.z[0]!, top.z[1]! - a.z - a.r), a.id).toBeGreaterThan(-0.01);
      });
    }
  });

  it("is laid anew only while the picture is outside, and then as it is left", () => {
    for (const [id, before, after] of [["twig-held-out", at("the-bowl-is-empty"), at("the-twig-is-shown")], ["bone-held-out", birdEaten, at("the-bone-is-shown")]] as const) {
      const { beats } = moment(id);
      const placed = beats.map((_, beat) => laid(shownIn(level, before.world, { moment: id, beat, at: 0, ran: 0 })).map(({ id: what, x, z }) => ({ what, x, z })));
      placed.forEach((now, i) => {
        if (i === 0 || JSON.stringify(now) === JSON.stringify(placed[i - 1])) return;
        expect(beats[i]!.away).toBeUndefined();
        expect(beats.slice(0, i).filter((b) => b.away !== undefined).at(-1)?.away, `${id}, beat ${i}`).toBeTruthy();
      });
      expect(placed.at(-1)).toEqual(laid(after.world).map(({ id: what, x, z }) => ({ what, x, z })));
      expect(placed.at(-1)).not.toEqual(placed[0]);
    }
  });

  it("is the same again after the boy's finger, and as the bird and then the pie are eaten", () => {
    for (const before of [at("the-bowl-is-empty"), birdEaten]) expect(laid(comes(level, does(level, before, "give-the-finger", here(STANDS.atTheDoor)), here(STANDS.atTheDoor)).state.world)).toEqual(laid(before.world));
    expect(laid(birdEaten.world).map(({ id, x, z }) => ({ id, x, z }))).toEqual(laid(at("the-twig-is-shown").world).map(({ id, x, z }) => ({ id, x, z })));
    expect(laid(at("the-witch-is-in").world)).toEqual(laid(at("the-bone-is-shown").world));
  });
});
