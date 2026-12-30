// What an old woman sets before two hungry children: a bowl of porridge, a roast bird on a wooden
// plate, of which a bone is left, and a great pie, of which they eat a good piece.

import { BufferAttribute, BufferGeometry } from "three";
import { mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { cross, plus, toned, unit } from "../growing";
import { ball, bent, cut, merged, put, smooth, turned, type Drawn, type V2, type V3 } from "../kit";
import { BONE, bone, round } from "./berryHat";
import { across } from "./furniture";
import { woodenBowl } from "./vessels";

/** How much larger the porridge's bowl is than the plain wooden one, all ways. */
const LARGE = 0.28 / 0.24;
const porridgeBowl: MadeThing = {
  id: "porridge-bowl",
  name: "Large bowl of porridge",
  category: "prop",
  settings: ["house"],
  draw: () => woodenBowl.draw().map((d) => ({ ...d, geometry: toned(d.geometry.scale(LARGE, LARGE, LARGE), d.surface === "porridge" ? 1.3 : 0.92) })),
  states: {
    full: { label: "Full" },
    empty: { label: "Empty", seconds: 1.2, parts: { porridge: { hidden: true, at: [0, -0.058, 0], scale: [0.7, 1, 0.7] } } },
  },
  body: [{ at: [0, 0.065, 0], size: [0.27, 0.13, 0.28] }],
  references: woodenBowl.references,
  changed: "As the plain wooden bowl, and larger.",
  guessed: "Its size, and the porridge.",
};

const PLATE = { r: 0.18, floor: 0.012 };
const BIRD = 0.042;
/** The skin of a roast bird: golden, browner on top and in patches, and dark where it is thin. */
const roasted = (x: number, y: number, z: number) => 0.92 + 0.75 * (smooth(x * 19 + 4, y * 19, z * 19) - 0.5) - 1.3 * Math.max(0, y - 0.1);

/** One leg from the hip: a full thigh, the calf thinning to the ankle, and the end of its bone. */
function leg(hip: V3, knee: V3, ankle: V3): Drawn[] {
  const way = unit(plus(ankle, knee, -1));
  const side = unit(cross(way, [0, 1, 0.2]));
  return [
    { surface: "clayGlazed", part: "bird", geometry: bent([plus(hip, unit(plus(knee, hip, -1)), -0.02), hip, plus(knee, way, -0.004), plus(knee, way, 0.045), ankle], (t) => 0.0115 + 0.025 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t)) ** 0.8 - 0.004 * Math.exp(-(((t - 0.42) / 0.1) ** 2)), 14, 26) },
    { surface: "bone", part: "bird", geometry: toned(merged([
      bent([plus(ankle, way, -0.006), plus(ankle, way, 0.022)], 0.0082, 8, 4),
      put(ball(0.0125, [1, 0.9, 1], 0.1, 2), plus(plus(ankle, way, 0.026), side, 0.0065)),
      put(ball(0.0125, [1, 0.9, 1], 0.1, 2), plus(plus(ankle, way, 0.026), side, -0.0065)),
    ]), 1.15) },
  ];
}

