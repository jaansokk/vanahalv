// The page's way to leave a note to the game's makers (./lib/notes/notes.ts), or null in a build without
// it: VITE_NOTES=on builds it in. Even then the game shows it only once the service says that it takes
// notes. See _specs/notes.md.

import { useEffect, useSyncExternalStore } from "react";
import { dreamId } from "./lib/journey/follow";
import { createNotes, type Notes } from "./lib/notes/notes";

const notes: Notes | null =
  import.meta.env.VITE_NOTES === "on"
    ? createNotes({ fetch: (url, init) => fetch(url, init), url: "/api/notes", build: import.meta.env.VITE_RELEASE ?? "dev", randomId: dreamId, at: () => performance.now(), store: () => window.sessionStorage })
    : null;
void notes?.ask();

const subscribe = (listener: () => void) => notes?.subscribe(listener) ?? (() => {});
const takenNow = () => notes?.taken === true;

/** What takes a note, or null while nothing does. Whoever shows a way to it asks the service again where it hasn't said yes yet. */
export function useNotes(): Notes | null {
  useEffect(() => void notes?.ask(), []);
  return useSyncExternalStore(subscribe, takenNow, takenNow) ? notes : null;
}
