/** Seeded random numbers, so the clearing is the same on every load. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable value in [0, 1) for a point, so duplicated seam vertices move together. */
export function hash3(x: number, y: number, z: number): number {
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  const s = Math.sin(r(x) * 12.9898 + r(y) * 78.233 + r(z) * 37.719) * 43758.5453;
  return s - Math.floor(s);
}