const roastBird: MadeThing = {
  id: "roast-bird",
  name: "Roast bird on a plate",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const { r, floor } = PLATE;
    const plate: V2[] = [[0, 0.002], [0.1, 0], [0.115, 0.002], [0.15, 0.015], [r - 0.002, 0.03], [r, 0.034], [r - 0.004, 0.037], [r - 0.009, 0.035], [0.146, 0.022], [0.118, floor + 0.001], [0, floor]];
    // On its back, its breast up and its neck to -x, thickest behind the wings and thin again at the tail.
    const breast = bent([[-0.125, BIRD + 0.03, 0], [-0.09, BIRD + 0.04, 0], [-0.03, BIRD + 0.042, 0], [0.04, BIRD + 0.024, 0], [0.085, BIRD + 0.02, 0], [0.125, BIRD + 0.034, 0]], (t) => 0.013 + 0.062 * Math.sin(Math.PI * Math.min(1, t * 1.02) ** 0.82) ** 0.75, 20, 28);
    const wing = (s: 1 | -1): Drawn => ({ surface: "clayGlazed", part: "bird", geometry: merged([
      bent([[-0.082, BIRD + 0.038, s * 0.05], [-0.05, BIRD + 0.026, s * 0.095], [0.0, BIRD + 0.012, s * 0.09]], (t) => 0.021 - 0.007 * t, 10, 10),
      bent([[0.002, BIRD + 0.012, s * 0.09], [-0.04, BIRD + 0.004, s * 0.095], [-0.09, BIRD + 0.002, s * 0.082]], (t) => 0.0135 - 0.006 * t, 8, 10),
    ]) });
    const drawn: Drawn[] = [
      { surface: "clayGlazed", part: "bird", geometry: breast },
      wing(1),
      wing(-1),
      // The nearer leg stands up. The other is folded to its side.
      ...leg([0.05, BIRD + 0.034, 0.048], [0.024, BIRD + 0.092, 0.068], [0.082, BIRD + 0.174, 0.072]),
      ...leg([0.055, BIRD + 0.026, -0.045], [0.032, BIRD + 0.06, -0.078], [0.112, BIRD + 0.036, -0.062]),
    ];
    for (const d of drawn) if (d.surface === "clayGlazed") toned(d.geometry, (x, y, z) => 1.95 * roasted(x, y, z));
    return [
      { surface: "woodDark", geometry: toned(across(turned(plate, 44)), 0.94) },
      ...drawn,
      { ...bone("bone"), geometry: put(bone().geometry, [-BONE * 0.42, floor + 0.0195, -BONE * 0.27], [0, 1, 0]) },
    ];
  },
  states: {
    whole: { label: "Whole", parts: { bone: { hidden: true } } },
    eaten: { label: "Eaten, but for a bone", parts: { bird: { hidden: true } } },
    bare: { label: "Only the plate", parts: { bird: { hidden: true }, bone: { hidden: true } } },
  },
  body: [{ at: [0, 0.1, 0], size: [0.36, 0.2, 0.36] }],
  references: [
    { title: "Baked mallards", maker: "Lord Mountbatten", year: "2012", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Baked_mallards.JPG", licence: "CC BY-SA 3.0", took: "Two wild ducks roasted whole: the long body on its back, its thin neck end, the wings against its sides, the bare ends of the leg bones, and the glossy skin, golden with brown patches" },
    { title: "Puutaldrik, EVM E 90:171", maker: "Toomas Pahapill", year: "about 1880", collection: "Eesti Vabaõhumuuseum", url: "https://www.muis.ee/museaalview/987571", licence: "CC BY-NC 4.0", took: "The plate, turned from one piece: a flat foot, a shallow hollow and a broad plain rim" },
  ],
  changed: "One leg stands up, so that it is known for a bird from afar. The plate is 36 cm across, not 20, darker than the museum's, and without the line round its rim.",
  guessed: "Which bird it is. The bone, which is as long as a finger is thought to be and thicker than life.",
};

const PIE = 0.18;
/** The piece that is gone from a cut pie, in radians from +x round to +z. Its sides run along the crust's own points. */
const GONE = { from: Math.PI / 6, to: (5 * Math.PI) / 6 } as const;

/** The triangles of a piece whose middles `keep` keeps. */
function only(g: BufferGeometry, keep: (x: number, z: number) => boolean): BufferGeometry {
  const at = g.getAttribute("position");
  const kept = Array.from({ length: at.count / 3 }, (_, i) => i * 3).filter((i) => keep((at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3));
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const [n, from] = [a.itemSize, a.array];
    const to = new Float32Array(kept.length * 3 * n);
    kept.forEach((i, k) => to.set(from.slice(i * n, (i + 3) * n), k * 3 * n));
    out.setAttribute(name, new BufferAttribute(to, n));
  }
  return out;
}

/** The two sides of the cut: the crust all round, and the berries in it, which run out a little. */
function cutSides(outline: readonly V2[]): Drawn[] {
  const random = mulberry32(83);
  const crust = [...outline, [0.001, 0.05] as V2];
  // As thick as a finger below, above and at its side.
  const filled: V2[] = [[0.002, 0.013], [0.14, 0.013], [0.15, 0.03], [0.153, 0.05], [0.142, 0.053], [0.105, 0.063], [0.07, 0.073], [0.035, 0.078], [0.002, 0.08]];
  const berries: BufferGeometry[] = [];
  const sides: Drawn[] = ([GONE.from, GONE.to] as const).flatMap((a, k): Drawn[] => {
    // Into the pie from the cut, on either side of it.
    const turn: V3 = [0, -a, 0];
    const open = k === 0 ? 1 : -1;
    for (let i = 0; i < 26; i++) {
      const r = 0.012 + 0.13 * random();
      const y = 0.02 + (0.03 + 0.022 * (1 - r / 0.15)) * random();
      berries.push(toned(put(put(ball(0.0085 + 0.003 * random(), [1, 0.9, 1], 0.08, 1), [r, y, open * 0.0035]), [0, 0, 0], turn), 0.7 + 0.7 * random()));
    }
    return [
      { surface: "whiteCrust", part: "cut", geometry: toned(put(cut(crust, 0.003), [0, 0, 0], turn), 1.18) },
      { surface: "berryRed", part: "cut", geometry: toned(put(cut(filled, 0.007), [0, 0, 0], turn), 0.5) },
    ];
  });
  // And what has fallen out of it: berries, their juice, and crumbs of the crust.
  const middle = (GONE.from + GONE.to) / 2;
  const fallen = (n: number, near: number, far: number) => Array.from({ length: n }, (): V3 => {
    const [a, r] = [middle + (random() - 0.5) * 1.5, near + (far - near) * random()];
    return [Math.cos(a) * r, 0, Math.sin(a) * r];
  });
  berries.push(...fallen(11, 0.03, 0.13).map(([x, , z]) => put(ball(0.0095, [1, 0.9, 1], 0.08, 1), [x, 0.009, z])));
  const juice = fallen(5, 0.025, 0.09).map(([x, , z]) => toned(put(ball(1, [0.03, 0.0025, 0.024], 0.3, 2), [x, 0.002, z], [0, random() * 3, 0]), 0.6));
  const crumbs = fallen(16, 0.05, 0.19).map(([x, , z]) => put(ball(0.004 + 0.005 * random(), [1.2, 0.7, 1], 0.4, 1), [x, 0.004, z]));
  return [...sides, { surface: "berryRed", part: "cut", geometry: merged([...berries, ...juice]) }, { surface: "whiteCrust", part: "cut", geometry: merged(crumbs) }];
}

