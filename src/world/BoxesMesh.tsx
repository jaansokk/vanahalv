import { useMemo } from "react";
import type { Box } from "../lib/level/contract";
import { boxesGeometry } from "./boxes";
import { useDispose } from "./dispose";

/** Boxes that don't glow, drawn as one mesh. */
export function BoxesMesh({ boxes }: { boxes: readonly Box[] }) {
  const geometry = useMemo(() => boxesGeometry(boxes), [boxes]);
  useDispose(useMemo(() => [geometry], [geometry]));
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} />
    </mesh>
  );
}
