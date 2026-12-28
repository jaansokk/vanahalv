import { useMemo } from "react";
import { dustFall } from "../lib/level/bursts";
import type { LevelModule } from "../lib/level/contract";
import { roomAt, roomsOf } from "../lib/level/roomLight";
import { Burst } from "./Burst";

/** One blow that shakes the place in a staged moment: which it is, how hard it is, and where Elli stood. */
export interface Blow {
  n: number;
  hard: number;
  at: { x: number; y: number; z: number };
}

/** The dust that falls from the ceiling as a blow shakes the room Elli is in. Nothing under the sky. */
export function Shaking({ module, blow }: { module: LevelModule; blow: Blow }) {
  const grains = useMemo(() => {
    const { x, y, z } = blow.at;
    const room = roomsOf(module)[roomAt(roomsOf(module), x, y + 0.5, z)];
    return room ? dustFall(room, blow.at, blow.hard, blow.n) : null;
  }, [module, blow]);
  return grains && <Burst grains={grains} lit={0.5} />;
}
