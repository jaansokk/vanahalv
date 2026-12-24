// The tall granary of a rich farm: one room with grain bins, clothes and tubs, an upper floor over
// it, and across the entrance gable a balcony on posts, with a rail of sawn boards, under a roof that
// reaches far out. It follows the granary of the Lambriki farm in Koselki, Setomaa, as Richard
// Indreko drew and measured it in 1924; `about` below has every source and what was taken from it.
// Pending an expert's review, like every heritage asset: never for villains.
//
// x runs along its length, with the entrance gable at -x and the bins at +x. Seen from the front, the
// right-hand side is +z. The balcony, its stair and the upper floor are seen, never entered.

import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, Quaternion, Shape, TorusGeometry, Vector2, Vector3 } from "three";
import { courseHeight, roofHeightAt, wallLogs, wallTop, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingAbout, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS } from "./coverings";
import { lumps } from "./hay";
import { bar, drawings, extruded, jug, solidBox, stone, tintBy, turned, type List } from "./house";
import { block, board, merged, polygons, rod, tint } from "./shapes";
import { mortarWall, stones, type Laying, type WallFrame } from "./stonework";
import type { SurfaceName } from "./surfaces";

const LAMBRIKI = "Lambriki farm, Koselki village, Estonian National Museum";
const BOOKLET = "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf";
const muis = (n: number) => `https://www.muis.ee/museaalview/${n}`;
const NC = "CC BY-NC 4.0";
const NONE = "Licence: none stated";

const about: BuildingAbout = {
  name: "Tall granary with a balcony on posts",
  follows:
    "It follows the granary of Vasil Lambriki's farm in Koselki village, Vilo parish, Setomaa. Richard Indreko measured and drew it in 1924. When it was built is not recorded. Neither drawing shows what stood inside, so the room follows a granary drawn in Tsilli village, Setomaa, in 1935.",
  settings: ["yard", "village"],
  references: [
    { title: `Plan and section of the granary with a balcony, ${LAMBRIKI}, ERM EJ 14:50`, creator: "Richard Indreko, 1924", url: muis(630482), licence: NC, took: "The measures, at 2 cm to 1 m: the nearly square plan, the two floors and their heights, the balcony's depth, its three posts, the beams between two cross logs, the boards of its floor, the stair's place at the left with ten treads, both doors, the four steps, the handrail, and how far the roof reaches on each side." },
    { title: `The granary with a balcony from the front, ${LAMBRIKI}, ERM EJ 14:49`, creator: "Richard Indreko, 1924", url: muis(630477), licence: NC, took: "The front: the rail of twelve sawn boards between two end posts and the shape of each board, the squared beam ends one over the other, the thick left post on a round stone, the thinner post right of the door, the stair that starts above the ground behind the left post, the upper door over the lower one, the footing of fitted stones, the steps with the low boarded hatch beside them, and logs up to the ridge." },
    { title: "Granary with a balcony, Estonian National Museum, ERM EJ 50:63", creator: "Viktor Reier, 1903", url: muis(607893), licence: NC, took: "The big thatched roof and its steeper slope, the upper door's frame and three boards, the stair with flat treads beside the lower door, and the plain slats at the balcony's sides." },
    { title: "Inside the granary of the Paavel Mattise farm, Tsilli village, Estonian National Museum, ERM EJ 64:79", creator: "Hugo Blaubrück, 1935", url: muis(607577), licence: NC, took: "The room: bins in two steps along the end wall, their post with a rounded head, the large open tub on three of its staves, the two small tubs with lids, the long trough with a board lid and a small box on it, the tall tub with a dipper on its lid, the shelf high on the wall, the ceiling beam and the pole in loops of twisted withy." },
    { title: "Seto farm architecture, a booklet, pages 36 to 40", creator: "Ahto Raudoja, 2014", url: BOOKLET, licence: NONE, took: "The heights of the two-step bins, bins of broad hewn planks, a bin for each kind of grain, that clothes chests stood in granaries, the framed chest on legs of the photograph on page 36, small holes cut in the gables between two logs, a door that opens inward, and the balcony's beams: two wall logs and a ceiling beam." },
    { title: "Sections and views of the granary of the Suurpuu farm, Molnika village, Estonian National Museum, ERM EJ 64:15", creator: "Hugo Blaubrück, 1935", url: muis(604335), licence: NC, took: "The slope of a thatched granary roof in the same parish, about 45 degrees, and the vent one log high in its gable." },
    { title: "Steelyard, Setomaa Museums, Saatse Museum, STM SSM 26 E", creator: "Maker and year not stated", url: muis(2820388), licence: "Public domain", took: "The wooden rod, 71 cm long, with its ringed head at one end and an iron hook at the other." },
  ],
  changed: [
    "The whole building is 15 percent larger than measured, so that a child can walk between the goods: 5 m by 5 m between the walls' middles, not 4.36 m by 4.34 m.",
    "The roof slopes at 43 degrees. The section of 1924 gives 32 degrees, and the drawing of 1903 nearly 50. So the ridge is 7.1 m high. The measured one, made 15 percent larger, would be 6 m.",
    "The lower doorway is 0.94 m wide. The plan gives 0.86 m.",
    "The door and the post beside it stand between their places in the plan and in the front view, which differ by about 0.8 m.",
    "The stair is shut: boards lie over its opening in the balcony's floor, and a panel covers its lowest treads.",
    "The space under the floor is closed and has no cellar. The section shows one about 1.2 m high, with steps down into it.",
    "The light from the small hatch is stronger than so small an opening would give.",
  ],
  guessed: [
    "The back gable and both long sides, which no drawing shows. They are plain log walls, as the plan has them.",
    "The hatch with a sliding board in the back wall. The booklet says only that granaries had no windows but small holes in their gables.",
    "The rail's boards are read from a drawing 33 cm wide: a flat board with two pairs of points and a narrower part between them. An expert should check this shape. It is the one sawn detail here.",
    "The log that carries the foot of the stair. The front view only shows that the stair starts above the ground.",
    "That the boards beside the steps are the hatch of the cellar.",
    "A second ceiling beam and the two bin posts that carry both beams.",
    "Where the chest, the tubs, the trough, the sacks and the clothes stand and hang, and the pile of empty sacks. The clothes are plain, and no source shows them in a Seto granary: the booklet only says that they were kept there.",
    "The two lanterns with a candle, which burn by day too.",
    "The colours of the grain and the clothes.",
  ],
  shared: ["The lanterns, the sacks and the grain are drawn much as in the low granary with a loft, and so is the way the logs are shaded.", "The footing is laid as the fieldstone shed's walls are."],
  tooNew: "A shingle roof on a granary, which came in the 1920s and 1930s. Give it thatch. A granary with such a balcony was drawn in 1903, so the rest suits 1900.",
};

// Measures, in metres: those of the 1924 drawings, 15 percent larger.

const LOG: LogStyle = { diameter: 0.245, rise: 0.228, overhang: 0.24 };
const R = LOG.diameter / 2;
/** The entrance gable, the back gable and the two long walls. */
const FRONT = -2.5;
const BACK = 2.5;
const SIDE = 2.5;
/** The room's inner faces. */
const IX = BACK - R;
const IZ = SIDE - R;
const BASE = 0.45;
const COURSES = 17;
const F = 0.62;

const PITCH = 0.95;
const ROOF: Roof = (() => {
  const half = SIDE + 0.95;
  const eave = 3.8;
  const [x0, x1] = [FRONT - 2.32, BACK + 1.02];
  return { cx: (x0 + x1) / 2, cz: 0, length: x1 - x0, depth: 2 * half, eave, ridge: eave + PITCH * half, gablet: 1, thatch: 0.24 };
})();
const under = (z: number) => roofHeightAt(ROOF, 0, z) ?? ROOF.eave;
const SLANT = Math.hypot(1, PITCH);

const POST = 0.15;
const DOOR = { from: -0.37, to: 0.57, bottom: 0.74, top: 2.265 } as const;
const UPPER = { from: -0.34, to: 0.54, bottom: 3.21, top: 4.32 } as const;
const HATCH = { from: -0.02, to: 0.46, bottom: 1.83, top: 2.28 } as const;
const VENT = { from: -0.17, to: 0.17, bottom: 4.79, top: 5.02 } as const;

const gable = { axis: "z", from: -SIDE, to: SIDE, base: BASE, courses: COURSES, offset: 0, gable: true } as const;
const long = { axis: "x", from: FRONT, to: BACK, base: BASE, courses: COURSES, offset: 0.5 } as const;
const WALLS = {
  front: { ...gable, at: FRONT, openings: [{ from: DOOR.from - POST + 0.02, to: DOOR.to + POST - 0.02, bottom: 0.72, top: DOOR.top }, { from: UPPER.from - 0.09, to: UPPER.to + 0.09, bottom: UPPER.bottom, top: UPPER.top }] } as Wall,
  back: { ...gable, at: BACK, openings: [HATCH, VENT] } as Wall,
  right: { ...long, at: SIDE } as Wall,
  left: { ...long, at: -SIDE } as Wall,
};

