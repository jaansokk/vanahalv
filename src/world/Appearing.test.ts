import { MeshBasicMaterial, MeshStandardMaterial } from "three";
import { expect, it, vi } from "vitest";
import { ghostOf, isLit } from "./Appearing";
import { Lit } from "./gpu/lit";

vi.mock("../input", () => ({ playerState: {} }));

it("has whatever light falls on come out of smoke all light, also what the game lights itself", () => {
  expect([new MeshStandardMaterial(), new Lit({}), new MeshBasicMaterial()].map((m) => isLit(ghostOf(m)))).toEqual([true, true, false]);
});
