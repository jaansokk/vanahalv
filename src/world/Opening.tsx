import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { standIns } from "./faders";

/** How many frames the world is drawn unseen first: by then Elli stands in her place, the picture has come to her, and everyone else is in. */
const FRAMES = 10;
/** The one of them in which the shaders of what fades are made: by then it is all there. */
const FADES = 6;

/**
 * Tells once the world, all its models loaded, has been drawn for a few frames and can be shown. The shaders of
 * the walls that fade are put together among them, and not as Elli walks in, when play would stand still for it.
 */
export function Opening({ onOpen }: { onOpen: () => void }) {
  const scene = useThree((s) => s.scene);
  const drawn = useRef(0);
  const stands = useRef<Group | null>(null);
  useFrame(() => {
    drawn.current += 1;
    if (drawn.current === FADES) scene.add((stands.current = standIns()));
    else stands.current?.removeFromParent();
    if (drawn.current === FRAMES) onOpen();
  });
  return null;
}
