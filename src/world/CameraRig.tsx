import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import type { MutableRefObject } from "react";
import { cameraPose, type Mode, type Vec3, type View } from "../lib/controls";
import { cuts } from "../lib/level/turns";
import { easeStep } from "../lib/move";
import { sized } from "../lib/traversal/body";
import { playerState } from "./input";

// The dream looks past the tent and fire, tilted up, so the sky and moon fill the frame.
const DREAM_TARGET = new Vector3(-0.6, 5.3, -6);
const DREAM_FOV = 44;

/** How high the grown Elli's eyes are above her body's centre, standing and seated, for the close view: `sized` for Elli. */
const EYES = 0.67;
const EYES_SEATED = 0.3;
const CLOSE_FOV = 55;

/**
 * How far Elli can go in one frame before it is a cut and not a walk, in metres: she has been put somewhere, as when a
 * saved playthrough opens far into a level. A view that changes round her eases, however far the camera has to go.
 */
const CUT = 8;
/** How fast the picture goes to one side, and back: slower than it follows her. */
const ASIDE_RATE = 1.6;
const across = new Vector3();
const STILL = [0, 0, 0] as const;

/**
 * Eases the camera between the isometric view, the side view and the dream's slow drift. While a
 * move between scenes settles under the veil, it cuts to the new pose instead. In a level, `close`
 * can bring the view close to Elli's eyes, looking the way the play camera looks, and `pose` gives
 * the play camera's pose in place of the view's, as through a turn (../lib/level/turns.ts). There it
 * also cuts to her from the first frame on, and wherever she is put, and to and from a place that a
 * staged moment leaves her for if that is far off (`cuts`).
 */
export function CameraRig({
  mode,
  view,
  settling,
  close,
  pose,
  aside,
  jolt,
}: {
  mode: Mode;
  view: View;
  settling: boolean;
  close?: MutableRefObject<{ weight: number; seat: number }>;
  pose?: (p: Vec3) => { position: Vec3; target: Vec3; fov: number };
  /**
   * How far to one side of Elli the picture is to be, along x and z, for what a staged moment shows, and
   * how far up or down, as so that she stands clear of what is written at its foot.
   */
  aside?: () => { x: number; z: number; y?: number };
  /** How far a shaken place throws the picture off now, along x, y and z, asked once a frame with its seconds, or null while it is still. */
  jolt?: (dt: number) => readonly [number, number, number] | null;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const look = useRef(new Vector3(0, 1, 0));
  const pos = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const ahead = useRef(new Vector3());
  const before = useRef<Vector3 | null>(null);
  const wanted = useRef<{ position: Vec3; target: Vec3 } | null>(null);
  const gone = useRef({ x: 0, y: 0, z: 0 });
  const thrown = useRef(new Vector3());

  useFrame((state, dt) => {
    // From where it would be if nothing shook.
    camera.position.sub(thrown.current);
    let fov: number;
    let far = false;
    if (mode === "dream") {
      const t = state.clock.elapsedTime;
      pos.current.set(6.4 + Math.sin(t * 0.045) * 1.2, 1.4 + Math.sin(t * 0.07) * 0.12, 14.6 + Math.cos(t * 0.04) * 0.5);
      target.current.copy(DREAM_TARGET);
      fov = DREAM_FOV;
    } else {
      const p = pose ? pose(playerState.position) : cameraPose(view, playerState.position);
      pos.current.set(p.position.x, p.position.y, p.position.z);
      target.current.set(p.target.x, p.target.y, p.target.z);
      fov = p.fov;
      far = wanted.current !== null && cuts(wanted.current, p);
      wanted.current = p;
      const w = close?.current.weight ?? 0;
      if (w > 0) {
        // Her eyes, looking level the way the play camera faces.
        const e = playerState.position;
        const eyes = eye.current.set(e.x, e.y + sized(EYES_SEATED) + sized(EYES - EYES_SEATED) * (1 - close!.current.seat), e.z);
        ahead.current.set(p.target.x - p.position.x, 0, p.target.z - p.position.z).normalize().multiplyScalar(4).add(eyes);
        ahead.current.y = eyes.y - 0.3;
        pos.current.lerp(eyes, w);
        target.current.lerp(ahead.current, w);
        fov += (CLOSE_FOV - fov) * w;
      }
    }
    const cut = pose !== undefined && (before.current === null || far || before.current.distanceTo(playerState.position) > CUT);
    before.current = (before.current ?? new Vector3()).copy(playerState.position);
    if (aside) {
      const to = aside();
      const slowly = easeStep(dt, ASIDE_RATE, settling || cut);
      gone.current.x += (to.x - gone.current.x) * slowly;
      gone.current.z += (to.z - gone.current.z) * slowly;
      gone.current.y += ((to.y ?? 0) - gone.current.y) * slowly;
      pos.current.add(across.set(gone.current.x, gone.current.y, gone.current.z));
      target.current.add(across);
    }
    const k = easeStep(dt, mode === "dream" ? 1.2 : 3.2, settling || cut);
    camera.position.lerp(pos.current, k);
    look.current.lerp(target.current, k);
    camera.lookAt(look.current);
    camera.position.add(thrown.current.set(...(jolt?.(dt) ?? STILL)));
    camera.fov += (fov - camera.fov) * k;
    camera.updateProjectionMatrix();
  });
  return null;
}
