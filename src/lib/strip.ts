// A film strip of a clip, for judging a figure's body and motion: one figure as several copies in a
// row, each held at an evenly spaced moment of the clip, seen from one fixed side. An ordinary
// picture of a playing clip catches one moment, whichever it happens to be. The line-up page draws
// the strip (../FiguresApp.tsx), and the page's address asks for it:
// `?figures&strip=walk&frames=8&from=side`. Pure, so it can be tested.

import { cameraPose } from "./controls";
import { BUILDS, CHOSEN, FIGURES, OUTFITS, WEIGHTS, type Choice } from "./figure";
import { CLIPS, type ClipName } from "./locomotion";

/** What a strip can show, each one clip: the three parts of a jump are its start, its fall and its landing. */
export const STRIP_CLIPS = {
  idle: { clip: CLIPS.idle, loops: true },
  walk: { clip: CLIPS.walk, loops: true },
  run: { clip: CLIPS.run, loops: true },
  jump: { clip: CLIPS.jumpStart, loops: false },
  fall: { clip: CLIPS.jumpLoop, loops: true },
  land: { clip: CLIPS.jumpLand, loops: false },
} as const satisfies Record<string, { clip: ClipName; loops: boolean }>;
export type StripClip = keyof typeof STRIP_CLIPS;

/** Where a strip is seen from: in front of her, beside her, behind her, or from the play camera's own angle above her. */
export type StripFrom = "front" | "side" | "back" | "above";
const FROMS: readonly StripFrom[] = ["front", "side", "back", "above"];

/** The part of her a strip looks closely at. */
export type Zoom = "head" | "hands" | "body" | "feet";

/** The most copies a strip shows. */
export const MOST_FRAMES = 16;

/** The most rows a strip lays its copies in. */
export const MOST_ROWS = 4;

export interface Strip {
  show: StripClip;
  /** How many copies of her the strip shows. */
  frames: number;
  /** How far through the clip the first copy is, from 0 to 1. */
  at: number;
  /** How many rows the copies are laid in, one under the other: more rows make each copy larger. */
  rows: number;
  from: StripFrom;
  /** The part of her the view is close on, or null for all of her. */
  zoom: Zoom | null;
  choice: Choice;
}

/**
 * Reads a strip from the page's query string, or null where it asks for none: `strip=idle`, `walk`,
 * `run`, `jump`, `fall` or `land`, `frames=8` for how many copies, `at=0.25` for how far through the
 * clip the first is, `rows=2` to lay them in two rows, `from=front`, `side`, `back` or `above`, and
 * `zoom=head`, `hands`, `body` or `feet`. She is the figure the trial settled on unless `elli`,
 * `outfit`, `body` and `weight` say otherwise, as they do in play (./figure.ts).
 */
export function readStrip(search: string): Strip | null {
  const params = new URLSearchParams(search);
  const show = params.get("strip");
  if (show === null || !(show in STRIP_CLIPS)) return null;
  const count = Number(params.get("frames") ?? 8);
  const at = Number(params.get("at") ?? 0);
  const rows = Number(params.get("rows") ?? 1);
  const age = params.get("elli");
  const frames = Number.isFinite(count) ? Math.max(1, Math.min(MOST_FRAMES, Math.round(count))) : 8;
  return {
    show: show as StripClip,
    frames,
    rows: Number.isFinite(rows) ? Math.max(1, Math.min(MOST_ROWS, frames, Math.round(rows))) : 1,
    at: Number.isFinite(at) ? Math.max(0, Math.min(1, at)) : 0,
    from: FROMS.find((f) => f === params.get("from")) ?? "front",
    zoom: (Object.keys(ZOOMS) as Zoom[]).find((z) => z === params.get("zoom")) ?? null,
    choice: {
      figure: FIGURES.find((f) => (f.age === null ? age === "adult" : age === String(f.age)))?.id ?? CHOSEN.figure,
      outfit: OUTFITS.find((o) => o === params.get("outfit")) ?? CHOSEN.outfit,
      build: BUILDS.find((b) => b === params.get("body")) ?? CHOSEN.build,
      weight: WEIGHTS.find((w) => w === params.get("weight")) ?? CHOSEN.weight,
    },
  };
}

/** One copy of her in a strip: how far through the clip she is held, from 0 to 1, and what is written under her. */
export interface Moment {
  at: number;
  label: string;
}

/**
 * The moments a strip holds its copies at. A clip that loops meets itself at its end, so copy k of
 * n is k/n of the way through it, and the last is one step short of the first again. A clip that
 * plays once has its first copy at its start and its last at its end. `from` moves the first copy
 * on through the clip: a loop goes round, and a clip that plays once is spread over what is left.
 */
export function moments(frames: number, loops: boolean, from = 0): Moment[] {
  const spread = loops ? frames : Math.max(1, frames - 1);
  return Array.from({ length: frames }, (_, k) => {
    const at = loops ? (from + k / spread) % 1 : from + ((1 - from) * k) / spread;
    // A whole fraction where there is one, as on the frames of a film.
    return { at, label: from === 0 && frames > 1 ? `${k}/${spread}` : at.toFixed(2) };
  });
}

