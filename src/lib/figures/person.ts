// One description says who a person is: their proportions, what they wear, how they go and what they
// can do. This makes the person of it: the mesh, its skeleton's rest, the net the cloth hangs by
// and the tables of movements. The mesh is made once and shared by every copy of the person
// (../../world/made/Person.tsx draws them). See ../made/README.md, Adding a person.

import { BufferGeometry, Matrix4, type AnimationClip } from "three";
import type { SurfaceId } from "../made/surfaces";
import { dropFor, fullBeard, mouth } from "./beard";
import { around, hands, head, legAt, measured, type Tailor } from "./body";
import { belt, bodice, bundle, footCloths, hanging, patch, shawl, shoes, sleeves, stockings, trouserLeg, trousers } from "./clothes";
import { coatFront, collar, cuffs, forearms, furEdge, rolled } from "./coats";
import { BONES, frameFor, type Build, type Source } from "./frame";
import { drawHeld, heldIn, isToned, type Held, type Stick } from "./held";
import { netFor, type Net, type NetCut, type Rod } from "./hang";
import { beard, bun, cap, feltCap, furHat, hair, hat, headscarf, moustache, plait } from "./headwear";
import type { Move } from "./moves";
import { tablesFor, type Manner, type Tables } from "./tables";
import { trailFor, trailJoints, weaveTrail, type Trail } from "./trail";
import { mix, smooth, type Knot } from "./weave";
import { bole, boughs, rootLegs, stalk } from "./wood";

/** Every piece a person can be made of. The head and the hands are pieces like the clothes, so a body that is no person's can have others in their place. */
const PIECES = { head, hands, hair, plait, bun, beard, moustache, fullBeard, mouth, headscarf, hat, cap, feltCap, furHat, bodice, sleeves, shawl, hanging, patch, belt, bundle, trousers, stockings, shoes, footCloths, furEdge, collar, coatFront, cuffs, forearms, rolled, bole, boughs, rootLegs, stalk };
type Pieces = typeof PIECES;
/** One piece, by its name, with what it is made of and how it is cut. */
export type Worn = { [P in keyof Pieces]: { piece: P } & NonNullable<Parameters<Pieces[P]>[1]> }[keyof Pieces];

/** How cloth hangs below the belt, for a person who wears any. */
export interface Hem {
  /** How high the longest of it ends above the ground, in metres. */
  hem: number;
  /** How far the hem stands out from the seat, in metres, and how full it is at once under the belt. */
  flare: number;
  full?: number;
  /** It falls straight from the chest, as an unbelted coat does, instead of from the waist. */
  straight?: boolean;
  /** It hangs by joints closer together, for a front that is gathered up into a hollow. */
  fine?: boolean;
  /** A wide heavy cloak, this much thicker than common cloth, in metres: it falls flat when its wearer lies down. */
  heavy?: number;
}

export interface PersonDesign {
  build: Build;
  manner: Manner;
  wears: readonly Worn[];
  hangs?: Hem;
  /** A stick of their own, in the right hand as they stand and walk. A movement has it where its postures say where its foot is. */
  stick?: Stick;
  /** A rifle on their shoulder whenever it isn't in their hands. */
  armed?: boolean;
  /** A beard that trails along the ground. */
  trail?: Trail;
  /** How large they are beside what their build says, for somebody much smaller than a person: the build is then of a common size, and all of it is made this much smaller. */
  scale?: number;
  moves: Readonly<Record<string, Move>>;
}

/** A person as made, to be shared by every copy. */
export interface Made {
  design: PersonDesign;
  source: Source;
  geometry: BufferGeometry;
  surfaces: SurfaceId[];
  /** What takes a point of the mesh to the space of each bone, and then of each joint of the net. */
  inverses: Matrix4[];
  /** A net of its own for each copy, since each hangs as that copy stands. Null where nothing hangs. */
  net: () => Net | null;
  legs: readonly [readonly Rod[], readonly Rod[]];
  /** What they ever have in their hands: their stick, and the tools of their movements. The joints of these come after the net's. */
  held: readonly Held[];
  /** Lays a beard that trails, or one that hangs from the chin, for the pose a rig is in, and gives it joints of its own. They come last. Null for those who have none. */
  trail: { joints: () => Matrix4[]; lay: ReturnType<typeof trailFor> } | null;
  tables: Tables;
  /** Their movements without the stick in their hand. Their own, for who has none. */
  handsFree: () => Tables;
  /** The same mesh without their hat, their hair pressed flat where it sat. Null for who has none that comes off. */
  bareheaded: () => BufferGeometry | null;
}

