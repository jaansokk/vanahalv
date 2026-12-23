// A granary, an open shelter and a log barn in a row under one long, low roof, as they stood along
// one side of a closed Seto farmyard. It follows the row of the Vanatalo farm of Lõkova village and
// the granary, shelter and barn pages of the booklet on Seto farm architecture; `about` below has
// every source and what was taken from it. Pending an expert's review, like every heritage asset:
// never for villains.
//
// The yard side faces +z, the granary stands at -x and the barn at +x. A bay with a raised platform
// and a ladder joins the granary to the shelter, and its door opens off that platform.

import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry, Matrix4, TorusGeometry, Vector2, Vector3 } from "three";
import { roofHeightAt, roofOver, type Box, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { type BuildingAbout, type BuildingPart, type WalkIn } from "./building";
import type { Drawing } from "./coverings";
import { block, board, box, merged, rod, tint, varied } from "./shapes";
import type { SurfaceName } from "./surfaces";

const VANATALO = "Vanatalo farm, Lõkova village";
const PAIKEN = "Leon-Hannes Paiken, 1979";
const LINDUNEN = "Vahur Lindunen, 1979";
const NONE = "Licence: none stated";
const NC = "CC BY-NC 4.0";
const muis = (n: number) => `https://www.muis.ee/museaalview/${n}`;
const negative = (title: string, number: string, page: number, creator: string, took: string) => ({ title: `${title}, ${VANATALO}, Estonian Open Air Museum, EVM N ${number}`, creator, url: muis(page), licence: NONE, took });
const drawing = (title: string, number: string, page: number, creator: string, took: string) => ({ title: `${title}, Estonian National Museum, ERM EJ ${number}`, creator, url: muis(page), licence: NC, took });

const about: BuildingAbout = {
  name: "Granary, open shelter and barn in a row",
  follows: "It follows the granary, shelter and barn that stood in one row on the Vanatalo farm in Lõkova village, Setomaa. The museum dates the farm to about 1900. The row was measured and taken down in 1979, and a copy of it stands in the Estonian Open Air Museum. The bins and some of the goods follow other farms, mostly outside Setomaa.",
  settings: ["yard"],
  references: [
    { title: "Setu talu: measured drawing of the street front, Estonian Open Air Museum", creator: "Maker not stated", url: "https://evm.ee/ekspositsioon/louna-eesti/setu-talu", licence: NONE, took: "The row's width, the slope of its roof, the heights of its walls, eaves and ridge, and how far the eaves stand out." },
    negative("The whole row and the yard's gate wall, seen from the yard", "264:13", 2918855, LINDUNEN, "The order of the three parts, their share of the length, the one long roof and the beam ends under the eaves."),
    negative("Granary and shelter, where they join in the yard wall", "263:80", 2917882, PAIKEN, "The bay beside the granary, the thick squared post with its short beam and brace, the long logs it carries, and the hook of the gate."),
    negative("The same joint, its upper part", "263:25", 2917364, PAIKEN, "How the post, the short beam and the long logs meet."),
    negative("Granary, the side of the stair bay and the end of the ladder to the upper floor", "263:73", 2918035, PAIKEN, "The ladder with flat treads that goes up from the bay."),
    negative("The row with its roof covering off", "264:29", 2919510, LINDUNEN, "The pairs of rafters with their collar beams."),
    negative("The laths being taken off", "264:16", 2918913, LINDUNEN, "The poles that carry the covering and run out over the gable."),
    negative("The row's left end", "264:15", 2918899, LINDUNEN, "The granary's log gable with its small vent, and the stones and the dark gap under its walls."),
    negative("The row's back wall", "263:6", 2916591, PAIKEN, "The shelter's back wall: a bay of upright boards, then logs let into posts, up to the barn's corner."),
    { title: "Setu farm (Estonian Open Air Museum).03", creator: "Nenea hartia, 2023", url: "https://commons.wikimedia.org/wiki/File:Setu_farm_(Estonian_Open_Air_Museum).03.jpg", licence: "CC BY-SA 4.0", took: "The barn's end towards the street: a low footing of fieldstones and a log gable with no opening." },
    { title: "Seto farm architecture, a booklet, pages 36 to 39, 50 and 51", creator: "Ahto Raudoja, 2014", url: "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf", licence: NONE, took: "The bins in two steps along the end wall and their heights, the platform before the granary's door, the low door that opens inward, the barn without a ceiling, its board floor, its high sill and its loose logs, and that a shelter's front was open or had a gate." },
    drawing("Bins in the granary of the Nurga farm", "219:19", 678419, "Hillar Jaanus and Mati Ruljand, 1960", "Bins of planks across the end wall under a ceiling beam."),
    drawing("A grain bin of the Kaniku farm, Tõravere", "234:113", 684452, "Gennadi Leontjev, 1961", "Planks slid into grooved posts."),
    { title: "Grain bin in the granary of the Kotkari farm, Suure-Rõude, Estonian Open Air Museum, EVM N 63:59", creator: "Fredi-Armand Tomps, 1960", url: muis(2104353), licence: NONE, took: "The partitions and the board lid." },
    drawing("Inside the granary of the Moloka farm, Akste", "210:33", 678276, "Eha Pajuste, 1960", "The sacks, the stave barrel and the board floor, and how they stand along the walls."),
    drawing("Groats chest in the granary of the Rusi farm, Karula", "188:127", 657813, "Eve Oruvee, 1959", "The plain chest with a flat lid."),
    { title: "Külimit, a grain measure, A. H. Tammsaare Museum at Vargamäe, AT _ 222 E 3", creator: "Maker and year not stated", url: muis(3425135), licence: "Public domain", took: "The measure's shape and size: a round of bent aspen, 14 cm high and 100 cm round." },
    drawing("One-horse wooden cart, drawn in the Alytus museum, Lithuania", "607:36", 3835249, "Lilian Kalvo, 1965", "The cart's measures: its body, wheels, sloping ladder sides and shafts."),
    drawing("A cart from Setomaa", "6:17", 617498, "Juhan Vasar, 1923", "That a cart of this kind was used in Setomaa, and the ends of its shafts."),
    { title: "Sledge, a model, Estonian National Museum, ERM A 392:14", creator: "Jaan Tilgor, 1927 to 1933", url: muis(588006), licence: "Public domain", took: "The sledge's bent runners, posts, rails and slats." },
    drawing("Harrow from Lõkova", "6:19", 617485, "Juhan Vasar, 1923", "The harrow's two side beams, three crossbars and teeth."),
    { title: "Wooden spade, Estonian National Museum, ERM A 569:45", creator: "Maker and year not stated", url: muis(470863), licence: "Public domain", took: "The spade's narrow wooden blade." },
  ],
  changed: [
    "The shelter's yard side is open. In 1979 a two-leaved gate about 2.3 m wide closed its first bay, and logs filled the two bays beside it to the top. Here the first bay is 2.7 m wide with no gate, and one bay of 2.5 m has only its four lowest logs. The booklet says that such a shelter was either open or had a gate.",
    "The granary's door is 1.05 m wide and 1.55 m high. The booklet's doors are small, some of them square, and a wider one lets a player in without bending the way.",
    "The granary's inside is 4.95 m by 6.15 m, or 30 m², the most the booklet gives.",
    "The second light in the granary is the small barred window that the real one has in its yard wall. The light through it is stronger than so small a window would give.",
    "The barn gets its second light from a gap one log high under the eaves in its back wall, 1.6 m long. The booklet says only that a barn's logs lay loose, with no moss between them. A third light stands for what came in through those gaps on the yard side, which are not cut into the wall.",
    "The barn's door opens inward, as all doors in the game do. A real one opened outward.",
    "The barn's sill is one log high rather than two, with three stones before it, so that a child can step over it.",
    "The small board door in the shelter's back wall is left out.",
    "The bins stand 1.06 m high behind and 42 cm in front, within the booklet's measures.",
    "The harrow stands on its side beams without its runners.",
  ],
  guessed: [
    "The length of each part, estimated from the photographs: 5.2 m, 7.4 m and 5.8 m between the walls' middles.",
    "Which way round the granary's door and its ladder stand in the bay, and the small door at the ladder's top.",
    "The inside of all three rooms, since no picture shows them. The bins stand where the booklet puts them.",
    "The gables over the walls on both sides of the shelter.",
    "The stamped earth in the shelter.",
    "The scoop, the rake, the fork, the sheaves and how high the hay lies.",
    "The four small lanterns with a candle, which burn by day too, and where they hang and stand.",
    "The colours of the grain, the hay and the earth.",
  ],
  tooNew: "A shingle roof on a granary, which came in the 1920s and 1930s. Give it thatch. Nothing else in it is newer than 1900 as far as the sources say, but its two-storey granary may be too grand for 1875.",
};

const log = { diameter: 0.25, rise: 0.225, overhang: 0.28 };
const R = log.diameter / 2;
/** The lines of the walls: the row's ends and the two walls between, then its back and its yard side. */
const [WEST, GRANARY, BARN, EAST] = [-9.2, -4, 3.4, 9.2];
const [BACK, FRONT] = [-3.2, 3.2];
const FLOOR = { granary: 0.6, shelter: 0.04, barn: 0.48 };
/** The platform the granary's door opens off. */
const STAGE = { x: [GRANARY + R, -2.7], z: [-1.9, 2.6], top: 0.58 } as const;
/** The posts that carry the shelter's front. The first is the thick one that joins it to the granary. */
const POSTS = [
  { x: -2.55, thick: 0.34 },
  { x: 0.45, thick: 0.28 },
] as const;
/** The posts of the shelter's back wall. */
const BACK_POSTS = [-2.6, 0.4] as const;
/** Where the shelter's two top logs begin, on the posts. */
const BEAM = 2.6;

const door = { from: 0.9, to: 1.95, bottom: 0.71, top: 2.26 };
const upper = { from: -1.5, to: -0.7, bottom: 3.41, top: 4.51 };
const barnDoor = { from: 7.3, to: 8.35, bottom: 0.6, top: 2.15 };
const window = { from: -5.55, to: -4.95, bottom: 1.5, top: 2.15 };
const hatch = { from: 6.8, to: 8.4, bottom: 2.4, top: 2.6 };
const vent = { from: -0.13, to: 0.13, bottom: 4.3, top: 4.52 };
const JAMB = 0.1;

const long = { axis: "x", base: 0.35, courses: 12, offset: 0 } as const;
const cross = { axis: "z", from: BACK, to: FRONT, base: 0.35, courses: 11, offset: 0.5, gable: true } as const;
const bay = { axis: "x", base: 0.125, offset: 0, ends: [false, false] as [boolean, boolean] } as const;
/** Where the shelter's logs begin and end, against the log ends of the granary and the barn. */
const [BAY0, BAY1] = [GRANARY + log.overhang, BARN - log.overhang];
const wide = (o: { from: number; to: number; bottom: number; top: number }) => ({ ...o, from: o.from - JAMB, to: o.to + JAMB });

const granary = {
  back: { ...long, at: BACK, from: WEST, to: GRANARY } as Wall,
  front: { ...long, at: FRONT, from: WEST, to: GRANARY, openings: [window] } as Wall,
  west: { ...cross, at: WEST, openings: [vent] } as Wall,
  east: { ...cross, at: GRANARY, openings: [wide(door), upper] } as Wall,
};
const barn = {
  back: { ...long, at: BACK, from: BARN, to: EAST, openings: [hatch] } as Wall,
  front: { ...long, at: FRONT, from: BARN, to: EAST, openings: [wide(barnDoor)] } as Wall,
  west: { ...cross, at: BARN } as Wall,
  east: { ...cross, at: EAST } as Wall,
};
const beam = (at: number): Wall => ({ ...bay, at, from: BAY0, to: BAY1, base: BEAM, courses: 2 });

const fitted = roofOver([...Object.values(granary), ...Object.values(barn)], log, { overhang: 1.15, pitch: 0.857, gablet: 1, thatch: 0.3 });
/** The roof, whose gables stand out less than its eaves. */
const roof: Roof = { ...fitted, length: EAST - WEST + 2 * 0.95 };
const pitch = (roof.ridge - roof.eave) / (roof.depth / 2);
const slant = Math.atan(pitch);
const under = (x: number, z: number) => roofHeightAt(roof, x, z) ?? roof.eave;

// Shapes used more than once.

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const span = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number]): Box => ({ min: [x[0], y[0], z[0]], max: [x[1], y[1], z[1]] });
const boxed = (b: Box) => ({ at: [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2] as Point, size: [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]] as Point });
const plank = (b: Box, amount = 0.16) => varied(box(b), [b.min[0] + b.max[1], b.min[1], b.min[2] + b.max[0]], amount);
const draw = (surface: SurfaceName, parts: readonly BufferGeometry[]): Drawing => ({ surface, geometry: merged(parts) });
const chance = (seed: number, i: number, k = 0) => hash3(seed * 7.13 + i * 1.31, k * 2.17 + 0.5, seed + i * 0.77);
const between = (a: number, b: number, t: number) => a + (b - a) * t;
const moved = (g: BufferGeometry, at: Point, yaw = 0) => g.applyMatrix4(new Matrix4().makeRotationY(yaw).setPosition(...at));

