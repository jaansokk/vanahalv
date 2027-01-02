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

it("takes no number at all for no light, by the order that was tried, and not for the most there may be", () => {
  // What falls under none goes first: the other way round, both browsers' engines gave the most.
  expect(main(new Lit({}))).toMatch(new RegExp(`min\\( max\\( .{1,200}, vec3<f32>\\( 0\\.0, 0\\.0, 0\\.0 \\) \\), vec3<f32>\\( ${HIGHLIGHT.frame}\\.0`));
  expect(shader(new Lit({}))).not.toMatch(/max\( min\( .{1,200}, vec3<f32>\( 0\.0, 0\.0, 0\.0 \) \)/);
});

it("keeps sun and sky out of a room before its own light is added, and looks only at the sources of the room it lights", () => {
  const all = shader(new Lit({}));
  expect(all).toContain(`array< vec4<f32>, ${PLACES} >`);
  inOrder(main(new Lit({})), "irradiance = ( irradiance * ", "irradiance = ( irradiance + nodeUniform", ` = ${ROOMS};`, `* ${SOURCES} );`, `, ${LAMPLIGHT.knee}, ${LAMPLIGHT.most} )`, "clamp( dot( normalWorld,", "indirectDiffuse = ( indirectDiffuse + ( irradiance");
});

it("looks at every room and every source of one without a loop, which costs a browser's picture many times what is in it", () => {
  const all = main(new Lit({}));
  expect(all).not.toMatch(/\b(for|while|loop)\b/);
  expect(all.split("softLight( ( (").length - 1).toBe(SOURCES);
});

it("looks at the rooms only within the box round them all, and at a lamp only within its reach", () => {
  const all = main(new Lit({}));
  const [round, firstRoom] = [all.search(/if \( \( all\( \( v_positionWorld >= render\.nodeUniform\d+ \) \) && all\( \( v_positionWorld < render\.nodeUniform\d+ \) \) \) \)/), all.indexOf("value[ 7u ]")];
  expect(round).toBeGreaterThan(0);
  expect(firstRoom).toBeGreaterThan(round);
  expect(all.match(/if \( \( nodeVar\d+ < nodeVar\d+\.w \) \)/g)).toHaveLength(SOURCES);
});

it("works out no shine for what is matt", () => {
  const matt = new Lit({});
  matt.matt = true;
  expect(main(new Lit({}))).toContain("exp2(");
  expect(main(matt)).not.toContain("exp2(");
  expect(main(matt)).not.toContain(`, ${HIGHLIGHT.knee}, ${HIGHLIGHT.most} )`);
});

it("hears of the rooms and their lamps with the whole picture, and not with each thing, which three may leave as it was", () => {
  const all = main(new MeshStandardMaterial());
  expect(all).toMatch(/render\.nodeUniform\d+ > 0 \)/);
  expect(all).not.toMatch(/object\.nodeUniform\d+ > 0 \)/);
});

it("lays only as much fog on a thing as it is told to", () => {
  const dark = new Lit({});
  dark.foggedNode = tsl.float(0.25);
  expect(main(dark)).toMatch(/mix\( nodeVar\d+\.xyz, nodeVar\d+\.xyz, 0\.25 \)/);
  expect(main(new Lit({}))).not.toContain("0.25 )");
});

it("lays a clear coat over all that the surface gives back, its highlights kept as others are, and a glint on top", () => {
  const wet = new Lit({});
  wet.coat = { much: tsl.float(0.55), rough: tsl.float(0.38), glint: () => tsl.vec3(0.123) };
  inOrder(main(wet), "outgoingLight = ( totalDiffuse + totalSpecular );", "outgoingLight = ", "outgoingLight * ", `, ${HIGHLIGHT.knee}, ${HIGHLIGHT.most} )`, "0.123", `vec3<f32>( ${HIGHLIGHT.frame}.0`);
  expect(main(new Lit({})).split("outgoingLight = ").length).toBe(main(wet).split("outgoingLight = ").length - 2);
});