/** The beams under the upper floor lie level with the long walls' tenth log. */
const BEAM = courseHeight(WALLS.left, LOG, 9);
const BEAMS = [-1.2, 1.2] as const;
/** What is lower belongs to the room, and what is higher to the upper floor. */
const CEILING = BEAM + R - 0.02;
/** The balcony: the line of its posts, the two cross logs its beams lie between, and its floor. */
const LINE = FRONT - 1.27;
const CROSS = [courseHeight(WALLS.front, LOG, 9), courseHeight(WALLS.front, LOG, 10)] as const;
const DECK = BEAM + R + 0.05;
const RAIL = { top: 4.05, end: 2.43 } as const;
/** Its three posts: where each stands, how thick it is, and the top of the stone under it. */
const POSTS = [{ z: -2.42, r: 0.12, foot: 0.33 }, { z: 0.93, r: 0.062, foot: 0.03 }, { z: 2.42, r: 0.125, foot: 0.05 }] as const;

// Small helpers.

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const mix = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const chance = (seed: number, i: number, k = 0) => hash3(seed * 5.17 + i * 1.37, k * 2.31 + 0.5, seed + i * 0.71);
const moved = (g: BufferGeometry, at: Point, yaw = 0) => g.applyMatrix4(new Matrix4().makeRotationY(yaw).setPosition(...at));
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 8, taper = 0.92) => tint(rod(a, b, r, segments, r * taper), tone * (0.9 + 0.2 * hash3(a.x + b.z, a.y, a.z + b.x)));
const put = (list: List, surface: SurfaceName, ...gs: BufferGeometry[]) => void list.push(...gs.map((g): List[number] => [surface, g]));

/** Multiplies a geometry's tint by a colour worked out from where each point lies and the way it faces. */
function shaded(g: BufferGeometry, by: (p: Vector3, n: Vector3) => readonly [number, number, number]): BufferGeometry {
  const [pos, nor, own] = [g.getAttribute("position"), g.getAttribute("normal"), g.getAttribute("color")];
  const list = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = by(new Vector3().fromBufferAttribute(pos, i), new Vector3().fromBufferAttribute(nor, i));
    list.set([own.getX(i) * c[0], own.getY(i) * c[1], own.getZ(i) * c[2]], i * 3);
  }
  return g.setAttribute("color", new Float32BufferAttribute(list, 3));
}

/** A ring of round wood or iron about `c`, across `normal`. */
function ring(c: Point, r: number, thick: number, normal: Point, segments = 12): BufferGeometry {
  const g = new TorusGeometry(r, thick, 5, segments);
  g.lookAt(new Vector3(...normal));
  return g.translate(...c);
}

/** A log along x or z whose cut ends are paler, brown as wood is where no rain falls. */
const beam = (a: Vector3, b: Vector3, r: number, tone: number) => shaded(tint(rod(a, b, r, 10), tone), (_, n) => (Math.max(Math.abs(n.x), Math.abs(n.z)) > 0.97 && Math.abs(n.dot(b.clone().sub(a).normalize())) > 0.9 ? [1.4, 1.28, 1.1] : [1.14, 1.0, 0.8]));

// The log walls.

/**
 * A wall's logs, straight and evenly cut: silver-grey where the weather reaches them, brown under the
 * deep roof and in the room. `inward` is the side of the wall the room is on, and `which` picks the
 * logs by the height of their middles.
 */
function logs(w: Wall, inward: 1 | -1, which: (y: number) => boolean): BufferGeometry {
  const inside = (p: Vector3) => Math.abs(p.x) < IX + 0.07 && Math.abs(p.z) < IZ + 0.07;
  return merged(
    wallLogs(w, LOG, ROOF).filter((l) => which(l.y)).map((l) => {
      const k = Math.round((l.y - R - w.base) / LOG.rise - w.offset);
      // Sawn log ends, nearly in line. Those in the gable stop at the roof.
      const uneven = (s: number) => (k < w.courses ? 0.035 * (hash3(l.y, l.at, s) - 0.5) : 0);
      const from = l.from < w.from ? l.from - uneven(1) : l.from;
      const to = l.to > w.to ? l.to + uneven(2) : l.to;
      const span = to - from;
      // Never so thin that light shows between two of them.
      const r = R * (1.02 + hash3(l.at, l.y, 3) * 0.045);
      const g = new CylinderGeometry(r, r, span, 10, Math.max(1, Math.round(span / 0.7)));
      g.deleteAttribute("uv");
      const tone = 0.88 + 0.24 * hash3(l.y, l.at, 5);
      shaded(tint(g, tone), (_, n) => (Math.abs(n.y) > 0.9 ? [1.28, 1.24, 1.14] : [1, 1, 1]));
      g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), l.axis === "x" ? V(1, 0, 0) : V(0, 0, 1)));
      if (l.axis === "x") g.translate((from + to) / 2, l.y, l.at);
      else g.translate(l.at, l.y, (from + to) / 2);
      return shaded(g, (q, n) => {
        const into = (l.axis === "x" ? n.z : n.x) * inward;
        const streak = 0.93 + 0.14 * hash3(Math.round(q.x * 2), Math.round(q.y * 9), Math.round(q.z * 2));
        if (into > 0.05 && inside(q)) return [1.2 * streak, 1.05 * streak, 0.84 * streak];
        const damp = mix(0.74, 1, (q.y - 0.4) / 0.6);
        // The balcony and the roof keep the front dry from top to bottom, the eaves only the top of the other walls.
        const dry = l.axis === "z" && q.x < 0 ? mix(0.6, 1, (q.y - 0.9) / 0.8) * (Math.abs(q.z) > SIDE + R ? 0.3 : 1) : mix(0, 0.85, (q.y - 3.1) / 0.9);
        const t = streak * damp;
        return [t * mix(1.1, 1.18, dry), t * mix(1.12, 1.02, dry), t * mix(1.18, 0.8, dry)];
      });
    }),
  );
}

const line = (w: Wall): BuildingPart["pieces"] => ({ walls: [{ ...w, courses: 0, openings: [], gable: false }] });
const TOP = { gable: wallTop(WALLS.front, LOG), side: wallTop(WALLS.right, LOG) };
const low = (y: number) => y < CEILING;
const high = (y: number) => y >= CEILING;

/** The front wall as high as the room, with the broad posts its door hangs between. */
function frontWall(): List {
  const list: List = [["logsZ", logs(WALLS.front, 1, low)]];
  const [x0, x1] = [FRONT - R - 0.02, FRONT + R + 0.015];
  put(list, "boards", bar([x0, 0.695, DOOR.from - POST], [x1, DOOR.top + 0.02, DOOR.from], 1.55), bar([x0, 0.695, DOOR.to], [x1, DOOR.top + 0.02, DOOR.to + POST], 1.65));
  // The threshold, worn in its middle.
  put(list, "boardsZ", bar([FRONT - 0.1, 0.66, DOOR.from], [FRONT + 0.11, DOOR.bottom, DOOR.to], 1.6));
  return list;
}

/** The hatch in the back wall: a frame through the logs, and on the inside a board that slides over it between two laths. */
function hatch(list: List) {
  const { from, to, bottom, top } = HATCH;
  const [x0, x1] = [BACK - R - 0.012, BACK + R + 0.012];
  put(list, "dryWood", bar([x0, bottom - 0.03, from - 0.05], [x1, top + 0.03, from + 0.01], 1.15), bar([x0, bottom - 0.03, to - 0.01], [x1, top + 0.03, to + 0.05], 1.1), bar([x0, bottom - 0.05, from], [x1, bottom + 0.005, to], 1.2), bar([x0, top - 0.005, from], [x1, top + 0.045, to], 1.05));
  const x = IX;
  for (const y of [bottom - 0.05, top + 0.005]) put(list, "dryWood", bar([x - 0.075, y, from - 0.08], [x + 0.03, y + 0.04, to + 0.62], 0.95));
  put(list, "dryWood", bar([x - 0.05, bottom - 0.012, to + 0.07], [x - 0.024, top + 0.007, to + 0.57], 1.3), bar([x - 0.085, (bottom + top) / 2 - 0.08, to + 0.13], [x - 0.05, (bottom + top) / 2 + 0.08, to + 0.165], 0.9));
}

