import { BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, SphereGeometry, type Camera, type Scene, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { castTogether, type Casting } from "./castTogether";
import { glowWith } from "./glow";

const plain = new MeshStandardMaterial();
const [box, ball] = [new BoxGeometry(1, 1, 1), new SphereGeometry(0.5, 8, 6).translate(3, 0, 0)];
/** The eye, which has perspective, and the sun's or the moon's, which has none. */
const [eye, sun] = [new PerspectiveCamera(), new OrthographicCamera()];
/** How much of a piece's geometry the picture draws, or the shadows. The renderer asks for the shadows as it does for the picture, by the light's camera. */
const drawn = (c: Casting, where: "picture" | "shadow") => {
  c.onBeforeRender?.(null as unknown as WebGLRenderer, null as unknown as Scene, where === "picture" ? eye : sun, c.geometry, plain, null as never);
  if (where === "shadow") c.onBeforeShadow?.(null as unknown as WebGLRenderer, null as unknown as Scene, null as unknown as Camera, null as unknown as Camera, c.geometry, plain, null as never);
  return Math.min(c.geometry.drawRange.count, c.geometry.index!.count);
};

describe("casting together", () => {
  it("lets the first piece cast for all, and shows each piece only as itself", () => {
    const [first, second] = castTogether([{ geometry: box, material: plain, casts: true }, { geometry: ball, material: plain, casts: true }]);
    expect([first!.castShadow, second!.castShadow]).toEqual([true, false]);
    expect(second!.geometry).toBe(ball);
    expect(drawn(first!, "picture")).toBe(box.index!.count);
    expect(drawn(first!, "shadow")).toBe(box.index!.count + ball.index!.count);
    expect(drawn(first!, "picture")).toBe(box.index!.count);
    // Its extent is everyone's, so that its shadow isn't left out while the rest of them is in view.
    expect(first!.geometry.boundingSphere!.radius).toBeGreaterThan(1.5);
  });

  it("glows each piece only as itself too, as she carries it out of sight", () => {
    const [first] = castTogether([{ geometry: box, material: plain, casts: true }, { geometry: ball, material: plain, casts: true }]);
    const mesh = Object.assign(new Mesh(first!.geometry, plain), { onBeforeRender: first!.onBeforeRender });
    glowWith(new Group().add(mesh));
    const glow = mesh.children[0] as Mesh;
    expect(drawn(first!, "shadow")).toBeGreaterThan(box.index!.count);
    expect(drawn({ geometry: glow.geometry, castShadow: false, onBeforeRender: glow.onBeforeRender }, "picture")).toBe(box.index!.count);
  });

  it("leaves alone what casts nothing, what stands alone, and what is seen from other sides or holds other data", () => {
    const seenFromBoth = new MeshStandardMaterial({ side: DoubleSide });
    const bare = box.clone();
    bare.deleteAttribute("uv");
    const pieces = [{ geometry: box, material: plain, casts: true }, { geometry: ball, material: plain, casts: false }, { geometry: ball, material: seenFromBoth, casts: true }, { geometry: bare, material: plain, casts: true }];
    const out = castTogether(pieces);
    expect(out.map((c) => c.castShadow)).toEqual([true, false, true, true]);
    out.forEach((c, i) => expect(c.geometry).toBe(pieces[i]!.geometry));
  });
});
