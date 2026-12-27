// Puffs of smoke for the words of a book Elli reads (./BookPage.tsx): a few soft pictures drawn once
// in the browser, so that a page needs no image files, and every puff on it shares them.

/** How large a puff's picture is, in pixels. It is stretched over a word, so it stays soft. */
export const PUFF_PIXELS = 96;
/** What each picture grows from: puffs of three shapes. */
const SEEDS = [3, 11, 27] as const;
/** The smoke's colour: a warm pale grey, darker than the words' own ink. */
const SMOKE = [214, 207, 196] as const;

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** A number from 0 to 1 for a point of a whole-number grid, always the same for the same point. */
function grain(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function noise(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(x - i);
  const v = smooth(y - j);
  const top = grain(i, j, seed) * (1 - u) + grain(i + 1, j, seed) * u;
  const foot = grain(i, j + 1, seed) * (1 - u) + grain(i + 1, j + 1, seed) * u;
  return top * (1 - v) + foot * v;
}

/** Noise at four scales, each half as strong as the last, from 0 to 1. */
function billows(x: number, y: number, seed: number): number {
  let sum = 0;
  let most = 0;
  for (let n = 0, size = 1, share = 1; n < 4; n++, size *= 2, share /= 2) {
    sum += noise(x * size, y * size, seed + n) * share;
    most += share;
  }
  return sum / most;
}

/** How thick the smoke of puff `seed` is at (x, y), each from -1 to 1 across its picture: 0 for none, and always none at the picture's edge. */
export function thickness(x: number, y: number, seed: number): number {
  const edge = clamp(1 - Math.hypot(x, y));
  // The noise is pushed about by more of itself, which draws it out into wisps.
  const push = billows(x * 1.3 + 9, y * 1.3 + 4, seed + 7) - 0.5;
  const wisps = billows(x * 2.1 + push * 2.4 + 20, y * 2.1 - push * 1.8 + 20, seed);
  return smooth(edge) * smooth(clamp((wisps - 0.24) * 1.9));
}

let drawn: readonly string[] | null = null;

/** The puffs' pictures as CSS images, drawn on the first call. Empty where nothing can be drawn. */
export function puffPictures(): readonly string[] {
  if (drawn) return drawn;
  if (typeof document === "undefined") return [];
  const pictures: string[] = [];
  for (const seed of SEEDS) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PUFF_PIXELS;
    const pen = canvas.getContext("2d");
    if (!pen) return (drawn = []);
    const image = pen.createImageData(PUFF_PIXELS, PUFF_PIXELS);
    for (let j = 0; j < PUFF_PIXELS; j++) {
      for (let i = 0; i < PUFF_PIXELS; i++) {
        const at = (j * PUFF_PIXELS + i) * 4;
        const middle = (PUFF_PIXELS - 1) / 2;
        image.data.set([...SMOKE, Math.round(255 * thickness((i - middle) / middle, (j - middle) / middle, seed))], at);
      }
    }
    pen.putImageData(image, 0, 0);
    pictures.push(`url(${canvas.toDataURL()})`);
  }
  return (drawn = pictures);
}
