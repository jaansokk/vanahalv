import { useSyncExternalStore } from "react";

// Whether a level's characters are drawn in their own colours and faces instead of the one dark tone
// they have in the game (./libraryModel.ts, MUTED). A switch for whoever compares the two, offered with
// `?detail` (../lib/level/options.ts), and never kept: a player always sees the game's tone.

let detailed = false;
const listeners = new Set<() => void>();

export const detailNow = (): boolean => detailed;

export function setDetail(on: boolean): void {
  if (on === detailed) return;
  detailed = on;
  for (const heard of listeners) heard();
}

const subscribe = (heard: () => void) => {
  listeners.add(heard);
  return () => void listeners.delete(heard);
};

/** Whether they are drawn in detail now, for the figures and the switch. */
export const useDetail = (): boolean => useSyncExternalStore(subscribe, detailNow, detailNow);
