// A small, low granary that stands by itself, entered through its gable: one room with grain bins,
// a loft over it, and before the loft's small door a gallery with a rail of rough boards, under a
// roof that reaches far out. It follows the granary of the Ruusi farm in Unkavitsa, Setomaa, as
// Richard Indreko drew and measured it in 1924; `about` below has every source and what was taken
// from it. Pending an expert's review, like every heritage asset: never for villains.
//
// x runs along its length, with the entrance gable at -x and the bins at +x. Seen from the front, the
// right-hand side is +z. The loft and the gallery are seen, never entered.

import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, Quaternion, TorusGeometry, Vector3 } from "three";
import { roofHeightAt, wallLogs, wallTop, type LogStyle, type Panel, type Point, type Roof, type Wall } from "../buildings";
import { hash3 } from "../random";
import { roofBoxes, type BuildingAbout, type BuildingPart, type PartBox, type WalkIn } from "./building";
import { COVERINGS } from "./coverings";
import { lumps } from "./hay";
import { bar, drawings, solidBox, turned, type List } from "./house";
import { block, board, merged, polygons, rod, tint, varied } from "./shapes";
import { blockStone } from "./stonework";
import type { SurfaceName } from "./surfaces";

const RUUSI = "Ruusi farm, Unkavitsa village, Estonian National Museum";
const BOOKLET = "https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf";
const muis = (n: number) => `https://www.muis.ee/museaalview/${n}`;
const NC = "CC BY-NC 4.0";
const NONE = "Licence: none stated";

const about: BuildingAbout = {
  name: "Low granary with a loft and a gallery",
  follows:
    "It follows the granary of Mihli Ruusi's farm in Unkavitsa village, Setomaa, today in Pskov oblast, Russia. Richard Indreko measured and drew it in 1924. When it was built is not recorded. Neither drawing shows what stood inside, so the bins follow a booklet on Seto farm architecture, and the goods follow granaries in southern Estonia.",
  settings: ["yard", "village"],
  references: [
    { title: `Plan and section of the granary, ${RUUSI}, ERM EJ 14:29`, creator: "Richard Indreko, 1924", url: muis(628047), licence: NC, took: "The measures, at 2 cm to 1 m: the square plan, the door a little right of the middle, the one ceiling beam that runs out through the gable, the two wall logs that run out beside it, the gallery and its rail, the roof's reach on each side, the log's thickness and the height of the corner stones, the doors and the eaves." },
    { title: `The granary from its gable end, ${RUUSI}, ERM EJ 14:30`, creator: "Richard Indreko, 1924", url: muis(628058), licence: NC, took: "The gable front: logs up to the ridge, the small upper door, the rail of thirteen rough boards with its open end at the right, the door between two posts over one sill log, the stones, and the poles under the roof's edge." },
    { title: "Seto farm architecture, a booklet, page 40: granary with a gallery in Unkavitsa, ERM Fk 444:24", creator: "Ilmari Manninen, 1924; the booklet is by Ahto Raudoja, 2014", url: `${BOOKLET}#page=40`, licence: NONE, took: "A photograph from the same village, year and kind of front: the slope of the roof, the rail pole that runs on past its boards, the crossed boards before the upper door and the uneven log ends." },
    { title: "Seto farm architecture, a booklet, pages 36 to 40", creator: "Ahto Raudoja, 2014", url: BOOKLET, licence: NONE, took: "The bins of halved logs in two steps along the end wall and their heights, a door that opens inward and starts at the second log, the gallery's floor of halved logs on three beams, a plain ladder up to it, the small vents cut between two logs, and that horse gear was kept in granaries." },
    { title: "Inside the granary of the Moloka farm, Akste, Estonian National Museum, ERM EJ 210:33", creator: "Eha Pajuste, 1960", url: muis(678276), licence: NC, took: "The chest with a rounded lid, the tall tub that narrows upwards, the wide barrel, the sack on a low bench with a sieve on the wall over it, the basket of wood splints with a cloth in it, and the dried bunches." },
    { title: "Groats chest in the granary of the Rusi farm, Karula, Estonian National Museum, ERM EJ 188:127", creator: "Eve Oruvee, 1959", url: muis(657813), licence: NC, took: "The open chest: its dovetailed corners, its one large and two small compartments, and the two long hinges on its lid." },
    { title: "A grain bin of the Kaniku farm, Tõravere, Estonian National Museum, ERM EJ 234:113", creator: "Gennadi Leontjev, 1961", url: muis(684452), licence: NC, took: "The square posts with grooves that hold the bins' walls on three sides." },
    { title: "Shaft bow, Estonian Museum of Rural Life, EPM TR 373:1 E 119:1", creator: "Maker and year not stated", url: muis(1224748), licence: NONE, took: "The plain bow with a ring at its top, 95 cm wide and 61 cm high." },
    { title: "Flat basket from Lõkova, Estonian Open Air Museum, EVM E 209:51", creator: "Maker and year not stated", url: muis(994630), licence: NC, took: "The round, shallow shape of plaited twigs." },
  ],
  changed: [
    "The whole building is 12 percent larger than measured, so that a child can walk between the goods: 4.7 m by 4.8 m between the walls' middles, not 4.2 m by 4.3 m.",
    "The lower doorway is 1.5 m high and 0.92 m wide. The section gives a height of 1.36 m, and the plan a width of about 0.75 m.",
    "The two drawings differ on the roof: about 42 degrees in the front view and 56 in the section. Here it is 48 degrees, as in the photograph from the same village.",
    "The stones under the walls are 0.36 m high, not 0.45 m, so that three low steps lead up to the door.",
    "The basket on the wall is 40 cm across, not 25 cm, so that it can be seen.",
    "The light from the small vent is stronger than so small an opening would give.",
  ],
  guessed: [
    "The back gable and both long sides, which no drawing shows. They are plain log walls, as the plan has them.",
    "The two small vents in the back gable. The booklet says only that such vents are found in granary gables.",
    "The ladder. The booklet says that a plain ladder or a stair led up to such a gallery, but neither drawing has one. It leans where the rail is open.",
    "The three flat stones before the door.",
    "The inside: where the bins stand follows the booklet, and that there are three is a guess. So are the places of the chests, tubs and sacks, and of what hangs on the walls.",
    "The shovel, the scoop and the rope, which come from no source.",
    "The upper door's leaf. The drawing shows a dark opening.",
    "The two lanterns with a candle, which burn by day too.",
    "The colours of the grain, the groats and the dried bunches.",
  ],
  shared: ["The sacks, the lanterns and the grain are drawn much as in the granary in a row.", "The logs are shaded by where they lie, as in the smoke sauna entered through its gable."],
  tooNew: "A shingle roof on a granary, which came in the 1920s and 1930s. Give it thatch. No source says that anything else in it is too new for 1900.",
};

// Measures, in metres: those of the 1924 drawings, 12 percent larger.

const LOG: LogStyle = { diameter: 0.22, rise: 0.205, overhang: 0.22 };
const R = LOG.diameter / 2;
/** The entrance gable, the back gable and the two long walls. */
const FRONT = -2.4;
const BACK = 2.4;
const SIDE = 2.36;
/** The room's inner faces. */
const IX = BACK - R;
const IZ = SIDE - R;
const BASE = 0.36;
const COURSES = 11;
const F = 0.45;
/** Where the beams under the loft and the gallery lie: in the long walls it is the last log but one. */
const BEAM = BASE + 9.5 * LOG.rise + R;
const LOFT = BEAM + R;
const CEILING = BEAM - R + 0.08;
/** How far the beams run out under the gallery, and where its rail stands. */
const REACH = FRONT - 1.55;
const RAIL = FRONT - 1.32;
const GALLERY = LOFT + 0.09;

const DOOR = { from: -0.31, to: 0.61, bottom: BASE + LOG.diameter, top: 2.09 } as const;
const UPPER = { from: -0.27, to: 0.38, bottom: 2.65, top: 3.6 } as const;
const VENT = { from: -0.3, to: 0.24, bottom: 2.01, top: 2.21 } as const;
const LOFT_VENT = { from: -0.14, to: 0.14, bottom: 3.85, top: 4.05 } as const;
const POST = 0.12;

