// The page's recorder of what happens in play (./lib/analytics/recorder.ts), or null in a build
// without it: VITE_ANALYTICS=on builds it in. Even then nothing is recorded unless the service says
// that it takes events and the player has said yes. What is kept, and why, is in _specs/analytics.md.

import { useEffect, useState, useSyncExternalStore } from "react";
import { deviceOf, type Agent } from "./lib/analytics/device";
import type { PageFacts } from "./lib/analytics/events";
import { keepPutOff, readPutOff } from "./lib/analytics/kept";
import { EVERY_MS, createRecorder, type Recorder } from "./lib/analytics/recorder";
import type { Told } from "./lib/journey/dream";
import { DREAM_EVENT, dreamId } from "./lib/journey/follow";
import { localStore } from "./lib/language/preference";

function create(): Recorder {
  const recorder = createRecorder({
    store: localStore() as Storage | null,
    fetch: (url, init) => fetch(url, init),
    url: "/api/analytics",
    build: import.meta.env.VITE_RELEASE ?? "dev",
    at: () => performance.now(),
    now: () => Date.now(),
    randomId: dreamId,
    random: Math.random,
    device: () => deviceOf(navigator as Agent, window.screen, window.devicePixelRatio),
  });
  window.addEventListener(DREAM_EVENT, (e) => recorder.dream((e as CustomEvent<Told>).detail));
  window.setInterval(() => void recorder.send(), EVERY_MS);
  // Hidden is the last moment a phone reliably gives.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void recorder.send(true);
  });
  window.addEventListener("pagehide", () => void recorder.send(true));
  // The answer may be given in another tab, or on the page before this one was brought back.
  window.addEventListener("storage", () => recorder.refresh());
  window.addEventListener("pageshow", () => recorder.refresh());
  return recorder;
}

export const analytics: Recorder | null = import.meta.env.VITE_ANALYTICS === "on" ? create() : null;

/** What the page is, for whoever opens it. */
export type { PageFacts };

const visit = (): Storage => window.sessionStorage;
const subscribe = (listener: () => void) => analytics?.subscribe(listener) ?? (() => {});
const answerNow = () => analytics?.answer ?? null;
const takenNow = () => analytics?.taken === true;

/**
 * The player's answer so far, whether to ask it now that the page is `ready`, and whether the menu
 * leads to it: where the service takes events, and always after a yes, which can be taken back offline.
 */
export function useAnswer(ready: boolean) {
  const answer = useSyncExternalStore(subscribe, answerNow);
  const taken = useSyncExternalStore(subscribe, takenNow);
  const [putOff, setPutOff] = useState(() => readPutOff(visit));
  useEffect(() => {
    if (putOff) keepPutOff(visit);
  }, [putOff]);
  return { answer, inMenu: taken || answer === "yes", asks: ready && taken && answer === null && !putOff, putOff: () => setPutOff(true) };
}
