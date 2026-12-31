import { useEffect, useRef } from "react";
import { Vector3, type Quaternion } from "three";
import { elliTakesKey, showsKeyboardFocus } from "../lib/controls";
import type { Tool } from "../lib/level/work";
import { body } from "../lib/traversal/body";
import type { Handing } from "./besideHand";

/**
 * Where the player is, written by the player controller and read by the camera rig each frame:
 * `position` is her middle, `body.center` above her feet.
 */
export const playerState: {
  position: Vector3;
  teleport: { x: number; z: number; y?: number; yaw?: number } | null;
  restartedAt: number;
  yaw: number;
  held: { x: number; y: number; z: number } | null;
  heldYaw: number;
  heldTilt: number;
  heldTurn: Quaternion | null;
  beside: { tool: Tool; handing: Handing | null } | null;
  going: { x: number; z: number };
  bores: { t: number; at: { x: number; y: number; z: number } } | null;
  hoists: { object: string; by: number; at: { x: number; y: number; z: number } } | null;
} = {
  position: new Vector3(0, 0.8, 0),
  /**
   * Set to move Elli to a spot on the ground, such as a new scene's start, `y` being the ground's
   * height there, 0 by default. The controller clears it.
   */
  teleport: null,
  /** When she was last put back to a checkpoint, by `performance.now()`: what stands otherwise there is so at once, and isn't seen to go. */
  restartedAt: -Infinity,
  /** The way she faces in a level, in radians: 0 faces +z and π/2 faces +x. */
  yaw: Math.PI / 2,
  /** In a level, where her hands hold what she carries, or null when they are empty. */
  held: null,
  /** In a level, the turn of what she carries: hers, or on its way from or to the turn it rests at. */
  heldYaw: Math.PI / 2,
  /** In a level, how far the far edge of what she holds is tilted up towards her, in radians, as a book she reads. */
  heldTilt: 0,
  /** In a level, the whole turn of what she strikes with as she swings it, in place of the two above, or null. */
  heldTurn: null,
  /** In a level, the tool in her right hand by her side, and how it is changing hands, in place of the four above for where it is drawn (./besideHand.ts), or null. */
  beside: null,
  /** In a level, the way her movement asks to go and how fast, in metres a second, whether or not something stops her. */
  going: { x: 0, z: 0 },
  /** In a level, how many seconds she has bored at a place (../lib/level/work.ts `boredAt`), or null: what stands there turns with her hands. */
  bores: null,
  /** In a level, what she lifts by its end (../lib/level/hoisting.ts), how far she has hold of it, from 0 to 1, and where between her palms it is, or null. */
  hoists: null,
};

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