/** The shelf on two brackets over the bins, with a small box, a jug and two round boxes of bent wood. */
function shelf(list: List) {
  const [y, z0, z1] = [2.0, -2.16, -0.62];
  put(list, "dryWood", bar([IX - 0.3, y, z0], [IX + 0.05, y + 0.035, z1], 1.2));
  for (const z of [z0 + 0.22, z1 - 0.22]) put(list, "dryWood", tint(board(V(IX - 0.25, y - 0.01, z), V(IX + 0.02, y - 0.24, z), 0.05, 0.04, V(-0.6, -0.8, 0)), 0.9));
  crate(list, [IX - 0.28, y + 0.035, -1.32], [IX - 0.02, y + 0.17, -0.8], 0.016, 1.05);
  put(list, "painted", jug([IX - 0.15, y + 0.035, -1.98], 0.24, "#6d4a36"));
  for (const [z, r, h, t] of [[-1.7, 0.105, 0.12, 1.2], [-1.46, 0.08, 0.09, 1.35]] as const) {
    put(list, "wood", turned([[0, 0], [r, 0], [r, h], [r + 0.006, h], [r + 0.006, h + 0.03], [0, h + 0.034]], [IX - 0.15, y + 0.035, z], t, 14));
  }
}

function backWall(): List {
  const list: List = [["logsZ", logs(WALLS.back, -1, low)]];
  hatch(list);
  shelf(list);
  return list;
}

// The upper floor: all that lies over the room, but for the roof.

/** The two rafters over a log gable's cut ends, up to the covering. */
function gableRafters(x: number): BufferGeometry[] {
  const r = 0.125;
  const drop = (r - 0.03) * SLANT;
  const foot = SIDE + 0.55;
  return [1, -1].map((s) => shaded(tint(rod(V(x, under(foot) - drop, s * foot), V(x, under(0) - drop + 0.02, 0), r, 8), 0.9), () => [1.12, 1, 0.82]));
}

function upperFloor(): List {
  const list: List = [["logsZ", logs(WALLS.front, 1, high)], ["logsZ", logs(WALLS.back, -1, high)], ["logsX", logs(WALLS.left, 1, high)], ["logsX", logs(WALLS.right, -1, high)]];
  for (const x of [FRONT, BACK]) put(list, "logsZ", ...gableRafters(x));
  // The upper door, always shut: three broad boards between two posts, under a lintel that runs past them, as in 1903.
  const [x0, x1] = [FRONT - R - 0.025, FRONT + R];
  const { from, to, bottom, top } = UPPER;
  const each = (to - from) / 3;
  for (let i = 0; i < 3; i++) put(list, "boards", tint(block([0.035, top - bottom - 0.02, each - 0.009], [FRONT - 0.085 - (i % 2) * 0.006, (top + bottom) / 2, from + (i + 0.5) * each]), 1.45 + 0.25 * chance(13, i)));
  put(list, "boards", bar([FRONT - 0.07, bottom, from], [FRONT - 0.03, top, to], 0.35));
  for (const z of [from - 0.11, to]) put(list, "boards", bar([x0, bottom - 0.02, z], [x1, top, z + 0.11], 1.65));
  put(list, "boardsZ", bar([x0 - 0.01, top - 0.01, from - 0.17], [x1, top + 0.1, to + 0.17], 1.6), bar([x0 - 0.012, bottom - 0.06, from - 0.11], [x1, bottom + 0.008, to + 0.11], 1.5));
  put(list, "iron", ring([FRONT - 0.12, 3.72, to - 0.12], 0.035, 0.007, [1, 0, 0]), bar([FRONT - 0.112, 3.7, to - 0.15], [FRONT - 0.104, 3.82, to - 0.09], 1));
  // The vent's frame in the back gable, with the dark behind it.
  for (const z of [VENT.from - 0.01, VENT.to - 0.03]) put(list, "boards", bar([BACK - 0.1, VENT.bottom - 0.02, z], [BACK + 0.105, VENT.top + 0.02, z + 0.04], 1.1));
  put(list, "dark", bar([BACK - 0.09, VENT.bottom - 0.02, VENT.from], [BACK - 0.05, VENT.top + 0.02, VENT.to], 1));
  // The room's ceiling: thick boards on the two beams.
  for (const z of BEAMS) put(list, "logsX", beam(V(FRONT + 0.05, BEAM, z), V(BACK + R + 0.015, BEAM, z), R, 0.95));
  let x = FRONT + 0.06;
  for (let i = 0; x < BACK - 0.08; i++) {
    const end = Math.min(BACK - 0.06, x + 0.26 + 0.1 * chance(6, i));
    put(list, "dryWood", tint(block([end - x - 0.006, 0.05, 2 * SIDE - 0.12], [(x + end) / 2, BEAM + R + 0.025 + 0.004 * chance(6, i, 1), 0]), 0.82 + 0.3 * chance(6, i, 2)));
    x = end;
  }
  return list;
}

/** The boxes of a gable's triangle, in steps. */
const gableBoxes = (x: number): PartBox[] =>
  [0, 1, 2, 3].map((i) => {
    const rise = (ROOF.ridge - TOP.gable) / 4;
    const y = TOP.gable + i * rise;
    const half = Math.min(SIDE, (ROOF.ridge - y - rise / 2) / PITCH);
    return solidBox([x - R, y, -half], [x + R, y + rise, half]);
  });

// Under the walls, the floor and the steps.

const LAY: Laying = { large: [0.14, 0.25], tries: [80, 50, 60], out: 0.036, bevel: true };
/** The footing's outer face, a little inside the logs' own. */
const FACE = SIDE + R - 0.03;

function footing(): List {
  const list: List = [];
  const faces: WallFrame[] = [(u, y, w) => [-FACE - w, y, u], (u, y, w) => [FACE + w, y, -u], (u, y, w) => [u, y, FACE + w], (u, y, w) => [-u, y, -FACE - w]];
  faces.forEach((at, i) => {
    const area = { from: -FACE, to: FACE, bottom: -0.02, high: BASE };
    put(list, "mortar", shaded(tint(mortarWall(at, area.from, area.to, area.bottom, area.high, 0.36), 0.62), () => [1, 1, 1]));
    put(list, "granite", shaded(stones(at, area, LAY, 41 + i * 7), () => [0.72, 0.7, 0.67]));
  });
  // The dark under the floor, and the half logs under the long walls, which start half a log higher.
  put(list, "earth", bar([FRONT - 0.03, 0.1, -SIDE + 0.03], [BACK + 0.03, F - 0.06, SIDE - 0.03], 0.16, 0));
  // The edge of the floor along the front, behind the wall's lowest log.
  put(list, "boardsZ", bar([FRONT - 0.07, BASE - 0.03, -SIDE + 0.1], [FRONT - 0.03, F - 0.052, SIDE - 0.1], 1.1));
  put(list, "logsX", ...[-SIDE, SIDE].map((z) => tint(rod(V(FRONT - 0.11, BASE + 0.02, z), V(BACK + 0.11, BASE + 0.02, z), 0.118, 10), 0.85)));
  return list;
}

/** Broad boards across the room, from one long wall to the other, scrubbed pale where it is walked on. */
function floor(): List {
  const list: List = [];
  let x = FRONT - 0.03;
  for (let i = 0; x < BACK + 0.02; i++) {
    let end = Math.min(BACK + 0.03, x + 0.25 + 0.11 * chance(1, i));
    if (BACK + 0.03 - end < 0.12) end = BACK + 0.03;
    const cut = (i % 2 ? -0.95 : 1.05) + 0.5 * (chance(1, i, 1) - 0.5);
    for (const [k, [a, b]] of ([[-SIDE + 0.02, cut - 0.004], [cut + 0.004, SIDE - 0.02]] as const).entries()) {
      const y = F - 0.007 * chance(1, i, 2 + k);
      put(list, "planksZ", tint(block([end - x - 0.009, 0.05, b - a], [(x + end) / 2, y - 0.025, (a + b) / 2]), 0.86 + 0.32 * chance(1, i, 5 + k)));
    }
    x = end;
  }
  return list;
}

/** The tops of the four treads, from the door down, and where each lies. */
const STEPS = [0.592, 0.444, 0.296, 0.148] as const;
const WIDE = [DOOR.from - 0.05, DOOR.to + 0.05] as const;
const RUN = 0.27;
const tread = (i: number) => [FRONT - R - 0.03 - (i + 1) * RUN, FRONT - R - 0.03 - i * RUN] as const;
const CELLAR = { x: FRONT - R - 0.27, z: [0.7, 1.16], top: 0.66 } as const;

