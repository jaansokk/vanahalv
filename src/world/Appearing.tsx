import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Box3, Color, Group, Mesh, Vector3, type Material, type MeshStandardMaterial } from "three";
import { APPEARS, appearing, puff } from "../lib/level/bursts";
import type { ObjectDef } from "../lib/level/contract";
import { Burst } from "./Burst";

// A thing that comes out of a puff of smoke, all light at first (../lib/level/contract.ts
// `ObjectDef.appears`). Only how it is drawn: for the rules it is there from the first.

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
const LIGHT = new Color("#ffca7a");

/**
 * Whether an object has come into sight and hasn't been seen to appear yet, by whether it is `hidden`
 * now. Never for one that was there from the start, or one only put back, as a book she has read.
 */
export function useAppeared(hidden: boolean): MutableRefObject<boolean> {
  const was = useRef(hidden);
  const due = useRef(false);
  if (was.current !== hidden) due.current = !hidden;
  was.current = hidden;
  return due;
}

/** Whether light falls on it: on three's own lit material and on the game's (./gpu/lit.ts), which isn't one of that class. */
export const isLit = (m: Material): m is MeshStandardMaterial => (m as MeshStandardMaterial).isMeshStandardMaterial === true;

/** A material that shows as much as it is told, in place of one that other things share. */
export function ghostOf(m: Material): Material {
  const g = m.clone();
  g.transparent = true;
  return g;
}

interface Ghost {
  mesh: Mesh;
  own: Material;
  ghost: Material;
}

/** `children` as they are, or, once each time they are `due` to appear, coming out of smoke. */
export function Appearing({ due, how, children }: { due: MutableRefObject<boolean>; how: NonNullable<ObjectDef["appears"]>; children: ReactNode }) {
  const seconds = typeof how === "object" ? how.seconds : APPEARS.seconds;
  const ref = useRef<Group>(null);
  const gone = useRef(Infinity);
  const ghosts = useRef<Ghost[] | null>(null);
  const [size, setSize] = useState<number | null>(null);
  const grains = useMemo(() => (size === null ? null : puff(size, seconds, prefersReducedMotion())), [size, seconds]);
  const end = () => {
    for (const { mesh, own, ghost } of ghosts.current ?? []) {
      if (mesh.material === ghost) mesh.material = own;
      ghost.dispose();
    }
    ghosts.current = null;
  };
  const step = (dt: number) => {
    const g = ref.current;
    if (due.current) {
      due.current = false;
      gone.current = 0;
    }
    if (!g || gone.current >= seconds) return;
    if (!ghosts.current) {
      // As it is mounted nothing has told it yet where it stands.
      g.updateWorldMatrix(true, false);
      const wide = new Box3().setFromObject(g).getSize(new Vector3());
      setSize(Math.max(wide.x, wide.y, wide.z));
      ghosts.current = [];
      g.traverse((o) => {
        if (!(o instanceof Mesh) || Array.isArray(o.material)) return;
        const ghost = ghostOf(o.material as Material);
        ghosts.current!.push({ mesh: o, own: o.material as Material, ghost });
        o.material = ghost;
      });
    }
    gone.current += Math.min(dt, 1 / 20);
    if (gone.current >= seconds) return end();
    const { shows, glows } = appearing(gone.current, seconds);
    for (const { own, ghost } of ghosts.current) {
      ghost.opacity = own.opacity * shows;
      if (isLit(ghost) && isLit(own)) {
        ghost.emissive.copy(own.emissive).lerp(LIGHT, glows);
        ghost.emissiveIntensity = own.emissiveIntensity * (1 - glows) + 1.1 * glows;
      }
    }
  };
  // It is drawn before its first frame, so it is given its look as it is mounted, or it would show whole for a picture.
  useLayoutEffect(() => {
    step(0);
    return end;
  }, []);
  useFrame((_, dt) => step(dt));
  return (
    <>
      <group ref={ref}>{children}</group>
      {grains && <Burst grains={grains} lit={0.75} />}
    </>
  );
}