const PITCH = 1.12;
const ROOF: Roof = (() => {
  const half = SIDE + 0.6;
  const eave = 2.25;
  const [x0, x1] = [FRONT - 1.65, BACK + 0.72];
  return { cx: (x0 + x1) / 2, cz: 0, length: x1 - x0, depth: 2 * half, eave, ridge: eave + PITCH * half, gablet: 1, thatch: 0.24 };
})();
const under = (z: number) => roofHeightAt(ROOF, 0, z) ?? ROOF.eave;
const SLANT = Math.hypot(1, PITCH);

const gable = { axis: "z", from: -SIDE, to: SIDE, base: BASE, courses: COURSES, offset: 0, gable: true } as const;
const long = { axis: "x", from: FRONT, to: BACK, base: BASE, courses: COURSES, offset: 0.5 } as const;
const WALLS = {
  front: { ...gable, at: FRONT, openings: [{ from: DOOR.from - POST + 0.02, to: DOOR.to + POST - 0.02, bottom: 0.5, top: 2.16 }, { from: UPPER.from - 0.06, to: UPPER.to + 0.06, bottom: UPPER.bottom, top: UPPER.top }] } as Wall,
  back: { ...gable, at: BACK, openings: [VENT, LOFT_VENT] } as Wall,
  right: { ...long, at: SIDE } as Wall,
  left: { ...long, at: -SIDE } as Wall,
};

// Small helpers.

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const mix = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const chance = (seed: number, i: number, k = 0) => hash3(seed * 5.17 + i * 1.37, k * 2.31 + 0.5, seed + i * 0.71);
const moved = (g: BufferGeometry, at: Point, yaw = 0) => g.applyMatrix4(new Matrix4().makeRotationY(yaw).setPosition(...at));
const pole = (a: Vector3, b: Vector3, r: number, tone = 1, segments = 7) => tint(rod(a, b, r, segments, r * 0.9), tone * (0.86 + 0.28 * hash3(a.x + b.z, a.y, a.z + b.x)));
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

/** A ring of round wood or iron about `c`, across `normal`. `sweep` leaves part of it open. */
function ring(c: Point, r: number, thick: number, normal: Point, sweep = 2 * Math.PI, turn = 0, segments = 18): BufferGeometry {
  const g = new TorusGeometry(r, thick, 5, segments, sweep).rotateZ(turn);
  g.lookAt(new Vector3(...normal));
  return g.translate(...c);
}

/**
 * Half a log, split along its middle: from `a` to `b` along the middle of its flat side, its round
 * side towards `out`. `wide` is half its width across the split, and `deep` how thick it is.
 */
function halfLog(a: Vector3, b: Vector3, out: Vector3, wide: number, deep: number, tone: number): BufferGeometry {
  const along = b.clone().sub(a).normalize();
  const side = new Vector3().crossVectors(along, out).normalize();
  const n = 7;
  const rim = (at: Vector3): Point[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI;
    const p = at.clone().addScaledVector(side, Math.cos(t) * wide).addScaledVector(out, Math.sin(t) ** 0.75 * deep);
    return [p.x, p.y, p.z];
  });
  const [p, q] = [rim(a), rim(b)];
  const faces: Point[][] = [];
  for (let i = 0; i < n; i++) faces.push([p[i]!, p[i + 1]!, q[i + 1]!, q[i]!]);
  faces.push([p[n]!, p[0]!, q[0]!, q[n]!], [...p].reverse(), [...q]);
  // Wound to face away from its middle.
  const mid = a.clone().add(b).multiplyScalar(0.5).addScaledVector(out, deep * 0.4);
  const flip = faces.map((f) => {
    const [u, v, w] = [f[0]!, f[1]!, f[2]!].map((x) => new Vector3(...x)) as [Vector3, Vector3, Vector3];
    const m = v.clone().sub(u).cross(w.clone().sub(u));
    return m.dot(u.clone().sub(mid)) >= 0 ? f : [...f].reverse();
  });
  return tint(polygons(flip), tone);
}

// The log walls.

/**
 * A wall's logs, each a little uneven along its length: silver-grey outside, damp near the ground,
 * browner under the roof and in the room. `inward` is the side of the wall the room is on, and
 * `which` picks the logs by the height of their middles.
 */
function logs(w: Wall, inward: 1 | -1, which: (y: number) => boolean = () => true): BufferGeometry {
  const inside = (p: Vector3) => Math.abs(p.x) < IX + 0.06 && Math.abs(p.z) < IZ + 0.06;
  return merged(
    wallLogs(w, LOG, ROOF).filter((l) => which(l.y)).map((l) => {
      const k = Math.round((l.y - R - w.base) / LOG.rise - w.offset);
      // Log ends are cut by eye: none as long as the next. Those in the gable stop at the roof.
      const free = k < w.courses;
      const uneven = (s: number) => (free ? 0.11 * (hash3(l.y, l.at, s) - 0.6) : 0);
      const from = l.from < w.from ? l.from - uneven(1) : l.from;
      const to = l.to > w.to ? l.to + uneven(2) : l.to;
      const span = to - from;
      // Never so thin that light shows between two of them.
      const r = R * (1.01 + hash3(l.at, l.y, 3) * 0.08);
      const g = new CylinderGeometry(r, r, span, 10, Math.max(1, Math.round(span / 0.55)));
      g.deleteAttribute("uv");
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const at = Math.round((p.getY(i) + from) * 9);
        const f = 1 + (hash3(at, l.y, l.at) - 0.5) * 0.09;
        p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f);
      }
      const tone = 0.86 + 0.3 * hash3(l.y, l.at, 5);
      // Its cut ends are paler.
      shaded(tint(g, tone), (_, n) => (Math.abs(n.y) > 0.9 ? [1.38, 1.3, 1.16] : [1, 1, 1]));
      g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), l.axis === "x" ? V(1, 0, 0) : V(0, 0, 1)));
      if (l.axis === "x") g.translate((from + to) / 2, l.y, l.at);
      else g.translate(l.at, l.y, (from + to) / 2);
      return shaded(g, (q, n) => {
        const into = (l.axis === "x" ? n.z : n.x) * inward;
        const streak = 0.92 + 0.16 * hash3(Math.round(q.x * 3), Math.round(q.y * 9), Math.round(q.z * 3));
        if (into > 0.05 && inside(q)) return [1.14 * streak, 1.02 * streak, 0.84 * streak];
        const damp = mix(0.72, 1, (q.y - 0.3) / 0.7);
        // Where rain doesn't reach, under the gallery and the eaves, wood stays brown.
        const dry = l.axis === "z" && q.x < 0 ? mix(0.3, 1, (q.y - 1.2) / 0.8) : mix(0, 0.8, (q.y - 2) / 0.6);
        const t = streak * damp;
        return [t * mix(1.12, 1.0, dry), t * mix(1.14, 0.93, dry), t * mix(1.2, 0.8, dry)];
      });
    }),
  );
}

/** The two rafters over a log gable's cut ends, up to the covering. */
function gableRafters(x: number): BufferGeometry[] {
  const r = 0.13;
  const drop = (r - 0.035) * SLANT;
  const foot = SIDE + 0.36;
  return [1, -1].map((s) => tint(rod(V(x, under(foot) - drop, s * foot), V(x, under(0) - drop + 0.02, 0), r, 8), 0.86));
}

const line = (w: Wall): BuildingPart["pieces"] => ({ walls: [{ ...w, courses: 0, openings: [], gable: false }] });
const TOP = { gable: wallTop(WALLS.front, LOG), side: wallTop(WALLS.right, LOG) };
/** The boxes of a gable's triangle, in steps. */
const gableBoxes = (x: number): PartBox[] =>
  [0, 1, 2, 3].map((i) => {
    const rise = (ROOF.ridge - TOP.gable) / 4;
    const y = TOP.gable + i * rise;
    return solidBox([x - R, y, -Math.min(SIDE, (ROOF.ridge - y - rise / 2) / PITCH)], [x + R, y + rise, Math.min(SIDE, (ROOF.ridge - y - rise / 2) / PITCH)]);
  });