const greatPie: MadeThing = {
  id: "great-pie",
  name: "Great pie",
  category: "prop",
  settings: ["house"],
  draw: () => {
    const outline: V2[] = [[0.001, 0.001], [0.142, 0], [0.153, 0.006], [0.161, 0.03], [0.166, 0.052], [0.176, 0.06], [PIE, 0.071], [0.177, 0.081], [0.168, 0.086], [0.158, 0.081], [0.151, 0.069], [0.145, 0.062], [0.132, 0.064], [0.105, 0.075], [0.07, 0.085], [0.035, 0.091], [0.001, 0.093]];
    const crust = round(outline.length, 108, (i, a) => {
      const [r, y] = outline[i]!;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      // Its raised edge is pinched together all round, and the lid has risen unevenly.
      const edge = Math.max(0, Math.min(1, (r - 0.15) / 0.018)) * Math.max(0, Math.min(1, (y - 0.045) / 0.02));
      const pinch = edge * Math.cos(a * 27);
      const lid = y > 0.055 && r < 0.146 ? 0.007 * (smooth(x * 22 + 3, 5, z * 22) - 0.5) : 0;
      const k = 1 + pinch * 0.026;
      const brown = smooth(x * 24 + 9, 1, z * 24) - 0.5;
      // The edge is baked brown, and the hollow inside it is pale.
      return { at: [x * k, y + pinch * 0.0055 + lid, z * k], tone: y < 0.05 ? 0.72 : r > 0.156 ? 0.82 + brown * 0.25 : 1.12 - brown * 0.5 };
    });
    const slits = [0, 1, 2, 3].map((i) => ball(1, [0.026, 0.005, 0.0055], 0, 2).rotateY((i * Math.PI) / 2 + 0.4).translate(Math.cos((i * Math.PI) / 2 + 0.4) * 0.052, 0.088, -Math.sin((i * Math.PI) / 2 + 0.4) * 0.052));
    // The piece that is gone from the cut one is a part of its own.
    const inPiece = (x: number, z: number) => {
      const a = Math.atan2(z, x);
      return a > GONE.from && a < GONE.to;
    };
    const lid = merged(slits);
    const [stays, goes] = [(x: number, z: number) => !inPiece(x, z), inPiece];
    return [
      { surface: "whiteCrust", geometry: only(crust, stays) },
      { surface: "whiteCrust", part: "piece", geometry: only(crust, goes) },
      { surface: "whiteCrust", geometry: toned(only(lid, stays), 0.3) },
      { surface: "whiteCrust", part: "piece", geometry: toned(only(lid, goes), 0.3) },
      ...cutSides(outline),
    ];
  },
  states: {
    whole: { label: "Whole", parts: { cut: { hidden: true } } },
    cut: { label: "A third eaten", parts: { piece: { hidden: true } } },
  },
  body: [{ at: [0, 0.047, 0], size: [0.36, 0.094, 0.36] }],
  references: [{ title: "Butter pie", maker: "MarchOfTheGreyhounds", year: "2022", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Butter_pie.jpg", licence: "CC BY-SA 4.0", took: "A round golden lid, a little uneven, inside a raised edge pinched all round" }],
  changed: "Many times larger, 36 cm across, and whole until they eat of it.",
  guessed: "Its size, its filling of berries, and the four slits for steam.",
};

export default [porridgeBowl, roastBird, greatPie];
