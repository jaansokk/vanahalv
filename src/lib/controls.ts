// Pure input and camera maths, kept apart from React so it can be tested.

import { sized } from "./traversal/body";

export type View = "iso" | "side";
export type Mode = "scene" | "dream";

export interface Input {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Camera offset from the player. Both views use perspective, moderately narrow. */
export const ISO_OFFSET: Vec3 = { x: 9.4, y: 10.6, z: 11.5 };
export const SIDE_OFFSET: Vec3 = { x: 0, y: 2.0, z: 11.5 };
export const FOV: Record<View, number> = { iso: 34, side: 38 };

/** The side view keeps the player on this plane. */
export const SIDE_PLANE_Z = 0;

export function readInput(keys: ReadonlySet<string>): Input {
  const has = (...codes: string[]) => codes.some((code) => keys.has(code));
  return {
    up: has("KeyW", "ArrowUp"),
    down: has("KeyS", "ArrowDown"),
    left: has("KeyA", "ArrowLeft"),
    right: has("KeyD", "ArrowRight"),
    jump: has("Space"),
  };
}

/**
 * Whether a key press is typing into a text field, such as the answer to the arrival question.
 * The game's keys leave those presses alone, so Space types a space and M doesn't change screens.
 */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as { tagName?: unknown; isContentEditable?: unknown } | null;
  if (!el || typeof el.tagName !== "string") return false;
  return el.isContentEditable === true || el.tagName === "TEXTAREA" || el.tagName === "INPUT";
}

/**
 * Whether the browser shows the focus on `target` as the keyboard's, as after Tab, and not after a
 * click. It does so for any focus once a key is pressed, so read it when the focus moves.
 */
export function showsKeyboardFocus(target: EventTarget | null): boolean {
  const el = target as { matches?: unknown } | null;
  if (!el || typeof el.matches !== "function") return false;
  try {
    return (el.matches as (selector: string) => boolean).call(el, ":focus-visible");
  } catch {
    // A browser too old to know :focus-visible.
    return false;
  }
}

/**
 * Whether a key press is Space on a button the keyboard put the focus on, such as the menu button
 * reached with Tab, which Space presses. A button clicked with the mouse keeps the focus too, and
 * Space still jumps then.
 */
export function pressesFocusedButton(target: EventTarget | null, code: string, byKeyboard: boolean): boolean {
  const el = target as { tagName?: unknown } | null;
  return code === "Space" && byKeyboard && el?.tagName === "BUTTON";
}

/** The keys a focused drop-down menu uses: to open it, to move between its options and to pick one. */
const SELECT_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter", "NumpadEnter", "Home", "End", "PageUp", "PageDown"]);

/**
 * Whether a key press is one a focused drop-down menu uses, such as an arrow on developer mode's
 * Light menus. Other keys, such as WASD, still go to Elli, since a menu picked with the mouse keeps
 * the focus.
 */
export function selectTakesKey(target: EventTarget | null, code: string): boolean {
  const el = target as { tagName?: unknown } | null;
  return el?.tagName === "SELECT" && SELECT_KEYS.has(code);
}

/**
 * Whether Elli takes a key press: only while she can move, in a scene, never from a text field, and
 * not Space on a button the keyboard put the focus on (`byKeyboard`), nor a key a focused drop-down
 * menu uses. Elsewhere, such as on the dream or the ending, Space presses a focused button and the
 * arrows scroll, as on any page.
 */
export function elliTakesKey(active: boolean, target: EventTarget | null, code = "", byKeyboard = false): boolean {
  return active && !isTyping(target) && !pressesFocusedButton(target, code, byKeyboard) && !selectTakesKey(target, code);
}

/**
 * Unit direction on the ground plane. In the isometric view, up moves away from
 * the camera on screen. In the side view, only left and right move, along x.
 */
export function moveDirection(input: Input, view: View): { x: number; z: number } {
  const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (view === "side") return { x: h, z: 0 };

  const v = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  if (h === 0 && v === 0) return { x: 0, z: 0 };

  const len = Math.hypot(ISO_OFFSET.x, ISO_OFFSET.z);
  const fx = -ISO_OFFSET.x / len;
  const fz = -ISO_OFFSET.z / len;
  // Screen right is forward × up.
  const rx = -fz;
  const rz = fx;
  const x = fx * v + rx * h;
  const z = fz * v + rz * h;
  const n = Math.hypot(x, z);
  return { x: x / n, z: z / n };
}

/**
 * Where the camera wants to be for a player whose middle is at `p`. The rig eases towards it. It
 * looks `lift` above her middle, which is the grown Elli's and `sized` for the figure in play, so it
 * looks at the same part of a figure of another size. It comes down with its aim by what the lift is
 * shorter, so its angle and its distance, which are the world's, stay.
 */
export function cameraPose(view: View, p: Vec3): { position: Vec3; target: Vec3; fov: number } {
  const o = view === "iso" ? ISO_OFFSET : SIDE_OFFSET;
  const grown = view === "iso" ? 0.6 : 1.2;
  const lift = sized(grown);
  // Follow jumps only partly, so the frame stays calm.
  const y = p.y * 0.4;
  const z = view === "side" ? SIDE_PLANE_Z : p.z;
  return {
    position: { x: p.x + o.x, y: y + o.y - (grown - lift), z: z + o.z },
    target: { x: p.x, y: y + lift, z },
    fov: FOV[view],
  };
}