/** Boards side by side over a floor, along `axis`, with open joints. Each is of its own width and tone, and some are of two lengths. */
function boardFloor(area: { x: readonly [number, number]; z: readonly [number, number] }, axis: "x" | "z", top: number, thick: number, wideFrom: number, wideTo: number, seed: number): BufferGeometry[] {
  const [along, over] = axis === "x" ? [area.x, area.z] : [area.z, area.x];
  const out: BufferGeometry[] = [];
  let at = over[0];
  for (let i = 0; at < over[1] - 0.02; i++) {
    let end = Math.min(over[1], at + between(wideFrom, wideTo, chance(seed, i)));
    if (over[1] - end < 0.1) end = over[1];
    const cut = between(along[0], along[1], i % 2 ? 0.36 : 0.64) + (chance(seed, i, 1) - 0.5) * 0.3;
    const lengths = along[1] - along[0] > 3 ? [[along[0], cut - 0.004] as const, [cut + 0.004, along[1]] as const] : [along];
    for (const [k, l] of lengths.entries()) {
      const y = top - chance(seed, i, 3 + k) * 0.008;
      const strip = [at + 0.005, end - 0.005] as const;
      out.push(tint(box(axis === "x" ? span(l, [y - thick, y], strip) : span(strip, [y - thick, y], l)), 0.8 + 0.4 * chance(seed, i, 5 + k)));
    }
    at = end;
  }
  return out;
}

/** Ground or a heap: a grid whose height `at` gives, with its sides drawn down to `foot`. */
function heap(area: { x: readonly [number, number]; z: readonly [number, number] }, cells: readonly [number, number], foot: number, at: (x: number, z: number) => number, tone: (x: number, z: number) => number = () => 1): BufferGeometry {
  const [nx, nz] = cells;
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const put = (x: number, y: number, z: number, c: number) => {
    pos.push(x, y, z);
    col.push(c, c, c);
    return pos.length / 3 - 1;
  };
  const X = (i: number) => between(area.x[0], area.x[1], i / nx);
  const Z = (k: number) => between(area.z[0], area.z[1], k / nz);
  for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) put(X(i), at(X(i), Z(k)), Z(k), tone(X(i), Z(k)));
  const id = (i: number, k: number) => k * (nx + 1) + i;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) index.push(id(i, k), id(i, k + 1), id(i + 1, k + 1), id(i, k), id(i + 1, k + 1), id(i + 1, k));
  const side = (list: readonly (readonly [number, number])[]) => {
    const pairs = list.map(([i, k]) => [put(X(i), at(X(i), Z(k)), Z(k), tone(X(i), Z(k)) * 0.9), put(X(i), foot, Z(k), tone(X(i), Z(k)) * 0.75)] as const);
    for (let j = 0; j + 1 < pairs.length; j++) index.push(pairs[j]![0], pairs[j]![1], pairs[j + 1]![1], pairs[j]![0], pairs[j + 1]![1], pairs[j + 1]![0]);
  };
  const run = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
  side(run(nx).map((i) => [i, nz] as const));
  side(run(nx).reverse().map((i) => [i, 0] as const));
  side(run(nz).map((k) => [0, k] as const));
  side(run(nz).reverse().map((k) => [nx, k] as const));
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Soft lumps: waves of several lengths, about -1 to 1. */
const lumps = (x: number, z: number, size: number) => (Math.sin(x / size + 1.3 * Math.sin(z / size)) + Math.sin(z / (size * 0.8) + 2.1 + Math.sin(x / (size * 1.7))) + 0.6 * Math.sin((x + z) / (size * 0.43))) / 2.6;

/** Thin stalks strewn over an area: flat blades, each lying its own way at the height `at` gives. */
function stalks(count: number, area: { x: readonly [number, number]; z: readonly [number, number] }, at: (x: number, z: number) => number, seed: number, length = 0.22, lift = 0.012): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = between(area.x[0], area.x[1], chance(seed, i, 1));
    const z = between(area.z[0], area.z[1], chance(seed, i, 2));
    const turn = chance(seed, i, 3) * Math.PI;
    const half = (length * (0.5 + chance(seed, i, 4))) / 2;
    const [dx, dz] = [Math.cos(turn) * half, Math.sin(turn) * half];
    const [wx, wz] = [-Math.sin(turn) * 0.006, Math.cos(turn) * 0.006];
    const [ya, yb] = [at(x - dx, z - dz) + lift, at(x + dx, z + dz) + lift + 0.03 * chance(seed, i, 5)];
    // On a steep side a blade would show its edge.
    if (Math.abs(ya - yb) > 0.1) continue;
    for (const p of [[x - dx - wx, ya, z - dz - wz], [x + dx + wx, yb, z + dz + wz], [x + dx - wx, yb, z + dz - wz], [x - dx - wx, ya, z - dz - wz], [x - dx + wx, ya, z - dz + wz], [x + dx + wx, yb, z + dz + wz]]) pos.push(...(p as Point));
    const c = 0.85 + 0.6 * chance(seed, i, 6);
    for (let k = 0; k < 6; k++) col.push(c, c, c * 0.95);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

/** A round thing turned from its outline, each point a radius and a height. */
const turned = (outline: readonly (readonly [number, number])[], segments = 16) => new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), segments);

/** Granite in its own colour, stone by stone: mostly grey, some brown-grey, a few a little pink. */
function granite(g: BufferGeometry, at: Point): BufferGeometry {
  const pick = hash3(at[0] * 1.7, at[1] + 3.1, at[2] * 1.3);
  const k = 0.4 + 0.26 * hash3(at[2], at[0], 5.7);
  const [r, gr, b] = pick < 0.6 ? [1, 0.99, 0.96] : pick < 0.88 ? [1, 0.91, 0.8] : [1.08, 0.88, 0.82];
  const n = g.getAttribute("position").count;
  return g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => k * [r, gr, b][i % 3]!), 3));
}

/** A fieldstone: a ball pressed and dented, no two alike. */
function stone(at: Point, size: Point, seed: number): BufferGeometry {
  const g = turned([[0, -1], [0.5, -0.87], [0.87, -0.5], [1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1]], 9);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.13 * lumps(x * 1.3 + seed * 3.7, z * 1.3 + y + seed, 0.6);
    p.setXYZ(i, x * k * size[0], y * k * size[1], z * k * size[2]);
  }
  g.computeVertexNormals();
  return granite(moved(g, at, Math.sin(seed * 2.4) * 3), at);
}

/** A broad stone with a flat top, about as large as the box `b`, for a step. */
function slab(b: Box, seed: number): BufferGeometry {
  const g = turned([[0.9, 0], [1, 0.3], [1, 0.78], [0.97, 0.93], [0.9, 1], [0, 1]], 28);
  const p = g.getAttribute("position");
  const half = [(b.max[0] - b.min[0]) / 2 + 0.05, b.max[1] - b.min[1], (b.max[2] - b.min[2]) / 2 + 0.02] as const;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const r = Math.hypot(x, z);
    // Squarer than round, with an uneven edge.
    const square = r < 1e-6 ? 0 : 1 / (Math.abs(x / r) ** 5 + Math.abs(z / r) ** 5) ** 0.2;
    const k = square * (1 + 0.05 * lumps(x + seed * 2.3, z + seed, 0.35));
    p.setXYZ(i, x * k * half[0], y * half[1], z * k * half[2]);
  }
  g.computeVertexNormals();
  const at: Point = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2];
  return granite(moved(g, at), [at[0] + seed, seed, at[2]]);
}