/** The front wall as high as the room, with the case its door hangs in. */
function frontWall(): List {
  const list: List = [["logsZ", logs(WALLS.front, 1, (y) => y < CEILING)]];
  // The posts that the logs are tongued into, the lintel, and the worn top of the sill log.
  const [x0, x1] = [FRONT - R - 0.025, FRONT + R + 0.02];
  put(list, "boards", bar([x0, DOOR.bottom - 0.03, DOOR.from - POST], [x1, 2.215, DOOR.from], 1.12), bar([x0, DOOR.bottom - 0.03, DOOR.to], [x1, 2.215, DOOR.to + POST], 1.2));
  put(list, "boardsZ", bar([x0 + 0.012, DOOR.top, DOOR.from], [x1 - 0.012, 2.215, DOOR.to], 0.95), bar([FRONT - 0.09, DOOR.bottom - 0.05, DOOR.from], [FRONT + 0.1, DOOR.bottom, DOOR.to], 1.25));
  return list;
}

/** The front gable over the room, with the loft's door. It goes with the roof when she is inside. */
function frontGable(): List {
  const list: List = [["logsZ", logs(WALLS.front, 1, (y) => y > CEILING)]];
  put(list, "logsZ", ...gableRafters(FRONT));
  const [x0, x1] = [FRONT - R - 0.025, FRONT + R + 0.02];
  // The small upper door, always shut: four boards on two battens, between two posts.
  const each = (UPPER.to - UPPER.from) / 4;
  for (let i = 0; i < 4; i++) put(list, "boards", tint(block([0.03, UPPER.top - UPPER.bottom - 0.02, each - 0.008], [FRONT - 0.083 - (i % 2) * 0.007, (UPPER.top + UPPER.bottom) / 2, UPPER.from + (i + 0.5) * each]), 1.6 + 0.3 * chance(13, i)));
  put(list, "boards", bar([FRONT - 0.07, UPPER.bottom, UPPER.from], [FRONT - 0.03, UPPER.top, UPPER.to], 0.4));
  for (const z of [UPPER.from - 0.07, UPPER.to]) put(list, "boards", bar([x0 + 0.01, UPPER.bottom - 0.02, z], [x1, UPPER.top + 0.04, z + 0.07], 1.1));
  put(list, "boardsZ", bar([x0 + 0.02, UPPER.top - 0.01, UPPER.from], [x1, UPPER.top + 0.05, UPPER.to], 0.9), bar([x0 - 0.01, UPPER.bottom - 0.05, UPPER.from], [x1, UPPER.bottom + 0.005, UPPER.to], 0.95));
  for (const k of [0.2, 0.78]) put(list, "boardsZ", bar([FRONT - 0.125, mix(UPPER.bottom, UPPER.top, k) - 0.045, UPPER.from + 0.03], [FRONT - 0.096, mix(UPPER.bottom, UPPER.top, k) + 0.045, UPPER.to - 0.03], 0.85));
  put(list, "iron", ring([FRONT - 0.115, 3.08, UPPER.to - 0.1], 0.03, 0.006, [1, 0, 0], 2 * Math.PI, 0, 10));
  return list;
}

/** A frame in an opening one log high, with a bar in its middle. */
function vent(o: { from: number; to: number; bottom: number; top: number }): List {
  const list: List = [];
  const [x0, x1] = [BACK - R + 0.012, BACK + R - 0.012];
  for (const z of [o.from - 0.01, o.to - 0.03]) put(list, "boards", bar([x0, o.bottom - 0.03, z], [x1, o.top + 0.03, z + 0.04], 1.1));
  if (o.to - o.from > 0.4) put(list, "boards", bar([BACK - 0.02, o.bottom - 0.03, (o.from + o.to) / 2 - 0.017], [BACK + 0.02, o.top + 0.03, (o.from + o.to) / 2 + 0.017], 1));
  return list;
}

/** A coil of bast rope on a peg, standing off a wall across x. */
function coil(list: List, x: number, y: number, z: number) {
  for (let i = 0; i < 6; i++) {
    const r = 0.12 + 0.018 * chance(3, i);
    const g = ring([0, 0, 0], r, 0.011, [1, 0, 0], 2 * Math.PI, 0, 20);
    g.scale(1, 1.35 + 0.12 * chance(3, i, 1), 1);
    put(list, "straw", tint(g.translate(x - 0.02 - 0.013 * i, y - r * 1.4, z + 0.02 * (chance(3, i, 2) - 0.5)), 0.36 + 0.12 * chance(3, i, 3)));
  }
  put(list, "straw", tint(ring([x - 0.055, y - 0.24, z], 0.05, 0.012, [0, 1, 0.2], 2 * Math.PI, 0, 10), 0.34));
  put(list, "dryWood", pole(V(x + 0.05, y - 0.02, z), V(x - 0.12, y + 0.015, z), 0.014, 1.1, 6));
}

/** The back gable over the room. It goes with the roof when she is inside. */
function backGable(): List {
  const list: List = [["logsZ", logs(WALLS.back, -1, (y) => y > CEILING)], ...vent(LOFT_VENT)];
  put(list, "logsZ", ...gableRafters(BACK));
  return list;
}

/** What hangs on the back wall over the bins: a horse's shaft bow, a rope and a flat basket. */
function backWall(): List {
  const list: List = [["logsZ", logs(WALLS.back, -1, (y) => y < CEILING)], ...vent(VENT)];
  const x = IX;
  // The bow, 95 cm wide and 61 cm high, over a peg.
  const bow = Array.from({ length: 13 }, (_, i) => {
    const t = (i / 12) * 2 - 1;
    const side = Math.sign(t) * Math.abs(t) ** 0.92 * 0.475;
    return V(x - 0.05 - 0.03 * (1 - t * t), 2.17 - 0.6 * (0.42 * t * t + 0.58 * Math.abs(t) ** 2.6), -1.25 + side);
  });
  for (let i = 0; i + 1 < bow.length; i++) put(list, "wood", tint(rod(bow[i]!, bow[i + 1]!, 0.025, 7), 1.15));
  put(list, "iron", ring([x - 0.085, 2.115, -1.25], 0.025, 0.005, [1, 0, 0], 2 * Math.PI, 0, 10));
  put(list, "dryWood", pole(V(x + 0.05, 2.12, -1.33), V(x - 0.13, 2.155, -1.33), 0.014, 1.1, 6));
  coil(list, x, 2.14, 0.78);
  // The basket hangs by its rim, its hollow to the room: rings of twigs over ribs, and a thicker rim.
  const [by, bz] = [1.93, 1.55];
  for (let i = 0; i < 8; i++) put(list, "dryWood", tint(ring([x - 0.03 - 0.0009 * i * i, by, bz], 0.02 + i * 0.0225, 0.0125, [1, 0, 0], 2 * Math.PI, 0, 18), 0.95 + 0.2 * (i % 2)));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI + 0.2;
    const at = (r: number, out: number) => V(x - out, by + Math.sin(a) * r, bz + Math.cos(a) * r);
    put(list, "dryWood", tint(rod(at(0.01, 0.042), at(0.11, 0.054), 0.007, 4), 0.8), tint(rod(at(0.11, 0.054), at(0.19, 0.092), 0.007, 4), 0.8));
  }
  put(list, "dryWood", tint(ring([x - 0.086, by, bz], 0.19, 0.017, [1, 0, 0], 2 * Math.PI, 0, 22), 1.2));
  put(list, "dryWood", pole(V(x + 0.05, by + 0.17, bz), V(x - 0.12, by + 0.19, bz), 0.012, 1.1, 6));
  return list;
}

