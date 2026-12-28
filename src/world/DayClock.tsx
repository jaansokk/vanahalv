import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { daylightOf, stepDaylight, turning, type Daylight } from "../lib/level/daylight";

/**
 * Turns the level's light from one time of day into another, each frame (../lib/level/daylight.ts).
 * Placed before everything that reads it. While the screen is dark, as under a failure's veil, the
 * time of day is there at once. `onTurned` hears that it has come.
 */
export function DayClock({ daylight, settling, onTurned }: { daylight: MutableRefObject<Daylight>; settling: boolean; onTurned: () => void }) {
  useFrame((_, rawDt) => {
    const was = daylight.current;
    if (!turning(was)) return;
    // A page that was hidden comes back to the light it left, not to a jump in it.
    daylight.current = settling ? daylightOf(was.to) : stepDaylight(was, Math.min(rawDt, 0.25));
    if (!turning(daylight.current)) onTurned();
  });
  return null;
}
