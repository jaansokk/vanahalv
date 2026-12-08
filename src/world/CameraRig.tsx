import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { cameraPose, type Mode, type View } from "../lib/controls";
import { easeStep } from "../lib/move";
import { playerState } from "./input";

// The dream looks past the tent and fire, tilted up, so the sky and moon fill the frame.
const DREAM_TARGET = new Vector3(-0.6, 5.3, -6);
const DREAM_FOV = 44;

/**
 * Eases the camera between the isometric view, the side view and the dream's slow drift. While a
 * move between scenes settles under the veil, it cuts to the new pose instead.
 */
export function CameraRig({ mode, view, settling }: { mode: Mode; view: View; settling: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const look = useRef(new Vector3(0, 1, 0));
  const pos = useRef(new Vector3());
  const target = useRef(new Vector3());

  useFrame((state, dt) => {
    let fov: number;
    if (mode === "dream") {
      const t = state.clock.elapsedTime;
      pos.current.set(6.4 + Math.sin(t * 0.045) * 1.2, 1.4 + Math.sin(t * 0.07) * 0.12, 14.6 + Math.cos(t * 0.04) * 0.5);
      target.current.copy(DREAM_TARGET);
      fov = DREAM_FOV;
    } else {
      const p = cameraPose(view, playerState.position);
      pos.current.set(p.position.x, p.position.y, p.position.z);
      target.current.set(p.target.x, p.target.y, p.target.z);
      fov = p.fov;
    }
    const k = easeStep(dt, mode === "dream" ? 1.2 : 3.2, settling);
    camera.position.lerp(pos.current, k);
    look.current.lerp(target.current, k);
    camera.lookAt(look.current);
    camera.fov += (fov - camera.fov) * k;
    camera.updateProjectionMatrix();
  });
  return null;
}
