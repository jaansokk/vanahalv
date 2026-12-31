// What hides Elli from the camera, and when she counts as fully concealed, so that a glow of her can
// show through what hides her. Nothing fades for standing between the camera and Elli: only a room's
// own roof, the walls that face the camera and its doors fade (./fading.ts). A room that keeps its
// walls whole keeps what is inside unseen, since only Elli glows. Pure, so it can be tested. See
// ./README.md.

import type { Vec3 } from "../traversal/body";
import { crosses, inside, slopeRotation, type Solid } from "../traversal/terrain";
import type { Box, Id, LevelModule, WorldState } from "./contract";
import { isBound } from "./landscape/land";
import { crownsOf } from "./landscape/planting";
import type { MoverSpot } from "./movers";
import { doorKey, goneBy, wallsKey, type Fades } from "./fading";
import { objectSolids, ownerOf } from "./reach";

const DEG = Math.PI / 180;

/** The glow's trial values, kept together so they can be tuned in one place. */
export interface ConcealmentTrial {
  /**
   * How far around each point of her body must be hidden too, across the line of sight, before she
   * counts as fully concealed, in metres: about her outline beyond the joints the points stand for.
   */
  enter: number;
  /**
   * How far around each point a gap counts as showing her again, in metres. Less than `enter`, so a
   * sway of her idle pose at an edge never flickers the glow.
   */
  leave: number;
  /**
   * How many of her points may show before she counts as seen again: a foot below a bush is as good
   * as nothing of her, and doesn't end the glow. All must be hidden for it to start.
   */
  spare: number;
  /** How long she must stay concealed before the glow starts, in seconds, so passing a post doesn't flash it. */
  dwellIn: number;
  /** How long a part of her must show before the glow goes, in seconds. */
  dwellOut: number;
  /** How long the glow takes to fade in, and out, in seconds. */
  fadeIn: number;
  fadeOut: number;
  /** The glow's colour, a CSS colour, unlit and untouched by fog. */
  colour: string;
  /** How opaque the glow is at full strength: across her body, and at her outline, where it is brightest. */
  fill: number;
  rim: number;
}

export const CONCEALMENT: ConcealmentTrial = {
  enter: 0.05,
  leave: 0,
  spare: 1,
  dwellIn: 0.3,
  dwellOut: 0.15,
  fadeIn: 0.3,
  fadeOut: 0.3,
  colour: "#cfe6ff",
  fill: 0.22,
  rim: 0.8,
};

/** Whether something hides the point `to` from `eye`. */
export type Sight = (eye: Vec3, to: Vec3) => boolean;

/**
 * What `solids` hide: a point is hidden from `eye` while the line to it passes through one of them.
 * A solid that holds the point doesn't hide it, as ground her feet sink into, and nor does one that
 * holds the eye, whose faces the camera sees from inside and doesn't draw.
 */
export function hiddenBy(solids: readonly Solid[]): Sight {
  return (eye, to) => solids.some((s) => crosses(s, eye, to) && !inside(s, to) && !inside(s, eye));
}

/** A box of `id`'s, placed at `place` and turned `yaw` degrees about the vertical, as a group turns it. */
function boxAt(id: string, place: { x: number; y?: number; z: number }, yaw: number, box: Box): Solid {
  const r = yaw * DEG;
  const c = Math.cos(r);
  const n = Math.sin(r);
  const [bx, by, bz] = box.at;
  return {
    id,
    center: { x: place.x + bx * c + bz * n, y: (place.y ?? 0) + by, z: place.z - bx * n + bz * c },
    half: { x: box.size[0] / 2, y: box.size[1] / 2, z: box.size[2] / 2 },
    rx: 0,
    rz: 0,
    ry: r,
  };
}

interface ShapeSolid {
  solid: Solid;
  /** What it fades with, if it ever does (./fading.ts). */
  fades: string | undefined;
}

const shapeSolids = new WeakMap<LevelModule, ShapeSolid[]>();

/** Every shape of `module` that can be seen, solid or not: all but water and a landscape's bounds, tilted as a slope is. Read once per module. */
function shapesOf(module: LevelModule): ShapeSolid[] {
  let shapes = shapeSolids.get(module);
  if (!shapes) {
    shapes = (module.shapes ?? [])
      .filter((s) => !s.water && !isBound(module, s.id))
      .map((s) => {
        const { rx, rz } = s.slope ? slopeRotation(s.slope) : { rx: 0, rz: 0 };
        const solid = { id: s.id, center: { x: s.at[0], y: s.at[1], z: s.at[2] }, half: { x: s.size[0] / 2, y: s.size[1] / 2, z: s.size[2] / 2 }, rx, rz };
        return { solid, fades: wallsKey(s.hiddenFrom) };
      });
    // And the crowns of the trees that some of them are drawn as.
    shapes.push(...crownsOf(module).map((solid) => ({ solid, fades: undefined })));
    shapeSolids.set(module, shapes);
  }
  return shapes;
}

