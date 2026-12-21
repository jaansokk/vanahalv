// What the touch controls hold, written by them (../ui/TouchControls.tsx) and read by the player
// controller each frame, as `playerState` is.

export const touchState: { stick: { x: number; y: number }; jump: boolean } = {
  stick: { x: 0, y: 0 },
  jump: false,
};

/**
 * Presses the controller hasn't seen yet, from the Jump button or Space. A tap that starts and ends
 * between two frames still counts once.
 */
export const presses = { jump: false };

/** Lets go of everything, as when the controls go away. */
export function releaseTouch(): void {
  touchState.stick = { x: 0, y: 0 };
  touchState.jump = false;
}