/** A row of fieldstones under a wall, from `a` to `b` along its axis, their tops at `top`. */
function footing(axis: "x" | "z", at: number, a: number, b: number, top: number, seed: number): BufferGeometry[] {
  const out: BufferGeometry[] = [box(axis === "x" ? span([a, b], [0, top], [at - 0.08, at + 0.08]) : span([at - 0.08, at + 0.08], [0, top], [a, b]))];
  tint(out[0]!, 0.36);
  for (let s = a, i = 0; s < b - 0.06; i++) {
    const w = Math.min(b - s, between(0.2, 0.72, chance(seed, i)));
    const c = s + w / 2;
    const y = top * between(0.36, 0.56, chance(seed, i, 1));
    const deep = between(0.17, 0.23, chance(seed, i, 2));
    const size: Point = axis === "x" ? [w * 0.6, (top - y) * 0.94, deep] : [deep, (top - y) * 0.94, w * 0.6];
    out.push(granite(moved(stone([0, 0, 0], size, 0), axis === "x" ? [c, y, at] : [at, y, c]), [c, i, at]));
    s += w;
  }
  return out;
}

/** The pole on a long wall that closes it up to the roof's covering. */
const plate = (z: number, a: number, b: number) => tint(rod(V(a, under(0, z) - 0.078, z), V(b, under(0, z) - 0.078, z), 0.1, 8), 0.9);

/** The two rafters in a log gable, over its logs' cut ends and up to the covering. */
function gableRafters(x: number): BufferGeometry[] {
  const r = 0.165;
  // Their middles lie under the roof's underside by a little less than their radius.
  const drop = (r - 0.04) / Math.cos(slant);
  return [1, -1].map((s) => tint(rod(V(x, under(x, 0) - drop - 3.6 * pitch, s * 3.6), V(x, under(x, 0) - drop + 0.02, 0), r, 8), 0.88));
}

/** Upright posts beside a doorway, that its logs are tongued into, and a worn plank on its sill. */
function doorCase(o: Panel): BufferGeometry[] {
  const at = (from: number, to: number, bottom: number, top: number, out: number): Box => (o.axis === "x" ? span([from, to], [bottom, top], [o.at - out, o.at + out]) : span([o.at - out, o.at + out], [bottom, top], [from, to]));
  return [
    plank(at(o.from - JAMB, o.from, o.bottom - 0.02, o.top + 0.02, 0.15)),
    plank(at(o.to, o.to + JAMB, o.bottom - 0.02, o.top + 0.02, 0.15)),
    tint(box(at(o.from, o.to, o.bottom - 0.06, o.bottom, 0.14)), 1.15),
  ];
}

// The doorways.

const granaryDoor: Panel = { axis: "z", at: GRANARY, facing: 1, ...door };
const barnPanel: Panel = { axis: "x", at: FRONT, facing: 1, ...barnDoor };
const open = (from: number, to: number): Panel => ({ axis: "x", at: FRONT, facing: 1, from, to, bottom: FLOOR.shelter, top: BEAM - 0.2 });
const [first, second] = POSTS;

// The bins, against the granary's end wall: a low front part and a high back part, in four.

const BINS = {
  wall: WEST + R - 0.01,
  high: WEST + R + 0.8,
  low: WEST + R + 1.32,
  tops: { low: FLOOR.granary + 0.42, high: FLOOR.granary + 1.06 },
  splits: [BACK + R + 0.05, -1.55, 0.02, 1.5, FRONT - R - 0.05],
  /** How high the grain stands in each, over the floor, at the wall. One is empty. */
  grain: [0.78, 0.92, 0.6, 0],
  thick: 0.07,
};

function bins(): Drawing[] {
  const f = FLOOR.granary;
  const wood: BufferGeometry[] = [];
  const grain: BufferGeometry[] = [];
  const t = BINS.thick;
  const post = (x: number, z: number, top: number) => wood.push(varied(box(span([x - 0.065, x + 0.065], [f, top + 0.05], [z - 0.065, z + 0.065])), [x, top, z], 0.12));
  BINS.splits.forEach((z, i) => {
    post(BINS.high, z, BINS.tops.high);
    post(BINS.low, z, BINS.tops.low);
    if (i === 0 || i === BINS.splits.length - 1) return;
    // The partition, high behind and low in front, of planks let into the posts and the wall.
    for (let k = 0; k < 5; k++) {
      const [y0, y1] = [f + k * 0.212, f + (k + 1) * 0.212 - 0.006];
      wood.push(plank(span([BINS.wall, BINS.high - 0.06], [y0, y1], [z - 0.025, z + 0.025])));
      if (k < 2) wood.push(plank(span([BINS.high + 0.06, BINS.low - 0.06], [y0, y1 - 0.004], [z - 0.025, z + 0.025])));
    }
  });
  for (let i = 0; i < 4; i++) {
    const [z0, z1] = [BINS.splits[i]! + 0.06, BINS.splits[i + 1]! - 0.06];
    // Thick hewn planks, one on another. The lowest of the high part stands off the floor, and the grain runs out under it.
    const row = (x: number, from: number, to: number, n: number, seed: number) => {
      let y = from;
      for (let k = 0; k < n; k++) {
        const next = k === n - 1 ? to : y + ((to - from) / n) * between(0.88, 1.12, chance(seed + i, k));
        const bulge = (chance(seed + i, k, 2) - 0.5) * 0.016;
        wood.push(tint(box(span([x - t / 2 + bulge, x + t / 2 + bulge], [y + 0.003, next - 0.003], [z0, z1])), 0.82 + 0.36 * chance(seed + i, k, 3)));
        y = next;
      }
    };
    row(BINS.high, f + 0.16, BINS.tops.high, 4, 3);
    row(BINS.low, f, BINS.tops.low, 2, 9);
    const level = BINS.grain[i]!;
    if (!level) continue;
    const tone = [0.9, 1.05, 0.72, 1][i]!;
    const speck = (x: number, z: number) => tone * (0.9 + 0.2 * hash3(x, z, i));
    grain.push(heap({ x: [BINS.wall, BINS.high - t / 2], z: [z0, z1] }, [8, 14], f, (x, z) => f + level - 0.12 * ((x - BINS.wall) / 0.8) + 0.025 * lumps(x, z, 0.16), speck));
    grain.push(heap({ x: [BINS.high - t / 2, BINS.low - t / 2], z: [z0, z1] }, [6, 14], f, (x, z) => f + 0.34 - 0.12 * ((x - BINS.high) / 0.5) + 0.015 * lumps(x, z, 0.13), speck));
  }
  // A lid lies on the second bin, and the fourth's leans open on the wall behind it.
  const lid = (z0: number, z1: number) => [
    ...boardFloor({ x: [0, 0.86], z: [z0, z1] }, "z", 0.03, 0.028, 0.18, 0.26, 21),
    ...[0.18, 0.82].map((k) => tint(box(span([0.05, 0.8], [0.03, 0.06], [between(z0, z1, k) - 0.04, between(z0, z1, k) + 0.04])), 0.95)),
  ];
  const [, b, c, d, e] = BINS.splits as [number, number, number, number, number];
  wood.push(...lid(b + 0.03, c - 0.03).map((g) => g.translate(BINS.wall + 0.02, BINS.tops.high + 0.051, 0)));
  wood.push(...lid(d + 0.05, e - 0.05).map((g) => g.applyMatrix4(new Matrix4().makeRotationZ(1.42).setPosition(BINS.wall + 0.18, BINS.tops.high - 0.02, 0))));
  return [draw("dryWood", wood), draw("grain", grain)];
}

/** A round measure of bent wood, `r` across its half and `h` high, as the museum's külimit. */
const measure = (r: number, h: number) => tint(turned([[0, 0], [r, 0], [r, h], [r - 0.012, h], [r - 0.012, 0.014], [0, 0.014]], 22), 1.12);

/** A scoop cut from one piece, its bowl along +x from the origin. */
const scoop = () => [
  moved(new CylinderGeometry(0.055, 0.045, 0.17, 10, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), [0.085, 0.05, 0]),
  rod(V(0, 0.045, 0), V(-0.16, 0.075, 0), 0.014, 6, 0.018),
  block([0.012, 0.055, 0.09], [0, 0.03, 0]),
];

/** A full sack that stands by itself, tied at its neck. */
function sack(at: Point, size: number, seed: number): BufferGeometry[] {
  const g = turned([[0, 0], [0.21, 0.0], [0.27, 0.06], [0.29, 0.2], [0.285, 0.36], [0.25, 0.5], [0.16, 0.6], [0.075, 0.64], [0.06, 0.66], [0.11, 0.7], [0.12, 0.73], [0.03, 0.71]], 16);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.13 * lumps(x * 2 + seed, z * 2 + y * 2 + seed * 3, 0.22);
    p.setXYZ(i, x * k * size, y * size, z * k * 0.86 * size);
  }
  g.computeVertexNormals();
  return [varied(moved(g, at, seed * 1.7), at, 0.14)];
}

/** A stave tub or barrel with wooden hoops. */
function barrel(at: Point, r: number, h: number, seed: number): BufferGeometry[] {
  const n = 15;
  const staves = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    const w = (2 * Math.PI * r) / n - 0.004;
    return varied(block([w, h, 0.026], [Math.sin(a) * r, h / 2, Math.cos(a) * r], [0, a, 0]), [i, seed, r], 0.16);
  });
  const hoops = [0.16, 0.8].map((k) => tint(turned([[r + 0.013, h * k - 0.022], [r + 0.026, h * k - 0.02], [r + 0.026, h * k + 0.02], [r + 0.013, h * k + 0.022]], 20), 0.7));
  const lid = tint(new CylinderGeometry(r - 0.012, r - 0.012, 0.025, 18).translate(0, h - 0.04, 0), 0.92);
  return [...staves, ...hoops, lid].map((g) => moved(g, at));
}

