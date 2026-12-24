// Where soldiers stand and sleep: a striped sentry box of the years before 1917, and a plank
// sleeping room of a summer camp, with low iron beds. No emblem, number or writing on either.

import { hash3, mulberry32 } from "../../random";
import type { MadeThing } from "../contract";
import { ease, mix, rolls, toned } from "../growing";
import { BLOCKS, FACES, STUB, boards, clipped, cover, doorIn, doorLeaf, dusk, leafBody, plankFloor, slab, solid, stand, swung, wall, wallBody, windowIn, type Opening } from "../house";
import { ball, bent, box, hewn, put, rod, sheet, type Drawn, type V2, type V3 } from "../kit";
import type { SurfaceId } from "../surfaces";

// ---- The sentry box.

/** Half its width, half its depth, how high its sides are, its ridge, and its opening. */
const BOX = { x: 0.68, z: 0.6, side: 1.98, ridge: 2.34, gap: 0.48, spring: 1.78, peak: 2.04, thick: 0.05 };

/**
 * A flat painted face, in x and y with its back at z 0: wide bands slanting `lean` upwards to the
 * right, black and white by turns, each laid on as paint is, so that their edges are straight but
 * not ruled. `at` shifts them up.
 */
function painted(shape: readonly V2[], lean: number, wide: number, at: number, thick: number, seed: number): Drawn[] {
  const out: Drawn[] = [];
  const random = mulberry32(6007 * (seed + 1));
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const up = shape.map(([x, y]) => -x * s + y * c);
  const [low, high] = [Math.min(...up), Math.max(...up)];
  const start = Math.floor((low - at) / wide);
  // A band's edge wanders by a hair where the brush went.
  const edge = (i: number) => at + i * wide + (hash3(i, 7, 3) - 0.5) * 0.012;
  for (let i = start; edge(i) < high; i++) {
    const [a, b] = [edge(i), edge(i + 1)];
    const point = (along: number, across: number): V2 => [along * c - across * s, along * s + across * c];
    const part = clipped([point(-9, a), point(9, a), point(9, b), point(-9, b)], shape);
    if (part.length < 3) continue;
    const black = ((i % 2) + 2) % 2 === 0;
    const g = slab(part, () => thick, mix(0.94, 1.05, random()), random);
    out.push({ surface: black ? "stripeBlack" : "stripeWhite", geometry: toned(g, (_, y) => 0.76 + 0.24 * ease(0.08, 0.75, y)) });
  }
  // Paint has flaked off to the bare wood here and there, most of it low down and along the edges.
  const [x0, x1] = [Math.min(...shape.map((p) => p[0])), Math.max(...shape.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...shape.map((p) => p[1])), Math.max(...shape.map((p) => p[1]))];
  for (let i = 0; i < 5; i++) {
    const [px, py] = [random() < 0.6 ? (random() < 0.5 ? x0 : x1) : mix(x0, x1, random()), mix(y0, y1, random() ** 1.8)];
    const [rx, ry] = [mix(0.006, 0.02, random()), mix(0.02, 0.09, random())];
    const flake = clipped(Array.from({ length: 6 }, (_, k): V2 => [px + Math.cos((k / 6 + 0.25) * Math.PI * 2) * rx * mix(0.6, 1.2, random()), py + Math.sin((k / 6 + 0.25) * Math.PI * 2) * ry * mix(0.7, 1.2, random())]), shape);
    if (flake.length > 2) out.push({ surface: "woodGrey", geometry: put(slab(flake, () => 0.004, 0.92, random), [0, 0, thick - 0.002]) });
  }
  return out;
}