/** A tin lantern with a lit candle, its foot at `at`. `hook` hangs it from a wall that lies that way. */
function lantern(list: List, at: Point, hook?: Point) {
  const [w, h] = [0.06, 0.24];
  const iron = [
    block([w * 2 + 0.03, 0.018, w * 2 + 0.03], [0, 0.009, 0]),
    block([w * 2 + 0.03, 0.014, w * 2 + 0.03], [0, h, 0]),
    new CylinderGeometry(0.02, w * 1.25, 0.06, 4).rotateY(Math.PI / 4).translate(0, h + 0.036, 0),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => rod(V(x * w, 0.01, z * w), V(x * w, h, z * w), 0.006, 4))),
    ring([0, h + 0.1, 0], 0.035, 0.005, [1, 0, 0.3], 2 * Math.PI, 0, 12),
  ];
  if (hook) iron.push(rod(V(-hook[0] * 0.15, h + 0.165, -hook[2] * 0.15), V(hook[0], h + 0.145, hook[2]), 0.008, 5));
  put(list, "iron", ...iron.map((g) => g.translate(...at)));
  put(list, "sacking", tint(rod(V(0, 0.015, 0), V(0, 0.085, 0), 0.014, 8), 1.35).translate(...at));
  put(list, "flame", turned([[0.001, 0.088], [0.011, 0.102], [0.008, 0.122], [0.001, 0.145]], at, 1, 8));
}

/** A bunch of dried plants, tied and hung upside down from `at`. */
function bunch(list: List, at: Point, size: number, seed: number) {
  const tie = V(...at);
  const green = 0.6 + 0.4 * chance(seed, 0, 9);
  const colour = (t: number) => [t * mix(0.95, 0.7, green), t * mix(0.86, 0.82, green), t * mix(0.62, 0.52, green)] as const;
  const leaves: Point[][] = [];
  for (let i = 0; i < 15; i++) {
    const a = chance(seed, i) * 2 * Math.PI;
    const out = size * (0.1 + 0.3 * chance(seed, i, 1));
    const long = size * (0.75 + 0.4 * chance(seed, i, 2));
    const end = tie.clone().add(V(Math.cos(a) * out, -long, Math.sin(a) * out * 0.7));
    put(list, "hay", shaded(tint(rod(tie.clone().add(V(Math.cos(a + 2) * 0.02, 0.07, Math.sin(a + 2) * 0.02)), end, 0.005, 4), 1), () => colour(1.3)));
    for (let k = 0; k < 7; k++) {
      const p = tie.clone().lerp(end, 0.35 + 0.1 * k);
      const [b, s] = [chance(seed + i, k, 3) * 6.3, size * (0.07 + 0.05 * chance(seed + i, k, 4))];
      const way = V(Math.cos(b) * s, -s * (0.6 + chance(seed + i, k, 5)), Math.sin(b) * s);
      const side = V(-Math.sin(b), 0.3, Math.cos(b)).multiplyScalar(s * 0.4);
      const q = [p, p.clone().addScaledVector(way, 0.5).add(side), p.clone().add(way), p.clone().addScaledVector(way, 0.5).sub(side)];
      leaves.push(q.map((c): Point => [c.x, c.y, c.z]));
    }
  }
  put(list, "hay", shaded(tint(polygons(leaves), 1), (p) => colour(1.35 + 0.6 * hash3(Math.round(p.x * 40), Math.round(p.y * 40), Math.round(p.z * 40)))));
  put(list, "straw", tint(rod(tie.clone().add(V(0, -0.02, 0)), tie.clone().add(V(0, 0.015, 0)), 0.025, 7), 0.7));
}

/** Where the lanterns hang and stand, by their feet. */
const LANTERNS = { wall: [0.02, 1.62, -IZ + 0.16], barrel: [-1.12, F + 0.7, 1.84] } satisfies Record<string, Point>;

/** The left wall's sieve, its lantern, and a pole with dried bunches. */
function leftWall(): List {
  const list: List = [["logsX", logs(WALLS.left, 1)]];
  const z = -IZ;
  // The sieve: a hoop of bent wood, its mesh behind a cross of laths.
  const [sx, sy] = [0.52, 1.62];
  put(list, "wood", tint(turned([[0.2, 0], [0.212, 0], [0.212, 0.1], [0.2, 0.1], [0.2, 0]], [0, 0, 0], 1, 24).rotateX(Math.PI / 2).translate(sx, sy, z + 0.02), 1.25));
  put(list, "sacking", tint(rod(V(sx, sy, z + 0.045), V(sx, sy, z + 0.052), 0.202, 24), 0.75));
  put(list, "wood", ...[0.6, 0.6 + Math.PI / 2].map((a) => tint(board(V(sx - Math.cos(a) * 0.2, sy - Math.sin(a) * 0.2, z + 0.06), V(sx + Math.cos(a) * 0.2, sy + Math.sin(a) * 0.2, z + 0.06), 0.028, 0.01, V(0, 0, 1)), 1.05)));
  put(list, "dryWood", pole(V(sx, sy + 0.19, z - 0.05), V(sx, sy + 0.2, z + 0.14), 0.013, 1.1, 6));
  lantern(list, LANTERNS.wall, [0, 0, -0.2]);
  // The pole on two pegs, over the chests.
  const [py, pz] = [2.13, z + 0.2];
  for (const x of [-2.0, -0.62]) put(list, "dryWood", pole(V(x, py - 0.05, z - 0.05), V(x, py - 0.015, z + 0.26), 0.018, 1, 6));
  put(list, "dryWood", pole(V(-2.16, py + 0.02, pz), V(-0.42, py + 0.02, pz), 0.022, 1.05));
  [-1.84, -1.58, -1.3, -1.04, -0.82].forEach((x, i) => bunch(list, [x, py - 0.05, pz + 0.01 * (i % 2)], 0.4 + 0.1 * chance(2, i), i + 1));
  return list;
}
const rightWall = (): List => [["logsX", logs(WALLS.right, -1)]];

// Under the walls, and the floor.

