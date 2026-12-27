import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { playerState } from "./input";
import { Person } from "./made/Person";

interface CastPersonProps {
  /** Its id in ../lib/made/catalogue.ts. */
  id: string;
  /** The cast member's kind, which its tone follows. */
  kind: string;
  height: number;
}

const standing = () => ({ does: "stand", speed: 0 });

/**
 * A person built in code as one of a scene's cast, standing and turning to face Elli. It is loaded on
 * its own when a scene first casts one, with every made asset it comes among, so the opening page
 * stays without them.
 */
export default function CastPerson({ id, kind, height }: CastPersonProps) {
  const turn = useRef<Group>(null);
  useFrame((_, rawDt) => {
    const g = turn.current;
    const at = g?.parent?.position;
    if (!g || !at) return;
    const d = Math.atan2(playerState.position.x - at.x, playerState.position.z - at.z) - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-Math.min(rawDt, 1 / 20) * 3));
  });
  return (
    <group ref={turn}>
      <Person id={id} look="game" tone={kind === "supernatural" ? "supernatural" : "human"} height={height} motion={standing} />
    </group>
  );
}