function sentryBox(): Drawn[] {
  const { x, z, side, ridge, gap, spring, peak, thick } = BOX;
  const out: Drawn[] = [];
  const add = (surface: SurfaceId, geometry: ReturnType<typeof box>, k = 1) => out.push({ surface, geometry: toned(geometry, k) });
  const foot = 0.1;
  const lean = 0.72;
  const wide = 0.27;
  // Each side is of three broad boards, and the stripes turn at every joint, as on a feather.
  const joints = [-z, -z + 0.41, -z + 0.79, z];
  let height = 0.05;
  for (let i = 0; i < 3; i++) {
    const [a, b] = [joints[i]!, joints[i + 1]!];
    const half = (b - a) / 2;
    const way = i % 2 ? -1 : 1;
    // A stripe leaves each joint at the height where the one before it came in.
    const middle = height + way * half * Math.tan(lean);
    height += way * 2 * half * Math.tan(lean);
    for (const s of [-1, 1]) {
      const face = painted([[-half + 0.003, foot], [half - 0.003, foot], [half - 0.003, side], [-half + 0.003, side]], -s * way * lean, wide * Math.cos(lean), middle * Math.cos(lean), thick * mix(0.94, 1.06, hash3(i, s, 2)), 10 + i + s * 4);
      out.push(...stand(face, [s * (x - thick), 0, (a + b) / 2], s * (Math.PI / 2)));
    }
  }
  // The back is plain boards, painted white once.
  for (const g of boards({ long: [-x + 0.02, x - 0.02], high: [foot, side], wide: [0.2, 0.28], thick: 0.035, seed: 3 })) out.push(...stand([{ surface: "stripeWhite", geometry: toned(g, (_, y) => 0.76 + 0.2 * ease(0.1, 0.8, y)) }], [0, 0, -z + 0.03], Math.PI));
  out.push(...stand([{ surface: "stripeWhite", geometry: put(slab([[-x + 0.02, side], [x - 0.02, side], [0, ridge - 0.02]], () => 0.035, 0.92, mulberry32(5)), [0, 0, 0]) }], [0, 0, -z + 0.03], Math.PI));
  // The front: a jamb at each side, and two boards that lean together over the opening. The stripes rise towards the middle.
  const roofAt = (px: number) => ridge - (Math.abs(px) / x) * (ridge - side);
  for (const s of [-1, 1] as const) {
    const flip = (shape: readonly V2[]): V2[] => (s > 0 ? [...shape] : [...shape].reverse().map(([a, b]): V2 => [-a, b]));
    const jamb = flip([[gap, foot], [x, foot], [x, roofAt(x)], [gap, spring]]);
    const over = flip([[gap, spring + 0.002], [x, roofAt(x) + 0.002], [0, ridge], [0, peak]]);
    out.push(...stand(painted(jamb, -s * lean, wide * Math.cos(lean), 0.02, thick, 30 + s), [0, 0, z - thick]));
    out.push(...stand(painted(over, s * 1.02, 0.2, 0.06, thick, 34 + s), [0, 0, z - thick]));
    // Corner posts behind, which everything is nailed to, and a batten on the opening's edge.
    for (const pz of [z - thick - 0.035, -z + 0.07]) add("woodGrey", put(hewn(0.07, side - 0.05, 0.07, 0.006, 0.002), [s * (x - thick - 0.036), (side + 0.05) / 2, pz]), 0.8);
    add("stripeBlack", put(hewn(0.03, spring - foot, thick + 0.03, 0.006, 0.0015), [s * (gap + 0.002), (spring + foot) / 2, z - thick / 2]), 1.1);
  }
  // Its lining is bare boards, dark with hands and shoulders.
  for (const s of [-1, 1]) for (const g of boards({ long: [-z + 0.06, z - 0.09], high: [0.09, side - 0.03], wide: [0.17, 0.24], thick: 0.014, plain: true, seed: 6 + s })) out.push(...stand([{ surface: "woodGrey", geometry: toned(g, (_, y) => 0.5 + 0.2 * ease(0.1, 1.4, y)) }], [s * (x - thick - 0.002), 0, 0], -s * (Math.PI / 2)));
  for (const g of boards({ long: [-x + 0.06, x - 0.06], high: [0.09, side + 0.05], wide: [0.17, 0.24], thick: 0.014, plain: true, seed: 9 })) out.push(...stand([{ surface: "woodGrey", geometry: toned(g, (_, y) => 0.45 + 0.17 * ease(0.1, 1.4, y)) }], [0, 0, -z + 0.032]));
  add("woodGrey", put(slab([[-x + 0.06, side + 0.04], [x - 0.06, side + 0.04], [0, ridge - 0.01]], () => 0.014, 0.6, mulberry32(8)), [0, 0, -z + 0.031]));
  // It stands on two skids, with a floor of boards.
  for (const s of [-1, 1]) add("woodGrey", put(hewn(0.12, 0.1, 2 * z + 0.14, 0.012, 0.004), [s * (x - 0.05), 0.05, 0]), 0.75);
  for (const s of [-1, 1]) add("woodGrey", put(hewn(2 * x - 0.2, 0.09, 0.08, 0.012, 0.003), [0, 0.046, s * (z - 0.03)]), 0.75);
  for (const g of boards({ long: [-x + 0.06, x - 0.06], high: [-z + 0.04, z - 0.02], way: "up", wide: [0.16, 0.24], thick: 0.03, seed: 12 })) add("woodGrey", put(g, [0, 0.07, 0], [-Math.PI / 2, 0, 0]), 0.72);
  // Two slopes of sheet iron over boards, wider than the box all round.
  const [out_, end] = [0.13, z + 0.13];
  const fall = (ridge - side) / x;
  const eave: V2 = [x + out_, side - out_ * fall + 0.03];
  for (const s of [-1, 1] as const) {
    const corner = (px: number, y: number, pz: number): V3 => [s * px, y, s * pz];
    // Anticlockwise from outside, the eaves first.
    const face = [corner(eave[0], eave[1], end), corner(eave[0], eave[1], -end), corner(0, ridge + 0.03, -end), corner(0, ridge + 0.03, end)];
    for (const g of cover(face, { wide: [0.4, 0.48], course: 1.2, thick: 0.02, seam: 0.022, spread: 0.05, seed: 20 + s })) add("sheetMetal", g, 0.95);
    const slope = Math.atan2(eave[1] - ridge - 0.03, eave[0]);
    const long = Math.hypot(eave[0], ridge + 0.03 - eave[1]);
    for (const e of [-1, 1]) add("stripeWhite", put(hewn(long, 0.085, 0.03, 0.006, 0.002), [(s * eave[0]) / 2, (eave[1] + ridge) / 2 - 0.028, e * (end - 0.03)], [0, 0, s * slope]), 0.95);
    add("woodGrey", put(box(long - 0.02, 0.022, 2 * end - 0.1), [(s * eave[0]) / 2, (eave[1] + ridge + 0.03) / 2 - 0.013, 0], [0, 0, s * slope]), 0.6);
  }
  add("sheetMetal", rod([0, ridge + 0.055, -end - 0.01], [0, ridge + 0.055, end + 0.01], 0.032, 0.032, 8, 0.003), 0.85);
  return out;
}

