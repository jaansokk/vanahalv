// Whether to show the touch controls: on a device whose main pointer is a finger, or with ?touch to
// check them with a mouse. ?touch=0 hides them. Pure, so it can be tested.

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
