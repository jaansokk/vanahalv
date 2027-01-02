// The glitter goes on what the lights leave, and keeps what the water's material was already taught.

import { MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { presetFor } from "../lib/atmosphere";
import { built, complaints } from "./gpu/building";
import { Lit } from "./gpu/lit";
import { clearness, glitters } from "./water";

describe("the glitter on open water", () => {
  it("is whole under a low sun and the moon, and hardly there under a grey day", () => {
    const at = (time: "sunrise" | "daytime" | "sunset" | "evening" | "night") => {
      const p = presetFor({ time, weather: "fog" }, null);
      return clearness(p.keyIntensity, p.hemiIntensity);
    };
    for (const time of ["sunrise", "sunset", "evening", "night"] as const) expect(at(time)).toBeGreaterThan(0.95);
    expect(at("daytime")).toBeLessThan(0.2);
  });

  const made = (sky?: number) => {
    const { fragment } = built(glitters(new Lit({ transparent: true }), sky));
    expect(complaints).toEqual([]);
    return fragment.slice(fragment.indexOf("fn main("));
  };

  it("is put in place of the sun's own highlight, after all the lights", () => {
    const water = made();
    const last = water.lastIndexOf("directSpecular = softLight( directSpecular");
    expect(last).toBeGreaterThan(0);
    expect(water.indexOf("directSpecular = vec3<f32>( 0.0, 0.0, 0.0 );", last)).toBeGreaterThan(last);
  });

  it("works its ripples out once, for the path and for the sky it gives back where it is asked to", () => {
    for (const water of [made(), made(1)]) expect(water.split("gRipple(")).toHaveLength(3);
    expect(made(1)).toMatch(/EmissiveColor = .*\+/);
    expect(made()).not.toMatch(/EmissiveColor = .*\+/);
  });

  it("keeps what the material was taught before, and can't be asked of one that would forget it", () => {
    const m = new Lit({});
    const seen: string[] = [];
    m.after.push(() => void seen.push("before"));
    built(glitters(m));
    expect(seen).toEqual(["before"]);
    // @ts-expect-error Three's own lit material is drawn as a new `Lit`, which was taught nothing.
    expect(() => glitters(new MeshStandardMaterial())).toThrow();
  });
});
