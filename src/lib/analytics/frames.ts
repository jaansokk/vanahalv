// How smoothly the picture runs: two samples of five seconds in each location, one as it is first
// seen and one once a minute has been played in it, since a phone slows down only after a while. Each
// frame costs a subtraction and a count, and nothing is told but a finished sample. Pure.

import type { Id } from "../level/contract";
import type { FrameSample } from "./events";

/** Up to how many ms each counter takes a frame, as in backend/analytics/events.py. The last counter takes the rest. */
export const FRAME_EDGES = [17, 21, 26, 34, 51, 101] as const;
export const SAMPLE_MS = 5000;
export const LATER_MS = 60_000;
/** A sample that Elli cuts short by leaving is told if it has this much. */
const LEAST_MS = 1000;

interface Sampling {
  /** How long the picture has run in this location. */
  seen: number;
  sample: FrameSample | null;
  done: Set<0 | 60>;
}

export interface FrameSampler {
  /** A frame drawn at `now` in ms, in `location`, or with null while the picture stands still or isn't seen. */
  frame(now: number, location: Id | null): void;
}

export function createFrameSampler(tell: (sample: FrameSample) => void): FrameSampler {
  const places = new Map<Id, Sampling>();
  let last: { now: number; location: Id } | null = null;
  const finish = (s: Sampling) => {
    if (!s.sample) return;
    const { sample } = s;
    s.sample = null;
    if (sample.ms < LEAST_MS) return;
    s.done.add(sample.after);
    tell({ ...sample, ms: Math.round(sample.ms), worst: Math.round(sample.worst) });
  };
  return {
    frame(now, location) {
      const before = last;
      last = location === null ? null : { now, location };
      if (before && before.location !== location && location !== null) finish(places.get(before.location)!);
      if (location === null) return;
      let s = places.get(location);
      if (!s) places.set(location, (s = { seen: 0, sample: null, done: new Set() }));
      // The first frame after a stop or in another place has none before it to count from.
      if (!before || before.location !== location) return;
      const took = now - before.now;
      s.seen += took;
      const due = s.done.has(0) ? (s.seen >= LATER_MS && !s.done.has(60) ? 60 : null) : 0;
      if (!s.sample) {
        if (due === null) return;
        s.sample = { location, after: due, ms: 0, counts: Array.from({ length: FRAME_EDGES.length + 1 }, () => 0), worst: 0 };
      }
      const { sample } = s;
      const slot = FRAME_EDGES.findIndex((edge) => took <= edge);
      sample.counts[slot < 0 ? FRAME_EDGES.length : slot]! += 1;
      sample.ms += took;
      sample.worst = Math.max(sample.worst, took);
      if (sample.ms >= SAMPLE_MS) finish(s);
    },
  };
}
