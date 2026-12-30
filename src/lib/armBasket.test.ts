// The basket on Elli's left arm, on her own bones and beside her own gown, frame after frame as she
// stands, walks, runs, works and eats: it is on her arm, out of her gown and off the ground, and her
// other hand gets to what she picks and to the basket.
import { readFileSync } from "node:fs";
import { Group, Mesh, SkinnedMesh, Vector3, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hangOnArm, type Basket } from "../world/hangOnArm";
import { legsOf, skirt, type Skirt } from "./drape";
import { CHILD } from "./figure";
import { gaitClips, poser, rigOf, type Rig } from "./gait";
import { cutGown } from "./gown";
import type { SeatDef } from "./level/contract";
import { MOVE, reachFor } from "./level/gesture";
import { HANGS, hoopOf, type Hanging, type Hoop } from "./level/onArm";
import { handing } from "./level/setDown";
import { beforeSeat, EATS, seatedAt } from "./level/sitting";
import { PLUCKS, WORK, WORK_ARM, atHandle, workAt, type WorkPose } from "./level/work";
import { restOf } from "./limbs";
import { CLIPS } from "./locomotion";
import { placeMade } from "./made/place";
import { applyReshape, reshape, shapeOf } from "./reshape";
import { childBody } from "./sculpt";
import { sized } from "./traversal/body";
import { BASKET_FROM } from "./traversal/step";
import { wellies } from "./wellies";
import { armWithBasket, bodyAtWork, handsAtWork } from "./workPose";

vi.setConfig({ testTimeout: 120_000 });
vi.stubGlobal("window", {});
afterAll(() => void vi.unstubAllGlobals());

const asset = (name: string) => new URL(`../../assets/elli/${name}`, import.meta.url);
function load(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(asset(name));
  return new Promise((resolve, reject) => new GLTFLoader().parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "", resolve, reject));
}

const DT = 1 / 60;
const { object } = placeMade("berry-basket", { id: "basket", name: "basket", location: "wood", at: { x: 0, z: 0 } });
const HOOP: Hoop = hoopOf(object, "half-full");
const parent = new Group();
const drawn = new Group();
parent.add(drawn);
let rig: Rig;
let gown: Mesh;
let cloth: Skirt;
const clip: Record<string, { pose: (seconds: number) => void; long: number }> = {};

beforeAll(async () => {
  const body = (await load("elli-body.glb")).scene;
  const clips = (await load("elli-clips.glb")).animations;
  const plan = reshape(clone(body) as Group, CHILD.height, shapeOf("child", "fuller"));
  rig = rigOf(body, plan);
  const mesh = rig.model.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
  rig.model.updateMatrixWorld(true);
  mesh.geometry = childBody(mesh);
  const spare = clone(body) as Group;
  applyReshape(spare, plan);
  (spare.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh).geometry = mesh.geometry;
  const boots = wellies(mesh)!;
  cloth = skirt(mesh, { pattern: cutGown(spare)!, rest: restOf(spare), limbs: [...legsOf(mesh, false), ...boots.limbs] })!;
  gown = new Mesh(cloth.geometry);
  gown.position.copy(mesh.position);
  gown.quaternion.copy(mesh.quaternion);
  gown.scale.copy(mesh.scale);
  mesh.parent!.add(gown);
  rig.model.scale.setScalar(plan.scale);
  parent.add(rig.model);
  for (const c of gaitClips(clips, plan, body, false)) if (([CLIPS.idle, CLIPS.walk, CLIPS.run] as string[]).includes(c.name)) clip[c.name] = { pose: poser(c, rig), long: c.duration };
});

const at = (bone: string) => rig.bones.get(bone)!.getWorldPosition(new Vector3());
const point = new Vector3();

