import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

/** How many frames the world is drawn unseen first: by then Elli stands in her place, the picture has come to her, and everyone else is in. */
const FRAMES = 10;

/** Tells once the world, all its models loaded, has been drawn for a few frames and can be shown. */
export function Opening({ onOpen }: { onOpen: () => void }) {
  const drawn = useRef(0);
  useFrame(() => {
    drawn.current += 1;
    if (drawn.current === FRAMES) onOpen();
  });
  return null;
}
