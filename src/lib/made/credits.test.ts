import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withCredits, BEGIN, END } from "./credits";

const file = new URL("../../../assets/heritage/CREDITS.md", import.meta.url);

describe("the made assets' credits", () => {
  it("are in assets/heritage/CREDITS.md as the assets give them", () => {
    if (process.env.CREDITS === "write") writeFileSync(file, withCredits(readFileSync(file, "utf8")));
    const now = readFileSync(file, "utf8");
    expect(now, "run CREDITS=write npx vitest run src/lib/made/credits.test.ts").toBe(withCredits(now));
  });

  it("go in once, and leave the rest of the file as it is", () => {
    const part = `${BEGIN}\nnew\n${END}`;
    const first = withCredits("# Credits\n\nOthers.\n", part);
    expect(first).toBe(`# Credits\n\nOthers.\n\n${part}\n`);
    expect(withCredits(`${first}\nMore.\n`, `${BEGIN}\nnewer\n${END}`)).toBe(`# Credits\n\nOthers.\n\n${BEGIN}\nnewer\n${END}\n\nMore.\n`);
  });
});
