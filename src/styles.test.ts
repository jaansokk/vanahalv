// The stylesheets keep to the rules of type and colour (../_specs/game-client.md, Type and colour).
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = (read("./styles.css") + read("./ending.css")).replace(/\/\*[\s\S]*?\*\//g, "");
/** Every declaration of `property`, by its value. */
const declared = (property: string): string[] => [...css.matchAll(new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;]+);`, "g"))].map((m) => m[1]!.replace(/\s+/g, " "));

describe("the typefaces", () => {
  it("are the two that the game is served with", () => {
    expect(new Set(declared("font-family"))).toEqual(new Set(['"Sorts Mill Goudy"', '"Ysabeau Office"', "var(--serif)", "var(--sans)"]));
    const files = [...css.matchAll(/url\("\.\.\/assets\/fonts\/([^"]+)"\)/g)].map((m) => m[1]!).sort();
    expect(files).toEqual(readdirSync(new URL("../assets/fonts", import.meta.url)).filter((f) => f.endsWith(".woff2")).sort());
    const licences = read("../assets/fonts/font-licences.txt");
    for (const owner of ["Barry Schwartz", "The Ysabeau Project Authors"]) expect(licences).toContain(owner);
  });

  it("have three weights of the sans and the serif's one, and nothing turns bolder", () => {
    for (const font of declared("font")) expect(font).toMatch(/^(inherit|(200|300|600) .+ var\(--sans\)|400 .+ var\(--serif\)|400 .+ monospace)$/);
    for (const weight of declared("font-weight")) expect(["200", "300", "400", "600", "200 600"]).toContain(weight);
    for (const [, rule] of css.matchAll(/:(?:hover|focus-visible)[^{}]*\{([^}]*)\}/g)) expect(rule).not.toMatch(/font/);
  });

  it("have no slant, no capitals made of small letters, nothing spaced out, and nothing the browser draws by itself", () => {
    expect(css).not.toMatch(/italic|oblique|uppercase|small-caps|letter-spacing/);
    expect(declared("font-synthesis")).toEqual(["none"]);
  });

  it("leave the marks that the serif draws badly to the sans", () => {
    const serif = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1]!).filter((face) => face.includes("Sorts Mill Goudy"));
    const has = (ranges: string, code: number) => [...ranges.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].some(([, from, to]) => parseInt(from!, 16) <= code && code <= parseInt(to ?? from!, 16));
    for (const face of serif) for (const mark of `´'"`) expect(has(face, mark.codePointAt(0)!), mark).toBe(false);
    expect(serif.some((face) => has(face, "õ".codePointAt(0)!))).toBe(true);
    expect(css).toMatch(/--serif: "Sorts Mill Goudy", "Ysabeau Office",/);
  });
});

describe("the colours", () => {
  /** How far a colour leans from red to blue: over 0 is warm. */
  const warm = (r: number, _g: number, b: number) => r - b;

  it("are neutral or cool, and none is warm", () => {
    const hex = [...css.matchAll(/#([0-9a-f]{3,8})\b/gi)].map(([all, digits]) => {
      const six = digits!.length < 6 ? [...digits!].map((d) => d + d).join("") : digits!;
      return [all, ...[0, 2, 4].map((i) => parseInt(six.slice(i, i + 2), 16))] as [string, number, number, number];
    });
    const rgb = [...css.matchAll(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/g)].map(([all, r, g, b]) => [all, Number(r), Number(g), Number(b)] as [string, number, number, number]);
    expect(hex.length + rgb.length).toBeGreaterThan(30);
    for (const [colour, ...parts] of [...hex, ...rgb]) expect(warm(...parts), colour).toBeLessThanOrEqual(0);
  });

  it("have a dot only before what is chosen", () => {
    const marks = [...css.matchAll(/([^{}]+)::(?:before|after)\s*\{\s*content: "([^"]+)"/g)].map(([, selector, mark]) => [selector!.trim(), mark]);
    expect(marks).toEqual([['.menu button[aria-pressed="true"] > .menu-name', "•"], [".passage-meta dt", ":"]]);
  });
});
