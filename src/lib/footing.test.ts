// Every animal of the library that stands on feet, turned right about on the spot by ./turning.ts and
// stepped round by ./footing.ts, measured on its own model: its feet stay where they stand, it always
// has half of them on the ground, no leg is pulled out, and it stands again once it has turned.
import { readFileSync } from "node:fs";
import { AnimationMixer, Box3, Group, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";
import { FIGURES } from "./casting";
import { figureClips, shortName } from "./clips";
import { footingOf } from "./footing";
import { bendOf, facing, go, round, shareOf, stand, TURNING, turnsOf, type Heading } from "./turning";

const DT = 1 / 60;
const DEG = Math.PI / 180;
const ANIMALS = FIGURES.filter((f) => f.id.startsWith("animal_"));
/** Those that never stand on feet: in the air, in the water, or a snake. */
const FOOTLESS = ["animal_bee", "animal_duck", "animal_ruffe", "animal_snake", "animal_stork"];

/** A model of the library without its pictures, which need a browser to read. */
async function load(path: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const data = readFileSync(new URL(`../../assets/library/${path}`, import.meta.url));
  const loader = new GLTFLoader().register((parser) => ({ name: "no-pictures", parser, loadTexture: () => Promise.resolve(null) }) as never);
  return (await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, "")) as unknown as { scene: Group; animations: AnimationClip[] };
}

/** `id` standing `height` metres tall in its idle, as the game shows it, with what to turn and move it by, and `plain`, one that only plays the same clips. */
async function animal(id: string, height: number) {
  const plain = await figure(id, height);
  return { ...(await figure(id, height)), plain };
}

async function figure(id: string, height: number) {
  const { scene, animations } = await load(FIGURES.find((f) => f.id === id)!.path);
  const ground = new Group();
  ground.add(scene);
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene, true);
  scene.scale.multiplyScalar(height / (box.max.y - box.min.y));
  const mixer = new AnimationMixer(scene);
  const clips = figureClips(animations.map((c) => c.name), height);
  const clip = (name: string | undefined | null) => animations.find((c) => c.name === name);
  const idle = clip(clips.idle);
  if (idle) mixer.clipAction(idle).play();
  mixer.update(0);
  ground.updateMatrixWorld(true);
  const footing = footingOf(scene)!;
  const turns = turnsOf(id, height)!;
  const show = (h: Heading, walks = false, speed = 0) => {
    ground.rotation.y = h.yaw * DEG;
    footing.carry(mixer, DT, { yaw: h.yaw, bend: bendOf(h, speed, turns), look: h.look, bank: 0, walks });
    ground.updateMatrixWorld(true);
  };
  /** How far each foot is from its knee. */
  const shins = () => footing.feet.map((f) => placeOf(ground, f.knee).distanceTo(placeOf(ground, f.name)));
  return { ground, mixer, footing, turns, show, shins, walk: clip(clips.walk?.name) };
}

const placeOf = (root: Object3D, name: string) => root.getObjectByName(name)!.getWorldPosition(new Vector3());
const across = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

