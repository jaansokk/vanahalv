// A room full of gold: coins in heaps, round ones and ones that lie up against a wall, with a few
// plain vessels that have sunk into them.

import { BufferAttribute, CylinderGeometry, Euler, PlaneGeometry, Quaternion, Vector3, type BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { ease, rolls, toned } from "../growing";
import { merged, own, put, turned, type Drawn } from "../kit";

interface Pile {
  seed: number;
  /** How wide, deep and high it is. */
  size: readonly [wide: number, deep: number, high: number];
  /** It lies up against something behind it, at -z, where it is as high as in its middle. */
  against?: boolean;
  coins: number;
}

/** How high the heap is at a place in it. It runs out unevenly at its foot. */
function heightOf({ seed, size: [wide, deep, high], against }: Pile) {
  return (x: number, z: number): number => {
    const across = Math.abs(x) / (wide / 2);
    const along = against ? (z + deep / 2) / deep : Math.abs(z) / (deep / 2);
    const out = Math.hypot(across ** (against ? 1.6 : 1), Math.max(0, along)) + 0.1 * rolls(x * 2.6 + seed, 1, z * 2.6);
    return high * (1 - ease(0.05, 1, out)) * (1 + 0.16 * rolls(x * 3.4, seed, z * 3.4)) - 0.012;
  };
}

/** What lies under the coins that can be told apart: more of them, in one uneven surface. */
function mound(p: Pile, height: (x: number, z: number) => number): BufferGeometry {
  const [wide, deep] = p.size;
  const g = new PlaneGeometry(wide, deep, Math.ceil(wide / 0.05), Math.ceil(deep / 0.05));
  g.deleteAttribute("uv");
  g.rotateX(-Math.PI / 2);
  const at = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const y = height(x, z);
    at.setY(i, y > 0 ? y + 0.012 * rolls(x * 24, 2, z * 24) : -0.02);
  }
  g.computeVertexNormals();
  return toned(own(g), (x, y, z) => 0.42 + 0.22 * rolls(x * 21, y * 21, z * 21));
}

const coin = (r: number): BufferGeometry => {
  const g = new CylinderGeometry(r, r, 0.009, 9).toNonIndexed();
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return own(g);
};

function pile(p: Pile): Drawn[] {
  const [random, height] = [mulberry32(p.seed), heightOf(p)];
  const [wide, deep] = p.size;
  const coins: BufferGeometry[] = [];
  const up = new Vector3(0, 1, 0);
  for (let i = 0; coins.length < p.coins && i < p.coins * 4; i++) {
    // A few have rolled out over the floor.
    const rolled = i % 14 === 0;
    const x = (random() - 0.5) * wide * (rolled ? 1.22 : 1);
    const z = (random() - 0.5) * deep * (rolled && !p.against ? 1.22 : 1) + (rolled && p.against ? 0.12 * deep : 0);
    const y = height(x, z);
    if (!rolled && y < 0.01) continue;
    const slope = new Vector3(height(x - 0.03, z) - height(x + 0.03, z), 0.06, height(x, z - 0.03) - height(x, z + 0.03)).normalize();
    const lies = y < 0.01 ? new Quaternion() : new Quaternion().setFromUnitVectors(up, slope).multiply(new Quaternion().setFromEuler(new Euler((random() - 0.5) * 1.1, random() * 6.3, (random() - 0.5) * 1.1)));
    const g = coin(0.03 + 0.012 * random());
    g.applyQuaternion(lies);
    g.translate(x, Math.max(0.006, y + 0.008), z);
    coins.push(toned(g, 0.55 + 0.75 * random()));
  }
  const cup = () => turned([[0, 0.012], [0.05, 0.012], [0.052, 0], [0.056, 0.004], [0.05, 0.022], [0.016, 0.04], [0.013, 0.09], [0.05, 0.12], [0.068, 0.17], [0.066, 0.2], [0.06, 0.2], [0.06, 0.17], [0.042, 0.13], [0, 0.118]], 18);
  const dish = () => turned([[0, 0.01], [0.07, 0.008], [0.14, 0.035], [0.17, 0.06], [0.165, 0.066], [0.135, 0.045], [0.068, 0.02], [0, 0.02]], 24);
  const [a, b] = [{ x: wide * 0.2, z: deep * 0.12 }, { x: -wide * 0.24, z: deep * 0.05 }];
  return [
    { surface: "gold", geometry: mound(p, height) },
    { surface: "gold", geometry: merged(coins) },
    { surface: "gold", geometry: merged([put(cup(), [a.x, height(a.x, a.z) - 0.02, a.z], [0.7, 0.4, -0.5]), put(dish(), [b.x, height(b.x, b.z) - 0.015, b.z], [0.55, 0, 0.35])]) },
  ];
}

const GUESSED = "All of it is a design of our own: a tale says only that a room is full of gold, every corner of it. The coins are blank, and larger than any that were in use, so that they can be told apart from a little way off.";

const heap: MadeThing = {
  id: "gold-heap",
  name: "Heap of gold",
  category: "prop",
  settings: ["house"],
  draw: () => pile({ seed: 7, size: [1.3, 1.2, 0.62], coins: 420 }),
  body: [{ at: [0, 0.14, 0], size: [1.1, 0.28, 1] }, { at: [0, 0.4, 0], size: [0.6, 0.36, 0.56] }],
  references: [],
  changed: "",
  guessed: GUESSED,
};

const bank: MadeThing = {
  id: "gold-by-a-wall",
  name: "Gold heaped up against a wall",
  category: "prop",
  settings: ["house"],
  draw: () => pile({ seed: 19, size: [2, 1, 0.95], against: true, coins: 620 }),
  body: [{ at: [0, 0.16, -0.05], size: [1.8, 0.32, 0.9] }, { at: [0, 0.55, -0.28], size: [1.3, 0.6, 0.44] }],
  references: [],
  changed: "",
  guessed: GUESSED,
};

export default [heap, bank];