/** The mesh without the hat, if they wear one of a surface that nothing else on them has. A hat in their hands, which follows none of their bones, stays. It shares all but the list of its faces. */
function withoutHat({ wears }: PersonDesign, geometry: BufferGeometry, surfaces: readonly SurfaceId[]): BufferGeometry | null {
  const on = wears.find((w) => w.piece === "hat" || w.piece === "feltCap");
  const of = on && "of" in on ? on.of : undefined;
  if (!of || wears.some((w) => w !== on && "of" in w && w.of === of)) return null;
  const bare = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) bare.setAttribute(name, attribute);
  const all = Array.from(geometry.getIndex()!.array);
  const bones = geometry.getAttribute("skinIndex");
  const index: number[] = [];
  for (const g of geometry.groups) {
    const faces = all.slice(g.start, g.start + g.count);
    const kept = surfaces[g.materialIndex!] === of ? faces.filter((_, i) => bones.getX(faces[i - (i % 3)]!) >= BONES.length) : faces;
    if (!kept.length) continue;
    bare.addGroup(index.length, kept.length, g.materialIndex);
    for (const i of kept) index.push(i);
  }
  bare.setIndex(index);
  return bare;
}

const COLUMNS = 16;

export function makePerson(design: PersonDesign, clips: readonly AnimationClip[], source: Source): Made {
  const { build } = design;
  const frame = frameFor(build, source);
  const body = measured(frame);
  const cut = design.hangs ? netCut(body, design.hangs) : null;
  const first = cut && netFor(cut);
  const held: Held[] = [...new Set<Held>([...(design.stick ? ["stick" as const] : []), ...(design.armed ? ["slung" as const] : []), ...Object.values(design.moves).flatMap(heldIn)])];
  const last = BONES.length + (first?.joints.length ?? 0);
  // A full beard hangs by joints of its own, unless it goes on into one that trails.
  const chin = design.trail ? undefined : design.wears.find((w) => w.piece === "fullBeard");
  const drop = chin ? dropFor(body, chin, last + held.length) : null;
  const tailor: Tailor = { ...body, hang: cut && first ? { net: first, hem: design.hangs!.hem, knot: knotOn(cut) } : null, drop };
  for (const { piece, ...how } of design.wears) (PIECES[piece] as (t: Tailor, how: object) => void)(tailor, how);
  held.forEach((what, i) => {
    // A sack on the back is as large as its bearer.
    const large = what === "sack" ? build.height / 1.74 : 1;
    for (const { surface, geometry } of drawHeld(what, design.stick)) tailor.weave.stiff(surface, geometry, last + i, (at) => at.multiplyScalar(large), isToned(what));
  });
  const trailing = design.trail ? weaveTrail(tailor.weave, design.trail, last + held.length) : (drop?.inverses ?? []);
  const { geometry, surfaces } = tailor.weave.finish();
  // Cloth keeps clear of the legs as they are dressed.
  const loose = design.wears.find((w) => w.piece === "trousers");
  const bare = legAt(frame);
  const own = loose ? trouserLeg(frame, loose.ease, loose.slim) : bare;
  // A long skirt has more slack to keep off them, since its net is as coarse as a shirt's.
  const long = design.hangs && design.hangs.hem < 0.4;
  const [upper, lower] = long ? [0.008, 0.034] : [0.015, 0.01];
  const leg = (s: "l" | "r"): Rod[] => [
    { from: `thigh_${s}`, to: `calf_${s}`, thick: [own(0.1) + upper, own(0.53) + upper] },
    { from: `calf_${s}`, to: `foot_${s}`, thick: [own(0.53) + lower, bare(0.9) + lower + 0.01] },
    ...(long ? [{ from: `foot_${s}`, to: `ball_leaf_${s}`, thick: [0.105, 0.06] as const }] : []),
  ];
  let hatless: BufferGeometry | null | undefined;
  const tables = tablesFor(build, design.manner, design.moves, clips, source, design.stick);
  let free: Tables | undefined;
  return {
    design,
    source,
    geometry,
    bareheaded: () => (hatless === undefined ? (hatless = withoutHat(design, geometry, surfaces)) : hatless),
    surfaces,
    inverses: [...frame.inverses, ...(first?.inverses ?? []), ...held.map(() => new Matrix4()), ...trailing],
    net: () => cut && netFor(cut),
    held,
    trail: design.trail ? { joints: trailJoints, lay: trailFor(frame, design.trail) } : drop && { joints: drop.joints, lay: (rig, _pull, _caught, joints) => drop.lay(rig, joints) },
    legs: [leg("l"), leg("r")],
    tables,
    handsFree: () => (free ??= design.stick ? tablesFor(build, design.manner, design.moves, clips, source) : tables),
  };
}