function footing(): List {
  const list: List = [];
  // Broad stones at the corners, and others between them with dark gaps, as in the front view.
  const place = (x: number, z: number, w: number, d: number) => {
    const [seed, top] = [x * 3.1 + z * 5.3, BASE + 0.03 + 0.02 * hash3(x, z, 2)];
    const turn = (hash3(x, z, 4) - 0.5) * 0.3;
    const g = blockStone([-w / 2, -0.12, -d / 2], [w / 2, top, d / 2], [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], seed, 0.2);
    // Dark under the floor, where no light comes.
    put(list, "granite", shaded(moved(g, [x, 0, z], turn), (p) => { const t = Math.abs(p.x) < IX - 0.02 && Math.abs(p.z) < IZ - 0.02 ? 0.12 : 0.62 + 0.16 * hash3(x, z, 7); return [t, t, t]; }));
  };
  for (const x of [FRONT, BACK]) for (const z of [-SIDE, SIDE]) place(x, z, 0.56, 0.54);
  for (const [i, z] of [-1.62, -0.98, 0.92, 1.58].entries()) place(FRONT + 0.02 * (i % 2), z, 0.4, 0.52 + 0.1 * (i % 2));
  for (const [i, z] of [-1.45, -0.55, 0.35, 1.4].entries()) place(BACK - 0.02 * (i % 2), z, 0.4, 0.5 + 0.14 * (i % 2));
  for (const s of [-1, 1]) for (const [i, x] of [-1.55, -0.72, 0.1, 0.9, 1.65].entries()) place(x + 0.08 * s, s * SIDE, 0.46 + 0.16 * ((i + (s > 0 ? 1 : 0)) % 2), 0.42);
  // Three flat stones up to the door.
  for (const [i, top] of STEPS.entries()) {
    const [a, b] = stepSpan(i);
    put(list, "granite", tint2(blockStone([a - 0.02, -0.12, DOOR.from - 0.16 + 0.07 * chance(8, i)], [b, top, DOOR.to + 0.14 - 0.08 * chance(8, i, 1)], [[0, 1, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], 11 + i * 3.7, 0.055), 0.72));
  }
  return list;
}
const STEPS = [0.45, 0.3, 0.15] as const;
const stepSpan = (i: number) => [FRONT - R - 0.02 - (i + 1) * 0.33, FRONT - R - 0.02 - i * 0.33] as const;
const tint2 = (g: BufferGeometry, by: number) => shaded(g, () => [by, by, by]);

/** Boards along the room, of uneven width and tone, and the half log under each long wall. */
function floor(): List {
  const list: List = [];
  let z = -IZ - 0.05;
  for (let i = 0; z < IZ + 0.04; i++) {
    let end = Math.min(IZ + 0.05, z + 0.19 + 0.12 * chance(1, i));
    if (IZ + 0.05 - end < 0.1) end = IZ + 0.05;
    const cut = (i % 2 ? -0.7 : 0.75) + 0.4 * (chance(1, i, 1) - 0.5);
    for (const [k, [a, b]] of ([[FRONT - 0.02, cut - 0.004], [cut + 0.004, BACK - 0.02]] as const).entries()) {
      const y = F - 0.008 * chance(1, i, 2 + k);
      // Paler where it is walked on, from the door to the bins.
      const walked = Math.max(0, 1 - Math.abs((z + end) / 2 - 0.1) / 1.4);
      put(list, "planksX", tint(block([b - a, 0.045, end - z - 0.009], [(a + b) / 2, y - 0.0225, (z + end) / 2]), (0.72 + 0.2 * walked) * (0.84 + 0.34 * chance(1, i, 5 + k))));
    }
    z = end;
  }
  // The dark under the floor, seen between the stones and the boards.
  put(list, "earth", bar([FRONT - 0.075, -0.1, -SIDE - 0.075], [BACK + 0.075, 0.402, SIDE + 0.075], 0.16, 0));
  put(list, "logsX", ...[-SIDE, SIDE].map((s) => tint(rod(V(FRONT - 0.1, BASE + 0.105, s), V(BACK + 0.1, BASE + 0.105, s), 0.105, 10), 0.8)));
  return list;
}

// The loft's floor and the gallery.

/** The ceiling's beam, which runs out under the gallery, and the loft's boards on it. */
function loft(): List {
  const list: List = [["logsX", shaded(tint(rod(V(REACH + 0.05, BEAM, 0.76), V(BACK + 0.36, BEAM, 0.76), R, 10), 0.95), (_, n) => (Math.abs(n.x) > 0.9 ? [1.35, 1.25, 1.1] : [1.05, 0.98, 0.86]))]];
  let x = FRONT + 0.06;
  for (let i = 0; x < BACK - 0.08; i++) {
    const end = Math.min(BACK - 0.06, x + 0.2 + 0.1 * chance(6, i));
    put(list, "dryWood", tint(block([end - x - 0.006, 0.035, 2 * SIDE - 0.1], [(x + end) / 2, LOFT + 0.018 + 0.004 * chance(6, i, 1), 0]), 0.78 + 0.32 * chance(6, i, 2)));
    x = end;
  }
  return list;
}

/**
 * The rail's thirteen boards from left to right, as in the front view: where each one's foot and head
 * are along the rail, how wide it is, and how far it stands up over the pole. Past the last, only the pole runs on.
 */
const RAIL_BOARDS: readonly (readonly [number, number, number, number])[] = [
  [-1.97, -1.95, 0.17, 0.03],
  [-1.71, -1.62, 0.13, 0.05],
  [-1.42, -1.42, 0.17, 0.02],
  [-1.13, -1.16, 0.15, 0.04],
  [-0.84, -0.79, 0.19, 0.05],
  [-0.68, -0.24, 0.17, 0.03],
  [-0.1, -0.15, 0.13, 0.01],
  [0.09, 0.2, 0.12, 0.0],
  [0.24, 0.43, 0.14, 0.03],
  [0.5, 0.6, 0.15, 0.05],
  [0.72, 0.77, 0.14, 0.01],
  [0.93, 0.99, 0.18, 0.04],
  [1.12, 1.24, 0.14, 0.02],
];
const POLE_Y = GALLERY + 0.54;
function gallery(): List {
  const list: List = [];
  // The long walls' logs that run out under it.
  for (const [i, z] of [-SIDE, SIDE].entries()) put(list, "logsX", shaded(tint(rod(V(FRONT - 0.1, BEAM, z), V(REACH + 0.08 * i, BEAM, z), R * 1.03, 10), 0.92), (_, n) => (Math.abs(n.x) > 0.9 ? [1.4, 1.3, 1.14] : [1.05, 0.98, 0.86])));
  // Its floor: split logs side by side across the three beams, their flat sides up.
  let x = FRONT - R - 0.03;
  for (let i = 0; i < 6; i++) {
    const w = 0.186 + 0.02 * (chance(4, i) - 0.5);
    const e = [0.16 * chance(4, i, 1), 0.16 * chance(4, i, 2)] as const;
    put(list, "logsZ", halfLog(V(x - w / 2, GALLERY, -SIDE - 0.2 - e[0]), V(x - w / 2, GALLERY, SIDE + 0.2 + e[1]), V(0, -1, 0), w / 2 - 0.004, 0.09, 0.82 + 0.3 * chance(4, i, 3)));
    x -= w;
  }
  // Short posts, and the pole on them, a little crooked.
  for (const z of [-2.0, 0.76, 2.0]) put(list, "boards", bar([RAIL - 0.045, GALLERY - 0.02, z - 0.045], [RAIL + 0.045, POLE_Y - 0.02, z + 0.045], 1));
  const bend = [[-2.09, 0.0], [-1.2, 0.018], [0.2, -0.012], [1.3, 0.014], [2.07, -0.01]] as const;
  for (let i = 0; i + 1 < bend.length; i++) put(list, "logsZ", tint(rod(V(RAIL, POLE_Y + bend[i]![1], bend[i]![0]), V(RAIL, POLE_Y + bend[i + 1]![1], bend[i + 1]![0]), 0.048, 8), 1.05));
  // The boards, nailed on outside, at the bottom to the outermost log. Of two that cross, one lies on the other.
  RAIL_BOARDS.forEach(([foot, head, w, over], i) => {
    const out = RAIL - 0.062 - (i % 2) * 0.026;
    const low = GALLERY - 0.12 + 0.07 * chance(9, i);
    const up = V(-1, 0, 0);
    put(list, "boards", tint(board(V(out, low, foot), V(out - 0.006, POLE_Y + 0.05 + over, head), w, 0.024, up), 1.12 + 0.34 * (chance(9, i, 1) - 0.3)));
  });
  return list;
}

/** A plain ladder of two poles and round rungs, which leans on the gallery where its rail is open. */
const LADDER = { foot: FRONT - 2.02, head: RAIL - 0.115, top: 2.98, z: [1.5, 1.93] } as const;
function ladder(): List {
  const list: List = [];
  const at = (k: number, z: number) => V(mix(LADDER.foot, LADDER.head, k), mix(0, LADDER.top, k), z);
  const [a, b] = LADDER.z;
  put(list, "boards", pole(at(0, a), at(1, a + 0.02), 0.034, 1.05), pole(at(0, b), at(1, b - 0.02), 0.034, 0.98));
  for (let i = 0; i < 9; i++) put(list, "boards", pole(at((i + 0.8) / 9.4, a - 0.05), at((i + 0.8) / 9.4 + 0.004 * (i % 2), b + 0.05), 0.018, 1.15, 6));
  return list;
}

// The bins: along the end wall in two steps, of halved logs let into square posts.

const BINS = { back: IX + 0.02, high: IX - 0.8, low: IX - 1.3, tops: { high: F + 1.06, low: F + 0.42 }, splits: [-IZ + 0.07, -0.78, 0.66, IZ - 0.07], grain: [0.86, 0.66, 0.14] } as const;

/** A surface over a rectangle at the heights `at` gives, for grain. */
function skin(x: readonly [number, number], z: readonly [number, number], cells: readonly [number, number], at: (x: number, z: number) => number, tone: (x: number, z: number) => number): BufferGeometry {
  const [nx, nz] = cells;
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const [px, pz] = [mix(x[0], x[1], i / nx), mix(z[0], z[1], j / nz)];
      const c = tone(px, pz);
      pos.push(px, at(px, pz), pz);
      col.push(c, c, c);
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

function bins(): List {
  const list: List = [];
  const toRoom = V(-1, 0, 0);
  const post = (x: number, z: number, top: number) => put(list, "dryWood", varied(block([0.14, top - F, 0.13], [x, (top + F) / 2, z]), [x, top, z], 0.1));
  BINS.splits.forEach((z, i) => {
    post(BINS.high, z, BINS.tops.high + 0.07);
    post(BINS.low, z, BINS.tops.low + 0.05);
    if (i === 0 || i === BINS.splits.length - 1) return;
    // The wall between two bins, of thick planks: high behind and low in front.
    for (let k = 0; k < 5; k++) {
      const [y0, y1] = [F + k * 0.212, F + (k + 1) * 0.212 - 0.006];
      put(list, "dryWood", bar([BINS.high + 0.07, y0, z - 0.028], [BINS.back, y1, z + 0.028], 0.92));
      if (k < 2) put(list, "dryWood", bar([BINS.low + 0.07, y0, z - 0.026], [BINS.high - 0.07, y1 - 0.006, z + 0.026], 1));
    }
  });
  for (let i = 0; i < 3; i++) {
    const [z0, z1] = [BINS.splits[i]! + 0.055, BINS.splits[i + 1]! - 0.055];
    const row = (x: number, from: number, to: number, n: number, seed: number) => {
      let y = from;
      for (let k = 0; k < n; k++) {
        const next = k === n - 1 ? to : y + ((to - from) / n) * mix(0.86, 1.14, chance(seed + i, k));
        put(list, "dryWood", halfLog(V(x + 0.03, (y + next) / 2, z0), V(x + 0.03, (y + next) / 2, z1), toRoom, (next - y) / 2 - 0.002, 0.085 + 0.015 * chance(seed + i, k, 1), 0.86 + 0.36 * chance(seed + i, k, 2)));
        y = next;
      }
    };
    // The lowest log of the high part stands off the floor, and the grain runs out under it.
    row(BINS.high, F + 0.17, BINS.tops.high, 5, 3);
    row(BINS.low, F, BINS.tops.low, 2, 7);
    const level = BINS.grain[i]!;
    const tone = [0.86, 1.12, 0.98][i]!;
    const speck = (x: number, z: number) => tone * (0.88 + 0.24 * hash3(Math.round(x * 30), Math.round(z * 30), i));
    const full = level > 0.3 ? 1 : 0;
    put(list, "grain", skin([BINS.high + 0.02, BINS.back], [z0 - 0.03, z1 + 0.03], [9, 14], (x, z) => F + level + full * 0.13 * ((x - BINS.high) / 0.8 - 0.6) + (0.02 + 0.03 * full) * lumps(x, z, 0.17), speck));
    put(list, "grain", skin([BINS.low + 0.02, BINS.high + 0.06], [z0 - 0.03, z1 + 0.03], [7, 14], (x, z) => F + (full ? mix(0.17, 0.33, (x - BINS.low) / 0.5) : 0.07) + 0.016 * lumps(x, z, 0.14), speck));
  }
  // A wooden shovel stands in the low part of the last bin, which is nearly empty.
  const [foot, head] = [V(1.12, F + 0.09, 1.25), V(1.53, F + 1.47, 1.5)];
  const way = head.clone().sub(foot).normalize();
  put(list, "wood", tint(rod(foot.clone().addScaledVector(way, 0.24), head, 0.016, 7), 1.2), tint(board(foot, foot.clone().addScaledVector(way, 0.34), 0.25, 0.022, V(-0.95, 0.28, 0)), 1.25));
  return list;
}

// What stands in the room.

/** A box of boards with an open top, its corners at `a` and `b`, `t` thick. */
function crate(list: List, a: Point, b: Point, t: number, tone: number, surface: SurfaceName = "dryWood") {
  put(list, surface, bar([a[0], a[1], a[2]], [b[0], b[1], a[2] + t], tone, 0.06), bar([a[0], a[1], b[2] - t], [b[0], b[1], b[2]], tone, 0.06), bar([a[0], a[1], a[2] + t], [a[0] + t, b[1], b[2] - t], tone, 0.06), bar([b[0] - t, a[1], a[2] + t], [b[0], b[1], b[2] - t], tone, 0.06), bar([a[0] + t, a[1] + 0.02, a[2] + t], [b[0] - t, a[1] + 0.045, b[2] - t], tone * 0.8, 0.06));
}

const CHEST = { x: [-2.12, -1.18], z: [-IZ + 0.05, -IZ + 0.57], h: 0.42 } as const;
/** The chest with a rounded lid of narrow boards, plain, with an iron handle at each end and a lock. */
function domedChest(): List {
  const list: List = [];
  const { x: [x0, x1], z: [z0, z1], h } = CHEST;
  const [y0, y1] = [F + 0.03, F + h];
  for (const [i, k] of [0, 1, 2].entries()) put(list, "wood", bar([x0, mix(y0, y1, k / 3) + 0.002, z0], [x1, mix(y0, y1, (k + 1) / 3) - 0.002, z1], 0.74 + 0.05 * (i % 2), 0.05));
  put(list, "wood", bar([x0 - 0.015, F, z0], [x1 + 0.015, F + 0.06, z1 + 0.015], 0.62));
  // The lid: its two ends cut to a bow, and boards laid over them.
  const [mid, half, rise] = [(z0 + z1) / 2, (z1 - z0) / 2 + 0.012, 0.21];
  const bow = (i: number, n: number): [number, number] => {
    const a = Math.PI * (i / n);
    return [mid - Math.cos(a) * half, y1 + 0.045 + Math.sin(a) ** 0.85 * rise];
  };
  const n = 7;
  for (let i = 0; i < n; i++) {
    const [p, q] = [bow(i, n), bow(i + 1, n)];
    put(list, "wood", tint(board(V((x0 + x1) / 2 - 0.5 * (x1 - x0) - 0.02, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2), V(x1 + 0.02, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2), Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.004, 0.02, V(0, q[0] - p[0], p[1] - q[1])), 0.72 + 0.2 * chance(12, i)));
  }
  for (const [x, way] of [[x0 - 0.004, -1], [x1 + 0.004, 1]] as const) {
    const rim = Array.from({ length: 9 }, (_, i): Point => [x, bow(i, 8)[1] - 0.012, bow(i, 8)[0]]);
    const face: Point[] = [[x, y1 - 0.0, z0], ...rim, [x, y1, z1]];
    put(list, "wood", tint(polygons([face, [...face].reverse()]), 0.68));
    put(list, "iron", bar([x, F + 0.24, mid - 0.075], [x + way * 0.008, F + 0.32, mid + 0.075], 1), ring([x + way * 0.02, F + 0.265, mid], 0.05, 0.007, [1, 0, 0], Math.PI, Math.PI, 8));
  }
  put(list, "wood", bar([x0 - 0.02, y1 + 0.004, z0], [x1 + 0.02, y1 + 0.05, z1 + 0.018], 0.66, 0.02));
  const c = (x0 + x1) / 2;
  put(list, "iron", bar([c - 0.05, y1 - 0.11, z1], [c + 0.05, y1 - 0.01, z1 + 0.007], 1.05), bar([c - 0.018, y1 - 0.06, z1 + 0.006], [c + 0.018, y1 + 0.07, z1 + 0.026], 1.2));
  return list;
}

const GROATS = { x: [-1.0, -0.06], z: [-IZ + 0.17, -IZ + 0.67], h: 0.44 } as const;
/** The groats chest, open: one large and two small compartments, dovetailed corners, and a lid on two long hinges that leans on the wall. */
function groatsChest(): List {
  const list: List = [];
  const { x: [x0, x1], z: [z0, z1], h } = GROATS;
  const t = 0.026;
  const top = F + h;
  crate(list, [x0, F, z0], [x1, top, z1], t, 1.12);
  const [px, pz] = [mix(x0, x1, 0.6), (z0 + z1) / 2];
  put(list, "dryWood", bar([px - 0.01, F + 0.04, z0 + t], [px + 0.01, top - 0.02, z1 - t], 1), bar([px + 0.01, F + 0.04, pz - 0.01], [x1 - t, top - 0.03, pz + 0.01], 1));
  // The dovetails: the ends of one board showing in the face of the other.
  for (let i = 0; i < 5; i++) {
    const [y, d] = [F + 0.045 + i * 0.083, 0.044];
    for (const x of [x0, x1]) {
      const [a, b] = x === x0 ? [x - 0.002, x + t] : [x - t, x + 0.002];
      put(list, "dryWood", bar([a, y, z1 - 0.004], [b, y + d, z1 + 0.002], 0.72, 0.03));
    }
  }
  const fill = (a: Point, b: Point, tone: number, surface: SurfaceName, seed: number) => put(list, surface, skin([a[0], b[0]], [a[2], b[2]], [6, 6], (x, z) => a[1] + 0.03 * lumps(x + seed, z, 0.13), (x, z) => tone * (0.92 + 0.16 * hash3(x, z, seed))));
  fill([x0 + t, F + 0.29, z0 + t], [px - 0.01, 0, z1 - t], 1.5, "grain", 1);
  fill([px + 0.01, F + 0.31, z0 + t], [x1 - t, 0, pz - 0.01], 1.15, "grain", 2);
  fill([px + 0.01, F + 0.33, pz + 0.01], [x1 - t, 0, z1 - t], 1.45, "sacking", 3);
  // The lid stands open, a little past upright.
  const [hinge, head] = [V(0, top + 0.012, z0 + 0.005), V(0, top + 0.5, z0 - 0.115)];
  const face = V(0, 0.24, 1).normalize();
  const mid = (x0 + x1) / 2;
  for (const [i, [a, b]] of ([[0, 0.5], [0.5, 1]] as const).entries()) put(list, "dryWood", tint(board(V(x0 - 0.02, 0, 0).add(hinge.clone().lerp(head, (a + b) / 2)), V(x1 + 0.02, 0, 0).add(hinge.clone().lerp(head, (a + b) / 2)), 0.247, 0.022, face), 1.02 + 0.12 * i));
  for (const s of [-1, 1]) {
    const foot = V(mid + s * 0.28, 0, 0);
    const on = (k: number, out = 0.015) => foot.clone().add(hinge.clone().lerp(head, k)).addScaledVector(face, out);
    put(list, "iron", board(on(0), on(0.72), 0.036, 0.007, face), rod(on(0.74, 0.01), on(0.74, 0.02), 0.032, 9));
    put(list, "dryWood", tint(board(V(mid + s * (mid - x0 + 0.004), 0, 0).add(hinge.clone().lerp(head, 0.02)).addScaledVector(face, 0.02), V(mid + s * (mid - x0 + 0.004), 0, 0).add(hinge.clone().lerp(head, 0.98)).addScaledVector(face, 0.02), 0.03, 0.026, face), 0.95));
  }
  // A scoop in the groats.
  const at: Point = [x0 + 0.24, F + 0.33, z0 + 0.24];
  put(list, "wood", moved(tint(merged([new CylinderGeometry(0.055, 0.042, 0.16, 10, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(0.08, 0.03, 0), rod(V(0, 0.03, 0), V(-0.17, 0.085, 0), 0.014, 6, 0.017), block([0.012, 0.05, 0.085], [0, 0.014, 0])]), 1.25), at, 0.7));
  return list;
}

/** A full sack, tied at its neck, slumped a little to one side. */
function sack(at: Point, size: number, seed: number): BufferGeometry {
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
  return varied(moved(g, at, seed * 1.9), at, 0.16);
}

/** A vessel of staves, `r` wide at its foot and `mouth` at its top, with split hoops and a lid that lies in it or on it. */
function staved(list: List, at: Point, r: number, mouth: number, h: number, hoops: readonly number[], seed: number, handle: boolean) {
  const n = Math.round(r * 62);
  const lean = Math.atan2(r - mouth, h);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const [w0, w1] = [(2 * Math.PI * r) / n - 0.003, (2 * Math.PI * mouth) / n - 0.003];
    const g = block([1, h, 0.024], [0, 0, 0]);
    const p = g.getAttribute("position");
    for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) * (p.getY(k) < 0 ? w0 : w1));
    g.rotateX(-lean).translate(0, h / 2, (r + mouth) / 2).rotateY(a);
    put(list, "wood", varied(moved(g, at), [i, seed, r], 0.17));
  }
  for (const k of hoops) {
    const c = mix(r, mouth, k) + 0.012;
    put(list, "wood", tint(turned([[c, h * k - 0.024], [c + 0.014, h * k - 0.02], [c + 0.012, h * k + 0.02], [c - 0.002, h * k + 0.024]], at, 1, 22), 0.62));
  }
  const lid = mouth + (handle ? 0.02 : -0.012);
  const y = handle ? h : h - 0.06;
  put(list, "wood", tint(rod(V(at[0], at[1] + y, at[2]), V(at[0], at[1] + y + 0.022, at[2]), lid, 22), 1.05));
}

