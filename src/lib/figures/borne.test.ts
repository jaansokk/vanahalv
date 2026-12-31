// What a made person bears in both hands: the hands and the thing meet as they stand, walk, run and
// turn it over, it is level and before them, and nothing jumps as they take it up or let it go.
import { readFileSync } from "node:fs";
import { Euler, Matrix4, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import { PEOPLE } from "../made/catalogue";
import { Bearing, type Palms } from "./borne";
import { rigFor, sourceOf, type Source } from "./frame";
import { inHand } from "./held";
import { TAKES } from "./houseMoves";
import type { Move } from "./moves";
import { Performer } from "./performer";
import { makePerson } from "./person";
import { GATHERED, pose } from "./tables";

const read = (name: string) => {
  const bytes = readFileSync(new URL(`../../../assets/elli/${name}`, import.meta.url));
  return new Promise<{ scene: Object3D; animations: AnimationClip[] }>((ok, no) => new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, "", ok, no));
};
let source: Source;
let clips: AnimationClip[];
beforeAll(async () => {
  source = sourceOf((await read("elli-body.glb")).scene);
  clips = (await read("elli-clips.glb")).animations;
});

/** A shirt front held out, a bowl and a loaf. */
const THINGS: Record<string, Palms> = { shirt: { l: [0.21, 0.2, 0.05], r: [-0.21, 0.2, 0.05] }, bowl: { l: [0.14, 0.08, 0], r: [-0.14, 0.08, 0] }, loaf: { l: [0.08, 0.05, 0], r: [-0.08, 0.05, 0] } };

function bearer(id: string, more: Record<string, Move> = {}) {
  const { design } = PEOPLE.find((p) => p.id === id)!;
  const person = makePerson({ ...design, moves: { ...design.moves, ...more } }, clips, source);
  const rig = rigFor(person.design.build, source);
  const performer = new Performer(person.tables, person.design.moves);
  const bearing = new Bearing();
  const hand = (s: "l" | "r") => inHand(rig, s, new Vector3(), 0.024);
  /** One frame: what they are asked, with `palms` on what they bear, or null with nothing. */
  const step = (dt: number, does: string, speed: number, palms: Palms | null, size = 1) => {
    performer.step(dt, { does, speed, ...(palms && { bears: { by: "carry" } }) });
    pose(rig, performer.pose);
    bearing.lay(rig, palms, dt, performer.bears, performer.tips, size);
    return { l: hand("l"), r: hand("r"), thing: palms ? new Vector3().setFromMatrixPosition(bearing.at) : null };
  };
  /** How far each palm is from its place on the thing, in the person's own metres. */
  const off = (palms: Palms) => (["l", "r"] as const).map((s) => hand(s).distanceTo(new Vector3(...palms[s]).applyMatrix4(bearing.at)));
  return { performer, bearing, rig, step, off };
}
const DT = 1 / 60;