function stores(): Drawing[] {
  const f = FLOOR.granary;
  const z = BACK + R;
  const chest = (x0: number, x1: number, deep: number, h: number): BufferGeometry[] => [
    ...[0, 1].flatMap((k) => [plank(span([x0, x1], [f + 0.07 + (k * (h - 0.1)) / 2, f + 0.066 + ((k + 1) * (h - 0.1)) / 2], [z + 0.06 + deep - 0.03, z + 0.06 + deep]))]),
    plank(span([x0, x0 + 0.03], [f, f + h - 0.03], [z + 0.06, z + 0.029 + deep])),
    plank(span([x1 - 0.03, x1], [f, f + h - 0.03], [z + 0.06, z + 0.029 + deep])),
    plank(span([x0 + 0.03, x1 - 0.03], [f + 0.07, f + h - 0.03], [z + 0.06, z + 0.09])),
    tint(box(span([x0 - 0.03, x1 + 0.03], [f + h - 0.028, f + h + 0.004], [z + 0.03, z + 0.1 + deep])), 1.1),
  ];
  return [
    draw("sacking", [...sack([-7.05, f, z + 0.32], 1.05, 1), ...sack([-6.45, f, z + 0.3], 0.98, 2.3), ...sack([-6.78, f, z + 0.78], 0.86, 4.1)]),
    draw("dryWood", [
      ...chest(-5.85, -4.75, 0.52, 0.62),
      ...barrel([-4.55, f, FRONT - R - 0.42], 0.27, 0.72, 5),
      moved(measure(0.16, 0.142), [-6.1, f, z + 0.92]),
      // The other measure and the scoop lie on the closed lid, where the grain is taken out.
      moved(measure(0.16, 0.142), [BINS.high - 0.3, BINS.tops.high + 0.112, -0.95]),
      ...scoop().map((g) => moved(tint(g, 1.15), [BINS.high - 0.24, BINS.tops.high + 0.113, -0.42], 0.6)),
    ]),
    draw("grain", [moved(tint(turned([[0.147, 0.1], [0.08, 0.125], [0, 0.135]].reverse() as [number, number][], 16), 1.05), [-6.1, f, z + 0.92])]),
  ];
}

// The shelter's cart, sledge and tools.

function wheel(at: Point, r: number, side: 1 | -1): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const spoke = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 2 * Math.PI;
    return varied(rod(V(at[0], at[1], at[2]), V(at[0] + side * 0.02, at[1] + Math.sin(a) * (r - 0.05), at[2] + Math.cos(a) * (r - 0.05)), 0.017, 5), [i, r, at[2]], 0.12);
  });
  const ring = (radius: number, tube: number, sides: number) => new TorusGeometry(radius, tube, sides, 26).rotateZ(Math.PI / 4).rotateY(Math.PI / 2).translate(at[0] + side * 0.02, at[1], at[2]);
  return {
    wood: [...spoke, tint(ring(r - 0.045, 0.038, 4), 0.92), rod(V(at[0] - side * 0.1, at[1], at[2]), V(at[0] + side * 0.13, at[1], at[2]), 0.075, 10, 0.055)],
    iron: [ring(r - 0.008, 0.012, 4)],
  };
}

/** A light four-wheeled cart with ladder sides, its shafts down on the ground towards +z. */
function cart(at: Point): Drawing[] {
  const wheels = [
    wheel([0.62, 0.465, -0.66], 0.465, 1),
    wheel([-0.62, 0.465, -0.66], 0.465, -1),
    wheel([0.62, 0.335, 0.72], 0.335, 1),
    wheel([-0.62, 0.335, 0.72], 0.335, -1),
  ];
  const wood = wheels.flatMap((w) => w.wood);
  for (const [y, z] of [[0.465, -0.66], [0.335, 0.72]] as const) wood.push(block([1.16, 0.09, 0.1], [0, y, z]));
  wood.push(block([0.9, 0.12, 0.12], [0, 0.43, 0.72]), tint(rod(V(0, 0.42, -0.95), V(0, 0.4, 0.95), 0.045, 7), 0.85));
  // The floor, and the ladder sides that lean out from it.
  for (let i = 0; i < 4; i++) wood.push(varied(box(span([-0.3 + i * 0.152, -0.156 + i * 0.152], [0.51, 0.535], [-0.99, 0.99])), [i, 1, 2], 0.2));
  for (const s of [1, -1]) {
    const foot = (z: number) => V(s * 0.31, 0.53, z);
    const head = (z: number) => V(s * 0.52, 1.02, z);
    const part = (z: number, k: number) => foot(z).lerp(head(z), k);
    wood.push(rod(foot(-1), foot(1), 0.03, 7), rod(head(-1.06), head(1.06), 0.028, 7), rod(part(-1.02, 0.52), part(1.02, 0.52), 0.018, 6));
    for (let i = 0; i < 8; i++) wood.push(varied(rod(foot(-0.92 + i * 0.263), part(-0.92 + i * 0.263, 1.04), 0.015, 5), [i, s, 3], 0.15));
    wood.push(tint(rod(V(s * 0.42, 0.33, 0.78), V(s * 0.36, 0.09, 2.78), 0.034, 7, 0.026), 0.95));
  }
  for (const z of [-0.98, 0.98]) wood.push(board(V(-0.34, 0.66, z), V(0.34, 0.66, z), 0.14, 0.022, V(0, 0, 1)));
  return [draw("boardsZ", wood.map((g) => g.translate(...at))), draw("iron", wheels.flatMap((w) => w.iron).map((g) => g.translate(...at)))];
}

/** A working sledge: two runners bent up in front, posts, rails, crossbars and a slatted bed, towards +z. */
function sledge(at: Point): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const x = s * 0.31;
    const line = [[-0.86, 0.035], [0.35, 0.035], [0.56, 0.08], [0.72, 0.19], [0.8, 0.34], [0.79, 0.47]].map(([z, y]) => V(x, y!, z!));
    for (let i = 0; i + 1 < line.length; i++) out.push(rod(line[i]!, line[i + 1]!, 0.035, 7));
    for (const z of [-0.7, -0.22, 0.26]) out.push(rod(V(x, 0.05, z), V(x * 0.94, 0.33, z), 0.026, 6));
    out.push(rod(V(x * 0.96, 0.34, -0.88), V(x, 0.44, 0.8), 0.028, 7));
  }
  for (const z of [-0.7, -0.22, 0.26]) out.push(tint(block([0.72, 0.06, 0.07], [0, 0.3 + 0.03 * z, z]), 0.9));
  out.push(rod(V(-0.36, 0.45, 0.79), V(0.36, 0.45, 0.79), 0.024, 6));
  for (let i = 0; i < 5; i++) out.push(varied(board(V(-0.24 + i * 0.12, 0.385, -0.84), V(-0.24 + i * 0.12, 0.425, 0.34), 0.085, 0.02, V(0, 1, 0)), [i, 5, 5], 0.2));
  return out.map((g) => g.translate(...at));
}

/** A frame harrow set up against the back wall: two beams, three crossbars and their teeth. */
function harrow(x: number): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const wood: BufferGeometry[] = [];
  const teeth: BufferGeometry[] = [];
  const at = (u: number, h: number, out: number) => V(x + u, 0.05 + h * 0.94 + out * 0.34, BACK + R + 0.46 - h * 0.34 + out * 0.94);
  const face = V(0, 0.34, 0.94);
  for (const u of [-0.36, 0.36]) wood.push(board(at(u, 0, 0), at(u, 1.15, 0), 0.08, 0.08, face));
  for (const h of [0.2, 0.58, 0.96]) {
    wood.push(tint(board(at(-0.45, h, 0.07), at(0.45, h, 0.07), 0.09, 0.07, face), 0.9));
    for (let i = 0; i < 5; i++) teeth.push(rod(at(-0.36 + i * 0.18, h, 0.1), at(-0.36 + i * 0.18, h, 0.24), 0.012, 5, 0.003));
  }
  return { wood, iron: teeth };
}

/** A spade shod with iron, a hay rake and a wooden fork, their feet at `z` and their heads against what stands behind them. */
function tools(x: number, foot: number, z: number, lean: number, which: readonly ("spade" | "rake" | "fork")[]): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const wood: BufferGeometry[] = [];
  const iron: BufferGeometry[] = [];
  which.forEach((kind, i) => {
    const long = { spade: 1.15, rake: 1.75, fork: 1.6 }[kind];
    const u = x + i * 0.36;
    const at = (h: number, side = 0, out = 0) => V(u + side + h * 0.04, foot + h, z - (h * lean) / long + out);
    wood.push(varied(rod(at(0.02), at(long), 0.017, 6), [u, long, 1], 0.12));
    if (kind === "rake") {
      wood.push(rod(at(long, -0.32), at(long, 0.32), 0.02, 6));
      for (let k = 0; k < 9; k++) wood.push(rod(at(long, -0.28 + k * 0.07), at(long - 0.01, -0.28 + k * 0.07, 0.085), 0.007, 4));
      wood.push(rod(at(long - 0.35), at(long, -0.18), 0.009, 5), rod(at(long - 0.35), at(long, 0.18), 0.009, 5));
    } else if (kind === "fork") {
      for (const s of [-1, 1]) wood.push(rod(at(long - 0.08), at(long + 0.12, s * 0.1, 0.02), 0.014, 5), rod(at(long + 0.12, s * 0.1, 0.02), at(long + 0.42, s * 0.12, 0.07), 0.013, 5, 0.006));
    } else {
      // Its blade stands on the ground, wooden with an iron edge.
      wood.push(tint(board(at(0.05, 0, 0.01), at(0.36, 0, 0.01), 0.2, 0.022, V(0, 0.1, 1)), 0.95));
      iron.push(board(at(0.0, 0, 0.011), at(0.09, 0, 0.011), 0.21, 0.03, V(0, 0.1, 1)));
    }
  });
  return { wood, iron };
}

/** Split firewood stacked against the back wall, its ends to the front. */
function firewood(x0: number, x1: number, high: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const z0 = BACK + R + 0.03;
  for (let row = 0, y = 0.1; y < high; row++, y += 0.098) {
    for (let x = x0 + (row % 2) * 0.06, i = 0; x < x1 - 0.05; i++) {
      const w = between(0.09, 0.14, chance(row, i, 1));
      // Lower at the ends, as a stack that is being used.
      if (y > high - 0.35 * chance(row, 3) && x > x1 - 0.5) break;
      const g = new CylinderGeometry(w * 0.56, w * 0.53, between(0.44, 0.52, chance(row, i, 2)), chance(row, i, 3) > 0.4 ? 3 : 6).rotateX(Math.PI / 2);
      g.rotateZ(chance(row, i, 4) * 6);
      out.push(varied(g.translate(x + w / 2, y, z0 + 0.25 + 0.03 * chance(row, i, 5)), [x, y, row], 0.3));
      x += w;
    }
  }
  return out;
}

