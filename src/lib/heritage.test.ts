import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILDINGS } from "./buildings";
import { GALLERY, filterGallery, findEntry, mutes } from "./gallery";
import { HERITAGE, PATTERNS } from "./heritage";

const credits = readFileSync(new URL("../../assets/heritage/CREDITS.md", import.meta.url), "utf8");

/** A JPEG's width and height, from its frame header. */
function jpegSize(file: URL): { width: number; height: number } {
  const b = readFileSync(file);
  expect(b[0] === 0xff && b[1] === 0xd8, "a JPEG").toBe(true);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1]!;
    const length = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + length;
  }
  throw new Error("No frame header");
}

describe("the heritage assets", () => {
  it("have unique ids, and the buildings are the ones laid out in src/lib/buildings.ts", () => {
    expect(new Set(HERITAGE.map((h) => h.id)).size).toBe(HERITAGE.length);
    expect(HERITAGE.filter((h) => h.category === "building").map((h) => h.id)).toEqual(Object.keys(BUILDINGS));
  });

  it("name a linked source and its licence for every building and pattern", () => {
    for (const h of HERITAGE.filter((h) => h.category !== "prop")) {
      expect(h.references.length, h.id).toBeGreaterThan(0);
      for (const r of h.references) {
        expect(r.url).toMatch(/^https:\/\//);
        expect(r.licence).toBeTruthy();
        expect(r.creator).toBeTruthy();
      }
    }
  });

  it("are recorded in assets/heritage/CREDITS.md, with every source", () => {
    for (const h of HERITAGE) {
      // A prop by the thing it is, as its heading groups them; a building or pattern by its name.
      const name = h.category === "prop" ? h.name.split(" ").at(-1)! : h.name;
      expect(credits.toLowerCase(), h.id).toContain(name.toLowerCase());
      for (const r of h.references) if (r.url) expect(credits, `${h.id}: ${r.url}`).toContain(r.url);
    }
    for (const p of PATTERNS) expect(credits).toContain(`patterns/${p.file}`);
  });

  it("put what is built in code under the code's licence, with each drawing credited as its source", () => {
    for (const h of HERITAGE.filter((h) => h.category !== "pattern")) expect(h.licence.name, h.id).toMatch(/^Apache-2\.0/);
    for (const h of HERITAGE.filter((h) => h.category === "building")) {
      expect(h.references.map((r) => r.creator), h.id).toContain("Richard Indreko");
      expect(h.references.some((r) => r.title.endsWith("for the thatch")), `${h.id}'s thatch`).toBe(true);
    }
    for (const e of filterGallery(GALLERY, { category: "building", setting: "all" }).filter((e) => e.collection === "heritage")) {
      expect(e.licence?.name, e.id).toMatch(/^Apache-2\.0/);
      expect(e.sources.length, `${e.id} names what it follows`).toBeGreaterThan(0);
      for (const s of e.sources) expect(s.creator, `${e.id}: ${s.title}`).toBeTruthy();
    }
  });
});

describe("the textile patterns", () => {
  it("are cropped from a photograph, and keep its licence rather than the code's", () => {
    expect(PATTERNS.map((p) => p.id)).toEqual(["heritage_belt_pattern", "heritage_shirt_pattern"]);
    for (const p of PATTERNS) {
      expect(p.made).toBe("crop");
      expect(p.references).toHaveLength(1);
      expect(p.licence.name).not.toMatch(/Apache/);
      expect(p.settings).toEqual([]);
      expect(p.changes).toMatch(/not redrawn/);
    }
  });

  it("have their image in assets/heritage/patterns/, in the shape of the textile it covers", () => {
    for (const p of PATTERNS) {
      const { width, height } = jpegSize(new URL(`../../assets/heritage/patterns/${p.file}`, import.meta.url));
      expect(width / height).toBeCloseTo(p.tile.along / p.tile.across, 1);
      expect(Math.max(width, height)).toBeLessThanOrEqual(1024);
    }
  });

  it("give the belt its measured width, a little over 3 cm with its edges", () => {
    const belt = PATTERNS.find((p) => p.id === "heritage_belt_pattern")!;
    expect(belt.measured).toBe(true);
    expect(belt.tile.across).toBeGreaterThan(0.03);
    expect(belt.tile.across).toBeLessThan(0.035);
    expect(PATTERNS.find((p) => p.id === "heritage_shirt_pattern")!.measured).toBe(false);
  });

  it("show in the gallery in their own colours, cropped from their source", () => {
    const patterns = filterGallery(GALLERY, { category: "pattern", setting: "all" });
    expect(patterns.map((e) => e.id)).toEqual(PATTERNS.map((p) => p.id));
    for (const e of patterns) {
      expect(mutes(e)).toBe(false);
      expect(e.sources[0]?.title).toMatch(/^Cropped from: /);
    }
    expect(mutes(findEntry("heritage_farmhouse")!)).toBe(true);
    expect(findEntry("heritage_farmhouse")!.sources[0]?.title).toMatch(/^Shape reference: /);
  });
});
