import { Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { canBeCalm, steady } from "./steady";

describe("patterns too fine to see", () => {
  const scene = new Group();
  const [knows, other] = [canBeCalm(new MeshStandardMaterial()), new MeshStandardMaterial()];
  knows.defines = { STANDARD: "", SURF_TEX: "" };
  scene.add(new Mesh(undefined, knows), new Mesh(undefined, [knows, other]));

  it("are calmed only in materials that know how, and drawn as before after", () => {
    const [before, untouched] = [{ ...knows.defines }, other.version];
    steady(scene, true);
    expect(knows.defines).toEqual({ ...before, CALM: "" });
    // Shared by two things, it is made anew once.
    expect(knows.version).toBe(1);
    steady(scene, false);
    expect(knows.defines).toEqual(before);
    expect(knows.version).toBe(2);
    expect(other.version).toBe(untouched);
    expect(other.defines).not.toHaveProperty("CALM");
  });
});
