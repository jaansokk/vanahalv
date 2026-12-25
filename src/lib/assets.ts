// URLs of the image files the app loads from assets/. Vite bundles only the files that match
// these patterns, so the generation scripts, prompts and credits beside them stay out of a build.

const BACKDROPS = import.meta.glob<string>("../../assets/backdrops/*.jpg", { eager: true, query: "?url", import: "default" });
const TEXTURES = import.meta.glob<string>("../../assets/textures/polyhaven/*/*_1k.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});

function lookup(table: Record<string, string>, key: string): string {
  const url = table[key];
  if (!url) throw new Error(`Missing asset: ${key}`);
  return url;
}

// Each scene plate repainted for a time of day, in assets/backdrops/TIME/PLATE.jpg.
const BACKDROP_TIMES = import.meta.glob<string>("../../assets/backdrops/{early-morning,sunrise,daytime,sunset,evening,night}/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});

/** A painted backdrop in assets/backdrops/, by its path without the extension: `lake`, or `night/lake` for a variant. */
export function backdropUrl(plate: string): string {
  return lookup({ ...BACKDROPS, ...BACKDROP_TIMES }, `../../assets/backdrops/${plate}.jpg`);
}

/** A plate's variant for a time of day, or null where none was painted. */
export function backdropTimeUrl(plate: string, time: string): string | null {
  return BACKDROP_TIMES[`../../assets/backdrops/${time}/${plate}.jpg`] ?? null;
}

export type PhotoMap = "diff" | "nor_gl" | "rough";

/** One map of a Poly Haven texture set in assets/textures/polyhaven/, at 1K. */
export function textureUrl(id: string, map: PhotoMap): string {
  return lookup(TEXTURES, `../../assets/textures/polyhaven/${id}/${id}_${map}_1k.jpg`);
}

const STRAW = import.meta.glob<string>("../../assets/textures/thatch/*.webp", { eager: true, query: "?url", import: "default" });

/** The straw of thatched roofs, a seamless picture with its stalks upright (assets/textures/CREDITS.md). */
export function strawUrl(): string {
  return lookup(STRAW, "../../assets/textures/thatch/thatch_weathered_1k.webp");
}

// The textile patterns cropped from photographs of Seto dress (assets/heritage/CREDITS.md).
const PATTERNS = import.meta.glob<string>("../../assets/heritage/patterns/*.jpg", { eager: true, query: "?url", import: "default" });

/** A textile pattern in assets/heritage/patterns/, by its file name. */
export function patternUrl(file: string): string {
  return lookup(PATTERNS, `../../assets/heritage/patterns/${file}`);
}

// Every model of the asset library: the scenes cast the figures, and developer mode's gallery
// shows them all. A build carries each file, and a page fetches one only when it is shown.
const LIBRARY = import.meta.glob<string>("../../assets/library/models/**/*.glb", {
  eager: true,
  query: "?url",
  import: "default",
});

/** A model of the asset library, by its manifest path under assets/library/. */
export function libraryUrl(path: string): string {
  return lookup(LIBRARY, `../../assets/library/${path}`);
}