let hangs: Hanging | null = null;
/** One frame of her, her place `ahead` of where she began, as the game has it: the clip, her work, her arm with the basket, her hands, her gown, and then the basket. */
function frame(name: string, t: number, ahead = 0, work: WorkPose | null = null, seat: SeatDef | null = null, stands = { x: 0, z: 0 }, lift = 0, handed: Basket["handed"] = null): void {
  const footing = { feet: { x: stands.x, y: 0, z: stands.z + ahead }, ahead: new Vector3(0, 0, 1), across: new Vector3(1, 0, 0) };
  parent.position.set(stands.x, 0, stands.z + ahead);
  rig.model.position.set(0, 0, 0);
  clip[name]!.pose(t % clip[name]!.long);
  parent.updateMatrixWorld(true);
  if (work) bodyAtWork(rig.model, rig.bones, work, footing);
  armWithBasket(rig.bones, 1, 0, footing, lift);
  if (work) handsAtWork(rig.bones, work, footing);
  parent.updateMatrixWorld(true);
  cloth.hang(seat);
  hangs = hangOnArm(hangs, { hoop: HOOP, drawn, floor: 0, handed }, rig.bones, gown, footing, DT);
  parent.updateMatrixWorld(true);
}
/** A point in the world in the basket's own space. */
const inBasket = (p: Vector3) => drawn.worldToLocal(p.clone());
/** How far into the basket's bowl any point of the gown is, in metres, 0 with none in it. */
function inGown(): number {
  const g = gown.geometry.getAttribute("position");
  let most = 0;
  for (let i = 0; i < g.count; i++) {
    const p = inBasket(gown.localToWorld(point.fromBufferAttribute(g, i)));
    if (p.y < 0 || p.y > HOOP.deep) continue;
    const narrow = 0.8 + 0.2 * (p.y / HOOP.deep);
    const r = (Math.abs(p.x / (HOOP.long * narrow)) ** 3 + Math.abs(p.z / (HOOP.wide * narrow)) ** 3) ** (1 / 3);
    if (r < 1) most = Math.max(most, (1 - r) * HOOP.wide);
  }
  return most;
}
/** How low the lowest of its corners is, and how far it leans, in radians. */
const low = () => Math.min(...[-1, 1].flatMap((x) => [-1, 1].map((z) => drawn.localToWorld(point.set(x * HOOP.long * 0.8, 0, z * HOOP.wide * 0.8)).y)));
const leans = () => new Vector3(0, 1, 0).angleTo(drawn.localToWorld(new Vector3(0, 1, 0)).sub(drawn.localToWorld(new Vector3())));
/** How far the inside of the top of its hoop is from the middle line of her forearm. */
function onArm(): number {
  const [a, b] = [at("lowerarm_l"), at("hand_l")];
  const p = drawn.localToWorld(new Vector3(0, HOOP.height - 0.015, 0));
  const line = b.sub(a);
  return p.sub(a).sub(line.multiplyScalar(Math.min(1, Math.max(0, p.dot(line) / line.lengthSq())))).length();
}
const wristBend = (s: "l" | "r") => at(`hand_${s}`).sub(at(`lowerarm_${s}`)).angleTo(at(`middle_01_${s}`).sub(at(`hand_${s}`)));

interface Worst {
  gown: number;
  low: number;
  leans: number;
  arm: number;
  bent: number;
  jump: number;
}
/** The worst of so many frames, each drawn by `draw`, once it has settled over the first `settles` seconds. */
function worst(seconds: number, draw: (t: number) => void, settles = 0): Worst {
  const w: Worst = { gown: 0, low: 1, leans: 0, arm: 0, bent: 0, jump: 0 };
  hangs = null;
  let was: Vector3 | null = null;
  for (let t = 0; t < seconds; t += DT) {
    draw(t);
    const now = drawn.getWorldPosition(new Vector3()).sub(parent.position);
    if (was) w.jump = Math.max(w.jump, now.distanceTo(was));
    was = now;
    if (t < settles) continue;
    w.gown = Math.max(w.gown, inGown());
    w.low = Math.min(w.low, low());
    w.leans = Math.max(w.leans, leans());
    w.arm = Math.max(w.arm, onArm());
    w.bent = Math.max(w.bent, wristBend("l"), wristBend("r"));
  }
  return w;
}
function fine(w: Worst, more: Partial<Worst> = {}): void {
  expect(w.gown).toBeLessThan(more.gown ?? 0.015);
  expect(w.low).toBeGreaterThan(more.low ?? 0);
  expect(w.leans).toBeLessThan(more.leans ?? 0.6);
  expect(w.arm).toBeLessThan(0.075);
  expect(w.bent).toBeLessThan(1.3);
  expect(w.jump).toBeLessThan(0.06);
}