const RIGHT = IZ;
/** Along the right-hand wall: the tall tub, the wide barrel with a lantern on it, two sacks and the basket. */
function stores(): List {
  const list: List = [];
  staved(list, [-1.78, F, RIGHT - 0.36], 0.255, 0.2, 0.82, [0.08, 0.46, 0.56, 0.93], 3, false);
  staved(list, [-1.12, F, RIGHT - 0.38], 0.285, 0.3, 0.675, [0.1, 0.2, 0.82, 0.92], 5, true);
  lantern(list, LANTERNS.barrel);
  put(list, "sacking", sack([-0.46, F, RIGHT - 0.33], 1.02, 1.3), sack([0.12, F, RIGHT - 0.35], 0.92, 3.4), sack([-0.2, F, RIGHT - 0.83], 0.72, 5.2));
  basket(list, [0.56, F, RIGHT - 0.72]);
  return list;
}

/** A basket woven of wide splints, with a cloth in it. */
function basket(list: List, at: Point) {
  const [w, d, h] = [0.19, 0.14, 0.24];
  const g: BufferGeometry[] = [];
  const out = (y: number) => 1 + 0.12 * (y / h);
  for (let row = 0; row < 5; row++) {
    const [y, t] = [0.024 + row * 0.047, 0.008];
    for (const [u, along, across] of [[0, w, d], [1, d, w]] as const)
      for (const s of [-1, 1]) {
        const n = u ? 4 : 5;
        for (let i = 0; i < n; i++) {
          // Over one upright and under the next.
          const over = (i + row) % 2 ? 0.009 : -0.002;
          const long = (2 * along * out(y)) / n;
          const p = -along * out(y) + (i + 0.5) * long;
          const q = s * (across * out(y) + over);
          g.push(tint(u ? block([t, 0.046, long], [q, y, p]) : block([long, 0.046, t], [p, y, q]), 0.92 + 0.34 * chance(row + u * 7 + s, i)));
        }
      }
  }
  for (const s of [-1, 1]) for (const [u, along, across] of [[0, w, d], [1, d, w]] as const) g.push(tint(u ? block([0.022, 0.03, 2 * along * 1.12 + 0.02], [s * across * 1.12, h, 0]) : block([2 * along * 1.12, 0.03, 0.022], [0, h, s * across * 1.12]), 0.85));
  put(list, "dryWood", ...g.map((x) => moved(x, at, 0.35)), moved(tint(block([2 * w, 0.02, 2 * d], [0, 0.012, 0]), 0.7), at, 0.35));
  const linen = skin([-w * 1.05, w * 1.05], [-d * 1.05, d * 1.05], [10, 8], (x, z) => 0.2 + 0.075 * (1 - (x / w) ** 2) * (1 - (z / d) ** 2) + 0.022 * lumps(x * 3, z * 3, 0.16), (x, z) => 0.92 + 0.12 * lumps(x, z, 0.06));
  put(list, "sacking", moved(tint2(linen, 1.35), at, 0.35));
}