/** The net for a person's belt and hem: out over the seat, and from there down it never comes in again. */
function netCut(t: Omit<Tailor, "hang">, { hem, flare, full = 0.02, straight = false, fine = false, heavy }: Hem): NetCut {
  const { belt: top, hip } = t.y;
  // On bent knees it has more to go round.
  const taut = t.frame.build.stoop !== undefined;
  const count = Math.max(3, Math.round((top - hem) / (fine ? 0.075 : taut ? 0.125 : 0.19)) + 1);
  const rows = [top, ...Array.from({ length: count - 1 }, (_, i) => mix(top, hem, ((i + 1) / (count - 1)) ** 0.92))];
  const [own, seat, chest] = [t.trunk(top), t.trunk(hip), t.trunk(t.y.chest)];
  const waist = straight ? { side: Math.max(own.side, chest.side), front: Math.max(own.front, chest.front), back: Math.max(own.back, chest.back), z: own.z } : own;
  return {
    columns: COLUMNS,
    rows,
    bone: "pelvis",
    taut,
    limp: fine,
    heavy,
    at: (y, angle) => {
      const u = Math.max(0, (top - y) / (top - hem));
      const over = smooth(top, hip + 0.02, y);
      const own = t.trunk(Math.max(y, hip));
      // Over a belly it falls straight, rather than following it in again.
      const wide = (a: number, b: number, c: number) => Math.max(mix(a, Math.max(b, c), over), a * 0.98);
      const out = full * smooth(0, 0.06, top - y) + flare * u ** 0.85;
      return around({ side: wide(waist.side, seat.side, own.side), front: wide(waist.front, seat.front, own.front), back: wide(waist.back, seat.back, own.back), z: mix(waist.z, seat.z, over) }, y, angle, out, 2.1);
    },
  };
}

/** A point on the net's cloth, held by the four joints round it. */
function knotOn(cut: NetCut): (y: number, angle: number, out: number) => Knot {
  const { rows, columns } = cut;
  const joint = (r: number, c: number) => BONES.length + r * columns + (((c % columns) + columns) % columns);
  return (y, angle, out) => {
    const at = cut.at(y, angle);
    const [a, b] = [cut.at(y, angle - 0.02), cut.at(y, angle + 0.02)];
    // Straight out from the cloth, level.
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const far = Math.hypot(dx, dz) || 1;
    at.x += (-dz / far) * out;
    at.z += (dx / far) * out;
    let r = 0;
    while (r < rows.length - 2 && rows[r + 1]! > y) r++;
    const v = Math.min(1.15, Math.max(0, (rows[r]! - y) / (rows[r]! - rows[r + 1]!)));
    const c = (angle / (Math.PI * 2)) * columns;
    const k = Math.floor(c);
    const u = c - k;
    const down = Math.min(1, v);
    return { at, follows: [[joint(r, k), (1 - u) * (1 - down)], [joint(r, k + 1), u * (1 - down)], [joint(r + 1, k), (1 - u) * down], [joint(r + 1, k + 1), u * down]] };
  };
}
