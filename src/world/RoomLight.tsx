import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, type Material, type Mesh, type WebGLProgramParametersWithUniforms } from "three";
import type { LevelModule, LevelState } from "../lib/level/contract";
import { heldAt } from "../lib/level/gesture";
import { ROOM_LIGHT, glowShares, roomsLit, roomsOf, shiningAt, type Feet } from "../lib/level/roomLight";
import type { TimeOfDay } from "../lib/timeOfDay";
import { body } from "../lib/traversal/body";
import { elliNow, playerState } from "./input";
import { ROOMS, roomShaders, shine, uniforms } from "./roomShaders";
import { sourceShares } from "./sourceGlow";

// A room's own light, drawn: every lit material in the level's scene is taught, as it is first
// drawn, to keep sun and sky out of the level's rooms, down to a low floor, and to add the light of
// the sources shining now, each only in its own room. There are no extra three.js lights: their
// number would rebuild every program when it changed, and a point light's shadow costs six more
// passes a frame. A source casts no shadow, and lights its room through any wall inside it. A room
// the player has no way to light gets its existing light, all through it.

/** Teaches a lit material the rooms' light, keeping what it was already taught. */
function teach(m: Material): void {
  const before = m.onBeforeCompile;
  // three keys a program by this, which by default is the text of onBeforeCompile: keep the material's own.
  const key = `${m.customProgramCacheKey()}|rooms`;
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(m, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    Object.assign(shader, roomShaders(shader.vertexShader, shader.fragmentShader));
  };
  m.customProgramCacheKey = () => key;
  m.needsUpdate = true;
}

/** Whether a material is lit by three's lights, and so has the chunks the rooms' light goes in. */
const lit = (m: Material): boolean =>
  "isMeshStandardMaterial" in m || "isMeshLambertMaterial" in m || "isMeshPhongMaterial" in m || "isMeshToonMaterial" in m;

const taught = new WeakSet<Material>();

/** Marks `copy`, which was given `of`'s `onBeforeCompile`, as knowing what `of` does, so that it isn't taught the rooms' light twice. */
export function taughtAs(of: Material, copy: Material): void {
  if (taught.has(of)) taught.add(copy);
}

/**
 * Gives `to`, a clone of `from`, what `from` adds to its shader, which cloning leaves out. If that
 * has the rooms' light already, it isn't taught it again, which wouldn't compile.
 */
export function shaderOf(from: Material, to: Material): void {
  to.onBeforeCompile = from.onBeforeCompile;
  to.customProgramCacheKey = from.customProgramCacheKey;
  taughtAs(from, to);
}

/** A room's existing light, as the sky's light is measured. */
const existing = new Color(ROOM_LIGHT.existing.colour).multiplyScalar(ROOM_LIGHT.existing.level);

/**
 * Elli's feet now, and where her hands hold what she carries, as it is drawn there: a carried
 * lamp's light comes from its pane in her hands.
 */
export function feetNow(): Feet {
  const p = elliNow();
  const feet = { x: p.x, y: p.y - body.center, z: p.z };
  const held = playerState.held;
  return { ...feet, held: held ?? heldAt(feet, playerState.yaw, 0), heldYaw: held ? playerState.heldYaw : playerState.yaw };
}

/**
 * The level's rooms and the sources shining now, for every lit material in the scene. Only mounted
 * for a level with rooms or sources. `state` is the playthrough as shown, and `time` the time of day lit.
 */
export function RoomLight({ module, state, time }: { module: LevelModule; state: () => LevelState; time: TimeOfDay }) {
  const scene = useThree((s) => s.scene);
  const rooms = useMemo(() => roomsOf(module), [module]);

  useEffect(() => {
    rooms.slice(0, ROOMS).forEach((r, i) => {
      uniforms.uRoomMin.value[i]!.set(...r.min);
      uniforms.uRoomMax.value[i]!.set(...r.max);
    });
    uniforms.uRoomCount.value = Math.min(ROOMS, rooms.length);
    return () => {
      // Materials shared with other scenes then draw as if there were no rooms.
      uniforms.uRoomCount.value = 0;
      shine([]);
      for (const c of uniforms.uRoomExisting.value) c.set(0, 0, 0);
      sourceShares.clear();
    };
  }, [rooms]);

  useFrame(() => {
    // A material is taught before it is first drawn: models that load later are found here too.
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const ms = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of ms) {
        if (taught.has(m)) continue;
        taught.add(m);
        if (lit(m)) teach(m);
      }
    });
    const now = state();
    // Worked out again only when the world, what the player knows or the time of day changes.
    roomsLit(module, now, time).forEach((r, i) => {
      const room = uniforms.uRoomExisting.value[i];
      if (room) room.set(r.existing ? existing.r : 0, r.existing ? existing.g : 0, r.existing ? existing.b : 0);
    });
    // What glows with a source, as a lamp's pane, glows as it shines: every source, not only those shining here.
    for (const [id, share] of Object.entries(glowShares(module, now, time))) sourceShares.set(id, share);
    shine(shiningAt(module, now, time, feetNow()));
  });
  return null;
}
