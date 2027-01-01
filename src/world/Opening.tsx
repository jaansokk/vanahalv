import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Object3D } from "three";
import { PLATE_WAIT_MS } from "../lib/readiness";
import { allHere } from "./Awaited";
import { discard, drawnInTurn, standIns } from "./gpu/standIns";

/** How many frames the world is drawn unseen first: by then Elli stands in her place, the picture has come to her, and everyone else is in. */
const FRAMES = 10;
/** The one of them from which on the shaders of all there is are made: by then it is all there. */
const MAKES = 6;
/** For how many kinds of things in each frame. */
const EACH = 8;

/**
 * Tells once the world, all its models loaded, has been drawn for a few frames and can be shown. All its shaders
 * are made among them (./gpu/standIns.ts), and not as a thing first comes into sight, when play would stand
 * still for it. `coming` makes one of each kind that isn't in the world yet and may come into it.
 *
 * A model that loads on its own (./Awaited.tsx) is waited for too, as long as the veil between two scenes waits
 * for a picture. Give it another `key` for a world put together anew.
 */
export function Opening({ onOpen, coming }: { onOpen: () => void; coming?: () => readonly Object3D[] }) {
  const scene = useThree((s) => s.scene);
  const drawn = useRef(0);
  const waited = useRef(0);
  const made = useRef<{ stands: readonly Object3D[]; all: () => boolean } | null>(null);
  useEffect(() => () => discard(made.current?.stands ?? []), []);
  useFrame((_, dt) => {
    waited.current += dt;
    if (drawn.current === MAKES - 1 && !allHere() && waited.current < PLATE_WAIT_MS / 1000) return;
    drawn.current += 1;
    if (drawn.current < MAKES) return;
    if (!made.current) {
      const stands = standIns(scene, coming?.());
      made.current = { stands, all: drawnInTurn(scene, stands, EACH) };
    }
    // Until they are all made, its frames don't count.
    if (!made.current.all()) drawn.current = Math.min(drawn.current, FRAMES - 1);
    else if (drawn.current === FRAMES) onOpen();
  });
  return null;
}