const guardPost: MadeThing = {
  id: "guard-post",
  name: "Sentry box",
  category: "building",
  settings: ["yard", "road", "field"],
  draw: sentryBox,
  body: [
    solid(-BOX.x, -BOX.gap, -BOX.z, BOX.z, BOX.ridge),
    solid(BOX.gap, BOX.x, -BOX.z, BOX.z, BOX.ridge),
    solid(-BOX.gap, BOX.gap, -BOX.z, -BOX.z + 0.08, BOX.ridge),
    solid(-BOX.gap, BOX.gap, -BOX.z + 0.08, BOX.z, 0.1),
  ],
  references: [
    { title: "Krátký, F. - Petrohrad - St Isaac náměstí (1896).jpg", maker: "František Krátký", year: "1896", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Kr%C3%A1tk%C3%BD,_F._-_Petrohrad_-_St_Isaac_n%C3%A1m%C4%9Bst%C3%AD_(1896).jpg", licence: "public domain", took: "The narrow box, its opening peaked like the gable, the striped boards round it, and the frame it stands on" },
    { title: "Sankt-Peterburg oldfoto 13610.jpg", maker: "General Alexander Nasvetevich", year: "1909", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:Sankt-Peterburg_oldfoto_13610.jpg", licence: "public domain", took: "The side of three broad boards, whose stripes turn at each joint, and the low roof" },
    { title: "Охранник.jpg", maker: "Шалин", year: "2008", collection: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/File:%D0%9E%D1%85%D1%80%D0%B0%D0%BD%D0%BD%D0%B8%D0%BA.jpg", licence: "CC BY-SA 3.0", took: "How the stripes run up round the opening, and the sheet metal roof, on a modern copy" },
  ],
  changed: "Fewer and wider stripes, and an opening wide enough for the game's figures.",
  guessed: "The lining, the floor and the plain back, which no photograph shows. Where the paint has worn off. That such a box stood in this country.",
};

// ---- The sleeping room.

const ROOM = { w: 8, d: 5, thick: 0.18, high: 2.7, door: { z: 0, w: 1.24, h: 2.1 } };
const WINDOWS: readonly Opening[] = [{ x: -1.32, y: 1.12, w: 0.84, h: 0.74 }, { x: 1.32, y: 1.12, w: 0.84, h: 0.74 }];
/** The beds: where the head of each stands, and which way its foot points. The last is unmade. */
const BED = { long: 1.92, wide: 0.78, high: 0.4, head: 0.86, foot: 0.6 };
interface Bed {
  x: number;
  z: number;
  foot: 1 | -1;
  unmade?: boolean;
}
const BEDS: readonly Bed[] = [
  { x: -2.75, z: -2.4, foot: 1 },
  { x: 0, z: -2.42, foot: 1, unmade: true },
  { x: 2.72, z: -2.39, foot: 1 },
  { x: -1.75, z: 2.42, foot: -1 },
  { x: 1.2, z: 2.4, foot: -1 },
];

/** An iron bed with its straw mattress, blanket and pillow, its head at the origin and its foot towards +z. */
function bed(seed: number, unmade: boolean): Drawn[] {
  const { long, wide, high, head, foot } = BED;
  const out: Drawn[] = [];
  const add = (surface: SurfaceId, geometry: ReturnType<typeof box>, k: number | ((x: number, y: number, z: number) => number) = 1) => out.push({ surface, geometry: toned(geometry, k) });
  const x = wide / 2;
  // Each end is one bent pipe with bars in it. Thicker than life, or it is lost from afar.
  for (const [z, top, n] of [[0.03, head, 3], [long - 0.03, foot, 3]] as const) {
    const pipe: V3[] = [[-x, 0, z], [-x, top * 0.5, z], [-x, top - 0.12, z], [-x + 0.035, top - 0.03, z], [-x + 0.12, top, z], [0, top + 0.004, z], [x - 0.12, top, z], [x - 0.035, top - 0.03, z], [x, top - 0.12, z], [x, top * 0.5, z], [x, 0, z]];
    add("ironWorn", bent(pipe, 0.02, 7, 34), 0.8);
    add("ironWorn", rod([-x, high - 0.06, z], [x, high - 0.06, z], 0.015, 0.015, 6), 0.8);
    for (let i = 1; i <= n; i++) add("ironWorn", rod([-x + (wide * i) / (n + 1), high - 0.06, z], [-x + (wide * i) / (n + 1), top - 0.005, z], 0.012, 0.012, 6), 0.8);
  }
  for (const s of [-1, 1]) add("ironWorn", put(box(0.03, 0.05, long - 0.06), [s * (x - 0.075), high - 0.07, long / 2]), 0.75);
  // The mattress sags a little in the middle, where somebody sleeps.
  const sag = (u: number, v: number) => 0.035 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
  const [mx, mz] = [x - 0.035, long - 0.1];
  const top = high + 0.1;
  const round = (t: number) => Math.min(1, Math.min(t, 1 - t) / 0.09);
  const over = (px: number, pz: number) => {
    const [u, v] = [(px + mx) / (2 * mx), (pz - 0.05) / (mz - 0.02)];
    const edge = Math.sqrt(1 - (1 - round(Math.min(1, Math.max(0, u)))) ** 2);
    return top - sag(u, v) - 0.05 * (1 - edge) + 0.008 * rolls(px * 4 + seed, pz * 3, seed);
  };
  add("linenCoarse", sheet(12, 18, (u, v) => { const [px, pz] = [mix(-mx, mx, u), mix(0.05, mz + 0.03, v)]; return [px, over(px, pz), pz]; }, { thick: 0.13 }), (_, y) => 0.72 + 0.28 * ease(high - 0.04, top - 0.05, y));
  const nap = (px: number, y: number) => 0.62 + 0.24 * ease(high - 0.1, top - 0.02, y) - 0.03 * rolls(px * 6, y * 6, seed);
  if (!unmade) {
    // Drawn flat over the mattress and hanging down both sides, a little lower on one.
    const hang = 0.17 + 0.05 * hash3(seed, 1, 1);
    const skew = 0.03 * (hash3(seed, 2, 1) - 0.5);
    add("woolCoarse", sheet(26, 20, (u, v) => {
      const across = mix(-mx - hang, mx + hang, u) + skew * v;
      const pz = mix(0.42 + 0.02 * rolls(u * 5, seed, 1), mz + 0.045, v);
      const px = Math.max(-mx - 0.025, Math.min(mx + 0.025, across));
      const down = Math.max(0, Math.abs(across) - mx - 0.01);
      const fold = 0.014 * Math.sin(pz * 11 + seed * 2) * ease(0, 0.14, down);
      return [px + Math.sign(across) * fold, (down > 0 ? over(Math.sign(px) * mx, pz) + 0.012 : over(px, pz) + 0.02) - down, pz];
    }, { thick: 0.014, flip: true }), nap);
    // Its upper edge is turned back once.
    add("woolCoarse", put(hewn(2 * mx + 0.05, 0.03, 0.16, 0.013, 0.006), [0, top + 0.02, 0.5]), 0.94);
  } else {
    // Thrown back towards the foot in a heap, with one corner on the floor.
    add("woolCoarse", sheet(30, 24, (u, v) => {
      const pz = mix(0.98, mz + 0.05, v) + 0.16 * (1 - v) * rolls(u * 2.2, 1, seed);
      const across = mix(-mx - 0.12, mx + 0.42, u);
      const down = Math.max(0, across - mx - 0.01) + Math.max(0, -across - mx - 0.01);
      const px = Math.max(-mx - 0.03, Math.min(mx + 0.04, across)) + (across > mx ? 0.05 * Math.sin(pz * 8) * ease(0, 0.2, down) : 0);
      const heap = 0.17 * Math.exp(-(((v - 0.16) / 0.15) ** 2)) * (0.55 + 0.45 * rolls(u * 3, 2, seed)) + 0.05 * Math.max(0, rolls(u * 4, v * 4, seed + 3)) + 0.07 * Math.exp(-(((v - 0.55 - 0.15 * u) / 0.1) ** 2));
      return [px, Math.max(0.03, over(Math.max(-mx, Math.min(mx, px)), pz) + 0.02 + heap * (down > 0 ? 1 - ease(0, 0.15, down) : 1) - down * (across > 0 ? 0.55 + 0.75 * v : 1)), pz];
    }, { thick: 0.016, flip: true }), nap);
  }
  const [px, turn] = unmade ? [0.08, 0.34] : [0.01 * (seed % 3), 0.03 * (hash3(seed, 4, 1) - 0.5)];
  add("linenCoarse", put(ball(0.3, [0.98, 0.24, 0.56], 0.07, 3, 2.2), [px, top + 0.055, 0.24], [0.1, turn, 0]), (_, y) => 1.02 + 0.12 * ease(top, top + 0.1, y));
  return out;
}

function sleepingRoom(): Drawn[] {
  const { w, d, thick, high, door } = ROOM;
  const [x, z] = [w / 2, d / 2];
  const out: Drawn[] = [];
  const doorway = (at: number): Opening => ({ x: at, y: 0, w: door.w, h: door.h });
  // The boards stand `lining` out from the frame of the wall, inside and out.
  const lining = 0.028;
  const side = (long: V2, top: number, holes: readonly Opening[], half: number, seed: number, light = 1): Drawn[] => [
    ...stand(wall({ long, high: [0, top], thick: thick - 2 * lining, holes, face: "wallCut", edge: "wallCut", reveal: "woodScrubbed", uneven: 0, cell: 0.6, seed }), [0, 0, -lining]),
    ...boards({ long, high: [0, top], holes, wide: [0.15, 0.23], thick: lining, tone: (a, b) => light * dusk(half, a, b), seed: seed + 1 }).map((g): Drawn => ({ surface: "woodPlank", geometry: put(g, [0, 0, -lining]) })),
    ...stand(boards({ long, high: [0, top], holes: holes.map((h) => ({ ...h, x: -h.x })), way: top === STUB ? "along" : "up", wide: [0.17, 0.26], thick: lining, plain: true, seed: seed + 2 }).map((g): Drawn => ({ surface: "woodGrey", geometry: g })), [0, 0, -thick + lining], Math.PI),
  ];
  out.push(...stand(side([-x - thick, x], high, WINDOWS, x, 200), [0, 0, -z]));
  out.push(...stand(side([-z, z], high, [doorway(-door.z)], z, 210), [-x, 0, 0], FACES.left));
  out.push(...stand(side([-z - thick, z], STUB, [doorway(door.z)], z, 220, 1.1), [x, 0, 0], FACES.right));
  out.push(...stand(side([-x - thick, x + thick], STUB, [], x, 230, 1.1), [0, 0, z], FACES.front));
  out.push(...plankFloor(w, d, "woodFloor", 240).map((f): Drawn => ({ ...f, geometry: toned(f.geometry, 0.76) })));
  // What is left of the ceiling: a rail along the walls, the cut ends of its joists, and the first of its boards lying on them.
  const plate = (long: V2) => ({ surface: "woodScrubbed" as const, geometry: put(hewn(long[1] - long[0], 0.13, 0.06, 0.01, 0.003), [(long[0] + long[1]) / 2, high - 0.2, 0.028]) });
  out.push(plateAt(plate([-x, x]), [0, 0, -z], 0), plateAt(plate([-z, z]), [-x, 0, 0], FACES.left));
  for (let i = 0; i <= 8; i++) out.push({ surface: "woodScrubbed", geometry: toned(put(hewn(0.11, 0.14, 0.36, 0.01, 0.004), [mix(-x + 0.1, x - 0.1, i / 8), high - 0.065, -z + 0.16]), 0.95) });
  for (const g of boards({ long: [-x, x], high: [0, 0.24], way: "along", wide: [0.11, 0.13], thick: 0.026, most: 4.4, seed: 244 })) out.push({ surface: "woodPlank", geometry: put(g, [0, high + 0.006, -z + 0.24], [-Math.PI / 2, 0, 0]) });
  for (const o of WINDOWS) {
    out.push(...stand(windowIn({ w: o.w, h: o.h, panes: [2, 2], frame: "woodScrubbed", pane: "glass", bar: 0.034, deep: 0.08 }), [o.x, o.y, -z - 0.05]));
    // A plain board round it, and a sill.
    for (const s of [-1, 1]) out.push({ surface: "woodScrubbed", geometry: put(hewn(0.1, o.h + 0.02, 0.025, 0.006, 0.002), [o.x + s * (o.w / 2 + 0.05), o.y + o.h / 2, -z + 0.012]) });
    out.push({ surface: "woodScrubbed", geometry: put(hewn(o.w + 0.24, 0.1, 0.027, 0.006, 0.002), [o.x, o.y + o.h + 0.055, -z + 0.013]) });
    out.push({ surface: "woodScrubbed", geometry: put(hewn(o.w + 0.26, 0.045, 0.15, 0.01, 0.002), [o.x, o.y - 0.015, -z + 0.04]) });
  }
  // Pegs in a board along the wall, between the windows and beside them.
  const pegs = (from: number, to: number) => {
    out.push({ surface: "woodScrubbed", geometry: put(hewn(to - from, 0.11, 0.03, 0.008, 0.002), [(from + to) / 2, 1.62, -z + 0.014]) });
    const n = Math.round((to - from) / 0.3);
    for (let i = 0; i < n; i++) {
      const px = from + ((i + 0.5) * (to - from)) / n + 0.02 * (hash3(i, from, 1) - 0.5);
      out.push({ surface: "woodDark", geometry: rod([px, 1.615, -z + 0.01], [px, 1.66, -z + 0.14], 0.017, 0.02, 7, 0.001) });
    }
  };
  pegs(-3.85, -2.05);
  pegs(-0.72, 0.72);
  pegs(2.05, 3.85);
  BEDS.forEach((b, i) => out.push(...stand(bed(i + 1, b.unmade ?? false), [b.x, 0.02, b.z], b.foot > 0 ? 0 : Math.PI)));
  const leaf = (seed: number) => doorLeaf({ w: door.w - 0.22, h: door.h - 0.13, kind: "boards", surface: "woodScrubbed", seed });
  out.push(...doorIn("left", x, door.z, door.w, door.h, thick, leaf(4), "woodScrubbed", "woodScrubbed"), ...doorIn("right", x, door.z, door.w, door.h, thick, leaf(5), "woodScrubbed", "woodScrubbed"));
  return out;
}
const plateAt = (d: Drawn, at: V3, yaw: number): Drawn => stand([d], at, yaw)[0]!;

const { w: W, d: D, thick: T, door: DOOR } = ROOM;
const barrackRoom: MadeThing = {
  id: "barrack-room",
  name: "Soldiers' sleeping room",
  category: "building",
  settings: ["house"],
  draw: sleepingRoom,
  states: {
    shut: { label: "Both doors shut" },
    open: { label: "The left door open", parts: { "door-left": swung("left", W / 2, DOOR.z, DOOR.w) }, seconds: 1.2 },
    both: { label: "Both doors open", parts: { "door-left": swung("left", W / 2, DOOR.z, DOOR.w), "door-right": swung("right", W / 2, DOOR.z, DOOR.w) }, seconds: 1.2 },
  },
  body: [
    ...wallBody(-W / 2 - T, W / 2 + T, [-D / 2 - T, -D / 2], BLOCKS),
    ...wallBody(-W / 2 - T, W / 2 + T, [D / 2, D / 2 + T], BLOCKS),
    ...wallBody(-D / 2, D / 2, [-W / 2 - T, -W / 2], BLOCKS, [[DOOR.z, DOOR.w - 0.2]], true),
    ...wallBody(-D / 2, D / 2, [W / 2, W / 2 + T], BLOCKS, [[DOOR.z, DOOR.w - 0.2]], true),
    ...BEDS.map((b) => solid(b.x - BED.wide / 2 - 0.02, b.x + BED.wide / 2 + 0.02, Math.min(b.z, b.z + b.foot * BED.long), Math.max(b.z, b.z + b.foot * BED.long), 0.54)),
    ...leafBody("left", W / 2, DOOR.z, DOOR.w, ["shut"], ["open", "both"]),
    ...leafBody("right", W / 2, DOOR.z, DOOR.w, ["shut", "open"], ["both"]),
  ],
  references: [
    { title: "Kaitseväe [Värska] laagri kasarmu sisevaade. (AM F 27111:1)", maker: "maker not stated", year: "about 1930–1940", collection: "Eesti Ajaloomuuseum", url: "https://www.muis.ee/museaalview/2040750", licence: "CC BY 4.0", took: "The rows of low iron beds with dark blankets and pale pillows, the upright plank walls and the plank ceiling" },
  ],
  changed: "Five beds stand for a long hall of them, with wider ways between. Only the edge of the ceiling is left. The bed ends are thicker than life.",
  guessed: "The pegs, the two windows and the doors. The colours, since the photograph is grey. The room is some decades later than the sentry box.",
};

export default [guardPost, barrackRoom] satisfies MadeThing[];
