// What a stream in spring flood leaves in its bed: a trunk washed clean, with what the water hung on it.

import type { BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { BodyBox, MadeThing } from "../contract";
import { deadwood, type DeadBough } from "../deadwood";
import { Leaves, along, branch, clamp, ease, mix, plus, ridged, rolls, stem, toned, unit } from "../growing";
import type { Drawn, V3 } from "../kit";

/**
 * The trunk's middle, from the end its roots are on, up the stream, to its thin end. It lies askew over
 * the bed, so that a side view shows it for a trunk and not for a post seen end on. Where somebody
 * walks across, at the origin, it is 0.5 m high.
 */
const LINE: readonly V3[] = [[-1.75, 0.45, -1.62], [-1.1, 0.38, -0.98], [-0.35, 0.27, -0.33], [0.35, 0.25, 0.3], [1.15, 0.17, 1.16], [1.95, 0.13, 1.7], [2.5, 0.13, 2.2]];
const WHOLE = branch([...LINE], 0.25, 0.1);
/** How thick it is at a share of its length: spread to its roots at one end. */
const thick = (t: number) => mix(0.255, 0.105, t ** 1.15) + 0.2 * Math.exp(-t * 17);
/** The way it lies on the ground, and across that, up the stream. */
const ALONG: V3 = unit([1, 0, 0.93]);
const UPSTREAM: V3 = [ALONG[2], 0, -ALONG[0]];

/** A point on it: `t` along it, `a` round it from its upstream side over its top, `out` metres off it. */
function on(t: number, a: number, out = 0): V3 {
  const { p } = along(WHOLE, t);
  const r = thick(t) + out;
  return [p[0] + UPSTREAM[0] * Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2] + UPSTREAM[2] * Math.cos(a) * r];
}

function trunk(): Drawn[] {
  const random = mulberry32(127);
  // Its bark is gone, and the wood under it runs in long shallow cracks that wind a little. Some bark is left low on it.
  const crack = (a: number, t: number) => ridged(a, t * 5, 17, 31, 0.5);
  const wood = stem(LINE, (t, a) => thick(t) * (0.95 + 0.055 * crack(a, t) + 0.09 * rolls(Math.cos(a) * 1.3, t * 6, Math.sin(a) * 1.3) + 0.05 * Math.cos(5 * a) * Math.exp(-t * 9)), {
    sides: 40,
    steps: 34,
    seed: 31,
    end: "broken",
    tone: (t, a) => (0.75 + 0.85 * crack(a, t)) * (1 - 0.35 * ease(0.1, 0.55, rolls(Math.cos(a) * 1.7 + 9, t * 7, Math.sin(a) * 1.7))),
  });
  // Its roots, broken short and worn round by the stones, out from the end all round it.
  const roots: DeadBough[] = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2 + 0.3 * (random() - 0.5);
    const up = Math.sin(a);
    const way: V3 = [UPSTREAM[0] * Math.cos(a) - ALONG[0] * (0.25 + 0.5 * random()), up * 0.95, UPSTREAM[2] * Math.cos(a) - ALONG[2] * (0.25 + 0.5 * random())];
    // Those under it are pressed short by its weight.
    const long = (up < -0.4 ? 0.2 : 0.34 + 0.4 * random()) + 0.12;
    return { from: on(0.02, a, -0.2), way, long, thick: 0.05 + 0.045 * random(), crook: 0.34, lift: 0.02, forks: random() < 0.55 ? 2 : 1, twigs: random() < 0.3 ? 2 : 0 };
  });
  // What is left of its boughs. None where she steps over it.
  const stubs: DeadBough[] = ([[0.2, 1.9, 0.42, 0.045], [0.29, 0.5, 0.24, 0.04], [0.63, 1.2, 0.5, 0.034], [0.71, 2.6, 0.34, 0.03], [0.78, 0.4, 0.62, 0.03], [0.9, 1.7, 0.55, 0.024], [0.95, 2.9, 0.4, 0.02]] as const).map(([t, a, long, r]) => ({
    from: on(t, a, -0.06), way: plus(plus(on(t, a, 1), on(t, a), -1), ALONG, 0.55), long, thick: r, crook: 0.3, lift: 0.05, forks: long > 0.45 ? 3 : 1, twigs: long > 0.5 ? 2 : 0,
  }));
  // Sticks the water drove against it and under it, lying every way but mostly along it.
  const sticks: DeadBough[] = Array.from({ length: 30 }, (_, i) => {
    const t = 0.06 + 0.9 * ((i + random()) / 30);
    const side = i % 4 === 0 ? -1 : 1;
    const off = thick(t) + 0.05 + 0.34 * random() ** 1.6;
    const p = on(t, 0);
    const turn = (random() - 0.5) * 1.5;
    const from: V3 = [p[0] + UPSTREAM[0] * (off * side - thick(t)), 0.02 + 0.12 * random() * (1 - off), p[2] + UPSTREAM[2] * (off * side - thick(t))];
    const near = Math.hypot(from[0], from[2]) < 0.8;
    const way: V3 = [ALONG[0] * Math.cos(turn) + UPSTREAM[0] * Math.sin(turn), 0.05 * random(), ALONG[2] * Math.cos(turn) + UPSTREAM[2] * Math.sin(turn)];
    return { from, way: i % 2 ? way : [-way[0], way[1], -way[2]], long: (near ? 0.25 : 0.35) + 0.6 * random() * (near ? 0.4 : 1), thick: 0.009 + 0.013 * random(), crook: 0.22, lift: 0, forks: random() < 0.5 ? 2 : 0, twigs: 0 };
  });
  const tone = (x: number, y: number, z: number) => 1.05 + 0.4 * ease(0, 0.4, y) + 0.12 * rolls(x * 3, y * 3, z * 3);
  return [
    { surface: "deadwood", geometry: wood },
    ...deadwood([...roots, ...stubs], random, "trunk", tone, 400).map((d) => ({ ...d, part: undefined })),
    ...deadwood(sticks, random, "trunk", (x, y, z) => 0.6 * tone(x, y, z), 600).map((d) => ({ ...d, part: undefined })),
    { surface: "hayOld", geometry: wrack(random) },
  ];
}