function steps(): List {
  const list: List = [];
  const [z0, z1] = WIDE;
  for (const [i, top] of STEPS.entries()) {
    const [a, b] = tread(i);
    put(list, "boardsZ", bar([a - 0.025, top - 0.05, z0], [b, top, z1], 1.45, 0.1), bar([a + 0.02, top - 0.148, z0 + 0.01], [a + 0.04, top - 0.05, z1 - 0.01], 0.7));
  }
  // The two sloping boards that hold the treads.
  for (const z of [z0 - 0.025, z1 + 0.025]) put(list, "boards", tint(board(V(tread(3)[0] - 0.06, 0.06, z), V(FRONT - R - 0.01, 0.62, z), 0.25, 0.045, V(0, 0, 1)), 1.35));
  // The low hatch beside them, of upright boards.
  const [c0, c1] = CELLAR.z;
  for (let i = 0; i < 3; i++) put(list, "boards", bar([CELLAR.x, 0, mix(c0, c1, i / 3) + 0.004], [CELLAR.x + 0.03, CELLAR.top - 0.02 * chance(3, i), mix(c0, c1, (i + 1) / 3) - 0.004], 1.35 + 0.3 * chance(3, i, 1)));
  put(list, "boards", bar([CELLAR.x + 0.03, 0, c1 - 0.03], [FRONT - R + 0.03, CELLAR.top - 0.03, c1], 1.2), bar([CELLAR.x + 0.03, 0, c0], [FRONT - R + 0.03, CELLAR.top - 0.03, c0 + 0.03], 1.1));
  put(list, "boardsZ", tint(board(V((CELLAR.x + FRONT - R) / 2, CELLAR.top + 0.005, c0 - 0.03), V((CELLAR.x + FRONT - R) / 2, CELLAR.top + 0.005, c1 + 0.03), 0.33, 0.03, V(-0.1, 1, 0)), 1.45));
  return list;
}

// The balcony.

/**
 * One board of the rail, as in the front view of 1924: flat, with a point to each side at a quarter
 * and at two thirds of its height, and a little narrower between them. Half its width at each height.
 */
const SAWN: readonly (readonly [width: number, height: number])[] = [[0.093, 0], [0.093, 0.28], [0.122, 0.335], [0.074, 0.385], [0.086, 0.53], [0.074, 0.675], [0.122, 0.725], [0.088, 0.78], [0.088, 1]];
function sawnBoard(z: number, y0: number, y1: number): BufferGeometry {
  const side = SAWN.map(([w, h]) => new Vector2(w, mix(y0, y1, h)));
  const g = extruded(new Shape([...side, ...side.map((p) => new Vector2(-p.x, p.y)).reverse()]), 0.03);
  return g.rotateY(Math.PI / 2).translate(LINE - 0.015, 0, z);
}

/** The stair: where its foot stands on its log and its head meets the beam, and its two sides. */
const STAIR = { foot: { z: -2.4, y: 0.58 }, head: { z: -1.35, y: 2.84 }, x: [LINE + 0.36, FRONT - R - 0.07] } as const;

function balcony(): List {
  const list: List = [];
  // The posts, the left one on a round stone.
  POSTS.forEach((p, i) => {
    put(list, "logsZ", shaded(tint(rod(V(LINE, p.foot, p.z), V(LINE, CROSS[0] - R + 0.02, p.z), p.r, 12, p.r * 0.94), 1.05), (q) => { const t = mix(0.72, 1, (q.y - 0.1) / 0.9) * (0.94 + 0.12 * hash3(Math.round(q.x * 40), i, Math.round(q.z * 40))); return [t * 1.16, t * 1.04, t * 0.86]; }));
  });
  put(list, "granite", stone([LINE - 0.02, 0.15, POSTS[0].z], [0.56, 0.44, 0.62]), stone([LINE, 0, POSTS[2].z], [0.46, 0.16, 0.44]));
  // Two cross logs, one on the posts and one on the beams, and between and over them the long walls' logs, with squared ends.
  for (const y of CROSS) put(list, "logsZ", beam(V(LINE, y, -SIDE - 0.13), V(LINE, y, SIDE + 0.13), R * 1.03, y === CROSS[0] ? 0.92 : 1.08));
  for (const z of [-SIDE, SIDE]) for (const k of [9, 10]) {
    const y = courseHeight(WALLS.left, LOG, k);
    put(list, "logsX", beam(V(FRONT - LOG.overhang + 0.06, y, z), V(LINE + 0.1, y, z), R * 1.02, 0.98));
    put(list, "boards", bar([LINE - 0.24, y - 0.108, z - 0.115], [LINE + 0.12, y + 0.108, z + 0.115], 1.5, 0.08));
  }
  for (const z of BEAMS) put(list, "logsX", beam(V(FRONT + 0.02, BEAM, z), V(LINE + 0.02, BEAM, z), R * 0.98, 1));
  // Its floor: planks along the gable, and over the stair, at the left, a shut hatch of boards that lie the other way.
  const [x0, x1] = [LINE + 0.02, FRONT - R + 0.02];
  const open = [-SIDE + R + 0.02, BEAMS[0] - 0.06] as const;
  for (let i = 0; i < 5; i++) {
    const [a, b] = [mix(x0, x1, i / 5) + 0.004, mix(x0, x1, (i + 1) / 5) - 0.004];
    put(list, "boardsZ", bar([a, BEAM + R, open[1]], [b, DECK - 0.006 * chance(4, i), SIDE - R - 0.02], 1.35, 0.14));
  }
  for (let i = 0; i < 6; i++) put(list, "boardsX", bar([x0, BEAM + R, mix(open[0], open[1], i / 6) + 0.004], [x1, DECK - 0.004 * chance(5, i), mix(open[0], open[1], (i + 1) / 6) - 0.004], 1.5, 0.14));
  // The rail: twelve sawn boards between two square posts, under a squared pole that runs past them.
  const [y0, y1] = [CROSS[1] + R - 0.012, RAIL.top - 0.105];
  for (const s of [-1, 1]) put(list, "boards", bar([LINE - 0.07, y0 + 0.08, s * RAIL.end - 0.07], [LINE + 0.07, y1, s * RAIL.end + 0.07], 1.75, 0.05));
  put(list, "boardsZ", bar([LINE - 0.08, y1, -RAIL.end - 0.17], [LINE + 0.08, RAIL.top, RAIL.end + 0.17], 1.8, 0.02));
  for (let i = 0; i < 12; i++) put(list, "boards", tint(sawnBoard((i - 5.5) * 0.372, y0, y1 + 0.004), 1.72 + 0.34 * chance(9, i)));
  // Its two sides, of plain slats, as in 1903.
  for (const s of [-1, 1]) {
    const z = s * RAIL.end;
    put(list, "boardsX", bar([LINE + 0.07, y1 + 0.01, z - 0.045], [FRONT - R + 0.03, RAIL.top - 0.02, z + 0.045], 1.65, 0.05));
    for (let i = 0; i < 4; i++) put(list, "boards", bar([LINE + 0.2 + i * 0.24, 3.07, z - 0.014], [LINE + 0.32 + i * 0.24, y1 + 0.012, z + 0.014], 1.55, 0.12));
  }
  stair(list);
  // The handrail from the door's post down to the thin post.
  put(list, "logsX", pole(V(FRONT - R - 0.01, 1.56, DOOR.to + 0.09), V(LINE + 0.03, 1.0, POSTS[1].z - 0.02), 0.034, 1.35));
  return list;
}

/**
 * The stair, as steep as a ladder. Its foot stands half a metre up, on a log from the left post to the
 * wall, a panel of boards covers its lowest treads, and a shut hatch lies over its head.
 */
function stair(list: List) {
  const { foot, head, x: [a, b] } = STAIR;
  const at = (k: number, x: number) => V(x, mix(foot.y, head.y, k), mix(foot.z, head.z, k));
  put(list, "logsX", beam(V(LINE + 0.05, foot.y - 0.12, foot.z), V(FRONT - R + 0.06, foot.y - 0.12, foot.z), 0.1, 1.05));
  for (const x of [a, b]) put(list, "boards", tint(board(at(0, x), at(1, x), 0.19, 0.05, V(1, 0, 0)), 1.7));
  for (let i = 0; i < 10; i++) {
    const p = at((i + 0.7) / 10.4, 0);
    put(list, "boardsX", bar([a + 0.02, p.y - 0.018, p.z - 0.09], [b - 0.02, p.y + 0.018, p.z + 0.09], 1.45, 0.14));
  }
  const up = V(0, head.z - foot.z, -(head.y - foot.y)).normalize();
  for (let i = 0; i < 3; i++) {
    const x = mix(a - 0.02, b + 0.02, (i + 0.5) / 3);
    put(list, "boards", tint(board(at(0.02, x).addScaledVector(up, 0.12), at(0.5 - 0.015 * i, x).addScaledVector(up, 0.12), 0.21, 0.024, up), 1.35 + 0.35 * chance(8, i)));
  }
  for (const k of [0.1, 0.42]) put(list, "boardsX", tint(board(at(k, a - 0.05).addScaledVector(up, 0.147), at(k, b + 0.03).addScaledVector(up, 0.147), 0.09, 0.03, up), 1.2));
}

// The bins: along the end wall in two steps, of broad hewn planks let into square posts.

const BINS = { back: IX + 0.03, high: IX - 0.92, low: IX - 1.44, tops: { high: F + 1.08, low: F + 0.46 }, splits: [-IZ - 0.03, -1.2, 0, 1.2, IZ + 0.03] } as const;
/** What each holds: how high it lies, and its colour over the grain's own: rye, barley, oats and peas. */
const GRAIN = [{ level: 0.93, colour: [0.86, 0.9, 0.86] }, { level: 0.8, colour: [1.2, 1.1, 0.92] }, { level: 0.97, colour: [1.42, 1.4, 1.36] }, { level: 0.6, colour: [1.05, 1.18, 0.86] }] as const;

