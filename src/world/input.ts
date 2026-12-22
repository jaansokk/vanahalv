import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import { elliTakesKey, showsKeyboardFocus } from "../lib/controls";
import { figureStore } from "../lib/figure";
import { body } from "../lib/traversal/body";

/**
 * Where the player is, written by the player controller and read by the camera rig each frame:
 * `position` is her middle, `body.center` above her feet for the figure in play.
 */
export const playerState: {
  position: Vector3;
  teleport: { x: number; z: number; y?: number } | null;
  yaw: number;
  held: { x: number; y: number; z: number } | null;
  heldYaw: number;
} = {
  position: new Vector3(0, 0.8, 0),
  /**
   * Set to move Elli to a spot on the ground, such as a new scene's start, `y` being the ground's
   * height there, 0 by default. The controller clears it.
   */
  teleport: null,
  /** The way she faces in a level, in radians: 0 faces +z and π/2 faces +x. */
  yaw: Math.PI / 2,
  /** In a level, where her hands hold what she carries, or null when they are empty. */
  held: null,
  /** In a level, the turn of what she carries: hers, or on its way from or to the turn it rests at. */
  heldYaw: Math.PI / 2,
};

// A figure of another size stands on the same feet. Her middle moves with her size at once, as the
// figure changes and before her body is built anew (./ElliPlayer.tsx), so nothing ever reads where
// her middle was against a body she no longer has.
let center = body.center;
figureStore.subscribe(() => {
  playerState.position.y += body.center - center;
  center = body.center;
});

const putTo = new Vector3();

/**
 * Where Elli's middle is, or where she is being put: a restore or a closed room puts her somewhere
 * for her next frame, and until it does, where she stood is no longer where she is.
 */
export function elliNow(): Vector3 {
  const t = playerState.teleport;
  return t ? putTo.set(t.x, (t.y ?? 0) + body.center, t.z) : playerState.position;
}

// The element the keyboard put the focus on, as Tab does, or null when the focus came otherwise, as
// with a click. The browser shows any focus as the keyboard's once a key is pressed, so it is read
// when the focus moves.
let keyboardFocus: EventTarget | null = null;
window.addEventListener(
  "focusin",
  (e) => {
    keyboardFocus = showsKeyboardFocus(e.target) ? e.target : null;
  },
  true,
);

/** Whether a key pressed on `target` is Elli's: see `elliTakesKey`. */
export function elliTakes(active: boolean, e: KeyboardEvent): boolean {
  return elliTakesKey(active, e.target, e.code, e.target !== null && e.target === keyboardFocus);
}

/** The keys held down, by `KeyboardEvent.code`, taken only while `active`, when Elli can move. */
export function useKeys(active: boolean) {
  const keys = useRef(new Set<string>());
  const taking = useRef(active);
  useEffect(() => {
    taking.current = active;
  }, [active]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!elliTakes(taking.current, e)) return;
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);
  return keys;
}

// With ?debug, checks in the browser can read where Elli stands.
if (new URLSearchParams(window.location.search).has("debug")) {
  (window as unknown as { vanahalvPlayer: typeof playerState }).vanahalvPlayer = playerState;
}