describe("the basket on her arm", () => {
  it.each([["stands", CLIPS.idle, 0], ["walks", CLIPS.walk, 1.1], ["runs", CLIPS.run, 2.6]] as const)("is clear of her gown and of the ground as she %s", (_, name, speed) => {
    fine(worst(4, (t) => frame(name, t, t * speed)), { leans: speed ? 0.5 : 0.1, low: 0.3 });
  });

  it("hangs clear of the water she wades with it, and she lifts it well out of it as she comes to deeper", () => {
    const wades = worst(2, (t) => frame(CLIPS.idle, t), 0.5);
    expect(wades.low).toBeGreaterThan(sized(BASKET_FROM));
    const lifts = worst(2, (t) => frame(CLIPS.idle, t, 0, null, null, undefined, Math.min(1, t / 0.3)), 1);
    fine(lifts, { low: wades.low + 0.12 });
    // Before her shoulder, and clear of her head: half its own length, and half her head's breadth.
    expect(at("Head").distanceTo(drawn.localToWorld(new Vector3(0, HOOP.deep, 0)))).toBeGreaterThan(HOOP.long + 0.08);
  });

  it.each([["pick", 0.3], ["eat", 0.28], ["scoop", 0.4], ["heave", 0.4]] as const)("stays there as she plays %s", (how, height) => {
    const ahead = sized(WORK_ARM[how]!);
    fine(worst(WORK[how].s, (t) => frame(CLIPS.idle, t, 0, workAt({ how, ahead, height, tool: null, basket: HOOP }, t))), { leans: how === "heave" ? 0.7 : 0.3 });
  });
});

describe("picking", () => {
  const task = { how: "pick", ahead: sized(WORK_ARM.pick!), height: 0.33, tool: null, basket: HOOP } as const;
  const tips = () => ["index", "middle"].map((f) => at(`${f}_04_leaf_r`)).reduce((a, b) => a.add(b)).multiplyScalar(0.5);

  it("takes her fingers in among the berries, several times and each at its own place", () => {
    hangs = null;
    const spots = PLUCKS.map(({ at: t }) => (frame(CLIPS.idle, t, 0, workAt(task, t)), tips()));
    expect(spots.length).toBeGreaterThanOrEqual(3);
    for (const p of spots) {
      expect(p.y).toBeLessThan(task.height + 0.01);
      expect(p.y).toBeGreaterThan(0.1);
      expect(Math.hypot(p.x, p.z - task.ahead)).toBeLessThan(0.28);
    }
    for (let i = 1; i < spots.length; i++) expect(spots[i]!.distanceTo(spots[i - 1]!)).toBeGreaterThan(0.03);
  });

  it.each([["pick", 0.33], ["scoop", 0.4]] as const)("has her hand over the basket and in under its hoop as %s takes effect", (how, height) => {
    hangs = null;
    for (let t = 0; t < WORK[how].contact; t += DT) frame(CLIPS.idle, t, 0, workAt({ ...task, how, ahead: sized(WORK_ARM[how]!), height }, t));
    const palm = inBasket(at("middle_01_r"));
    expect(Math.abs(palm.x)).toBeLessThan(HOOP.long);
    expect(Math.abs(palm.z)).toBeLessThan(HOOP.wide);
    expect(palm.y).toBeGreaterThan(0.1);
    expect(palm.y).toBeLessThan(HOOP.height);
  });
});