describe("an animal turning on the spot", () => {
  it.each(ANIMALS.filter((a) => !FOOTLESS.includes(a.id)).map((a) => a.id))("steps round as %s", async (id) => {
    const a = await animal(id, 1);
    let h = facing(0);
    const was = a.footing.feet.map((f) => ({ at: f.at.clone(), stands: false }));
    const low = was.map(() => Infinity);
    let [steps, slid, astray, pulled, down] = [0, 0, 0, 0, 1];
    const frame = (goal: number) => {
      h = stand(h, goal, DT, a.turns);
      a.show(h);
      a.plain.mixer.update(DT);
      a.plain.ground.updateMatrixWorld(true);
      const own = a.plain.shins();
      a.shins().forEach((s, i) => (pulled = Math.max(pulled, Math.abs(s - own[i]!))));
      a.footing.feet.forEach((f, i) => {
        if (f.stands && was[i]!.stands) slid = Math.max(slid, across(f.at, was[i]!.at));
        if (f.stands) astray = Math.max(astray, across(placeOf(a.ground, f.name), f.at));
        // One its own idle takes isn't counted: a tit hops, an ox scrapes the ground.
        const high = placeOf(a.plain.ground, f.name).y;
        low[i] = Math.min(low[i]!, high);
        if (!f.stands && was[i]!.stands && high - low[i]! < 0.005) steps++;
        was[i] = { at: f.at.clone(), stands: f.stands };
      });
      // Nor is a tit's hop.
      if (a.footing.feet.every((f, i) => placeOf(a.plain.ground, f.name).y - low[i]! > 0.005)) return;
      down = Math.min(down, a.footing.feet.filter((f) => f.stands).length / a.footing.feet.length);
    };
    for (let i = 0; i < 30; i++) frame(0);
    expect(steps).toBe(0);
    let t = 0;
    for (; Math.abs(round(h.yaw, 180)) > TURNING.enough && t < 6; t += DT) frame(180);
    expect(t).toBeLessThan(6);
    // Each foot more than once.
    expect(steps).toBeGreaterThan(a.footing.feet.length);
    expect(slid).toBeLessThan(1e-6);
    expect(astray).toBeLessThan(0.005);
    expect(pulled).toBeLessThan(0.005);
    expect(down).toBeGreaterThanOrEqual(0.5);
    // Turned, it comes to stand, and shuffles no more.
    for (let i = 0; i < 90; i++) frame(180);
    const after = steps;
    for (let i = 0; i < 60; i++) frame(180);
    expect([id, steps]).toEqual([id, after]);
  });

  it("knows every animal that stands on feet, and that those in the air and the water have none to step with", async () => {
    for (const { id, path } of ANIMALS) {
      const { scene, animations } = await load(path);
      const names = animations.map((c) => shortName(c.name));
      const aloft = !names.some((n) => /(^|_)(idle|walk|crawl)$/i.test(n));
      expect([id, turnsOf(id, 1)!.free]).toEqual([id, aloft]);
      if (!FOOTLESS.includes(id)) expect([id, footingOf(scene)?.feet.length]).toEqual([id, id === "animal_dung_beetle" ? 6 : /owl|raven|tit|monster_bird/.test(id) ? 2 : 4]);
    }
  });
});

describe("an animal's head and feet over its clips", () => {
  it("holds its head round without the turn adding up where the clip holds a bone still", async () => {
    const a = await animal("animal_wolf", 1);
    const turnOf = (g: Group) => g.getObjectByName("Head")!.getWorldQuaternion(new Quaternion());
    let h = facing(0);
    const run = (seconds: number) => {
      for (let t = 0; t < seconds; t += DT) {
        a.show((h = stand(h, 60, DT, a.turns)));
        a.plain.mixer.update(DT);
      }
      a.plain.ground.updateMatrixWorld(true);
      return turnOf(a.ground).angleTo(turnOf(a.plain.ground)) / DEG;
    };
    expect(Math.abs(run(3) - 60)).toBeLessThan(2);
    expect(h.yaw).toBeCloseTo(0);
    expect(h.look).toBeCloseTo(60, 0);
    expect(Math.abs(run(4) - 60)).toBeLessThan(2);
  });

  it("stands at once where it is put", async () => {
    const a = await animal("animal_wolf", 1);
    const h = facing(0);
    for (let i = 0; i < 5; i++) a.show(h);
    a.ground.position.set(20, 1, -7);
    a.show(h);
    for (const f of a.footing.feet) expect(placeOf(a.ground, f.name).distanceTo(a.ground.position)).toBeLessThan(1);
    expect(a.footing.feet.every((f) => f.stands)).toBe(true);
  });

  it("goes from standing into its walk and round an arc without a foot leaving its leg", async () => {
    for (const id of ["animal_wolf", "animal_horse"]) {
      const a = await animal(id, 1);
      let h = facing(0);
      for (let i = 0; i < 20; i++) a.show((h = stand(h, 0, DT, a.turns)));
      for (const b of [a, a.plain]) {
        b.mixer.stopAllAction();
        b.mixer.clipAction(b.walk!).play();
      }
      for (let i = 0; i < 90; i++) {
        h = go(h, 60, 1, DT, a.turns);
        const by = shareOf(h.yaw, 60, a.turns) * DT;
        a.ground.position.x += Math.sin(h.yaw * DEG) * by;
        a.ground.position.z += Math.cos(h.yaw * DEG) * by;
        a.show(h, true, 1);
        a.plain.mixer.update(DT);
        a.plain.ground.updateMatrixWorld(true);
        const own = a.plain.shins();
        a.shins().forEach((s, k) => expect(s).toBeCloseTo(own[k]!, 2));
      }
      expect(h.yaw).toBeCloseTo(60, 0);
    }
  });
});
