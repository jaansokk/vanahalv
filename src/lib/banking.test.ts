// Every bird of the library that flies, leant into a turn by ./banking.ts, measured on its own model.
import { readFileSync } from "node:fs";
import { AnimationMixer, Group, Quaternion, Vector3, type AnimationClip } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";
import { bankingOf } from "./banking";
import { FIGURES } from "./casting";
import { shortName } from "./clips";

const DT = 1 / 60;
const BIRDS = ["animal_owl", "animal_raven", "animal_stork", "animal_tit", "animal_monster_bird", "animal_bee"];

/** `id` flying in a group that faces +z, as the game places it, and how it is shown for `seconds` at a lean and a look. */
async function flier(id: string) {
  const data = readFileSync(new URL(`../../assets/library/${FIGURES.find((f) => f.id === id)!.path}`, import.meta.url));
  const loader = new GLTFLoader().register((parser) => ({ name: "no-pictures", parser, loadTexture: () => Promise.resolve(null) }) as never);
  const { scene, animations } = (await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, "")) as unknown as { scene: Group; animations: AnimationClip[] };
  const place = new Group();
  place.add(scene);
  scene.position.y = 0.3;
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((c) => shortName(c.name) === "Flying")!).play();
  // Held at one moment of its clip, so that only the lean moves it.
  mixer.update(0.1);
  mixer.timeScale = 0;
  const carrier = bankingOf(scene)!;
  const show = (seconds: number, bank: number, look = 0) => {
    for (let t = 0; t < seconds; t += DT) carrier.carry(mixer, DT, { yaw: 0, bend: 0, look, bank, walks: true });
    place.updateMatrixWorld(true);
  };
  const at = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new Vector3());
  const turn = (name: string) => scene.getObjectByName(name)!.getWorldQuaternion(new Quaternion());
  return { scene, show, at, turn, middle: scene.getObjectByName("Chest") ? "Chest" : "Body" };
}

/** How far a turn tips what was level about the way it faces, in degrees, to its left when positive. */
const tipped = (from: Quaternion, to: Quaternion) => {
  const left = new Vector3(1, 0, 0).applyQuaternion(to.clone().multiply(from.clone().invert()));
  return (-Math.asin(left.y) * 180) / Math.PI;
};

describe("a bird on the wing", () => {
  it.each(BIRDS)("%s leans to its left about its middle, and level again as it was", async (id) => {
    const b = await flier(id);
    b.show(0.1, 0);
    const [middle, body] = [b.at(b.middle), b.turn(b.middle)];
    b.show(2, 30);
    expect(tipped(body, b.turn(b.middle))).toBeCloseTo(30, 1);
    expect(b.at(b.middle).distanceTo(middle)).toBeLessThan(1e-6);
    b.show(2, 0);
    expect(Math.abs(tipped(body, b.turn(b.middle)))).toBeLessThan(0.05);
    expect(b.scene.position.toArray()).toEqual([0, 0.3, 0].map((n) => expect.closeTo(n, 3)));
  });

  it.each(["animal_owl", "animal_stork", "animal_monster_bird"])("%s lowers the wing it turns to, holds its head nearly level and looks into the turn", async (id) => {
    const b = await flier(id);
    b.show(0.1, 0);
    const [head, left, right] = [b.turn("Head"), b.at("HandL"), b.at("HandR")];
    b.show(2, 40);
    expect(b.at("HandL").y).toBeLessThan(left.y);
    expect(b.at("HandR").y).toBeGreaterThan(right.y);
    const tip = tipped(head, b.turn("Head"));
    expect(tip).toBeGreaterThan(0);
    expect(tip).toBeLessThan(15);
    // However long it holds the turn, its head comes no further round.
    b.show(1, 0, 30);
    const ahead = () => new Vector3(0, 0, 1).applyQuaternion(b.turn("Head").multiply(head.clone().invert()));
    const once = ahead();
    expect((Math.atan2(once.x, once.z) * 180) / Math.PI).toBeCloseTo(30, 0);
    b.show(2, 0, 30);
    expect(ahead().distanceTo(once)).toBeLessThan(1e-3);
  });
});
