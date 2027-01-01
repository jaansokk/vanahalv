import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import type { FrameSample } from "../lib/analytics/events";
import { createFrameSampler } from "../lib/analytics/frames";
import type { Id } from "../lib/level/contract";

/** Counts how long frames take, for a player who agreed to it. `location` is null while the picture stands still or isn't seen. */
export function FrameSamples({ location, onSample }: { location: () => Id | null; onSample: (sample: FrameSample) => void }) {
  const sampler = useMemo(() => createFrameSampler(onSample), [onSample]);
  useFrame(() => sampler.frame(performance.now(), location()));
  return null;
}