/**
 * What can hide Elli from the camera in `world`, the world on show, with the fades as `fades` has
 * them: every shape but water and every box of an object on show, solid or not, unless it is faded,
 * even a little; none of what she carries; and each mover's boxes where it
 * stands on its rounds (`movers`, ./movers.ts `roundsAt`). The library models on show are the
 * runtime's to add, by the boxes around their parts, and so are the made assets, by what they draw
 * (../made/cover.ts `madeCover`). The people and animals who stand or walk with her, the level's
 * figures and companions, hide nothing: she sits and stands among them, and a box around one is much
 * wider than what is seen of it.
 */
export function occluders(module: LevelModule, world: WorldState, fades: Fades, movers?: Readonly<Record<Id, MoverSpot>>): Solid[] {
  const shapes = shapesOf(module)
    .filter((s) => goneBy(fades, s.fades) === 0)
    .map((s) => s.solid);
  const moving = movers
    ? (module.movers ?? []).flatMap((m) => {
        const at = movers[m.id];
        return at ? m.boxes.map((b, i) => boxAt(`${m.id}#${i}`, at, at.yaw, b)) : [];
      })
    : [];
  const outside = new Map((module.objects ?? []).flatMap((o) => (o.hiddenFrom?.length ? [[o.id, wallsKey(o.hiddenFrom)] as const] : [])));
  const objects = objectSolids(module, world, true).filter((s) => goneBy(fades, doorKey(ownerOf(s.id))) === 0 && goneBy(fades, outside.get(ownerOf(s.id))) === 0);
  return [...shapes, ...objects, ...moving];
}

/** Elli's body as the camera sees it: where the camera is, and points on her, as her joints, the top of her head and what she carries. */
export interface Body {
  eye: Vec3;
  points: readonly Vec3[];
}

/** `p`, and the points `margin` around it across the line from `eye`: up, down and to either side. */
function around(eye: Vec3, p: Vec3, margin: number): Vec3[] {
  if (margin <= 0) return [p];
  const fx = p.x - eye.x;
  const fy = p.y - eye.y;
  const fz = p.z - eye.z;
  // Across the line and level: the line's direction crossed with up, or along x looking straight down.
  let rx = -fz;
  let rz = fx;
  const across = Math.hypot(rx, rz);
  if (across < 1e-9) [rx, rz] = [1, 0];
  else [rx, rz] = [rx / across, rz / across];
  // Up across the line: square to both the line and the level one.
  let ux = -rz * fy;
  let uy = rz * fx - rx * fz;
  let uz = rx * fy;
  const up = Math.hypot(ux, uy, uz) || 1;
  [ux, uy, uz] = [ux / up, uy / up, uz / up];
  const m = margin;
  return [
    p,
    { x: p.x + rx * m, y: p.y, z: p.z + rz * m },
    { x: p.x - rx * m, y: p.y, z: p.z - rz * m },
    { x: p.x + ux * m, y: p.y + uy * m, z: p.z + uz * m },
    { x: p.x - ux * m, y: p.y - uy * m, z: p.z - uz * m },
  ];
}

/**
 * Whether every point of `body` but at most `spare` is hidden by `sight`, with the points `margin`
 * around each across the line of sight. With no points, as while she isn't shown, she isn't hidden.
 */
export function bodyHidden(body: Body, sight: Sight, margin: number, spare = 0): boolean {
  if (body.points.length === 0) return false;
  let showing = 0;
  for (const p of body.points) {
    if (around(body.eye, p, margin).some((q) => !sight(body.eye, q)) && ++showing > spare) return false;
  }
  return true;
}

/** Whether Elli counts as fully concealed, how long the opposite has held, in seconds, and how far her glow has faded in, from 0 to 1. */
export interface Concealment {
  concealed: boolean;
  held: number;
  glow: number;
}

/** Seen, with no glow: where she starts, and where she is put back to when she is put somewhere, as by a restore. */
export const SEEN: Concealment = { concealed: false, held: 0, glow: 0 };

const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

/**
 * Concealment `dt` seconds on. Seen, she counts as concealed once every point of her, with `enter`
 * around it, has stayed hidden for `dwellIn`. Concealed, she counts as seen once more than `spare` of
 * them, with `leave` around each, have shown for `dwellOut`. Between the two nothing changes, so she
 * never flickers at an edge. Her glow fades in while she is concealed and out while she is seen.
 */
export function stepConcealment(c: Concealment, body: Body, sight: Sight, dt: number, trial: ConcealmentTrial = CONCEALMENT): Concealment {
  const turning = c.concealed ? !bodyHidden(body, sight, trial.leave, trial.spare) : bodyHidden(body, sight, trial.enter);
  const held = turning ? c.held + dt : 0;
  const flips = turning && held >= (c.concealed ? trial.dwellOut : trial.dwellIn);
  const concealed = flips ? !c.concealed : c.concealed;
  const glow = clamp01(c.glow + (concealed ? dt / trial.fadeIn : -dt / trial.fadeOut));
  return { concealed, held: flips ? 0 : held, glow };
}

/** How strongly her glow shows, from 0 to 1, eased in and out. */
export function glowStrength(c: Concealment): number {
  const u = c.glow;
  return u * u * (3 - 2 * u);
}
