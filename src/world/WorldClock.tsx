import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";

/**
 * The world's time, which stands still while the game is paused and runs on from there. Pausing
 * stops the canvas's frame loop, and R3F's clock starts again from zero when the loop runs on, which
 * would make the fire, the mist, the grass and the dream's drift jump. This keeps the clock's
 * elapsed time going from where it stood instead, before anything else reads it in a frame.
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

  // After the effect composer has taken the new size, being later in the tree.
  useEffect(() => {
    if (!redraw) return;
    const state = get();
    if (state.frameloop !== "never") return;
    // The clock stays stopped, so the frame's delta is the time given less the clock's: none.
    const { clock } = state;
    clock.autoStart = false;
    clock.elapsedTime = time.current;
    state.advance(time.current);
    clock.autoStart = true;
  }, [redraw, size, dpr, get]);

  return null;
}
