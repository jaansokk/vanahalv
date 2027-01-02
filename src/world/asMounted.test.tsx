// What comes into the world in play is drawn before its first frame (./gpu/pace.ts), so it has to have its
// place and its look from when it is mounted.

import { act, createRoot, extend, type RootState } from "@react-three/fiber";
import { StrictMode, type ReactNode } from "react";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it, vi } from "vitest";

vi.mock("./input", async () => {
  const { Vector3 } = await import("three");
  return { playerState: { position: new Vector3(), yaw: 0, held: null, beside: null, heldTurn: null, heldTilt: 0, heldYaw: 0, restartedAt: 0 } };
});

// Read as the world's files are loaded.
vi.hoisted(() => Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: { location: { search: "" }, navigator: { userAgent: "" } } }));

const { Appearing } = await import("./Appearing");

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
});