/** A surface over a rectangle at the heights `at` gives, for grain, with a tint for each point. */
function skin(x: readonly [number, number], z: readonly [number, number], cells: readonly [number, number], at: (x: number, z: number) => number, colour: (x: number, z: number) => readonly [number, number, number]): BufferGeometry {
  const [nx, nz] = cells;
  const [pos, col, index]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const [px, pz] = [mix(x[0], x[1], i / nx), mix(z[0], z[1], j / nz)];
      pos.push(px, at(px, pz), pz);
      col.push(...colour(px, pz));
      const k = i * (nz + 1) + j;
      if (i < nx && j < nz) index.push(k, k + 1, k + nz + 2, k, k + nz + 2, k + nz + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * Turns the normals of a geometry's upright faces a little upwards, so that what stands by the
 * right-hand wall takes the room's light on the side that is seen once that wall is hidden.
 */
function lifted(g: BufferGeometry, which: (n: Vector3) => boolean = () => true): BufferGeometry {
  const n = g.getAttribute("normal");
  for (let i = 0; i < n.count; i++) {
    const m = new Vector3().fromBufferAttribute(n, i);
    if (m.y > 0.5 || !which(m)) continue;
    m.setY(0.75).normalize();
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return g;
}

/** Grain's tint: specks of `c`. */
const specks = (c: readonly [number, number, number], seed: number) => (x: number, z: number): [number, number, number] => {
  const t = 0.88 + 0.24 * hash3(Math.round(x * 30), Math.round(z * 30), seed);
  return [c[0] * t, c[1] * t, c[2] * t];
};

function bins(): List {
  const list: List = [];
  const { back, high: hx, low: lx, tops, splits } = BINS;
  /** A wall of hewn planks along z or x, each with its own tone and set a little in or out. */
  const planks = (from: Point, to: Point, n: number, seed: number) => {
    let y = from[1];
    for (let k = 0; k < n; k++) {
      const next = k === n - 1 ? to[1] : y + ((to[1] - from[1]) / n) * mix(0.9, 1.1, chance(seed, k));
      const out = 0.008 * (chance(seed, k, 1) - 0.5);
      const alongZ = to[2] - from[2] > to[0] - from[0];
      put(list, "dryWood", lifted(bar([from[0] + (alongZ ? out : 0), y + 0.003, from[2] + (alongZ ? 0 : out)], [to[0] + (alongZ ? out : 0), next - 0.003, to[2] + (alongZ ? 0 : out)], 1.0 + 0.3 * chance(seed, k, 2), 0.03), (n) => n.z > 0.9));
      y = next;
    }
  };
  splits.forEach((z, i) => {
    // At the long walls the planks' ends are let into the logs.
    if (i === 0 || i === splits.length - 1) return;
    // Two posts go up to the ceiling's beams. The middle one ends in a rounded head.
    const beams = i === 1 || i === 3;
    const top = beams ? BEAM - R + 0.02 : tops.high + 0.09;
    put(list, "dryWood", bar([hx - 0.08, F, z - 0.08], [hx + 0.08, top, z + 0.08], 0.98, 0.05));
    if (!beams) put(list, "dryWood", tint(turned([[0.075, 0], [0.05, 0.03], [0.085, 0.075], [0.08, 0.13], [0.045, 0.17], [0, 0.18]], [hx, top - 0.005, z], 1.1, 10), 1.1));
    put(list, "dryWood", bar([lx - 0.065, F, z - 0.065], [lx + 0.065, tops.low + 0.045, z + 0.065], 0.92, 0.05));
    planks([hx + 0.08, F, z - 0.032], [back, tops.high - 0.02, z + 0.032], 4, 30 + i);
    planks([lx + 0.065, F, z - 0.03], [hx - 0.08, tops.low - 0.03, z + 0.03], 2, 40 + i);
  });
  GRAIN.forEach(({ level, colour }, i) => {
    const [z0, z1] = [splits[i]! + (i === 0 ? 0 : 0.062), splits[i + 1]! - (i === GRAIN.length - 1 ? 0 : 0.062)];
    // The lowest plank of the high part stands off the floor, and the grain runs out under it.
    planks([hx - 0.035, F + 0.2, z0], [hx + 0.035, tops.high, z1], 3, 10 + i);
    planks([lx - 0.032, F, z0], [lx + 0.032, tops.low, z1], 2, 20 + i);
    const top = (x: number, z: number) => F + level + 0.12 * ((x - hx) / 0.92 - 0.55) + 0.045 * lumps(x, z + i, 0.2);
    const run = (x: number, z: number) => F + mix(0.2, 0.37, (x - lx) / 0.52) + 0.018 * lumps(x, z + i, 0.14);
    if (i === GRAIN.length - 1) {
      // The grain's side, seen when the wall it lies against is hidden.
      for (const [a, b, at] of [[hx + 0.03, back, top], [lx + 0.02, hx + 0.05, run]] as const) {
        const face = Array.from({ length: 5 }, (_, k): Point[] => {
          const [p, q] = [mix(a, b, k / 5), mix(a, b, (k + 1) / 5)];
          return [[p, F, IZ - 0.004], [q, F, IZ - 0.004], [q, at(q, IZ), IZ - 0.004], [p, at(p, IZ), IZ - 0.004]];
        });
        put(list, "grain", lifted(shaded(tint(polygons(face), 0.85), () => colour)));
      }
    }
    put(list, "grain", skin([hx + 0.03, back], [Math.max(-IZ, z0 - 0.03), Math.min(IZ, z1 + 0.03)], [8, 11], top, specks(colour, i)));
    put(list, "grain", skin([lx + 0.02, hx + 0.05], [Math.max(-IZ, z0 - 0.03), Math.min(IZ, z1 + 0.03)], [6, 11], run, specks(colour, i + 4)));
  });
  // A box for measuring lies in the oats, and a scoop in the rye.
  crate(list, [hx + 0.3, F + 0.98, 0.42], [hx + 0.56, F + 1.14, 0.74], 0.018, 1.25);
  const scoop = merged([new CylinderGeometry(0.065, 0.05, 0.19, 10, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(0.09, 0.05, 0), rod(V(0, 0.05, 0), V(-0.2, 0.11, 0), 0.015, 6, 0.018), block([0.014, 0.06, 0.1], [0, 0.025, 0])]);
  put(list, "wood", moved(tint(scoop, 1.3), [lx + 0.24, F + 0.32, -1.72], 0.9));
  lantern(list, LANTERNS.post, [0.17, 0]);
  return list;
}

// What stands and hangs in the room.

/** A box of boards with an open top, its corners at `a` and `b`, `t` thick. */
function crate(list: List, a: Point, b: Point, t: number, tone: number) {
  put(list, "dryWood", bar([a[0], a[1], a[2]], [b[0], b[1], a[2] + t], tone, 0.06), bar([a[0], a[1], b[2] - t], [b[0], b[1], b[2]], tone, 0.06), bar([a[0], a[1], a[2] + t], [a[0] + t, b[1], b[2] - t], tone, 0.06), bar([b[0] - t, a[1], a[2] + t], [b[0], b[1], b[2] - t], tone, 0.06), bar([a[0] + t, a[1] + 0.01, a[2] + t], [b[0] - t, a[1] + 0.03, b[2] - t], tone * 0.8, 0.06));
}

/** Where the two lanterns are, by their feet: hung on the bins' left-hand tall post, and standing on the trough. */
const LANTERNS = { post: [BINS.high - 0.25, 1.72, -1.2], trough: [0.5, F + 0.436, 1.6] } satisfies Record<string, Point>;

/** A tin lantern with a lit candle, its foot at `at`, on an iron arm that runs `arm` along x and z to what it is fixed to, if it hangs. */
function lantern(list: List, at: Point, arm?: readonly [number, number]) {
  const [w, h] = [0.06, 0.24];
  put(
    list,
    "iron",
    ...[
      block([w * 2 + 0.03, 0.018, w * 2 + 0.03], [0, 0.009, 0]),
      block([w * 2 + 0.03, 0.014, w * 2 + 0.03], [0, h, 0]),
      new CylinderGeometry(0.02, w * 1.25, 0.06, 4).rotateY(Math.PI / 4).translate(0, h + 0.036, 0),
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => rod(V(x * w, 0.01, z * w), V(x * w, h, z * w), 0.006, 4))),
      ring([0, h + 0.1, 0], 0.035, 0.005, arm ? [arm[1], 0, arm[0]] : [1, 0, 0.4]),
      ...(arm ? [rod(V(-arm[0] * 0.2, h + 0.15, -arm[1] * 0.2), V(arm[0] * 1.15, h + 0.13, arm[1] * 1.15), 0.009, 6), rod(V(arm[0] * 1.02, h - 0.02, arm[1] * 1.02), V(arm[0] * 0.45, h + 0.14, arm[1] * 0.45), 0.007, 5)] : []),
    ].map((g) => g.translate(...at)),
  );
  put(list, "sacking", tint(rod(V(0, 0.015, 0), V(0, 0.085, 0), 0.014, 8), 1.35).translate(...at));
  put(list, "flame", turned([[0.001, 0.088], [0.011, 0.102], [0.008, 0.122], [0.001, 0.145]], at, 1, 8));
}

/** A skin round rings, each an oval by its middle and half its two widths, folded more towards the foot. */
function draped(rings: readonly { at: Point; wide: number; deep: number; fold: number }[], folds: number, seed: number, segments = 20): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const n = segments;
  for (const r of rings)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      const f = 1 + r.fold * Math.sin(a * folds + seed) + r.fold * 0.5 * Math.sin(a * (folds + 2) + seed * 2);
      pos.push(r.at[0] + Math.cos(a) * r.wide * f, r.at[1], r.at[2] + Math.sin(a) * r.deep * f);
      // Darker in the folds.
      const t = 0.94 + Math.max(-0.42, Math.min(0.12, (f - 1) * 3.2));
      col.push(t, t, t);
    }
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < n; i++) {
      const [p, q, s, t] = [k * n + i, k * n + ((i + 1) % n), (k + 1) * n + i, (k + 1) * n + ((i + 1) % n)];
      index.push(p, q, t, p, t, s);
    }
  // The hem, closed.
  const last = rings[rings.length - 1]!;
  pos.push(last.at[0], last.at[1] + 0.03, last.at[2]);
  col.push(0.4, 0.4, 0.4);
  for (let i = 0; i < n; i++) index.push((rings.length - 1) * n + i, (rings.length - 1) * n + ((i + 1) % n), rings.length * n);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A plain shirt or coat that hangs from the pole by its neck, with its sleeves down its sides. */
