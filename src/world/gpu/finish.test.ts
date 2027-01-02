import { Texture } from "three";
import { NodeMaterial } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { built, complaints } from "./building";
import { firstHalf } from "./finish";
import { tsl } from "./tsl";

describe("the glow of what is bright", () => {
  it("is picked out of each pixel of the picture by itself, in one read, before any mean is taken", () => {
    const size = tsl.uniform(tsl.vec2(1, 1));
    const material = new NodeMaterial();
    material.fragmentNode = firstHalf(tsl.texture(new Texture()), size, size);
    const { fragment } = built(material);
    expect(complaints).toEqual([]);
    const main = fragment.slice(fragment.indexOf("fn main("));
    expect(main.match(/textureLoad\(/g)).toHaveLength(4);
    expect(main.match(/glowing\(/g)).toHaveLength(4);
    expect(fragment).not.toContain("textureSample");
  });
});
