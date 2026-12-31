// The events the game tells the analytics service, and how what the dream and the playthrough tell
// becomes one. The service's own list is backend/analytics/events.py, which refuses anything else.
// Pure, so it can be tested.

import type { Told } from "../journey/dream";
import type { LanguageMode } from "../language/modes";
import type { Id } from "../level/contract";
import type { HoldReason, Transition } from "../level/lifecycle";

export type System = "ios" | "android" | "mac" | "windows" | "linux" | "other";
export type Browser = "safari" | "chrome" | "edge" | "firefox" | "samsung" | "other";

/** What the page is, as it loads. */
export interface PageFacts {
  screen: "camp" | "level";
  touch: boolean;
  language: LanguageMode["id"];
}

/** What it runs on. */
export interface Device {
  system: System;
  browser: Browser;
  /** The model, where the browser tells it: Chrome's kin on Android. */
  model: string | null;
  width: number;
  height: number;
  /** The pixel ratio, times 100. */
  ratio: number;
}

/** Frame times summed up: how many frames took up to each of `FRAME_EDGES`, and the rest. */
export interface FrameSample {
  location: Id;
  /** From its first second, or once a minute has been played in it. */
  after: 0 | 60;
  /** How long the sample is, in ms. */
  ms: number;
  counts: number[];
  worst: number;
}

type InDream = { path: Id };
type InLevel = InDream & { telling: Id; place: number };
type Of<K extends Transition["kind"]> = Omit<Extract<Transition, { kind: K }>, "kind">;

/** Each event's own data, by its name. */
export interface EventData {
  page: PageFacts & Device;
  "dream-began": InDream;
  "dream-left": InDream;
  "dream-ended": InDream;
  "level-began": InLevel;
  "level-ended": InLevel;
  /** `joined` is a playthrough under way as the player said yes. */
  begin: Omit<Of<"begin">, "how"> & { how: "new" | "resumed" | "joined" };
  /** The playthrough's own reasons, and `loading`, from its beginning until the level is there to be seen. */
  hold: { why: HoldReason | "loading" };
  release: { why: HoldReason | "loading" };
  checkpoint: Of<"checkpoint">;
  entered: Of<"entered">;
  moved: Of<"moved">;
  solved: Of<"solved">;
  failed: Of<"failed">;
  returned: Of<"returned">;
  ended: Of<"ended">;
  /** Something she could do came within reach, for the first time in this page load. */
  offered: { act: string };
  acted: { act: string };
  arrived: { arrival: Id };
  /** A moment, and the act, the arrival, the book or the hazard that set it off. */
  staged: { moment: Id; by: Id };
  frames: FrameSample;
  /** Events the device had to let go. */
  lost: { count: number };
}

export type EventName = keyof EventData;

/** An event as it is kept and sent. */
export interface GameEvent {
  id: string;
  dream: string | null;
  page: string;
  n: number;
  /** Milliseconds since the page loaded, by a clock that nobody can set. */
  at: number;
  /** The device's own time. */
  time: string;
  build: string;
  level: Id | null;
  revision: number | null;
  event: EventName;
  data: unknown;
}

/** Tells an event, or does nothing where none is recorded. */
export type Tell = <K extends EventName>(event: K, data: EventData[K]) => void;

/** Tells what the playthrough went through. */
export function tellTransition(tell: Tell, { kind, ...data }: Transition): void {
  // Each kind's data is its event's: `EventData` is written from the same type.
  (tell as (event: EventName, data: unknown) => void)(kind, data);
}

/** What a dream's step tells, without the dream's ID, which every event carries anyway. */
export function dreamData(told: Told): InDream | InLevel {
  return "telling" in told ? { path: told.path, telling: told.telling, place: told.place } : { path: told.path };
}