function shelterGoods(): BuildingPart[] {
  const h = harrow(1.03);
  const t = tools(1.95, FLOOR.shelter, BACK + R + 0.42, 0.36, ["spade", "rake", "fork"]);
  return [
    { name: "cart", draw: () => cart([2.25, FLOOR.shelter, -0.95]), boxes: [boxed(span([1.55, 2.95], [0, 1.05], [-2.0, 0.15])), boxed(span([1.8, 2.7], [0, 0.4], [0.15, 1.85]))] },
    { name: "sledge", draw: () => [draw("boardsZ", sledge([-0.08, FLOOR.shelter, -1.98]))], boxes: [boxed(span([-0.45, 0.29], [0, 0.45], [-2.86, -1.16]))] },
    { name: "firewood", draw: () => [draw("dryWood", firewood(-2.4, -0.72, 1.25)), draw("logsX", [tint(rod(V(-2.45, 0.06, BACK + 0.28), V(-0.7, 0.06, BACK + 0.28), 0.045, 6), 0.7), tint(rod(V(-2.45, 0.06, BACK + 0.52), V(-0.7, 0.06, BACK + 0.52), 0.045, 6), 0.7)])], boxes: [boxed(span([-2.42, -0.68], [0, 1.25], [BACK + R, BACK + R + 0.55]))] },
    { name: "tools", draw: () => [draw("boards", [...h.wood, ...t.wood]), draw("iron", [...h.iron, ...t.iron])], boxes: [boxed(span([0.56, 1.5], [0, 1.15], [BACK + R, BACK + 0.62])), boxed(span([1.85, 2.9], [0, 1.6], [BACK + R, BACK + 0.55]))] },
  ];
}

// The hay: a loose heap against the shelter's wall and the back wall, slumped to the floor on its open sides.

const HAY = { x: BARN + R + 0.01, z: BACK + R + 0.01, wide: 2.75, long: 4.2, high: 2.55 };

/** How far in from the heap's foot a spot lies, as a share: 1 in the corner it leans in, 0 and less outside. */
function hayDepth(x: number, z: number): number {
  const [u, w] = [Math.max(0, x - HAY.x) / HAY.wide, Math.max(0, z - HAY.z) / HAY.long];
  const turn = Math.atan2(w, u);
  // Its foot wanders in and out.
  const edge = 1 + 0.045 * Math.sin(turn * 4 + 2.2) + 0.05 * Math.sin(turn * 11 + 2) + 0.03 * Math.sin(turn * 23);
  const r = (u ** 2.3 + w ** 2.3) ** (1 / 2.3);
  return 1 - r / (1 + (edge - 1) * Math.min(1, r) ** 4);
}
function hayTop(x: number, z: number): number {
  const d = hayDepth(x, z);
  if (d <= 0) return FLOOR.barn - 0.02;
  // It rises slowly from a thin foot, then steeply, and is rounded and sunken here and there on top.
  const foot = Math.min(1, d / 0.24);
  const rise = (1 - (1 - d) ** 2.6) * foot * foot * (3 - 2 * foot);
  return FLOOR.barn - 0.02 + HAY.high * rise + (0.1 * lumps(x, z, 0.5) + 0.07 * lumps(x + 5, z - 2, 0.19)) * foot;
}
/** The way the heap's surface looks at a spot. */
function hayFace(x: number, z: number): Vector3 {
  const e = 0.06;
  return V(hayTop(x - e, z) - hayTop(x + e, z), 2 * e, hayTop(x, z - e) - hayTop(x, z + e)).normalize();
}

/** Stalks gathered into one geometry: each a thin strip that bends once and ends in a point, seen from the side `out` looks to. */
class Straw {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];

  stalk(a: Vector3, b: Vector3, c: Vector3, out: Vector3, wide: number, tone: readonly [number, number, number], end = 0.15) {
    const s1 = new Vector3().crossVectors(out, b.clone().sub(a)).normalize().multiplyScalar(wide / 2);
    const s2 = s1.clone().multiplyScalar(end);
    const soft = out.clone().add(V(0, 0.5, 0)).normalize();
    const p = (q: Vector3, s: Vector3, k: 1 | -1) => q.clone().addScaledVector(s, k);
    const [a0, a1, b0, b1, c0, c1] = [p(a, s1, -1), p(a, s1, 1), p(b, s1, -1), p(b, s1, 1), p(c, s2, -1), p(c, s2, 1)];
    for (const [q, dark] of [[a0, 1], [b0, 0], [b1, 0], [a0, 1], [b1, 0], [a1, 1], [b0, 0], [c0, 0], [c1, 0], [b0, 0], [c1, 0], [b1, 0]] as const) {
      this.pos.push(q.x, q.y, q.z);
      this.nor.push(soft.x, soft.y, soft.z);
      // Darker where it goes into the heap.
      for (const t of tone) this.col.push(t * (dark ? 0.62 : 1));
    }
  }

  done(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const hayTone = (t: number): [number, number, number] => (t < 0.2 ? [0.62, 0.6, 0.45] : t < 0.75 ? [0.92, 0.88, 0.72] : [1.12, 1.06, 0.84]).map((c) => c * (0.85 + 0.3 * ((t * 7) % 1))) as [number, number, number];

/** Tufts over the whole heap, thicker along its foot, and thinning out over the floor before it. */
function hayStalks(): BufferGeometry {
  const straw = new Straw();
  let i = 0;
  const tuft = (x: number, z: number, count: number, long: number) => {
    const seed = i++;
    const at = V(x, Math.max(hayTop(x, z), FLOOR.barn + 0.004), z);
    const out = hayDepth(x, z) > 0.02 ? hayFace(x, z) : V(0, 1, 0);
    const down = V(out.x, 0, out.z);
    const lie = chance(91, seed, 1) * 2 * Math.PI;
    for (let k = 0; k < count; k++) {
      const c = (n: number) => chance(92 + n, seed, k * 0.37 + n);
      // Stalks of a tuft lie much the same way, and hang down a slope.
      const turn = lie + (c(1) - 0.5) * 2.6;
      const way = V(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(down, 0.9);
      way.addScaledVector(out, -way.dot(out)).normalize();
      const l = long * (0.5 + 0.8 * c(2));
      const from = at.clone().add(V((c(3) - 0.5) * 0.16, 0, (c(4) - 0.5) * 0.16));
      if (hayDepth(from.x, from.z) > 0.02) from.y = hayTop(from.x, from.z);
      const lift = 0.02 + 0.07 * c(5) * Math.min(1, long * 3);
      const mid = from.clone().addScaledVector(way, l * 0.55).addScaledVector(out, lift);
      const end = from.clone().addScaledVector(way, l).addScaledVector(out, lift * (0.2 + 0.9 * c(6)));
      for (const q of [from, mid, end]) {
        q.x = Math.max(HAY.x + 0.01, q.x);
        q.z = Math.max(HAY.z + 0.01, q.z);
        q.y = Math.max(q.y, FLOOR.barn + 0.004, hayTop(q.x, q.z) + (q === from ? -0.01 : 0.008));
      }
      straw.stalk(from, mid, end, out, 0.016 + 0.01 * c(7), hayTone(c(8)));
    }
  };
  // One tuft to each cell of a grid, so that no bare patch is left.
  const step = 0.21;
  for (let x = HAY.x + step / 2; x < HAY.x + HAY.wide * 1.15; x += step)
    for (let z = HAY.z + step / 2; z < HAY.z + HAY.long * 1.15; z += step) {
      const [jx, jz] = [x + (chance(3, x, z) - 0.5) * step, z + (chance(4, x, z) - 0.5) * step];
      const d = hayDepth(jx, jz);
      if (d < 0) continue;
      const n = d < 0.28 ? 7 : 5;
      // A steep side shows more of itself than its ground does.
      tuft(jx, jz, Math.round(n * Math.min(1.7, 1 / Math.max(0.35, hayFace(jx, jz).y) ** 0.5)), 0.3);
    }
  // Beyond its foot, fewer and fewer.
  for (let k = 0; k < 260; k++) {
    const turn = chance(5, k) * (Math.PI / 2);
    const r = 0.97 + 0.42 * chance(6, k) ** 2.2;
    const x = HAY.x + Math.cos(turn) ** 0.87 * HAY.wide * r;
    const z = HAY.z + Math.sin(turn) ** 0.87 * HAY.long * r;
    if (z < FRONT - R - 0.35) tuft(x, z, chance(7, k) > 0.5 ? 5 : 2, 0.2);
  }
  return straw.done();
}

/** The heap's solid boxes, each as high as the lowest hay on its outer edges, so none stands out of it. */
const HAY_BOXES: Box[] = [[0.42, 0.42], [0.62, 0.36], [0.36, 0.62], [0.58, 0.58], [0.8, 0.4], [0.4, 0.8]].map(([u, w]) => {
  const [x1, z1] = [HAY.x + HAY.wide * u!, HAY.z + HAY.long * w!];
  const along = Array.from({ length: 13 }, (_, i) => i / 12);
  const low = Math.min(...along.flatMap((k) => [hayTop(between(HAY.x, x1, k), z1), hayTop(x1, between(HAY.z, z1, k))]));
  return span([HAY.x, x1], [FLOOR.barn, low - 0.02], [HAY.z, z1]);
});

/**
 * A sheaf of rye, a metre long: its foot at `at`, its ears towards `way`, tied round its middle with
 * a twist of straw. `bend` curves it sideways, and `full` is how thick it is.
 */
function sheaf(straw: Straw, at: Point, way: Vector3, seed: number, bend: number, full: number): { core: BufferGeometry; band: BufferGeometry[] } {
  const y = way.clone().normalize();
  const x = new Vector3().crossVectors(y, Math.abs(y.y) > 0.8 ? V(0, 0, 1) : V(0, 1, 0)).normalize();
  const z = new Vector3().crossVectors(x, y);
  const long = 0.98 + 0.12 * chance(seed, 1);
  const tied = 0.44 + 0.08 * chance(seed, 2);
  // Narrow at the tie, wide at the foot and wider at the ears.
  const radius = (k: number) => full * (k < tied ? between(0.07, 0.125, ((tied - k) / tied) ** 0.8) : between(0.07, 0.165, ((k - tied) / (1 - tied)) ** 1.15));
  const point = (k: number, a: number, r: number) =>
    V(...at).addScaledVector(y, k * long).addScaledVector(x, bend * (k - tied) ** 2 + Math.cos(a) * r).addScaledVector(z, Math.sin(a) * r);
  const outward = (a: number) => x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
  // What shows between the stalks: a darker bundle a little inside them.
  const rings = [0.13, 0.27, tied - 0.03, tied + 0.03, 0.7, 0.86];
  const sides = 9;
  const pos: number[] = [];
  const at2 = (r: number, s: number) => point(rings[r]!, (s / sides) * 2 * Math.PI, radius(rings[r]!) * 0.86);
  const face = (...q: Vector3[]) => q.forEach((p) => pos.push(p.x, p.y, p.z));
  for (let s = 0; s < sides; s++) {
    for (let r = 0; r + 1 < rings.length; r++) face(at2(r, s), at2(r + 1, s), at2(r + 1, s + 1), at2(r, s), at2(r + 1, s + 1), at2(r, s + 1));
    face(point(0.2, 0, 0), at2(0, s), at2(0, s + 1), point(0.83, 0, 0), at2(5, s + 1), at2(5, s));
  }
  const core = new BufferGeometry();
  core.setAttribute("position", new Float32BufferAttribute(pos, 3));
  core.computeVertexNormals();
  tint(core, 0.62);
  const count = 42;
  for (let i = 0; i < count; i++) {
    const c = (n: number) => chance(seed + n * 0.7, i, n);
    const a = (i / count) * 2 * Math.PI + (c(1) - 0.5) * 0.1;
    const out = outward(a);
    const light = 0.88 + 0.34 * c(2);
    const tone = [light, light * 0.97, light * 0.86] as const;
    const wide = 0.017 + 0.007 * c(3);
    const r = 0.94 + 0.14 * c(4);
    // From the tie down to a ragged foot, and from the tie up to the ear.
    const foot = -0.05 + 0.13 * c(5);
    straw.stalk(point(tied, a, radius(tied) * r), point(tied * 0.5, a, radius(tied * 0.5) * r), point(foot, a + (c(6) - 0.5) * 0.3, radius(0) * r * (0.95 + 0.25 * c(7))), out, wide, tone, 0.8);
    const neck = 0.84 + 0.12 * c(8);
    const lean = a + (c(9) - 0.5) * 0.5;
    straw.stalk(point(tied, a, radius(tied) * r), point(0.72, a, radius(0.72) * r), point(neck, lean, radius(neck) * r), out, wide * 0.8, tone, 0.8);
    // The ear, thicker than its stalk, nodding outward.
    if (i % 3 === 2) continue;
    const e = 0.1 + 0.05 * c(10);
    straw.stalk(point(neck - 0.01, lean, radius(neck) * r), point(neck + e * 0.5, lean, radius(neck) * r + 0.012), point(neck + e, lean, radius(neck) * r + 0.03 + 0.03 * c(11)), out, 0.026, [light * 0.98, light * 0.8, light * 0.55], 0.2);
  }
  // The band: two straws twisted round it, with their ends tucked up.
  const turns = 14;
  const band = [0, Math.PI].flatMap((phase) =>
    Array.from({ length: turns }, (_, i) => {
      const spot = (k: number) => {
        const a = (k / turns) * 2 * Math.PI;
        return point(tied + 0.011 * Math.sin(a * 5 + phase), a, radius(tied) * 1.09 + 0.008 * Math.cos(a * 5 + phase));
      };
      return tint(rod(spot(i), spot(i + 1), 0.011, 4), i % 2 ? 0.95 : 0.8);
    }),
  );
  band.push(tint(rod(point(tied - 0.02, 0.4, radius(tied) * 1.12), point(tied + 0.12, 0.7, radius(tied) * 1.5), 0.01, 4, 0.005), 0.95));
  return { core, band };
}

/** Three sheaves stand together in the barn's far corner, and the rest lie before them. */
const SHEAVES: readonly { at: Point; way: Point; bend: number; full: number }[] = [
  { at: [8.72, 0.02, -2.42], way: [0.14, 1, -0.2], bend: 0.12, full: 1.1 },
  { at: [8.42, 0.02, -2.62], way: [0.26, 1, -0.06], bend: -0.1, full: 0.98 },
  { at: [8.8, 0.02, -2.72], way: [-0.04, 1, -0.04], bend: 0.08, full: 1.04 },
  { at: [8.78, 0.12, -1.95], way: [-0.02, 0.03, 1], bend: 0.16, full: 1.04 },
  { at: [8.42, 0.11, -0.95], way: [-0.12, 0.04, -1], bend: -0.12, full: 0.94 },
  { at: [8.7, 0.33, -1.8], way: [-0.34, -0.06, 1], bend: 0.18, full: 1 },
];

function hay(): Drawing[] {
  const f = FLOOR.barn;
  return [
    draw("hay", [heap({ x: [HAY.x, HAY.x + HAY.wide * 1.16], z: [HAY.z, HAY.z + HAY.long * 1.16] }, [28, 40], f - 0.03, hayTop, (x, z) => 0.55 + 0.25 * hash3(x, z, 7))]),
    draw("straw", [hayStalks(), stalks(150, { x: [6.7, 8.9], z: [-2.9, 1.5] }, () => f, 47, 0.2, 0.004)]),
  ];
}

function sheaves(): Drawing[] {
  const straw = new Straw();
  const made = SHEAVES.map(({ at, way, bend, full }, i) => sheaf(straw, [at[0], at[1] + FLOOR.barn, at[2]], V(...way), i * 3.3 + 1.7, bend, full));
  return [draw("hay", made.map((m) => m.core)), draw("straw", [straw.done(), ...made.flatMap((m) => m.band)])];
}

/** A small tin lantern, open-sided, with a lit candle, its foot at `at`. `hook` hangs it from a wall that lies that way. */
function lantern(at: Point, hook?: Point): Drawing[] {
  const [w, h] = [0.062, 0.25];
  const iron: BufferGeometry[] = [
    block([w * 2 + 0.03, 0.018, w * 2 + 0.03], [0, 0.009, 0]),
    block([w * 2 + 0.03, 0.014, w * 2 + 0.03], [0, h, 0]),
    new CylinderGeometry(0.02, w * 1.25, 0.06, 4).rotateY(Math.PI / 4).translate(0, h + 0.036, 0),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => rod(V(x * w, 0.01, z * w), V(x * w, h, z * w), 0.006, 4))),
    new TorusGeometry(0.035, 0.005, 5, 12).translate(0, h + 0.1, 0),
  ];
  if (hook) {
    const top = h + 0.137;
    iron.push(rod(V(0, top, 0), V(hook[0], top + 0.02, hook[2]), 0.007, 5), rod(V(0, top, 0), V(-hook[0] * 0.15, top + 0.03, -hook[2] * 0.15), 0.007, 5));
  }
  return [
    draw("iron", iron.map((g) => g.translate(...at))),
    draw("sacking", [tint(rod(V(0, 0.015, 0), V(0, 0.085, 0), 0.014, 8), 1.35).translate(...at)]),
    draw("flame", [turned([[0.001, 0.088], [0.011, 0.102], [0.008, 0.122], [0.001, 0.145]], 8).translate(...at)]),
  ];
}

