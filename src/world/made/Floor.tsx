import { useMemo } from "react";
import { Path, Shape } from "three";

/** A place dug into the ground, as a pond: how far it reaches along x and z. */
export interface Dug {
  x: readonly [number, number];
  z: readonly [number, number];
}

/** The plain round ground a made asset is shown on, left open where it is dug. */
export function Floor({ radius, colour, holes = [], y = 0 }: { radius: number; colour: string; holes?: readonly Dug[]; y?: number }) {
  const shape = useMemo(() => {
    const disc = new Shape().absarc(0, 0, radius, 0, Math.PI * 2, false) as Shape;
    // Drawn on x and y, then laid flat, so y runs towards -z. A hair inside the dug ground's rim.
    for (const { x, z } of holes) disc.holes.push(new Path().moveTo(x[0] + 0.02, -z[0] - 0.02).lineTo(x[1] - 0.02, -z[0] - 0.02).lineTo(x[1] - 0.02, -z[1] + 0.02).lineTo(x[0] + 0.02, -z[1] + 0.02).closePath() as Path);
    return disc;
  }, [radius, holes]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <shapeGeometry args={[shape, 48]} />
      <meshStandardMaterial color={colour} roughness={1} />
    </mesh>
  );
}
