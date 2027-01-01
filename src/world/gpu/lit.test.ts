// How light falls on everything the game draws, read from the shader as the browser is handed it.

import { MeshStandardMaterial } from "three";
import { expect, it } from "vitest";
import { HIGHLIGHT, LAMPLIGHT } from "../highlights";
import { PLACES, ROOMS, SOURCES } from "../roomShaders";
import { built, complaints } from "./building";
import { Lit } from "./lit";
import { tsl } from "./tsl";

const shader = (m: MeshStandardMaterial | Lit) => {
  const { fragment } = built(m);
  expect(complaints).toEqual([]);
  return fragment;
};
const main = (m: MeshStandardMaterial | Lit) => {
  const all = shader(m);
  return all.slice(all.indexOf("fn main("));
};
/** That each of these comes in `text`, one after the other. */
function inOrder(text: string, ...parts: string[]) {
  let from = 0;
  for (const part of parts) {
    const at = text.indexOf(part, from);
    expect(at, `"${part}", after what comes before it`).toBeGreaterThanOrEqual(0);
    from = at + part.length;
  }
}

it("lights what a model brings with three's own material as it does the game's", () => {
  expect(main(new MeshStandardMaterial())).toBe(main(new Lit({})));
});

it("keeps highlights to a little over white once every light has fallen, and hands the frame only sound numbers", () => {
  inOrder(main(new Lit({})), "directDiffuse = ( directDiffuse", `directSpecular = softLight( directSpecular, ${HIGHLIGHT.knee}, ${HIGHLIGHT.most} );`, "outgoingLight = ", `vec3<f32>( ${HIGHLIGHT.frame}.0, ${HIGHLIGHT.frame}.0, ${HIGHLIGHT.frame}.0 )`, "exp(");
});

it("keeps sun and sky out of a room before its own light is added, and looks only at the sources of the room it lights", () => {
  const all = shader(new Lit({}));
  expect(all).toContain(`array< vec4<f32>, ${PLACES} >`);
  inOrder(main(new Lit({})), `i < ${ROOMS};`, "irradiance = ( irradiance * ", "irradiance = ( irradiance + nodeUniform", ` = ${ROOMS};`, `* ${SOURCES} );`, `i < ${SOURCES};`, `, ${LAMPLIGHT.knee}, ${LAMPLIGHT.most} )`, "clamp( dot( normalWorld,", "indirectDiffuse = ( indirectDiffuse + ( irradiance");
});

it("hears of the rooms and their lamps with the whole picture, and not with each thing, which three may leave as it was", () => {
  const all = main(new MeshStandardMaterial());
  expect(all).toMatch(/i >= render\.nodeUniform/);
  expect(all).not.toMatch(/i >= object\./);
});

it("lays only as much fog on a thing as it is told to", () => {
  const dark = new Lit({});
  dark.foggedNode = tsl.float(0.25);
  expect(main(dark)).toMatch(/mix\( nodeVar\d+\.xyz, nodeVar\d+\.xyz, 0\.25 \)/);
  expect(main(new Lit({}))).not.toContain("0.25 )");
});