describe("eating at a table with it", () => {
  const SEAT: SeatDef = { x: 0, y: 0.42, z: 0, yaw: 0 };
  const stands = beforeSeat(SEAT);
  const TABLE = { x: 0, y: 0.75, z: 0.16 };
  const sat = (t: number) => frame(CLIPS.idle, t, 0, seatedAt(SEAT, 0, 1, { t, weight: Math.min(1, t / 0.5) }, TABLE, true), SEAT, stands);

  it("keeps it beside her, clear of the table and of what she sits on, and eats with her right hand alone", () => {
    const lap = (() => (sat(0), at("hand_l").sub(at("upperarm_l"))))();
    let [under, moved, mouth] = [-1, 0, 1];
    fine(worst(2 * EATS.alone, (t) => {
      sat(t);
      for (const x of [-1, 0, 1]) for (const y of [0, HOOP.deep, HOOP.height]) for (const z of [-1, 0, 1]) {
        const p = drawn.localToWorld(new Vector3(x * HOOP.long * (y === HOOP.height ? 0.1 : 1), y, z * HOOP.wide * (y === HOOP.height ? 0.1 : 1)));
        // What of it is in over the table's edge is under the table's top by so much.
        if (p.z > TABLE.z) under = Math.max(under, p.y - (TABLE.y - 0.04));
      }
      moved = Math.max(moved, at("hand_l").sub(at("upperarm_l")).distanceTo(lap));
      mouth = Math.min(mouth, at("middle_01_r").distanceTo(at("Head")));
    }), { low: SEAT.y - 0.1 });
    expect(under).toBeLessThan(0);
    expect(moved).toBeLessThan(0.02);
    expect(mouth).toBeLessThan(0.15);
  });
});

describe("setting it down, and taking it up", () => {
  // On a table whose edge is before her, which it may brush by a finger's breadth or two, and on the floor.
  const EDGE = 0.28 + 0.03;
  const places = [["a table", { x: 0.02, y: 0.75, z: 0.44 }], ["the floor", { x: -0.05, y: 0, z: 0.42 }]] as const;
  const cases = places.flatMap(([on, rest]) => (["put", "take"] as const).map((way) => [way, on, rest] as const));

  it.each(cases)("goes in her hand all the way as she has it to %s from or to %s, without a jump", (way, on, rest) => {
    const yaw = 1.4;
    const { s, contact } = way === "put" ? MOVE.sets : MOVE.takes;
    const handle = { ...rest, y: rest.y + HOOP.height - HANGS.hoop / 2 };
    const gesture = reachFor(handle, null, { way, thing: rest, yaw, basket: true });
    let [jump, under, bent, off] = [0, -1, 0, 0];
    let was: { at: Vector3; hand: Vector3 } | null = null;
    hangs = null;
    // It is hers until her hand has set it down, or from when that has taken it up.
    const [from, to] = way === "put" ? [-0.5, contact] : [contact, s + 0.5];
    for (let t = way === "put" ? from : 0; t <= s + (way === "put" ? 0 : 0.5); t += DT) {
      const hand = t < 0 || t >= s ? null : handing({ ...gesture, t } as typeof gesture);
      const hers = t >= from && t < to;
      frame(CLIPS.idle, t + 1, 0, hand && atHandle(handle, hand), null, undefined, 0, hand && hers ? { ...hand, at: rest, yaw } : null);
      const now = { at: drawn.getWorldPosition(new Vector3()), hand: at("middle_01_l") };
      if (was) jump = Math.max(jump, now.hand.distanceTo(was.hand), hers ? now.at.distanceTo(was.at) : 0);
      was = hers || way === "put" ? now : null;
      bent = Math.max(bent, wristBend("l"));
      if (!hers) continue;
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        const p = drawn.localToWorld(new Vector3(x * HOOP.long * 0.8, 0, z * HOOP.wide * 0.8));
        under = Math.max(under, (on === "a table" && p.z < EDGE ? 0 : rest.y) - p.y);
      }
      if (hand && hand.slid === 1) off = Math.max(off, at("middle_01_l").distanceTo(drawn.localToWorld(new Vector3(0, HOOP.height - HANGS.hoop / 2, 0))));
      if (t >= to - DT && way === "put") expect(now.at.distanceTo(new Vector3(rest.x, rest.y, rest.z))).toBeLessThan(0.02);
    }
    expect(jump).toBeLessThan(0.07);
    expect(under).toBeLessThan(0.02);
    expect(off).toBeLessThan(0.07);
    expect(bent).toBeLessThan(1.3);
  });
});
