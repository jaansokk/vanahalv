// Whether to show the touch controls: on a device whose main pointer is a finger, or with ?touch to
// check them with a mouse. ?touch=0 hides them. And whether a phone is held upright, where a level
// isn't played. Pure, so it can be tested.

export interface Device {
  /** `navigator.maxTouchPoints`. */
  touchPoints: number;
  /** Whether `(pointer: coarse)` matches: the main pointer is a finger. */
  coarse: boolean;
  /** The page's `?touch` option: null when absent. */
  param: string | null;
}

export function wantsTouch(d: Device): boolean {
  if (d.param !== null) return d.param !== "0";
  return d.coarse && d.touchPoints > 0;
}

/** The shortest side a tablet's screen has at least, in CSS pixels. A phone's is shorter. */
export const TABLET_SIDE = 600;

/** Whether the game is played on a phone. `touch` is whether the touch controls show, `screen` the whole screen in CSS pixels, either way round. */
export const isPhone = (touch: boolean, screen: { width: number; height: number }): boolean => touch && Math.min(screen.width, screen.height) < TABLET_SIDE;

/**
 * Whether the player holds a phone upright, where a level isn't played: they are asked to turn it.
 * `portrait` is whether the page is taller than wide. A tablet plays either way, so that one
 * held sideways with the page in a narrow half of its screen isn't asked in vain.
 */
export function phoneUpright(touch: boolean, screen: { width: number; height: number }, portrait: boolean): boolean {
  return portrait && isPhone(touch, screen);
}
