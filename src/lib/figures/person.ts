// One description says who a person is: their proportions, what they wear, how they go and what they
// can do. This makes the person of it: the mesh, its skeleton's rest, the net the cloth hangs by
// and the tables of movements. The mesh is made once and shared by every copy of the person
// (../../world/made/Person.tsx draws them). See ../made/README.md, Adding a person.

import { Matrix4, type AnimationClip, type BufferGeometry } from "three";
import type { SurfaceId } from "../made/surfaces";
import { around, hands, head, legAt, measured, type Tailor } from "./body";
import { belt, bodice, footCloths, hanging, shawl, shoes, sleeves, stockings, trouserLeg, trousers } from "./clothes";
import { BONES, frameFor, type Build, type Source } from "./frame";
import { drawTool, type Tool } from "./held";
import { netFor, type Net, type NetCut, type Rod } from "./hang";
import { beard, bun, cap, hair, hat, headscarf, plait } from "./headwear";
import type { Move } from "./moves";
import { tablesFor, type Manner, type Tables } from "./tables";
import { mix, smooth, type Knot } from "./weave";

/** Every piece a person can be made of. The head and the hands are pieces like the clothes, so a body that is no person's can have others in their place. */
const PIECES = { head, hands, hair, plait, bun, beard, headscarf, hat, cap, bodice, sleeves, shawl, hanging, belt, trousers, stockings, shoes, footCloths };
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
}

export interface PersonDesign {
  build: Build;
  manner: Manner;
  wears: readonly Worn[];
  hangs?: Hem;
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
  /** The tool one of their movements needs, whose joint comes after the net's. */
  tool: Tool | null;
  tables: Tables;
}

const COLUMNS = 16;

export function makePerson(design: PersonDesign, clips: readonly AnimationClip[], source: Source): Made {
  const { build } = design;
  const frame = frameFor(build, source);
  const body = measured(frame);
  const cut = design.hangs ? netCut(body, design.hangs) : null;
  const first = cut && netFor(cut);
  const tailor: Tailor = { ...body, hang: cut && first ? { net: first, hem: design.hangs!.hem, knot: knotOn(cut) } : null };
  for (const { piece, ...how } of design.wears) (PIECES[piece] as (t: Tailor, how: object) => void)(tailor, how);
  const tool = Object.values(design.moves).find((m) => m.tool)?.tool ?? null;
  const last = BONES.length + (first?.joints.length ?? 0);
  if (tool) for (const { surface, geometry } of drawTool(tool)) tailor.weave.stiff(surface, geometry, last, (at) => at);
  const { geometry, surfaces } = tailor.weave.finish();
  // Cloth keeps clear of the legs as they are dressed.
  const loose = design.wears.find((w) => w.piece === "trousers");
  const bare = legAt(frame);
  const own = loose ? trouserLeg(frame, loose.ease) : bare;
  // A long skirt has more slack to keep off them, since its net is as coarse as a shirt's.
  const long = design.hangs && design.hangs.hem < 0.4;
  const [upper, lower] = long ? [0.008, 0.034] : [0.015, 0.01];
  const leg = (s: "l" | "r"): Rod[] => [
    { from: `thigh_${s}`, to: `calf_${s}`, thick: [own(0.1) + upper, own(0.53) + upper] },
    { from: `calf_${s}`, to: `foot_${s}`, thick: [own(0.53) + lower, bare(0.9) + lower + 0.01] },
    ...(long ? [{ from: `foot_${s}`, to: `ball_leaf_${s}`, thick: [0.105, 0.06] as const }] : []),
  ];
  return {
    design,
    source,
    geometry,
    surfaces,
    inverses: [...frame.inverses, ...(first?.inverses ?? []), ...(tool ? [new Matrix4()] : [])],
    net: () => cut && netFor(cut),
    tool,
    legs: [leg("l"), leg("r")],
    tables: tablesFor(build, design.manner, design.moves, clips, source),
  };
}

/** The net for a person's belt and hem: out over the seat, and from there down it never comes in again. */
function netCut(t: Omit<Tailor, "hang">, { hem, flare, full = 0.02 }: Hem): NetCut {
  const { belt: top, hip } = t.y;
  const count = Math.max(3, Math.round((top - hem) / 0.19) + 1);
  const rows = [top, ...Array.from({ length: count - 1 }, (_, i) => mix(top, hem, ((i + 1) / (count - 1)) ** 0.92))];
  const [waist, seat] = [t.trunk(top), t.trunk(hip)];
  return {
    columns: COLUMNS,
    rows,
    bone: "pelvis",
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