function garment(list: List, x: number, y: number, z: number, size: { wide: number; long: number; sleeve: number }, colour: string, seed: number, surface: SurfaceName = "painted") {
  const { wide, long: high, sleeve } = size;
  const ringsOf = (rows: readonly (readonly [number, number, number, number])[], dx = 0): Parameters<typeof draped>[0] => rows.map(([down, w, d, fold], i) => ({ at: [x + dx * i, y - down, z] as Point, wide: w, deep: d, fold }));
  put(list, surface, tintBy(draped(ringsOf([[-0.01, 0.045, 0.035, 0], [0.05, 0.08, 0.06, 0], [0.1, wide * 0.8, 0.07, 0.02], [0.2, wide, 0.085, 0.04], [high * 0.45, wide * 1.0, 0.085, 0.1], [high, wide * 1.26, 0.13, 0.17]]), 7, seed, 28), colour));
  for (const s of [-1, 1]) {
    const tip = x + s * wide * 0.78;
    const rows = [[0.115, 0.035, 0.04, 0], [0.2, 0.07, 0.06, 0.03], [sleeve * 0.7, 0.062, 0.055, 0.08], [sleeve, 0.058, 0.05, 0.05]] as const;
    put(list, surface, tintBy(draped(rows.map(([down, w, d, fold], i) => ({ at: [tip + s * (0.03 + 0.028 * i), y - down, z + 0.035 + 0.008 * i], wide: w, deep: d, fold })), 4, seed + s, 10), colour));
  }
}

/** Linen folded over the pole, both ends down. */
function overPole(list: List, x: number, y: number, z: number, wide: number, drop: number, colour: string, seed: number) {
  const rows = [[-0.028, 0.012, 0], [-0.012, 0.03, 0], [0.05, 0.034, 0.04], [drop * 0.5, 0.036, 0.1], [drop, 0.045, 0.16]] as const;
  put(list, "painted", tintBy(draped(rows.map(([down, d, fold]) => ({ at: [x, y - down, z], wide, deep: d, fold })), 7, seed, 22), colour));
}

/** The left wall: the pole with clothes in two loops of withy, and the steelyard with a bag on its hook. */
function leftWall(): List {
  const list: List = [["logsX", logs(WALLS.left, 1, low)]];
  const wall = -IZ;
  const [y, z] = [2.4, wall + 0.27];
  for (const x of [-1.5, 0.2]) {
    put(list, "dryWood", pole(V(x, y + 0.13, wall - 0.06), V(x, y + 0.2, z + 0.07), 0.022, 1, 7));
    put(list, "straw", tint(ring([x, y + 0.075, z], 0.105, 0.012, [1, 0, 0.12], 16), 0.5), tint(ring([x + 0.022, y + 0.08, z], 0.1, 0.011, [1, 0, -0.1], 16), 0.42));
  }
  put(list, "dryWood", pole(V(-1.66, y, z), V(0.36, y, z), 0.026, 1.15));
  garment(list, -1.16, y - 0.03, z, { wide: 0.2, long: 0.98, sleeve: 0.6 }, "#b9b1a0", 1.2);
  garment(list, -0.66, y - 0.03, z, { wide: 0.22, long: 0.92, sleeve: 0.62 }, "#5b4a3b", 2.9);
  overPole(list, -0.22, y, z, 0.13, 0.72, "#c9c2b2", 0.7);
  overPole(list, 0.07, y, z, 0.1, 0.55, "#a08e70", 2.1);
  steelyard(list, 0.62, 2.02, wall + 0.16);
  return list;
}

/** The steelyard: a wooden rod 71 cm long with a ringed head, hung by a cord from a peg, and a small bag on its hook. */
function steelyard(list: List, x: number, y: number, z: number) {
  const tilt = 0.1;
  const on = (k: number) => V(x + (k - 0.45) * 0.71, y - 0.2 - (k - 0.45) * 0.71 * tilt, z);
  put(list, "dryWood", pole(V(x, y - 0.02, z - 0.22), V(x, y + 0.02, z + 0.05), 0.016, 1, 7));
  put(list, "straw", tint(rod(V(x - 0.02, y + 0.01, z), on(0.43), 0.006, 5), 0.8), tint(rod(V(x + 0.02, y + 0.01, z), on(0.47), 0.006, 5), 0.8));
  put(list, "wood", tint(rod(on(0.18), on(1), 0.017, 8, 0.013), 1.45));
  for (let i = 0; i < 6; i++) put(list, "wood", tint(rod(on(0.03 * i), on(0.03 * i + 0.024), 0.047, 10), i % 2 ? 1.5 : 1.3), tint(rod(on(0.03 * i + 0.022), on(0.03 * i + 0.032), 0.04, 8), 0.8));
  const tip = on(1);
  put(list, "iron", rod(on(0.95), on(1.005), 0.018, 8), rod(tip, V(tip.x, tip.y - 0.12, z), 0.006, 5), ring([tip.x + 0.018, tip.y - 0.14, z], 0.022, 0.006, [0, 0, 1]));
  put(list, "sacking", sack([tip.x + 0.015, tip.y - 0.46, z], 0.44, 4.4, 1.15));
}

/** A full sack, tied at its neck, slumped a little to one side. */
function sack(at: Point, size: number, seed: number, tone = 1): BufferGeometry {
  const g = turned([[0, 0], [0.2, 0], [0.265, 0.05], [0.29, 0.17], [0.28, 0.32], [0.24, 0.46], [0.16, 0.56], [0.075, 0.61], [0.058, 0.635], [0.088, 0.68], [0.098, 0.73], [0.05, 0.725], [0.004, 0.66]], [0, 0, 0], 1, 16);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.14 * lumps(x * 2 + seed, z * 2 + y * 2.4 + seed * 3, 0.2);
    // Its mouth, over the string, is gathered in folds.
    const fold = y > 0.65 ? 1 + 0.3 * Math.sin(Math.atan2(z, x) * 5 + seed) : 1;
    p.setXYZ(i, (x * k * fold + 0.07 * y * Math.sin(seed)) * size, (y + (y > 0.65 ? 0.03 * Math.sin(Math.atan2(z, x) * 3) : 0)) * size, (z * k * fold * 0.88 + 0.07 * y * Math.cos(seed)) * size);
  }
  g.computeVertexNormals();
  return tint(moved(g, at, seed * 1.9), tone * (0.9 + 0.2 * chance(seed, 1)));
}

