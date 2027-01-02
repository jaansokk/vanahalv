import { useEffect, useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Mesh, Object3D } from "three";
import type { WebGPURenderer } from "three/webgpu";
import { PLATE_WAIT_MS } from "../lib/readiness";
import { getAhead } from "./ahead";
import { allHere } from "./Awaited";
import { BENCH } from "./bench/mode";
import { goesFirst, keepShaders } from "./gpu/keep";
import { sideBySide, type SideBySide } from "./gpu/sideBySide";
import { discard, drawnInTurn, standIns } from "./gpu/standIns";
import { picturesHere } from "./surface";

/** How many frames the world is drawn unseen first: by then Elli stands in her place, the picture has come to her, and everyone else is in. */
const FRAMES = 10;
/** The one of them from which on the shaders of all there is are made: by then it is all there. */
const MAKES = 6;
/** For how many kinds of things in each frame. */
const EACH = 8;
/** For how many ms in each frame what play will ask for is worked out beforehand (./ahead.ts). */
const AHEAD_MS = 12;

interface OpeningProps {
  onOpen: () => void;
  coming?: () => readonly Object3D[];
  /** Another number for a world put together anew, which is opened as the first was. */
  of?: number;
  /** Whether the shaders made by then are kept for good, for a world that is come back to in plain sight. */
  keeps?: boolean;
}

/**
 * Tells once the world, all its models loaded, has been drawn for a few frames and can be shown. All its shaders
 * are made among them (./gpu/standIns.ts), and not as a thing first comes into sight, when play would stand
 * still for it. What else would hold play up is done among them too (./ahead.ts). `coming` makes one of each
 * kind that isn't in the world yet and may come into it.
 *
 * A model that loads on its own (./Awaited.tsx) is waited for too, and so are the surfaces' pictures, as long as
 * the veil between two scenes waits for a picture. One that comes later is taken to the chip as it is first seen,
 * which holds play up.
 */
export function Opening({ onOpen, coming, of = 0, keeps = false }: OpeningProps) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const world = useRef({ of, drawn: 0, waited: 0, all: null as (() => boolean) | null });
  /** Of this world, and of the one before it until this one has its own: a shader that both have isn't made twice. */
  const stands = useRef<{ now: readonly Object3D[]; before: readonly Object3D[] }>({ now: [], before: [] });
  const first = useRef<Mesh | null>(null);
  const putAway = () => {
    if (!first.current) return;
    first.current.removeFromParent();
    discard([first.current]);
    first.current = null;
  };
  useLayoutEffect(() => {
    if (!keeps) return;
    scene.add((first.current = goesFirst()));
    return putAway;
    // Only as the page opens, before its first picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useEffect(
    () => () => {
      discard([...stands.current.before, ...stands.current.now]);
      stands.current = { now: [], before: [] };
    },
    [],
  );
  const making = useRef<SideBySide | null>(null);
  /** For a scene of the search walk too, so that its shaders are made before the veil over it lifts. */
  const makeAnew = () => {
    making.current?.end();
    const renderer = gl as unknown as WebGPURenderer;
    making.current = sideBySide(renderer, BENCH?.opening(renderer));
  };
  // Before the first picture, which has many made already.
  useLayoutEffect(() => {
    makeAnew();
    return () => making.current?.end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);
  useFrame((_, dt) => {
    if (world.current.of !== of) {
      world.current = { of, drawn: 0, waited: 0, all: null };
      const { now, before } = stands.current;
      for (const s of now) s.parent?.removeFromParent();
      stands.current = { now: [], before: [...before, ...now] };
      makeAnew();
    }
    const w = world.current;
    w.waited += dt;
    if (w.drawn === MAKES - 1 && !(allHere() && picturesHere()) && w.waited < PLATE_WAIT_MS / 1000) return;
    w.drawn += 1;
    if (w.drawn < MAKES) return;
    if (!w.all) {
      putAway();
      stands.current.now = standIns(scene, coming?.());
      w.all = drawnInTurn(scene, stands.current.now, EACH);
    }
    // Until they are all made, its frames don't count.
    const ready = getAhead(AHEAD_MS);
    // What was asked for side by side isn't drawn until it is made, so one whole picture is drawn after that.
    if (!w.all() || !ready || !making.current?.all()) w.drawn = Math.min(w.drawn, FRAMES - 2);
    else if (w.drawn === FRAMES) {
      making.current.end();
      discard(stands.current.before);
      stands.current.before = [];
      if (keeps) keepShaders(gl as unknown as WebGPURenderer);
      onOpen();
    }
  });
  return null;
}