/** A strip's copies in `rows` rows, in order, as many in each as fit evenly: the last row may be short. */
export function rowsOf<T>(copies: readonly T[], rows: number): T[][] {
  const each = Math.ceil(copies.length / Math.max(1, rows));
  return Array.from({ length: Math.ceil(copies.length / each) }, (_, r) => copies.slice(r * each, (r + 1) * each));
}

/**
 * How far apart a strip's copies stand, as a share of her height. From in front or behind they are
 * clear of each other's arms, which a jump throws wide. From her side and from above they are clear
 * of the clip's stride, so the longer it is the fewer fit across a picture at a size to judge, and
 * the more rows it wants.
 */
const APART: Readonly<Record<StripClip, { abreast: number; stride: number }>> = {
  idle: { abreast: 0.6, stride: 0.6 },
  walk: { abreast: 0.6, stride: 0.72 },
  run: { abreast: 0.6, stride: 1 },
  jump: { abreast: 1.2, stride: 0.9 },
  fall: { abreast: 1.2, stride: 0.9 },
  land: { abreast: 1.2, stride: 0.9 },
};
export function stripApart(show: StripClip, from: StripFrom): number {
  return from === "front" || from === "back" ? APART[show].abreast : APART[show].stride;
}

/** What a view frames, each as a share of her height: where its middle is above the ground, how tall it is and how wide. */
interface Frame {
  middle: number;
  tall: number;
  wide: number;
}
const WHOLE: Omit<Frame, "wide"> = { middle: 0.5, tall: 1.24 };
/** From above the view looks a little lower on her, since what is written under her feet is further down the picture. */
const WHOLE_FROM_ABOVE: Omit<Frame, "wide"> = { middle: 0.42, tall: 1.24 };
const ZOOMS: Readonly<Record<Zoom, Frame>> = {
  head: { middle: 0.86, tall: 0.4, wide: 0.4 },
  hands: { middle: 0.43, tall: 0.3, wide: 0.6 },
  body: { middle: 0.56, tall: 0.6, wide: 0.5 },
  feet: { middle: 0.1, tall: 0.32, wide: 0.5 },
};

/**
 * What a strip's view frames, in metres, for a figure `height` tall with `across` copies in a row:
 * the row's width with room for its end copies, and the height and the middle of the part of her
 * it looks at.
 */
export function stripFrame(strip: Pick<Strip, "show" | "from" | "zoom">, across: number, height: number): { wide: number; tall: number; middle: number; apart: number } {
  const apart = stripApart(strip.show, strip.from) * height;
  const frame = strip.zoom ? ZOOMS[strip.zoom] : { ...(strip.from === "above" ? WHOLE_FROM_ABOVE : WHOLE), wide: apart / height };
  return { wide: (across - 1) * apart + frame.wide * height, tall: frame.tall * height, middle: frame.middle * height, apart };
}

/** How narrow a strip's lens is, in degrees: from top to bottom at the most, and from side to side. */
export const LENS = { tall: 9, across: 12 };

/**
 * A strip's lens: its angle of view from top to bottom, in degrees, for a picture `aspect` times as
 * wide as it is tall. Long, and no wider across than `LENS.across`, so the copies at the ends of a
 * row are seen nearly as the middle ones are, not fanned out.
 */
export function longLens(aspect: number): number {
  const across = (2 * Math.atan(Math.tan((LENS.across * Math.PI) / 360) / aspect) * 180) / Math.PI;
  return Math.min(LENS.tall, across);
}

/**
 * How far back a camera stands to see all of something `wide` by `tall`, in the plane it looks at:
 * `fov` is its angle of view from top to bottom, in degrees, and `aspect` its picture's width over
 * its height.
 */
export function standBack(wide: number, tall: number, fov: number, aspect: number): number {
  const half = Math.tan((fov * Math.PI) / 360);
  return Math.max(tall, wide / aspect) / (2 * half);
}

/**
 * How a strip's copies are turned and how high the camera looks from, in radians. The camera stays
 * in front of the row and each copy is turned to it, so the light falls on what the camera sees.
 * From the side she faces right, the way the strip is read. From above, the camera is as high and
 * as far round her as the play camera is.
 */
export function stripView(from: StripFrom): { turn: number; pitch: number } {
  if (from === "side") return { turn: Math.PI / 2, pitch: 0 };
  if (from === "back") return { turn: Math.PI, pitch: 0 };
  if (from === "front") return { turn: 0, pitch: 0 };
  const { position: p, target: t } = cameraPose("iso", { x: 0, y: 0, z: 0 });
  return { turn: -Math.atan2(p.x - t.x, p.z - t.z), pitch: Math.atan2(p.y - t.y, Math.hypot(p.x - t.x, p.z - t.z)) };
}
