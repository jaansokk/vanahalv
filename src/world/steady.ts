// What keeps the ground and the surfaces from flickering in a picture of few pixels. A pattern finer than
// the pixels gives each of them a colour by chance, and another one as soon as the camera moves. So a
// pattern stops where it is too fine to see. A trial of the measuring mode (./bench/README.md): in the
// game itself every pattern is drawn to its end.

import { Vector2 } from "three";

/** How many of a pattern's cells a pixel may cover before it starts to go, and when it is gone. */
const ALWAYS = [1e6, 2e6] as const;
const WHERE_SEEN = [0.4, 1.2] as const;

/** For the shaders (`uSeen`). */
export const seen = { value: new Vector2(...ALWAYS) };

export function steady(on: boolean): void {
  const [going, gone] = on ? WHERE_SEEN : ALWAYS;
  seen.value.set(going, gone);
}