/** Last year's grass, combed out by the water and left hanging where it caught: over the trunk, on its roots and stubs, and in a mat along its upstream side. */
function wrack(random: () => number): BufferGeometry {
  const grass = new Leaves((p) => [p[0] * 2, p[1], p[2] * 2]);
  const hang = (t: number, count: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const at = clamp(t + spread * (random() - 0.5), 0.01, 0.99);
      const down = random() < 0.7 ? -1 : 1;
      let from = on(at, Math.PI / 2 + 0.7 * (random() - 0.5), 0.008 + 0.02 * random());
      let a = Math.PI / 2;
      const long = 0.1 + 0.05 * random();
      const steps = 2 + Math.floor(3 * random());
      const stray = 0.05 * (random() - 0.5);
      // Down round its side, and then straight down.
      for (let k = 0; k < steps; k++) {
        a += down * (long / (thick(at) + 0.02)) * 0.8;
        const round = Math.abs(a - Math.PI / 2) < 1.45;
        const to: V3 = round ? on(at + stray * (k + 1) * 0.4, a, 0.012 + 0.012 * k) : [from[0] + stray, from[1] - long, from[2] + stray];
        if (to[1] < 0.015) break;
        grass.leaf(from, unit(plus(to, from, -1)), [0.3 * (random() - 0.5), 1, 0.3], long * 1.25, 0.014 + 0.012 * random(), 0.62 + 0.4 * random(), 0.05, 0.75);
        from = to;
      }
    }
  };
  hang(0.13, 60, 0.07);
  hang(0.235, 34, 0.04);
  hang(0.64, 46, 0.05);
  hang(0.79, 40, 0.06);
  for (let i = 0; i < 330; i++) {
    const t = 0.03 + 0.93 * random();
    const p = on(t, 0);
    const off = 0.02 + 0.34 * random() ** 1.8;
    const from: V3 = [p[0] + UPSTREAM[0] * off, 0.015 + 0.1 * (1 - off / 0.36) * random(), p[2] + UPSTREAM[2] * off];
    const turn = 0.8 * (random() - 0.5) + (random() < 0.5 ? Math.PI : 0);
    grass.leaf(from, unit([ALONG[0] * Math.cos(turn) + UPSTREAM[0] * Math.sin(turn), 0.12 * (random() - 0.3), ALONG[2] * Math.cos(turn) + UPSTREAM[2] * Math.sin(turn)]), [0, 1, 0], 0.16 + 0.24 * random(), 0.013 + 0.012 * random(), 0.5 + 0.45 * random(), 0.05, 0.75);
  }
  return toned(grass.geometry(5), 0.95);
}

/** Boxes in steps along it, since a box can't lie askew. */
const BODY: readonly BodyBox[] = [
  { at: [-1.95, 0.45, -1.8], size: [0.9, 0.9, 0.9] },
  ...([[-1.3, 0.6], [-0.86, 0.56], [-0.42, 0.52], [0, 0.5], [0.42, 0.46], [0.85, 0.4], [1.28, 0.34], [1.72, 0.27], [2.15, 0.25]] as const).map(([x, high]): BodyBox => ({ at: [x, high / 2, x * 0.93], size: [0.5, high, 0.48] })),
];

const floodTrunk: MadeThing = {
  id: "flood-trunk",
  name: "Trunk a flood has left",
  category: "prop",
  settings: ["water", "forest"],
  draw: trunk,
  body: BODY,
  references: [],
  changed: "",
  guessed: "All of it is a design of our own, by what a small stream does in spring: a trunk without its bark, its roots worn short, and sticks and last year's grass left on the side the water came from.",
};

export default [floodTrunk];