const CHEST = { x: [-1.32, -0.1], z: [-IZ + 0.05, -IZ + 0.63], top: F + 0.66 } as const;
/** The clothes chest: a frame on four legs with plain panels let into it, and a flat lid, with folded linen and a small box on it. */
function chest(): List {
  const list: List = [];
  const { x: [x0, x1], z: [z0, z1], top } = CHEST;
  const [y0, y1, leg] = [F + 0.13, top - 0.04, 0.075];
  for (const x of [x0, x1 - leg]) for (const z of [z0, z1 - leg]) put(list, "wood", bar([x, F, z], [x + leg, y1, z + leg], 0.92, 0.05));
  // Rails and uprights of the front and the two ends, with the panels behind them.
  for (const [a, b] of [[y0, y0 + 0.075], [y1 - 0.075, y1]] as const) {
    put(list, "wood", bar([x0 + leg, a, z1 - 0.062], [x1 - leg, b, z1 - 0.012], 1.0, 0.05));
    for (const x of [x0 + 0.012, x1 - 0.062]) put(list, "wood", bar([x, a, z0 + leg], [x + 0.05, b, z1 - leg], 0.95, 0.05));
  }
  for (const k of [1 / 3, 2 / 3]) put(list, "wood", bar([mix(x0, x1, k) - 0.032, y0 + 0.075, z1 - 0.062], [mix(x0, x1, k) + 0.032, y1 - 0.075, z1 - 0.012], 0.97, 0.05));
  put(list, "wood", bar([x0 + 0.04, y0 + 0.02, z0 + 0.02], [x1 - 0.04, y1 - 0.005, z1 - 0.04], 1.22, 0.02));
  for (const [i, [a, b]] of ([[z0, mix(z0, z1, 0.52)], [mix(z0, z1, 0.52), z1 + 0.035]] as const).entries()) put(list, "wood", bar([x0 - 0.035, y1, a], [x1 + 0.035, top, b - 0.003], 1.08 + 0.1 * i, 0.04));
  put(list, "iron", bar([(x0 + x1) / 2 - 0.04, y1 - 0.09, z1 - 0.014], [(x0 + x1) / 2 + 0.04, y1 + 0.004, z1 - 0.004], 1.1));
  // Folded linen, each piece a little askew.
  for (let i = 0; i < 5; i++) put(list, "sacking", tint(block([0.36 - 0.012 * i, 0.03, 0.27 - 0.01 * i], [x0 + 0.3 + 0.012 * chance(7, i), top + 0.016 + i * 0.031, (z0 + z1) / 2 + 0.012 * chance(7, i, 1)], [0, 0.12 * (chance(7, i, 2) - 0.5), 0]), [1.55, 1.25, 1.6, 1.4, 1.62][i]!));
  const bx = x1 - 0.42;
  put(list, "wood", bar([bx, top, z0 + 0.14], [bx + 0.3, top + 0.13, z0 + 0.36], 0.8, 0.03), bar([bx - 0.01, top + 0.132, z0 + 0.13], [bx + 0.31, top + 0.155, z0 + 0.37], 0.95, 0.03));
  return list;
}

/** A vessel of staves, `r` wide at its foot and `mouth` at its top, with split hoops. Three of its staves may run down as legs. */
function staved(list: List, at: Point, r: number, mouth: number, h: number, hoops: readonly number[], seed: number, legs = 0) {
  const n = Math.max(12, Math.round(r * 54));
  const lean = Math.atan2(r - mouth, h);
  for (let i = 0; i < n; i++) {
    const [w0, w1] = [(2 * Math.PI * r) / n - 0.003, (2 * Math.PI * mouth) / n - 0.003];
    const down = legs && (i % Math.round(n / 3) === 0 || i % Math.round(n / 3) === 1) && i < Math.round(n / 3) * 3 ? legs : 0;
    const g = block([1, h + down, 0.024], [0, 0, 0]);
    const p = g.getAttribute("position");
    for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) * (p.getY(k) < 0 ? w0 : w1));
    g.rotateX(-lean).translate(0, h / 2 - down / 2 + legs, (r + mouth) / 2).rotateY((i / n) * 2 * Math.PI);
    put(list, "wood", tint(moved(g, at), 1.18 + 0.3 * (chance(seed, i) - 0.5)));
  }
  for (const k of hoops) {
    const c = mix(r, mouth, k) + 0.012;
    put(list, "wood", tint(turned([[c, legs + h * k - 0.024], [c + 0.014, legs + h * k - 0.02], [c + 0.012, legs + h * k + 0.02], [c - 0.002, legs + h * k + 0.024]], at, 1, n), 0.6));
  }
  put(list, "wood", tint(rod(V(at[0], at[1] + legs + 0.03, at[2]), V(at[0], at[1] + legs + 0.05, at[2]), r - 0.01, n), 0.7));
}

/** A lid of two boards under a handle, on a vessel. */
function lid(list: List, at: Point, r: number, yaw: number) {
  put(list, "wood", tint(rod(V(at[0], at[1], at[2]), V(at[0], at[1] + 0.022, at[2]), r, 18), 1.12), moved(tint(block([r * 1.7, 0.03, 0.055], [0, 0.037, 0]), 0.82), at, yaw));
}

const TUB = { x: -1.92, z: -1.88, r: 0.4 } as const;
/** The large open tub on three of its staves, with malt in it, and two sacks under the steelyard. */
function tubAndSacks(): List {
  const list: List = [];
  staved(list, [TUB.x, F, TUB.z], TUB.r, 0.355, 0.74, [0.14, 0.5, 0.9], 3, 0.13);
  put(list, "grain", tint(turned([[0.35, 0], [0.24, 0.035], [0.1, 0.055], [0.001, 0.05]], [TUB.x, F + 0.66, TUB.z], 1, 16), 0.86));
  put(list, "sacking", sack([0.22, F, -IZ + 0.34], 1.0, 1.3), sack([0.62, F, -IZ + 0.62], 0.86, 3.6, 1.06));
  return list;
}

const TROUGH = { x: [0.28, 0.77], z: [0.46, 1.86], high: 0.44 } as const;
const TALL = { x: -2.06, z: -1.14, r: 0.25, top: F + 0.78 } as const;
const SMALL = [{ x: 0.04, z: 1.72, r: 0.15 }, { x: 0.02, z: 1.38, r: 0.135 }] as const;
const SACKS = { x: -1.3, z: IZ - 0.3 } as const;

/** The long trough hewn from one log, before the bins as in the drawing of 1935, with a board lid, a box and a lantern on it. */
function trough(): List {
  // Laid out along x about its middle, then turned.
  const list: List = [];
  const [l, w, h] = [(TROUGH.z[1] - TROUGH.z[0]) / 2, (TROUGH.x[1] - TROUGH.x[0]) / 2, TROUGH.high];
  // A hewn body that narrows to its foot and to its ends, on two bearers.
  const body = block([2 * l - 0.1, h - 0.1, 2 * w], [0, 0, 0]);
  const p = body.getAttribute("position");
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 0.82); p.setZ(i, p.getZ(i) * 0.74); }
  body.computeVertexNormals();
  put(list, "wood", tint(lifted(body).translate(0, h / 2 + 0.005, 0), 0.95));
  for (const x of [-l + 0.38, l - 0.38]) put(list, "wood", bar([x - 0.05, 0, -w + 0.04], [x + 0.05, 0.075, w - 0.04], 0.75));
  for (let i = 0; i < 3; i++) put(list, "dryWood", bar([-l, h - 0.045, mix(-w - 0.02, w + 0.02, i / 3) + 0.003], [l, h - 0.02 + 0.004 * chance(14, i), mix(-w - 0.02, w + 0.02, (i + 1) / 3) - 0.003], 1.15, 0.14));
  for (const x of [-l + 0.2, l - 0.27]) put(list, "dryWood", bar([x, h - 0.016, -w], [x + 0.07, h + 0.012, w], 0.95));
  crate(list, [-l + 0.42, h - 0.014, -w + 0.06], [-l + 0.84, h + 0.12, -w + 0.4], 0.018, 1.2);
  const mid: Point = [(TROUGH.x[0] + TROUGH.x[1]) / 2, F, (TROUGH.z[0] + TROUGH.z[1]) / 2];
  const out = list.map(([surface, g]): List[number] => [surface, moved(g, mid, -Math.PI / 2)]);
  lantern(out, LANTERNS.trough);
  return out;
}

/** The two small tubs with lids beside the trough, and by the front wall the tall tub with a dipper on its lid. */
function smallerTubs(): List {
  const list: List = [];
  // Empty sacks, folded and piled by the right-hand wall.
  for (let i = 0; i < 5; i++) {
    const g = block([0.62 - 0.05 * chance(16, i), 0.046, 0.42 - 0.04 * chance(16, i, 1)], [0, 0, 0], [0, 0.2 * (chance(16, i, 4) - 0.5), 0]);
    g.translate(SACKS.x + 0.03 * (chance(16, i, 2) - 0.5), F + 0.023 + i * 0.042, SACKS.z + 0.03 * (chance(16, i, 3) - 0.5));
    put(list, "sacking", tint(lifted(g), 0.85 + 0.25 * chance(16, i, 5)));
  }
  SMALL.forEach((s, i) => {
    staved(list, [s.x, F, s.z], s.r, s.r * 0.94, 0.22 + 0.03 * i, [0.22, 0.78], 5 + i);
    lid(list, [s.x, F + 0.222 + 0.03 * i, s.z], s.r * 1.02, 0.6 + i);
  });
  staved(list, [TALL.x, F, TALL.z], TALL.r, 0.215, TALL.top - F, [0.1, 0.42, 0.86], 9);
  lid(list, [TALL.x, TALL.top, TALL.z], 0.24, 1.2);
  // The dipper: a small coopered bowl with a long handle.
  const d: Point = [TALL.x + 0.02, TALL.top + 0.052, TALL.z - 0.02];
  put(list, "wood", turned([[0, 0.004], [0.095, 0], [0.108, 0.11], [0.096, 0.11], [0.086, 0.02], [0, 0.02]], d, 1.3, 14), tint(rod(V(d[0] + 0.05, d[1] + 0.07, d[2] + 0.07), V(d[0] + 0.2, d[1] + 0.18, d[2] + 0.28), 0.015, 7), 1.2));
  return list;
}

