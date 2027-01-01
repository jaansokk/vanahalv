import { Vector3, type Matrix4, type Object3D } from "three";
import type { Id } from "../lib/level/contract";
import type { Foot, Treading } from "../lib/level/tracks";

// Who walks in the level and how their feet are drawn this frame, for the prints they leave in snow
// (./LevelTracks.tsx). Elli and the companions write themselves here as they are drawn, while anybody
// asks.

export const walks = {
  /** Whether prints are kept now. */
  asked: false,
  of: new Map<Id, Treading>(),
};

/** Elli's own place among them, which is no id a level can have. */
export const ELLI_WALKS = "@elli";

const ankle = new Vector3();
const ball = new Vector3();

/** The feet on `bones`, whose places `to` takes into the world where they aren't in it, of one who stands at height `y`. Null for a body without them. */
export function feetOf(bones: ReadonlyMap<string, Object3D>, y: number, to?: Matrix4): readonly [Foot, Foot] | null {
  const foot = (side: "l" | "r"): Foot | null => {
    const [a, b] = [bones.get(`foot_${side}`), bones.get(`ball_${side}`)];
    if (!a || !b) return null;
    ankle.setFromMatrixPosition(a.matrixWorld);
    ball.setFromMatrixPosition(b.matrixWorld);
    if (to) {
      ankle.applyMatrix4(to);
      ball.applyMatrix4(to);
    }
    return { x: ankle.x + (ball.x - ankle.x) * 0.6, z: ankle.z + (ball.z - ankle.z) * 0.6, up: ball.y - y, yaw: Math.atan2(ball.x - ankle.x, ball.z - ankle.z) };
  };
  const [l, r] = [foot("l"), foot("r")];
  return l && r ? [l, r] : null;
}