describe("what is borne in both hands", () => {
  it("meets both hands all the while, however wide it is, as they stand, walk and run", () => {
    for (const id of ["man-plain", "man-old", "woman-plain", "boy"]) for (const [name, palms] of Object.entries(THINGS)) {
      const one = bearer(id);
      for (const speed of [0, 0.9, 1.4, 3]) for (let i = 0; i < 90; i++) {
        const { thing } = one.step(DT, "stand", speed, palms);
        if (i < 30) continue;
        const at = `${id} ${name} ${speed} ${i}`;
        for (const far of one.off(palms)) expect(far, at).toBeLessThan(0.012);
        // Before them, level, and turned as their chest is.
        expect(thing!.z, at).toBeGreaterThan(0.1);
        const { x, z } = new Euler().setFromRotationMatrix(one.bearing.at, "YXZ");
        expect(Math.abs(x) + Math.abs(z), at).toBeLessThan(1e-6);
      }
    }
  });

  it("is as large as it was made, whoever has it", () => {
    const one = bearer("man-plain");
    for (let i = 0; i < 60; i++) one.step(DT, "stand", 0, THINGS.bowl!, 0.8);
    expect(new Vector3().setFromMatrixScale(one.bearing.at).x).toBeCloseTo(1 / 0.8);
    for (const far of one.off(THINGS.bowl!)) expect(far).toBeLessThan(0.012);
  });

  it("takes it up, sets off, stops and lets it go without a jump of the hands or of the thing", () => {
    const one = bearer("man-plain");
    const palms = THINGS.shirt!;
    let was: ReturnType<typeof one.step> | null = null;
    for (let i = 0; i < 360; i++) {
      const now = one.step(DT, "stand", i > 120 && i < 200 ? 1.3 : 0, i >= 40 && i < 280 ? palms : null);
      if (was) {
        for (const s of ["l", "r"] as const) expect(now[s].distanceTo(was[s]), `${s} ${i}`).toBeLessThan(0.07);
        if (was.thing && now.thing) expect(now.thing.distanceTo(was.thing), `thing ${i}`).toBeLessThan(0.07);
      }
      was = now;
    }
  });

  it("is right in their hands at once where they already stand with it", () => {
    const one = bearer("man-plain");
    one.performer.step(0, { does: "stand", speed: 0, bears: { by: "carry" } });
    pose(one.rig, one.performer.pose);
    one.bearing.lay(one.rig, THINGS.shirt!, 0, one.performer.bears, 0, 1, true);
    for (const far of one.off(THINGS.shirt!)) expect(far).toBeLessThan(0.012);
  });

  it("goes on while they go, and gives way to another movement where they stand, tipped as that says", () => {
    const pours: Move = { label: "Pour", loops: false, seconds: 1, keys: [0, 1].map((t) => ({ t, tips: 90 * t, both: { at: [-0.1, -0.5, 0.6], palm: [0, 1, 0.2], along: [-0.55, 0.1, 1], grip: 0.4 } })) };
    const one = bearer("man-plain", { pour: pours });
    const palms = THINGS.shirt!;
    for (let i = 0; i < 60; i++) one.step(DT, "stand", 0, palms);
    expect(one.performer.bears).toBe(true);
    let was = one.step(DT, "stand", 0, palms).thing!;
    for (let i = 0; i < 90; i++) {
      const { thing } = one.step(DT, "pour", 0, palms);
      expect(one.performer.bears).toBe(false);
      expect(thing!.distanceTo(was), `${i}`).toBeLessThan(0.05);
      was = thing!;
    }
    // Its far side is down: what was up on it now looks ahead.
    const up = new Vector3(0, 1, 0).applyQuaternion(new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(one.bearing.at)));
    expect(up.z).toBeGreaterThan(0.95);
    // On their way with that movement asked for, they have it before them again.
    for (let i = 0; i < 60; i++) one.step(DT, "pour", 1.2, palms);
    expect(one.performer.bears).toBe(true);
    for (const far of one.off(palms)) expect(far).toBeLessThan(0.012);
  });

  it("lies midway in their own shirt front and leans with it, though a movement parts their hands", () => {
    const one = bearer("man-rich");
    const palms: Palms = { l: [0.19, 0.02, 0], r: [-0.19, 0.02, 0] };
    let [was, most] = [null as Vector3 | null, 0];
    for (let i = 0; i < 60 + 3.6 * 60 + 60; i++) {
      one.performer.step(DT, { does: i < 60 ? "stand" : "elbow-latch", speed: 0, bears: { by: "bear-shirt" } });
      pose(one.rig, one.performer.pose);
      const cloth = Math.min(one.performer.pose[GATHERED]!, one.performer.pose[GATHERED + 1]!);
      one.bearing.lay(one.rig, palms, DT, one.performer.bears, 0, 1, false, cloth);
      if (i < 40) continue;
      const [l, r] = [inHand(one.rig, "l", new Vector3(), 0.024), inHand(one.rig, "r", new Vector3(), 0.024)];
      const between = new Vector3(0, 0.02, 0).applyMatrix4(one.bearing.at);
      expect(between.distanceTo(l.clone().add(r).multiplyScalar(0.5)), `${i}`).toBeLessThan(0.02);
      const across = new Vector3().setFromMatrixColumn(one.bearing.at, 0);
      if (l.distanceTo(r) > 0.2 && !one.performer.bears && i > 100) expect(across.y * (l.y - r.y), `${i}`).toBeGreaterThan(-0.002);
      most = Math.max(most, Math.abs(across.y));
      if (was) expect(between.distanceTo(was), `${i}`).toBeLessThan(0.05);
      was = between;
    }
    expect(most).toBeGreaterThan(0.4);
  });

  it("is taken up from where it stands and set down where it goes, his two hands at its sides", () => {
    const rim: Palms = { l: [0.148, 0.048, 0], r: [-0.148, 0.048, 0] };
    // Where the foot of a bowl is as his hands come to it, or leave it: how high, and how far ahead of his place.
    for (const [id, does, at, high, ahead] of [["man-poor", "lift-low", 0.5, 0.05, TAKES.floor], ["man-poor", "take-up", 0.5, TAKES.foot, TAKES.table], ["man-poor", "set-down", 0.5, TAKES.foot, TAKES.table], ["man-poor", "set-one", 0.5, TAKES.foot + 0.03, TAKES.table], ["man-rich", "bowl-up", 0.4, 0.6, 0.47], ["man-rich", "bowl-down", 0.5, 0.6, 0.47]] as const) {
      const one = bearer(id);
      one.performer.step(0, { does, speed: 0, at });
      pose(one.rig, one.performer.pose);
      one.bearing.lay(one.rig, rim, 0, false);
      const foot = new Vector3().setFromMatrixPosition(one.bearing.at);
      expect(Math.abs(foot.y - high), does).toBeLessThan(0.02);
      expect(Math.abs(foot.z - ahead), does).toBeLessThan(0.04);
      for (const far of one.off(rim)) expect(far, does).toBeLessThan(0.07);
    }
  });

  it("stays before one who sits down with it", () => {
    const one = bearer("man-plain");
    for (let i = 0; i < 240; i++) one.step(DT, "sit", 0, THINGS.loaf!);
    expect(one.performer.seated).toBe(1);
    expect(one.performer.bears).toBe(true);
    for (const far of one.off(THINGS.loaf!)) expect(far).toBeLessThan(0.012);
  });
});