/** Where the lanterns stand or hang, by their feet. */
const LANTERNS = {
  granary: [-4.55, 1.98, BACK + R + 0.16],
  shelter: [GRANARY + R + 0.16, 2.0, 2.42],
  cart: [BACK_POSTS[1], 1.95, BACK + 0.31],
  barn: [8.74, FLOOR.barn + 0.69, 2.68],
} satisfies Record<string, Point>;

// The parts.

const BARN_STEPS = [0.45, 0.3, 0.15].map((top, i): Box => span([barnDoor.from - 0.05, barnDoor.to + 0.05], [0, top], [FRONT + R + i * 0.3, FRONT + R + (i + 1) * 0.3]));
const joist = (x: number, y0 = BEAM + 0.02): Box => span([x - 0.1, x + 0.1], [y0, y0 + 0.2], [BACK - 0.5, FRONT + 0.5]);
const RAFTERS = Array.from({ length: 17 }, (_, i) => -9 + 0.35 + i * 1.09).filter((x) => [WEST, GRANARY, BARN, EAST].every((w) => Math.abs(x - w) > 0.28));

function rafters(): BufferGeometry[] {
  const r = 0.07;
  const drop = (r + 0.004) / Math.cos(slant);
  return RAFTERS.flatMap((x, i) => {
    const y = (z: number) => under(x, z) - drop;
    const tie = 1.35;
    return [
      ...[1, -1].map((s) => varied(rod(V(x, y(4.1), s * 4.1), V(x, y(0) + 0.03, s * 0.0), r, 7, 0.055), [x, s, i], 0.14)),
      varied(rod(V(x + 0.08, y(tie) - 0.02, -tie - 0.1), V(x + 0.08, y(tie) - 0.02, tie + 0.1), 0.05, 7), [x, 0, i], 0.14),
    ];
  });
}

function shelterFront(): BuildingPart {
  const braces: BufferGeometry[] = POSTS.flatMap(({ x }, i) =>
    [-1, 1].flatMap((s) => (i === 0 && s < 0 ? [] : [tint(board(V(x + s * 0.08, 1.55, FRONT), V(x + s * 0.74, BEAM - 0.17, FRONT), 0.11, 0.1, V(0, 0, 1)), 0.92)])),
  );
  return {
    name: "shelter-front",
    pieces: { walls: [beam(FRONT), { ...bay, at: FRONT, from: BAY0, to: first.x - first.thick / 2, courses: 2 }, { ...bay, at: FRONT, from: second.x + second.thick / 2 - 0.03, to: BAY1, courses: 4 }] },
    draw: () => [
      draw("boards", [...POSTS.map(({ x, thick }) => varied(box(span([x - thick / 2, x + thick / 2], [0.1, BEAM - 0.2], [FRONT - thick / 2, FRONT + thick / 2])), [x, thick, 1], 0.1)), ...braces]),
      draw("boardsX", POSTS.map(({ x }, i) => tint(box(span([x - 0.75, x + 0.75], [BEAM - 0.2, BEAM + 0.03], [FRONT - 0.13, FRONT + 0.13])), 0.95 - i * 0.08))),
      draw("logsX", [plate(FRONT, BAY0, BAY1)]),
      draw("granite", [...POSTS.map(({ x }, i) => stone([x, 0.03, FRONT], [0.32, 0.1, 0.3], i + 1)), ...footing("x", FRONT, BAY0, first.x - 0.2, 0.15, 71), ...footing("x", FRONT, second.x + 0.2, BAY1, 0.15, 72)]),
      // The hook and the ring of the gate that hung here.
      draw("iron", [rod(V(first.x + 0.17, 1.35, FRONT + 0.05), V(first.x + 0.25, 1.35, FRONT + 0.05), 0.012, 5), rod(V(first.x + 0.25, 1.34, FRONT + 0.05), V(first.x + 0.25, 1.44, FRONT + 0.05), 0.012, 5)]),
    ],
    boxes: [
      boxed(span([BAY0, BAY1], [BEAM - 0.2, BEAM + 0.47], [FRONT - R, FRONT + R])),
      boxed(span([BAY0, first.x - 0.17], [0, 0.6], [FRONT - R, FRONT + R])),
      boxed(span([second.x, BAY1], [0, 1.05], [FRONT - R, FRONT + R])),
      ...POSTS.map(({ x, thick }) => boxed(span([x - thick / 2, x + thick / 2], [0, BEAM - 0.2], [FRONT - thick / 2, FRONT + thick / 2]))),
    ],
  };
}

