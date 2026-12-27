import { useFrame } from "@react-three/fiber";
import type { Id, WorldState } from "../lib/level/contract";

// A book Elli reads, in the world: the clock its words follow, and how it is drawn while she has it.

/** Moves a reading on by each frame's seconds while `reading` says so. The menu stops the frames, and so the words. */
export function ReadingClock({ reading, onTick }: { reading: () => boolean; onTick: (seconds: number) => void }) {
  useFrame((_, dt) => {
    // A hidden tab can hand over a long frame: count no more than a short one.
    if (dt > 0 && reading()) onTick(Math.min(dt, 1 / 20));
  });
  return null;
}

/**
 * `world` as it is drawn while Elli has the book `id` in her hands, open or shut. The playthrough's own
 * world has it where it lies throughout, so whatever interrupts her, it is never lost.
 */
export function withBook(world: WorldState, id: Id | null, open: boolean): WorldState {
  const book = id === null ? undefined : world.objects[id];
  if (!book) return world;
  return { ...world, objects: { ...world.objects, [id!]: { ...book, place: "carried", state: open ? "open" : "closed" } } };
}
