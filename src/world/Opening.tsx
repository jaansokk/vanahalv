import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Object3D } from "three";
import { getAhead } from "./ahead";
import { drawnInTurn, standIns } from "./gpu/standIns";
import { picturesHere } from "./surface";

/** How many frames the world is drawn unseen first: by then Elli stands in her place, the picture has come to her, and everyone else is in. */
const FRAMES = 10;
/** The one of them from which on the shaders of all there is are made: by then it is all there. */
const MAKES = 6;
/** For how many kinds of things in each frame. */
const EACH = 8;
/** How long it waits at most for the surfaces' pictures, in ms. One that comes later is taken to the chip as it is first seen, which holds play up. */
const PICTURES_MS = 4000;
/** For how many ms in each frame what play will ask for is worked out beforehand (./ahead.ts). */
const AHEAD_MS = 12;

/**
 * Tells once the world, all its models loaded, has been drawn for a few frames and can be shown. All its shaders
 * are made among them (./gpu/standIns.ts), and not as a thing first comes into sight, when play would stand
 * still for it. What else would hold play up is done among them too (./ahead.ts). `coming` makes one of each
 * kind that isn't in the world yet and may come into it.
 */
export function Opening({ onOpen, coming }: { onOpen: () => void; coming?: () => readonly Object3D[] }) {
  const scene = useThree((s) => s.scene);
  const drawn = useRef(0);
  const made = useRef<{ stands: readonly Object3D[]; all: () => boolean } | null>(null);
  const from = useRef(0);
  useFrame(() => {
    drawn.current += 1;
    if (drawn.current === 1) from.current = performance.now();
    if (drawn.current < MAKES) return;
    if (!made.current) {
      if (!picturesHere() && performance.now() - from.current < PICTURES_MS) return;
      const stands = standIns(scene, coming?.());
      made.current = { stands, all: drawnInTurn(scene, stands, EACH) };
    }
    // Until they are all made, its frames don't count.
    const ready = getAhead(AHEAD_MS);
    if (!made.current.all() || !ready) drawn.current = Math.min(drawn.current, FRAMES - 1);
    else if (drawn.current === FRAMES) onOpen();
  });
  return null;
}
