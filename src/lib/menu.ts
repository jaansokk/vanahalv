// The menu: Esc or P opens it over the game, which pauses meanwhile, and closes it again. It holds
// Resume, the controls, the language, fullscreen and a way back to the dream, and in a level its
// passages so far. Esc works in layers: it closes an
// overlay first, such as the excerpt, then opens the menu, and inside the menu goes back a step.
// Pure, so the rules can be tested.

import type { Mode } from "./controls";

/**
 * What the open menu shows: its list, the card of controls, the question before dreaming again, the
 * choice of language, a level's passages so far, or the form for a note to the game's makers.
 */
export type MenuView = "list" | "controls" | "leave" | "language" | "readings" | "note";

/** Where the game stands when Esc or P is pressed, or something else might open the menu. */
export interface Layers {
  /** Developer mode's asset gallery is open. It closes on Esc itself. */
  gallery: boolean;
  /** A move between scenes is under way, under its veil. */
  moving: boolean;
  /** The menu's view, or null while it is closed. */
  menu: MenuView | null;
  /** An overlay is open over the game, such as the excerpt. */
  overlay: boolean;
}

/** What Esc or P does: nothing, close the newest overlay, open the menu, go back to its list, or resume. */
export type EscapeAction = "none" | "close-overlay" | "open" | "back" | "resume";

/**
 * What Esc or P does, in layers: over the gallery or a move, nothing, since the gallery closes on
 * Esc itself and a move takes no input. In the menu, the controls and the question go back to its
 * list, and the list resumes the game. Outside it, an open overlay closes first, then the menu opens.
 */
export function escapeAction(l: Layers): EscapeAction {
  if (l.gallery || l.moving) return "none";
  if (l.menu === "list") return "resume";
  if (l.menu) return "back";
  if (l.overlay) return "close-overlay";
  return "open";
}

/** The parts of a key press the menu reads. */
export interface KeyPress {
  key: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

/**
 * Whether a key press is Esc or P for the menu. P types a letter in a text field, so it counts only
 * outside one. A key held down counts once. With Ctrl, Cmd or Alt it is another shortcut, such as
 * printing. In fullscreen the browser takes Esc to leave it, and leaving fullscreen opens the menu
 * instead (`opensOn`), so the game ignores an Esc that some browsers pass on too.
 */
export function isMenuKey(e: KeyPress, typing: boolean, fullscreen: boolean): boolean {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.key === "Escape") return !fullscreen;
  if (e.key === "p" || e.key === "P") return !typing;
  return false;
}

/** What opens the menu by itself: leaving fullscreen, or switching to another window or tab. */
export type Away = "fullscreen" | "blur";

/**
 * Whether the menu opens by itself. Leaving fullscreen opens it on any screen, as Esc would, since
 * Esc is what leaves it. Switching to another window or tab opens it in a scene only, to pause the
 * play: the dream and the ending wait for the player anyway. Never over the gallery or a move, and
 * an open menu stays as it is.
 */
export function opensOn(away: Away, l: Layers, mode: Mode): boolean {
  if (l.gallery || l.moving || l.menu) return false;
  return away === "fullscreen" || mode === "scene";
}

/**
 * The menu's way out of what is under way: ending the walk, leaving a clearing with none, or in a
 * level, starting it again as a new playthrough. The walk and the level ask first.
 */
export type Leave = "walk" | "clearing" | "level";

/**
 * The menu's way back to the dream, from a scene. With a walk under way it is "Dream again": the
 * menu asks first, then the walk ends at the service and a new quest starts in the dream. In a
 * clearing with no walk, as `?mode=scene` opens, it goes back to the dream at once. The dream and
 * the ending have their own ways on, so there it has none.
 */
export function leaveFor(mode: Mode, phase: "dream" | "scene" | "over" | null): Leave | null {
  if (mode !== "scene") return null;
  return phase === "scene" ? "walk" : "clearing";
}

/** The items of the menu's list. */
export type MenuItem = "resume" | "readings" | "checkpoint" | "controls" | "language" | "records" | "note" | "app" | "fullscreen" | "leave" | "camp";

/** What else a menu has: the walk's card of controls, a level's passages, a level's way back to its last checkpoint, and from a level played in a dream the way back to the camp. */
export interface MenuParts {
  controls: boolean;
  readings: boolean;
  checkpoint?: boolean;
  camp?: boolean;
  /** Whether what happens in play is recorded for those who agree, so that the answer can be changed. */
  records?: boolean;
  /** Whether the player can leave a note, as while the service takes them. */
  note?: boolean;
  /** Whether it leads to how the game is installed, as at the camp in a phone's browser. */
  app?: boolean;
}

/**
 * The menu's list, in order. A level's passages when it has any, and its way back to the last
 * checkpoint while it is under way, the card of controls in the walk, the language always, what is
 * recorded where anything is, a note to leave, the way to install the game, fullscreen only where the browser offers it, and the way out: back to the dream from a scene, or
 * a level started again, and last the camp for a level played in a dream.
 */
export function menuItems(leave: Leave | null, canFullscreen: boolean, parts: MenuParts = { controls: true, readings: false }): MenuItem[] {
  const items: MenuItem[] = ["resume"];
  if (parts.readings) items.push("readings");
  if (parts.checkpoint) items.push("checkpoint");
  if (parts.controls) items.push("controls");
  items.push("language");
  if (parts.records) items.push("records");
  if (parts.note) items.push("note");
  if (parts.app) items.push("app");
  if (canFullscreen) items.push("fullscreen");
  if (leave) items.push("leave");
  if (parts.camp) items.push("camp");
  return items;
}

/**
 * Which of `count` buttons the arrow keys, Tab, Home and End move the focus to from `current`, or
 * null for any other key. Tab goes round the menu, as in any modal dialog, rather than out to the
 * browser, with Shift backwards.
 */
export function moveFocus(key: string, current: number, count: number, shift = false): number | null {
  if (count === 0) return null;
  const forward = key === "ArrowDown" || (key === "Tab" && !shift);
  const back = key === "ArrowUp" || (key === "Tab" && shift);
  if (forward) return current < 0 ? 0 : (current + 1) % count;
  if (back) return current < 0 ? count - 1 : (current - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** Where a button is drawn. */
export type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/**
 * Which of the buttons drawn at `boxes` the left and right arrows move the focus to from `current`: the
 * one most nearly level with it on that side, as in the other column of a long list on a low screen, or
 * beside it. Null where there is none, and for any other key.
 */
export function focusAcross(key: string, current: number, boxes: readonly Box[]): number | null {
  const from = boxes[current];
  if (!from || (key !== "ArrowLeft" && key !== "ArrowRight")) return null;
  const middle = (b: Box) => (b.top + b.bottom) / 2;
  const gap = (b: Box) => (key === "ArrowRight" ? b.left - from.right : from.left - b.right);
  let best: number | null = null;
  const off = (i: number) => Math.round(Math.abs(middle(boxes[i]!) - middle(from)));
  boxes.forEach((b, i) => {
    if (gap(b) < 0) return;
    if (best === null || off(i) < off(best) || (off(i) === off(best) && gap(b) < gap(boxes[best]!))) best = i;
  });
  return best;
}
