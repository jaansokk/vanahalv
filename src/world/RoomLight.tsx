import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color } from "three";
import type { LevelModule, LevelState } from "../lib/level/contract";
import type { Shares } from "../lib/level/daylight";
import { heldAt } from "../lib/level/gesture";
import { ROOM_LIGHT, allShining, eased, glowShares, roomsLit, roomsOf, shinesFrom, shiningAt, strengthAfter, type Easing, type Feet } from "../lib/level/roomLight";
import type { TimeOfDay } from "../lib/timeOfDay";
import { body } from "../lib/traversal/body";
import { handsNow, LIGHTS_LATE } from "./inHands";
import { elliNow, playerState } from "./input";
import { ROOMS, shine, uniforms } from "./roomShaders";
import { sourceShares, sourceSpots } from "./sourceGlow";

// A room's own light, drawn: every lit material (./gpu/lit.ts) keeps sun and sky out of the level's rooms, down to a low floor, and to add the light of
// the sources shining now, each only in its own room. There are no extra three.js lights: their
// number would rebuild every program when it changed, and a point light's shadow costs six more
// passes a frame. A source casts no shadow, and lights its room through any wall inside it. A room
// the player has no way to light gets its existing light, all through it.

/** A room's existing light, as the sky's light is measured. */
const existing = new Color(ROOM_LIGHT.existing.colour).multiplyScalar(ROOM_LIGHT.existing.level);

/**
 * Elli's feet now, and where her hands hold what she carries, as it is drawn there: a carried
 * lamp's light comes from its pane in her hands. And where what her companions bear is.
 */
export function feetNow(): Feet {
  const p = elliNow();
  const feet = { x: p.x, y: p.y - body.center, z: p.z };
  const held = playerState.held;
  return { ...feet, held: held ?? heldAt(feet, playerState.yaw, 0), heldYaw: held ? playerState.heldYaw : playerState.yaw, borne: handsNow };
}

/**
 * The level's rooms and the sources shining now, for every lit material in the scene. Only mounted
 * for a level with rooms or sources. `state` is the playthrough as shown, and `day` the times of day lit, by their shares.
 * A source that starts or stops shining comes up or goes down in about a second, or in its own time (`LightSourceDef.rises`, `falls`), unless the screen is dark, `settling`.
 */
export function RoomLight({ module, state, day, settling }: { module: LevelModule; state: () => LevelState; day: () => Shares; settling: boolean }) {
  const rooms = useMemo(() => roomsOf(module), [module]);
  const mirrored = useMemo(() => module.shapes?.some((s) => typeof s.ice === "object" && s.ice.mirrors) === true, [module]);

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
      sourceSpots.clear();
    };
  }, [rooms]);

  // Each source as it shines now, on its way to as it should. As the level opens they are there at once.
  const shines = useRef<Map<string, Easing> | null>(null);
  useFrame((_, dt) => {
    const now = state();
    const light = day();
    // Worked out again only when the world, what the player knows or the time of day changes.
    const found = (Object.entries(light) as [TimeOfDay, number][]).map(([time, share]) => [roomsLit(module, now, time), share] as const);
    rooms.slice(0, ROOMS).forEach((_, i) => {
      const own = found.reduce((sum, [lit, share]) => sum + (lit[i]?.existing ? share : 0), 0);
      uniforms.uRoomExisting.value[i]!.set(existing.r, existing.g, existing.b).multiplyScalar(own);
    });
    // What glows with a source, as a lamp's pane, glows as it shines: every source, not only those shining here.
    const passed = settling || shines.current === null ? Infinity : dt;
    for (const [id, share] of Object.entries(glowShares(module, now, light))) {
      const { rises, falls } = module.sources?.find((s) => s.id === id) ?? {};
      sourceShares.set(id, strengthAfter(sourceShares.get(id) ?? 0, share, passed, rises, falls, 1));
    }
    const feet = feetNow();
    if (mirrored) for (const s of allShining(module, now, light, feet)) sourceSpots.set(s.id, s.at);
    shines.current = eased(shines.current ?? new Map(), shiningAt(module, now, light, feet), passed, (id) => shinesFrom(module, now.world, feet, id));
    shine([...shines.current.values()]);
  }, LIGHTS_LATE);
  return null;
}