function shelterBack(): BuildingPart {
  const [p, q] = BACK_POSTS;
  const upright = Array.from({ length: 6 }, (_, i) => {
    const w = (p - 0.13 - BAY0) / 6;
    return varied(box(span([BAY0 + i * w - (i % 2) * 0.02, BAY0 + (i + 1) * w + (i % 2) * 0.02], [0.55, BEAM + 0.08], [BACK - 0.03 + (i % 2) * 0.03, BACK - 0.002 + (i % 2) * 0.03])), [i, 3, 1], 0.2);
  });
  return {
    name: "shelter-back",
    pieces: {
      walls: [
        beam(BACK),
        { ...bay, at: BACK, from: BAY0, to: p - 0.1, courses: 2 },
        { ...bay, at: BACK, from: p + 0.1, to: q - 0.1, courses: 11 },
        { ...bay, at: BACK, from: q + 0.1, to: BAY1, courses: 11 },
      ],
    },
    draw: () => [
      draw("boards", [...upright, ...BACK_POSTS.map((x) => varied(box(span([x - 0.14, x + 0.14], [0.02, BEAM + 0.05], [BACK - 0.15, BACK + 0.15])), [x, 1, 1], 0.1))]),
      draw("logsX", [plate(BACK, BAY0, BAY1)]),
      draw("granite", footing("x", BACK, BAY0, BAY1, 0.15, 61)),
      ...lantern(LANTERNS.cart, [0, 0, -0.16]),
    ],
    boxes: [boxed(span([BAY0, BAY1], [0, BEAM + 0.47], [BACK - R, BACK + R]))],
  };
}

function stairBay(): BuildingPart[] {
  const [x0, x1] = STAGE.x;
  const [z0, z1] = STAGE.z;
  // Three half-log steps, each low enough to walk up.
  const treads = [0.445, 0.31, 0.175].map((top, i): Box => span([x1 + i * 0.27 + 0.012, x1 + (i + 1) * 0.27], [top - 0.1, top], [door.from - 0.05, door.to + 0.05]));
  const steps = treads.map((t, i) => varied(box(t), [i, 1, 4], 0.1));
  const stands = treads.slice(0, 2).flatMap((t) => [door.from + 0.06, door.to - 0.06].map((z) => box(span([t.min[0] + 0.04, t.max[0] - 0.04], [0.02, t.min[1]], [z - 0.07, z + 0.07]))));
  // The ladder up to the granary's upper floor, with flat treads.
  const foot = [x1 - 0.12, STAGE.top] as const;
  const head = [GRANARY + R + 0.13, upper.bottom + 0.12] as const;
  const at = (k: number, z: number) => V(between(foot[0], head[0], k), between(foot[1], head[1], k), z);
  const [a, b] = [upper.from + 0.06, upper.to - 0.06];
  return [
    {
      name: "stage",
      draw: () => [
        draw("boardsZ", boardFloor({ x: [x0, x1], z: [z0, z1] }, "z", STAGE.top, 0.09, 0.19, 0.25, 12)),
        draw("logsX", [z0 + 0.2, 0.3, z1 - 0.2].map((z) => tint(rod(V(x0, 0.39, z), V(x1 - 0.04, 0.39, z), 0.1, 8), 0.85))),
        draw("granite", [z0 + 0.2, 0.3, z1 - 0.2].flatMap((z, i) => [stone([x1 - 0.2, 0.13, z], [0.2, 0.18, 0.2], i + 3), stone([x0 + 0.16, 0.13, z], [0.18, 0.18, 0.19], i + 7)])),
        draw("boards", [...steps, ...stands.map((g) => tint(g, 0.7))]),
      ],
      boxes: [boxed(span([x0, x1], [0, STAGE.top], [z0, z1])), ...treads.map((t) => boxed({ min: [t.min[0] - 0.012, 0, t.min[2]], max: t.max }))],
    },
    {
      name: "ladder",
      draw: () => [
        draw("boards", [
          ...[a, b].map((z) => board(at(0, z), at(1.06, z), 0.045, 0.13, V(1, 0.3, 0))),
          ...Array.from({ length: 10 }, (_, i) => {
            const p = at((i + 0.8) / 10.6, 0);
            return varied(box(span([p.x - 0.09, p.x + 0.09], [p.y - 0.018, p.y + 0.018], [a + 0.02, b - 0.02])), [i, 8, 8], 0.16);
          }),
        ]),
      ],
      boxes: [boxed(span([GRANARY + R, foot[0] + 0.08], [STAGE.top, upper.bottom], [a - 0.03, b + 0.03]))],
    },
  ];
}

