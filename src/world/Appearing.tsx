import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Box3, Color, Group, Mesh, MeshStandardMaterial, Vector3, type Material } from "three";
import { APPEARS, appearing, puff } from "../lib/level/bursts";
import type { ObjectDef } from "../lib/level/contract";
import { Burst } from "./Burst";

// A thing that comes out of a puff of smoke, all light at first (../lib/level/contract.ts
// `ObjectDef.appears`). Only how it is drawn: for the rules it is there from the first.

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
const LIGHT = new Color("#ffca7a");

/** How many times an object has come into sight since the level opened, by whether it is `hidden` now: none for one that was there from the start. */
export function useAppeared(hidden: boolean): number {
  const was = useRef(hidden);
  const times = useRef(0);
  if (was.current && !hidden) times.current++;
  was.current = hidden;
  return times.current;
}

/** A material that shows as much as it is told, in place of one that other things share. */
function ghostOf(m: Material): Material {
  const g = m.clone();
  // What a surface adds to its shader isn't copied with it.
  g.onBeforeCompile = m.onBeforeCompile;
  g.customProgramCacheKey = m.customProgramCacheKey;
  g.transparent = true;
  return g;
}

interface Ghost {
  mesh: Mesh;
  own: Material;
  ghost: Material;
}

/** `children` as they are, or, where `times` says that they have just come into sight, coming out of smoke. */
export function Appearing({ times, how, children }: { times: number; how: NonNullable<ObjectDef["appears"]>; children: ReactNode }) {
  const seconds = typeof how === "object" ? how.seconds : APPEARS.seconds;
  const ref = useRef<Group>(null);
  const gone = useRef(times > 0 ? 0 : Infinity);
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
  useEffect(() => end, []);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g || gone.current >= seconds) return;
    if (!ghosts.current) {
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
      if (ghost instanceof MeshStandardMaterial && own instanceof MeshStandardMaterial) {
        ghost.emissive.copy(own.emissive).lerp(LIGHT, glows);
        ghost.emissiveIntensity = own.emissiveIntensity * (1 - glows) + 1.1 * glows;
      }
    }
  });
  return (
    <>
      <group ref={ref}>{children}</group>
      {grains && <Burst grains={grains} lit={0.75} />}
    </>
  );
}
