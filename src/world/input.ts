import { useEffect, useRef } from "react";
import { Vector3 } from "three";
import { elliTakesKey } from "../lib/controls";

/** Where the player is, written by the player controller and read by the camera rig each frame. */
export const playerState: { position: Vector3; teleport: { x: number; z: number } | null } = {
  position: new Vector3(0, 0.8, 0),
  /** Set to move Elli to a spot on the ground, such as a new scene's start. The controller clears it. */
  teleport: null,
};

/** The keys held down, by `KeyboardEvent.code`, taken only while `active`, when Elli can move. */
export function useKeys(active: boolean) {
  const keys = useRef(new Set<string>());
  const taking = useRef(active);
  useEffect(() => {
    taking.current = active;
  }, [active]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!elliTakesKey(taking.current, e.target)) return;
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);
  return keys;
}

// With ?debug, checks in the browser can read where Elli stands.
if (new URLSearchParams(window.location.search).has("debug")) {
  (window as unknown as { vanahalvPlayer: typeof playerState }).vanahalvPlayer = playerState;
}