const parts: BuildingPart[] = [
  // The granary, on stones at its corners and under its walls' middles, with a dark gap between them.
  {
    name: "granary-stones",
    draw: () => [
      draw("granite", [
        ...[WEST, -6.6, GRANARY].flatMap((x) => [BACK, FRONT].map((z) => stone([x, 0.13, z], [0.36, 0.23, 0.33], x + z))),
        ...[WEST, GRANARY].map((x) => stone([x, 0.18, 0], [0.33, 0.29, 0.36], x)),
        ...[-7.9, -5.3].map((x) => stone([x, 0.12, 0.2], [0.3, 0.26, 0.3], x)),
      ]),
    ],
    boxes: [boxed(span([WEST - R, GRANARY + R], [0, 0.35], [BACK - R, FRONT + R]))],
  },
  {
    name: "granary-floor",
    draw: () => [
      draw("dryWood", boardFloor({ x: [WEST + R - 0.03, GRANARY - R + 0.03], z: [BACK + R - 0.03, FRONT - R + 0.03] }, "x", FLOOR.granary, 0.045, 0.19, 0.3, 2)),
      draw("logsZ", [-7.9, -6.6, -5.3].map((x) => tint(rod(V(x, 0.46, BACK + 0.05), V(x, 0.46, FRONT - 0.05), 0.095, 8), 0.7))),
    ],
    boxes: [boxed(span([WEST + R - 0.03, GRANARY - R + 0.03], [0.35, FLOOR.granary], [BACK + R - 0.03, FRONT - R + 0.03]))],
  },
  { name: "granary-back", pieces: { walls: [granary.back] }, draw: () => [draw("logsX", [plate(BACK, WEST - 0.25, BAY0)]), ...lantern(LANTERNS.granary, [0, 0, -0.2])] },
  {
    name: "granary-front",
    pieces: { walls: [granary.front] },
    draw: () => {
      const { from, to, bottom, top } = window;
      const mid = [(from + to) / 2, (bottom + top) / 2] as const;
      const out = FRONT + R;
      return [
        draw("logsX", [plate(FRONT, WEST - 0.25, BAY0)]),
        draw("boards", [
          ...[from, to - 0.06].map((x) => box(span([x, x + 0.06], [bottom - 0.03, top + 0.03], [FRONT - 0.14, out + 0.02]))),
          ...[bottom - 0.03, top - 0.03].map((y) => box(span([from + 0.06, to - 0.06], [y, y + 0.06], [FRONT - 0.14, out + 0.02]))),
          box(span([mid[0] - 0.015, mid[0] + 0.015], [bottom + 0.03, top - 0.03], [FRONT + 0.0, FRONT + 0.03])),
          box(span([from + 0.06, to - 0.06], [mid[1] - 0.015, mid[1] + 0.015], [FRONT + 0.002, FRONT + 0.028])),
        ]),
        draw("dark", [box(span([from + 0.06, to - 0.06], [bottom + 0.03, top - 0.03], [FRONT - 0.03, FRONT - 0.01]))]),
        draw("iron", [0.25, 0.5, 0.75].map((k) => rod(V(between(from + 0.06, to - 0.06, k), bottom, out - 0.03), V(between(from + 0.06, to - 0.06, k), top, out - 0.03), 0.009, 5))),
      ];
    },
  },
  {
    name: "granary-end",
    pieces: { walls: [granary.west] },
    draw: () => [draw("logsZ", gableRafters(WEST)), draw("dark", [box(span([WEST - 0.02, WEST], [vent.bottom - 0.02, vent.top + 0.02], [vent.from - 0.05, vent.to + 0.05]))])],
  },
  {
    name: "granary-door-wall",
    pieces: { walls: [granary.east] },
    draw: () => [
      ...lantern(LANTERNS.shelter, [-0.2, 0, 0]),
      draw("logsZ", gableRafters(GRANARY)),
      draw("boards", [
        ...doorCase(granaryDoor),
        // The door of the upper floor, always shut.
        ...Array.from({ length: 5 }, (_, i) => varied(box(span([GRANARY + 0.02 + (i % 2) * 0.008, GRANARY + 0.06 + (i % 2) * 0.008], [upper.bottom, upper.top], [upper.from + 0.06 + i * 0.136, upper.from + 0.06 + (i + 1) * 0.136 - 0.006])), [i, 2, 7], 0.2)),
        tint(box(span([GRANARY - 0.01, GRANARY + 0.015], [upper.bottom, upper.top], [upper.from + 0.05, upper.to - 0.05])), 0.4),
        ...[upper.from, upper.to - 0.06].map((z) => box(span([GRANARY - 0.13, GRANARY + 0.135], [upper.bottom - 0.03, upper.top + 0.03], [z, z + 0.06]))),
      ]),
      draw("iron", [
        ...[0.2, 0.8].map((k) => box(span([GRANARY + 0.069, GRANARY + 0.08], [between(upper.bottom, upper.top, k) - 0.02, between(upper.bottom, upper.top, k) + 0.02], [upper.from + 0.07, upper.from + 0.55]))),
      ]),
    ],
  },
  {
    name: "granary-upper-floor",
    draw: () => [
      draw("boardsZ", [-8.3, -6.7, -5.1].map((x) => plank(joist(x)))),
      draw("dryWood", boardFloor({ x: [WEST + R - 0.02, GRANARY - R + 0.02], z: [BACK + R - 0.02, FRONT - R + 0.02] }, "x", BEAM + 0.255, 0.034, 0.2, 0.28, 77)),
    ],
    boxes: [boxed(span([WEST + R, GRANARY - R], [BEAM + 0.02, BEAM + 0.255], [BACK - 0.5, FRONT + 0.5]))],
    solid: false,
  },
  {
    name: "bins",
    draw: bins,
    boxes: [
      boxed(span([BINS.wall, BINS.high + 0.04], [FLOOR.granary, BINS.tops.high], [BACK + R, FRONT - R])),
      boxed(span([BINS.high + 0.04, BINS.low + 0.07], [FLOOR.granary, BINS.tops.low], [BACK + R, FRONT - R])),
    ],
  },
  {
    name: "stores",
    draw: stores,
    boxes: [
      boxed(span([-7.33, -6.2], [FLOOR.granary, 1.3], [BACK + R, BACK + R + 1.02])),
      boxed(span([-6.2, -5.9], [FLOOR.granary, 0.75], [BACK + R + 0.74, BACK + R + 1.08])),
      boxed(span([-5.88, -4.72], [FLOOR.granary, 1.23], [BACK + R, BACK + R + 0.62])),
      boxed(span([-4.84, -4.26], [FLOOR.granary, 1.32], [FRONT - R - 0.71, FRONT - R - 0.13])),
    ],
  },
  // The bay between the granary and the shelter, and the shelter.
  ...stairBay(),
  {
    name: "shelter-floor",
    draw: () => {
      const worn = (x: number, z: number) => 0.022 + 0.014 * lumps(x, z, 0.55) - 0.012 * (Math.exp(-(((x - 1.63) / 0.09) ** 2)) + Math.exp(-(((x - 2.87) / 0.09) ** 2)));
      const area = { x: [GRANARY + R, BARN - R], z: [BACK + 0.05, FRONT + 0.25] } as const;
      return [
        draw("earth", [heap(area, [40, 36], -0.02, worn, (x, z) => 0.88 + 0.14 * lumps(x + 3, z, 0.8) + 0.12 * hash3(x, z, 1))]),
        draw("hay", [stalks(260, { x: [-1.6, 3.1], z: [-2.6, 2.9] }, worn, 13, 0.18, 0.006)]),
      ];
    },
    boxes: [boxed(span([GRANARY + R, BARN - R], [-0.06, FLOOR.shelter], [BACK, FRONT + 0.2]))],
  },
  shelterFront(),
  shelterBack(),
  { name: "shelter-beams", draw: () => [draw("boardsZ", POSTS.map(({ x }) => plank(joist(x))))], boxes: POSTS.map(({ x }) => boxed(joist(x))), solid: false },
  ...shelterGoods(),
  // The barn, on a low footing of fieldstones.
  {
    name: "barn-footing",
    draw: () => [
      draw("granite", [
        ...footing("x", BACK, BARN - 0.15, EAST + 0.15, 0.36, 41),
        ...footing("x", FRONT, BARN - 0.15, EAST + 0.15, 0.36, 42),
        ...footing("z", BARN, BACK + 0.2, FRONT - 0.2, 0.45, 43),
        ...footing("z", EAST, BACK + 0.2, FRONT - 0.2, 0.45, 44),
      ]),
    ],
    boxes: [
      ...[BACK, FRONT].map((z) => boxed(span([BARN - 0.2, EAST + 0.2], [0, 0.35], [z - 0.18, z + 0.18]))),
      ...[BARN, EAST].map((x) => boxed(span([x - 0.18, x + 0.18], [0, 0.46], [BACK, FRONT]))),
    ],
  },
  // Its floor runs in under the walls. The lowest log of each long side belongs to it, just inside the wall's
  // own, and stays when the wall hides, so that no gap opens between the floor and the footing.
  {
    name: "barn-floor",
    draw: () => [draw("boardsX", boardFloor({ x: [BARN, EAST], z: [BACK, FRONT] }, "x", FLOOR.barn, 0.05, 0.16, 0.32, 8)), draw("logsX", [BACK, FRONT].map((z) => rod(V(BARN - 0.26, 0.36 + R, z), V(EAST + 0.26, 0.36 + R, z), R - 0.012, 12)))],
    boxes: [boxed(span([BARN + R - 0.03, EAST - R + 0.03], [0, FLOOR.barn], [BACK + R - 0.03, FRONT - R + 0.03]))],
  },
  // Three flat stones, each low enough to walk up.
  {
    name: "barn-step",
    draw: () => [draw("granite", BARN_STEPS.map((b, i) => slab(b, i + 1)))],
    boxes: BARN_STEPS.map(boxed),
  },
  { name: "barn-back", pieces: { walls: [barn.back] }, draw: () => [draw("logsX", [plate(BACK, BAY1, EAST + 0.25)]), draw("boards", [hatch.from - 0.02, hatch.to - 0.05, (hatch.from + hatch.to) / 2 - 0.03].map((x) => box(span([x, x + 0.07], [hatch.bottom - 0.03, hatch.top + 0.03], [BACK - 0.09, BACK + 0.09]))))] },
  { name: "barn-front", pieces: { walls: [barn.front] }, draw: () => [draw("logsX", [plate(FRONT, BAY1, EAST + 0.25)]), draw("boards", doorCase(barnPanel))] },
  { name: "barn-shelter-wall", pieces: { walls: [barn.west] }, draw: () => [draw("logsZ", gableRafters(BARN))] },
  { name: "barn-end", pieces: { walls: [barn.east] }, draw: () => [draw("logsZ", gableRafters(EAST))] },
  { name: "barn-beams", draw: () => [draw("boardsZ", [5.3, 7.1].map((x) => plank(joist(x))))], boxes: [5.3, 7.1].map((x) => boxed(joist(x))), solid: false },
  { name: "hay", draw: hay, boxes: HAY_BOXES.map(boxed) },
  { name: "sheaves", draw: sheaves, boxes: [boxed(span([8.3, 8.95], [FLOOR.barn, 1.45], [-2.95, -2.3])), boxed(span([8.25, 8.85], [FLOOR.barn, 0.85], [-1.95, -1]))] },
  // The barn's lantern stands on a barrel beside the door, as far from the hay as it can.
  {
    name: "barn-lantern",
    draw: () => [draw("dryWood", barrel([LANTERNS.barn[0], FLOOR.barn, LANTERNS.barn[2]], 0.22, 0.72, 9)), ...lantern(LANTERNS.barn)],
    boxes: [boxed(span([8.51, 8.97], [FLOOR.barn, FLOOR.barn + 0.95], [2.45, 2.91]))],
  },
  {
    name: "barn-tools",
    draw: () => {
      const t = tools(6.95, FLOOR.barn, BACK + R + 0.45, 0.4, ["fork", "rake"]);
      return [draw("boards", t.wood)];
    },
    boxes: [boxed(span([6.85, 7.5], [FLOOR.barn, 2.1], [BACK + R, BACK + R + 0.45]))],
  },
  // The roof over the whole row, on pairs of rafters.
  { name: "roof", pieces: { roof }, draw: () => [draw("logsZ", rafters())] },
];

const DAY = "#dfe6ee";
const CANDLE = "#ffb469";
/** A lantern's light, from its flame. The lights below stand a little off it into the room, so that the wall beside it isn't glaring. */
const lit = ([x, y, z]: Point): Point => [x, y + 0.12, z];

export const granaryRow: WalkIn = {
  id: "granary_row",
  about,
  coverings: ["shingle", "thatch", "plank"],
  front: 0,
  log,
  roof,
  parts,
  rooms: [
    { name: "shelter", area: { x: [GRANARY, BARN], z: [BACK, FRONT] }, floor: FLOOR.shelter, ceiling: BEAM + 0.4 },
    { name: "granary", area: { x: [WEST, GRANARY], z: [BACK, FRONT] }, floor: FLOOR.granary, ceiling: BEAM + 0.02 },
    { name: "barn", area: { x: [BARN, EAST], z: [BACK, FRONT] }, floor: FLOOR.barn, ceiling: BEAM + 0.4 },
  ],
  doorways: [
    { name: "shelter-front", panel: open(first.x + first.thick / 2, second.x - second.thick / 2), into: "shelter", open: true },
    { name: "granary-door", panel: granaryDoor, into: "granary", from: "shelter", door: { colour: "#75684f", board: 0.21, battens: [0.17, 0.8], straps: [0.17, 0.8] } },
    { name: "barn-door", panel: barnPanel, into: "barn", door: { colour: "#6a6153", board: 0.18, battens: [0.15, 0.82], straps: [0.15, 0.82] } },
  ],
  lights: [
    { name: "window", room: "granary", at: [-5.6, 2.1, 3], colour: DAY, strength: 18, reach: 9, window: true },
    { name: "doorway", room: "granary", at: [-5, 1.9, 0.4], colour: DAY, strength: 13, reach: 9, window: true, doorway: "granary-door" },
    { name: "candle-granary", room: "granary", at: lit([LANTERNS.granary[0] - 0.35, LANTERNS.granary[1] + 0.1, LANTERNS.granary[2] + 0.75]), colour: CANDLE, strength: 17, reach: 12 },
    { name: "front", room: "shelter", at: [-1.2, 2.1, 1.9], colour: DAY, strength: 16, reach: 9, window: true },
    { name: "cart-bay", room: "shelter", at: [3.05, 1.7, 2.3], colour: DAY, strength: 14, reach: 9, window: true },
    { name: "candle-shelter", room: "shelter", at: lit([LANTERNS.shelter[0] + 0.75, LANTERNS.shelter[1] + 0.1, LANTERNS.shelter[2] - 0.35]), colour: CANDLE, strength: 18, reach: 12 },
    { name: "candle-cart", room: "shelter", at: lit([LANTERNS.cart[0] + 0.45, LANTERNS.cart[1] + 0.1, LANTERNS.cart[2] + 0.75]), colour: CANDLE, strength: 17, reach: 12 },
    { name: "hatch", room: "barn", at: [7.6, 2.7, -1.6], colour: DAY, strength: 15, reach: 9, window: true },
    { name: "gaps", room: "barn", at: [6.6, 2.5, 2.9], colour: DAY, strength: 14, reach: 9, window: true },
    { name: "barn-doorway", room: "barn", at: [7.8, 1.7, 2.7], colour: DAY, strength: 10, reach: 9, window: true, doorway: "barn-door" },
    { name: "candle-barn", room: "barn", at: lit([LANTERNS.barn[0] - 0.45, LANTERNS.barn[1] + 0.55, LANTERNS.barn[2] - 0.45]), colour: CANDLE, strength: 18, reach: 12 },
  ],
};