const BENCH = { x: [0.17, 0.87], z: [-IZ + 0.04, -IZ + 0.46], top: F + 0.2 } as const;
/** A sack on a low bench under the sieve, and a small box beside it. */
function benchAndSack(): List {
  const list: List = [];
  const { x: [x0, x1], z: [z0, z1], top } = BENCH;
  put(list, "dryWood", bar([x0, top - 0.04, z0], [x1, top, (z0 + z1) / 2 - 0.003], 1.05), bar([x0, top - 0.04, (z0 + z1) / 2 + 0.003], [x1, top, z1], 0.92));
  for (const x of [x0 + 0.09, x1 - 0.13]) put(list, "dryWood", bar([x, F, z0 + 0.03], [x + 0.045, top - 0.04, z1 - 0.03], 0.75));
  put(list, "sacking", sack([0.5, top, z0 + 0.21], 0.82, 2.2));
  return list;
}

/**
 * What carries the covering out over the gallery: a round pole on each long wall, which closes it up
 * to the roof, another halfway up each slope, let into the gables, and one under the ridge.
 */
function purlins(): List {
  const list: List = [];
  const [x0, x1] = [ROOF.cx - ROOF.length / 2 + 0.06, BACK + 0.62];
  for (const z of [SIDE, -SIDE]) put(list, "logsX", tint(rod(V(x0, under(z) - 0.08, z), V(x1, under(z) - 0.08, z), 0.1, 9), 0.92));
  for (const z of [0, 1.2, -1.2]) put(list, "logsX", tint(rod(V(x0, under(z) - (z ? 0.075 * SLANT : 0.1), z), V(x1, under(z) - (z ? 0.075 * SLANT : 0.1), z), 0.07, 8), 0.9));
  return list;
}

