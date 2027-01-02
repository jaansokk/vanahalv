import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Clock } from "three";

/**
 * Draws one picture in which no time passes, the world's time being `time`. The clock stands all the while and is
 * moved on by hand (./gpu/pace.ts): were it let run again, it would add the computer's time to the world's, and the
 * world would run backwards once the game goes on.
 */
export function drawStill(state: { clock: Clock; advance: (timestamp: number) => void }, time: number): void {
  // The frame's delta is the time given less the clock's: none.
  state.clock.elapsedTime = time;
  state.advance(time);
}

/**
 * The world's time, which stands still while the game is paused and runs on from there, so that the
 * fire, the mist, the grass and the dream's drift don't jump. This keeps the clock's elapsed time
 * going from where it stood, before anything else reads it in a frame.
 *
 * While paused, the canvas keeps its last frame, but a change of size clears it, as when the window
 * leaves fullscreen. With `redraw`, a change of size then draws one frame in which no time passes,
 * so nothing moves and the frozen scene stays in view.
 */
export function WorldClock({ redraw }: { redraw: boolean }) {
  const time = useRef(0);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const get = useThree((s) => s.get);

  useFrame((state, delta) => {
    time.current += delta;
    state.clock.elapsedTime = time.current;
  }, -1000);

  // After the picture's finish has taken the new size, being later in the tree.
  useEffect(() => {
    if (redraw && get().frameloop === "never") drawStill(get(), time.current);
  }, [redraw, size, dpr, get]);

  return null;
}