/** What carries the covering out over the balcony: a round pole on each long wall, one halfway up each slope, and one under the ridge. */
function purlins(): List {
  const list: List = [];
  const [x0, x1] = [ROOF.cx - ROOF.length / 2 + 0.06, ROOF.cx + ROOF.length / 2 - 0.06];
  for (const s of [SIDE, -SIDE]) put(list, "logsX", beam(V(x0, under(s) - 0.115, s), V(x1, under(s) - 0.115, s), 0.115, 0.95));
  for (const z of [0, 1.25, -1.25]) put(list, "logsX", beam(V(x0, under(z) - (z ? 0.08 * SLANT : 0.12), z), V(x1, under(z) - (z ? 0.08 * SLANT : 0.12), z), 0.082, 0.95));
  return list;
}

// The parts.

const part = (name: string, list: () => List, boxes: PartBox[], more: Partial<BuildingPart> = {}): BuildingPart => ({ name, draw: () => drawings(list()), boxes, ...more });
const cylinder = (x: number, z: number, r: number, y0: number, y1: number) => solidBox([x - r, y0, z - r], [x + r, y1, z + r]);

const parts: BuildingPart[] = [
  part("footing", footing, [solidBox([FRONT - R, 0, -SIDE - R], [BACK + R, BASE, SIDE + R])]),
  part("floor", floor, [solidBox([FRONT, BASE - 0.1, -SIDE], [BACK, F, SIDE])]),
  part("steps", steps, [...STEPS.map((top, i) => solidBox([tread(i)[0], 0, WIDE[0] - 0.05], [tread(i)[1] + 0.04, top, WIDE[1] + 0.05])), solidBox([CELLAR.x, 0, CELLAR.z[0]], [FRONT - R, CELLAR.top, CELLAR.z[1]])]),
  part("wall-front", frontWall, [
    solidBox([FRONT - R, BASE, -SIDE - 0.2], [FRONT + R, CEILING, DOOR.from]),
    solidBox([FRONT - R, BASE, DOOR.to], [FRONT + R, CEILING, SIDE + 0.2]),
    solidBox([FRONT - R, DOOR.top, DOOR.from], [FRONT + R, CEILING, DOOR.to]),
    solidBox([FRONT - R, BASE, DOOR.from], [FRONT + R, DOOR.bottom, DOOR.to]),
  ], { pieces: line(WALLS.front) }),
  part("wall-back", backWall, [solidBox([BACK - R, BASE, -SIDE - 0.2], [BACK + R, CEILING, SIDE + 0.2])], { pieces: line(WALLS.back) }),
  part("wall-left", leftWall, [solidBox([FRONT - 0.2, BASE, -SIDE - R], [BACK + 0.2, CEILING, -SIDE + R])], { pieces: line(WALLS.left) }),
  part("wall-right", () => [["logsX", logs(WALLS.right, -1, low)]], [solidBox([FRONT - 0.2, BASE, SIDE - R], [BACK + 0.2, CEILING, SIDE + R])], { pieces: line(WALLS.right) }),
  part("upper-floor", upperFloor, [
    solidBox([FRONT, BEAM - R, -SIDE], [BACK, BEAM + R + 0.05, SIDE]),
    ...[FRONT, BACK].flatMap((x) => [solidBox([x - R, CEILING, -SIDE], [x + R, TOP.gable, SIDE]), ...gableBoxes(x)]),
    ...[-SIDE, SIDE].map((z) => solidBox([FRONT - 0.2, CEILING, z - R], [BACK + 0.2, TOP.side + 0.2, z + R])),
  ]),
  part("balcony", balcony, [
    ...POSTS.map((p, i) => cylinder(LINE, p.z, i === 0 ? 0.2 : p.r, 0, CROSS[0] - R)),
    solidBox([LINE - R, CROSS[0] - R, -SIDE - 0.13], [FRONT - R, DECK, SIDE + 0.13]),
    solidBox([LINE - 0.08, DECK, -SIDE], [LINE + 0.08, RAIL.top, SIDE]),
    ...[-1, 1].map((s) => solidBox([LINE, DECK, s * RAIL.end - 0.06], [FRONT - R, RAIL.top, s * RAIL.end + 0.06])),
    // Under the head of the stair there is room to walk.
    solidBox([LINE, 0.35, -2.52], [FRONT - R, 1.55, -2.05]),
    solidBox([STAIR.x[0] - 0.03, 0.8, -2.05], [FRONT - R, 2.3, -1.72]),
    solidBox([STAIR.x[0] - 0.03, 1.7, -1.72], [FRONT - R, 2.8, -1.3]),
    // The handrail.
    solidBox([LINE + 0.1, 0.8, DOOR.to + 0.1], [FRONT - R, 1.45, DOOR.to + 0.2]),
  ], { hiddenFrom: ["granary"] }),
  part("bins", bins, [
    solidBox([BINS.high - 0.08, F, -IZ], [BINS.back, BINS.tops.high, IZ]),
    solidBox([BINS.low - 0.07, F, -IZ], [BINS.high - 0.08, BINS.tops.low, IZ]),
    ...BEAMS.map((z) => solidBox([BINS.high - 0.08, BINS.tops.high, z - 0.08], [BINS.high + 0.08, BEAM - R, z + 0.08])),
  ]),
  part("chest", chest, [solidBox([CHEST.x[0] - 0.03, F, CHEST.z[0]], [CHEST.x[1] + 0.03, CHEST.top, CHEST.z[1]])]),
  part("tub-and-sacks", tubAndSacks, [cylinder(TUB.x, TUB.z, TUB.r, F, F + 0.87), solidBox([-0.04, F, -IZ], [0.5, F + 0.66, -IZ + 0.6]), solidBox([0.4, F, -IZ + 0.36], [0.84, F + 0.56, -IZ + 0.86])]),
  part("trough", trough, [solidBox([TROUGH.x[0], F, TROUGH.z[0]], [TROUGH.x[1], F + TROUGH.high, TROUGH.z[1]])]),
  part("tubs", smallerTubs, [
    solidBox([-0.12, F, 1.24], [0.2, F + 0.28, 1.88]),
    solidBox([SACKS.x - 0.31, F, SACKS.z - 0.21], [SACKS.x + 0.31, F + 0.23, SACKS.z + 0.21]),
    cylinder(TALL.x, TALL.z, TALL.r, F, TALL.top + 0.1),
  ]),
  { name: "roof", draw: (covering) => [...COVERINGS[covering].roof(ROOF), ...drawings(purlins())], boxes: roofBoxes(ROOF), solid: false },
];

const DAY = "#dfe6ee";
const CANDLE = "#ffb469";
const DOORWAY: Panel = { axis: "z", at: FRONT, facing: -1, ...DOOR };

export const granaryBalcony: WalkIn = {
  id: "granary_balcony",
  about,
  coverings: ["thatch", "shingle", "plank"],
  front: Math.PI / 2,
  log: LOG,
  roof: ROOF,
  parts,
  rooms: [{ name: "granary", area: { x: [FRONT, BACK], z: [-SIDE, SIDE] }, floor: F, ceiling: CEILING }],
  doorways: [{ name: "entrance", panel: DOORWAY, into: "granary", porch: { x: [LINE - 0.1, FRONT], z: [-SIDE, SIDE] }, door: { colour: "#8a7a60", board: 0.31, battens: [0.17, 0.83] } }],
  lights: [
    { name: "doorway", room: "granary", at: [-2.15, 1.85, 0.1], colour: DAY, strength: 12, reach: 9, window: true, doorway: "entrance" },
    { name: "hatch", room: "granary", at: [1.3, 2.4, 0.2], colour: DAY, strength: 13, reach: 9, window: true },
    { name: "post-lantern", room: "granary", at: [0.55, 2.3, -0.75], colour: CANDLE, strength: 12, reach: 9 },
    { name: "trough-lantern", room: "granary", at: [-0.8, 2.15, 2.12], colour: CANDLE, strength: 10, reach: 8 },
  ],
};
