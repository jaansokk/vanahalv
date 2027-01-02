// What comes into the world in play is drawn before its first frame (./gpu/pace.ts), so it has to have its
// place and its look from when it is mounted.

import { act, createRoot, extend, type RootState } from "@react-three/fiber";
import { StrictMode, type ReactNode } from "react";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from "three";
import { describe, expect, it, vi } from "vitest";
import type { LevelModule, WorldState } from "../lib/level/contract";
import { playerState } from "./input";

vi.mock("./input", async () => {
  const { Vector3 } = await import("three");
  return { playerState: { position: new Vector3(), yaw: 0, held: null, beside: null, heldTurn: null, heldTilt: 0, heldYaw: 0, restartedAt: 0 } };
});

// Read as the world's files are loaded.
vi.hoisted(() => Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: { location: { search: "" }, navigator: { userAgent: "" } } }));

const { Appearing } = await import("./Appearing");
const { glides } = await import("./glides");
const { HandedThings } = await import("./HandedThings");
const { LevelObjects } = await import("./LevelWorld");

extend({ BoxGeometry, Group, Mesh, MeshStandardMaterial });

/** A world with no picture of it: `put` mounts what is given, and no frame goes by unless it is asked for. */
async function world() {
  const canvas = { width: 8, height: 8, style: {}, addEventListener() {}, removeEventListener() {} };
  const gl = { render() {}, setSize() {}, setPixelRatio() {}, shadowMap: {}, xr: { addEventListener() {}, removeEventListener() {} } };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  await root.configure({ gl: () => gl as never, frameloop: "never", size: { width: 8, height: 8, top: 0, left: 0 } });
  let state: RootState | null = null;
  const put = async (what: ReactNode) => void (await act(async () => void (state = root.render(what).getState())));
  return { put, scene: () => state!.scene, frame: (at: number) => act(async () => state!.advance(at)) };
}
const meshes = (o: Object3D) => {
  const all: Mesh[] = [];
  o.traverse((m) => void ((m as Mesh).isMesh && !m.userData.glow && all.push(m as Mesh)));
  return all;
};
const at = (o: Object3D) => o.getWorldPosition(new Vector3()).toArray();
const box = { location: "yard", at: { x: 4, z: 0 }, boxes: [{ at: [0, 0, 0], size: [0.3, 0.2, 0.3] }] };
const level = (more: object) => ({ id: "yard", locations: [{ id: "yard" }], ...more }) as unknown as LevelModule;
const has = (id: string, place: unknown, state = "whole") => ({ objects: { [id]: { place, state, yaw: 0 } } }) as unknown as WorldState;
const yard = (x: number) => ({ location: "yard", x, z: 0 });

describe("what comes into the world in play", () => {
  it("is nothing yet as it appears, before its first frame, and is its own again once it is there", async () => {
    const own = new MeshStandardMaterial();
    const { put, scene, frame } = await world();
    await put(
      <StrictMode>
        <Appearing due={{ current: true }} how={{ seconds: 1 }}>
          <mesh material={own} />
        </Appearing>
      </StrictMode>,
    );
    const thing = meshes(scene())[0]!;
    expect(thing.material).not.toBe(own);
    expect((thing.material as MeshStandardMaterial).opacity).toBe(0);
    for (let i = 1; i <= 30; i++) await frame(i / 20);
    expect(thing.material).toBe(own);
  });

  it("is in Elli's hands as she takes it, before its first frame, and is laid down where it is put", async () => {
    const module = level({ objects: [{ ...box, id: "basket", name: "basket", carry: true }] });
    const { put, scene, frame } = await world();
    const show = (place: unknown) =>
      put(
        <StrictMode>
          <LevelObjects module={module} world={has("basket", place)} />
        </StrictMode>,
      );
    for (const x of [5, 7]) {
      playerState.held = new Vector3(x, 0.8, 1);
      await show("carried");
      expect(meshes(scene()).map(at)).toEqual([[x, 0.8, 1]]);
      playerState.held = new Vector3(x, 0.9, 1);
      await frame(x);
      expect(meshes(scene()).map(at)).toEqual([[x, 0.9, 1]]);
      playerState.held = null;
      await show(yard(4));
      expect(meshes(scene()).map(at)).toEqual([[4, 0, 0]]);
    }
  });

  it("stands where it was left at the end of its way, before the next frame", async () => {
    const module = level({ objects: [{ ...box, id: "stool", name: "stool" }], moments: [{ id: "out", beats: [{ seconds: 1, glides: { stool: { to: yard(6) } } }] }] });
    const { put, scene, frame } = await world();
    await put(<LevelObjects module={module} world={has("stool", yard(4))} />);
    glides.set("stool", { x: 6, y: 0, z: 0 });
    await frame(1);
    expect(meshes(scene()).map(at)).toEqual([[6, 0, 0]]);
    glides.clear();
    await put(<LevelObjects module={module} world={has("stool", yard(6))} />);
    expect(meshes(scene()).map(at)).toEqual([[6, 0, 0]]);
  });

  it("shows what companions also bear as soon as the world has it lie there", async () => {
    const module = level({ objects: [{ ...box, id: "bowl", name: "bowl", hiddenIn: ["none"] }], companions: [{ id: "him", bears: [{ object: "bowl", held: { held: "carry" } }] }] });
    const { put, scene } = await world();
    const seen = () => meshes(scene()).filter((m) => m.parent!.visible && m.parent!.parent!.visible).map(at);
    await put(<HandedThings module={module} world={has("bowl", yard(4), "none")} />);
    expect(seen()).toEqual([]);
    await put(<HandedThings module={module} world={has("bowl", yard(4), "full")} />);
    expect(seen()).toEqual([[4, 0, 0]]);
    playerState.held = new Vector3(5, 0.8, 1);
    await put(<HandedThings module={module} world={has("bowl", "carried", "full")} />);
    expect(seen()).toEqual([[5, 0.8, 1]]);
  });
});
