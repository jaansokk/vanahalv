// Developer mode: the controls a player never sees. `?dev` in the address turns them on: the
// backdrop menu, the view and screen switches, their keys, and the asset gallery. Without it, none
// of them shows and their keys do nothing. Pure, so it can be tested.

import type { Mode } from "./controls";

/** What the page's address turns on for developers. */
export interface DevOptions {
  dev: boolean;
  /** Whether the asset gallery opens with the page: `?dev&gallery`. */
  gallery: boolean;
  /** The asset the gallery opens on, from `?dev&gallery=ID`, or null for the first. */
  asset: string | null;
}

/** Reads the developer options from the page's query string. `?gallery` alone opens nothing. */
export function readDevOptions(search: string): DevOptions {
  const params = new URLSearchParams(search);
  const dev = params.has("dev");
  const gallery = dev && params.has("gallery");
  return { dev, gallery, asset: (gallery && params.get("gallery")) || null };
}

/** The developer controls in the HUD's top bar, and which of them shows on this screen. */
export interface DevControls {
  /** The backdrop menu, in a scene. */
  backdrop: boolean;
  /** The switch between the isometric and side views, in a scene. */
  view: boolean;
  /** The switch between the dream and the scene. */
  screen: boolean;
  /** The button that opens the asset gallery. */
  gallery: boolean;
}

export function devControls(dev: boolean, mode: Mode): DevControls {
  return { backdrop: dev && mode === "scene", view: dev && mode === "scene", screen: dev, gallery: dev };
}

/** What a developer key does: V switches the view, B changes the backdrop and M the screen. */
export type DevKey = "view" | "backdrop" | "screen";

/** The developer key a press is, or null when it is none, or developer mode is off. */
export function devKey(dev: boolean, code: string, mode: Mode): DevKey | null {
  if (!dev) return null;
  if (code === "KeyV" && mode === "scene") return "view";
  if (code === "KeyB" && mode === "scene") return "backdrop";
  if (code === "KeyM") return "screen";
  return null;
}

/** One line of the controls guide: the keys, either of which works, and what they do. */
export interface GuideLine {
  /** Whether the key is held down, as Shift is to run. */
  hold?: boolean;
  keys: string[];
  /** Follows the keys, such as "to walk". */
  action: string;
}

/** The keys a scene answers to, as the guide lists them. The developer keys only show with `?dev`. */
export function controlsGuide(dev: boolean): GuideLine[] {
  const play: GuideLine[] = [
    { keys: ["WASD", "arrows"], action: "to walk" },
    { hold: true, keys: ["Shift"], action: "to run" },
    { keys: ["Space"], action: "to jump" },
  ];
  if (!dev) return play;
  return [
    ...play,
    { keys: ["V"], action: "switches the view" },
    { keys: ["B"], action: "changes the backdrop" },
    { keys: ["M"], action: "returns to the dream" },
  ];
}