// The parts.

const part = (name: string, list: () => List, boxes: PartBox[], more: Partial<BuildingPart> = {}): BuildingPart => ({ name, draw: () => drawings(list()), boxes, ...more });
const cylinder = (x: number, z: number, r: number, y0: number, y1: number) => solidBox([x - r, y0, z - r], [x + r, y1, z + r]);

/** The gallery hangs on the gable, so it goes when the gable does, seen from the side too. */
const AWAY = { hiddenFrom: ["granary"] };

const parts: BuildingPart[] = [
  part("footing", footing, [solidBox([FRONT - R, 0, -SIDE - R], [BACK + R, BASE, SIDE + R]), ...STEPS.map((top, i) => solidBox([stepSpan(i)[0], 0, DOOR.from - 0.1], [stepSpan(i)[1] + 0.03, top, DOOR.to + 0.1]))]),
  part("floor", floor, [solidBox([FRONT, BASE - 0.1, -SIDE], [BACK, F, SIDE])]),
  part("wall-front", frontWall, [
    solidBox([FRONT - R, BASE, -SIDE - 0.2], [FRONT + R, CEILING, DOOR.from]),
    solidBox([FRONT - R, BASE, DOOR.to], [FRONT + R, CEILING, SIDE + 0.2]),
    solidBox([FRONT - R, DOOR.top, DOOR.from], [FRONT + R, CEILING, DOOR.to]),
    solidBox([FRONT - R, BASE, DOOR.from], [FRONT + R, DOOR.bottom, DOOR.to]),
  ], { pieces: line(WALLS.front) }),
  part("gable-front", frontGable, [solidBox([FRONT - R, CEILING, -SIDE], [FRONT + R, TOP.gable, SIDE]), ...gableBoxes(FRONT)]),
  part("wall-back", backWall, [solidBox([BACK - R, BASE, -SIDE - 0.2], [BACK + R, CEILING, SIDE + 0.2])], { pieces: line(WALLS.back) }),
  part("gable-back", backGable, [solidBox([BACK - R, CEILING, -SIDE], [BACK + R, TOP.gable, SIDE]), ...gableBoxes(BACK)]),
  part("wall-left", leftWall, [solidBox([FRONT - 0.2, BASE, -SIDE - R], [BACK + 0.2, TOP.side + 0.18, -SIDE + R])], { pieces: line(WALLS.left) }),
  part("wall-right", rightWall, [solidBox([FRONT - 0.2, BASE, SIDE - R], [BACK + 0.2, TOP.side + 0.18, SIDE + R])], { pieces: line(WALLS.right) }),
  part("loft", loft, [solidBox([FRONT, BEAM - R, -SIDE], [BACK, LOFT + 0.04, SIDE])], { solid: false }),
  part("gallery", gallery, [solidBox([RAIL - 0.1, LOFT, -SIDE - 0.25], [FRONT - R, GALLERY, SIDE + 0.25]), solidBox([RAIL - 0.1, GALLERY, -SIDE], [RAIL + 0.05, POLE_Y + 0.08, SIDE])], AWAY),
  part("ladder", ladder, [solidBox([LADDER.foot - 0.04, 0, LADDER.z[0] - 0.05], [LADDER.head + 0.05, LADDER.top, LADDER.z[1] + 0.05])], AWAY),
  part("bins", bins, [solidBox([BINS.high - 0.1, F, -IZ], [BINS.back, BINS.tops.high, IZ]), solidBox([BINS.low - 0.1, F, -IZ], [BINS.high - 0.1, BINS.tops.low, IZ])]),
  part("chest", domedChest, [solidBox([CHEST.x[0], F, CHEST.z[0]], [CHEST.x[1], F + 0.6, CHEST.z[1]])]),
  part("groats-chest", groatsChest, [solidBox([GROATS.x[0], F, GROATS.z[0]], [GROATS.x[1], F + GROATS.h, GROATS.z[1]]), solidBox([GROATS.x[0], F, -IZ], [GROATS.x[1], F + 0.94, GROATS.z[0]])]),
  part("bench-and-sack", benchAndSack, [solidBox([BENCH.x[0], F, BENCH.z[0]], [BENCH.x[1], BENCH.top + 0.55, BENCH.z[1]])]),
  part("stores", stores, [
    cylinder(-1.78, RIGHT - 0.36, 0.27, F, F + 0.82),
    cylinder(-1.12, RIGHT - 0.38, 0.32, F, F + 0.7),
    solidBox([-0.78, F, RIGHT - 0.62], [0.4, F + 0.66, RIGHT]),
    cylinder(-0.2, RIGHT - 0.83, 0.2, F, F + 0.48),
    solidBox([0.34, F, RIGHT - 0.92], [0.8, F + 0.25, RIGHT - 0.52]),
  ]),
  { name: "roof", draw: (covering) => [...COVERINGS[covering].roof(ROOF), ...drawings(purlins())], boxes: roofBoxes(ROOF), solid: false },
];

const DAY = "#dfe6ee";
const CANDLE = "#ffb469";
const DOORWAY: Panel = { axis: "z", at: FRONT, facing: -1, ...DOOR };

export const granaryLoft: WalkIn = {
  id: "granary_loft",
  about,
  coverings: ["thatch", "shingle", "plank"],
  front: Math.PI / 2,
  log: LOG,
  roof: ROOF,
  parts,
  rooms: [{ name: "granary", area: { x: [FRONT, BACK], z: [-SIDE, SIDE] }, floor: F, ceiling: CEILING }],
  doorways: [{ name: "entrance", panel: DOORWAY, into: "granary", porch: { x: [RAIL, FRONT], z: [-SIDE, SIDE] }, door: { colour: "#776952", board: 0.2, battens: [0.2, 0.8], straps: [0.2, 0.8] } }],
  lights: [
    { name: "doorway", room: "granary", at: [-2.2, 1.7, 0.15], colour: DAY, strength: 11, reach: 8, window: true, doorway: "entrance" },
    { name: "vent", room: "granary", at: [1.35, 2.2, 0.35], colour: DAY, strength: 13, reach: 9, window: true },
    { name: "wall-lantern", room: "granary", at: [LANTERNS.wall[0] + 0.05, 2.2, -1.35], colour: CANDLE, strength: 12, reach: 9 },
    { name: "barrel-lantern", room: "granary", at: [-1.4, 1.95, 2.05], colour: CANDLE, strength: 10, reach: 10 },
  ],
};
