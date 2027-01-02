// What the weighing takes each thing in the picture for, by its material.

import { Mesh, MeshStandardMaterial, SkinnedMesh, type Material } from "three";
import { expect, it, vi } from "vitest";
import { clothingMaterial } from "../Elli";
import { floorMaterial, grassMaterial } from "../Forest";
import { materialOf } from "../made/materials";
import { mistMaterial } from "../Mist";
import { boxWater, stageWater } from "../water";
import { kindOf } from "./without";

// They read the page's address and its keys, and there is no page here.
vi.mock("./mode", () => ({ BENCH: null }));
vi.mock("../input", () => ({ playerState: {} }));
vi.stubGlobal("document", { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) });

const drawnIn = (m: Material) => kindOf(new Mesh(undefined, m));

it("knows the regular game's ground and water as it does a level's", () => {
  expect(drawnIn(floorMaterial())).toBe("ground");
  expect([stageWater(), boxWater()].map(drawnIn)).toEqual(["air", "air"]);
});

it("knows what light falls on from what it doesn't, whichever lit material it has", () => {
  expect([materialOf("linen"), new MeshStandardMaterial()].map(drawnIn)).toEqual(["things", "things"]);
  expect(kindOf(new SkinnedMesh(undefined, clothingMaterial().material))).toBe("people");
  expect([mistMaterial().m, grassMaterial()].map(drawnIn)).toEqual(["air", "grass"]);
});
