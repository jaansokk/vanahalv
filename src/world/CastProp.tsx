import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, type ReactNode } from "react";
import { libraryUrl } from "../lib/assets";
import { ASSETS, type MutedTone } from "../lib/casting";
import { MUTED, discardCopy, prepareModel } from "./libraryModel";

const DEBUG = new URLSearchParams(window.location.search).has("debug");

interface CastPropProps {
  id: string;
  /** The size it is scaled to, in metres, at its largest: its height, or its length or width where that is greater. */
  size: number;
  tone: MutedTone;
  /** What stands on top of it, such as its label, given the height of its top in metres. */
  children?: (top: number) => ReactNode;
}

/**
 * A library model that stands still, an item or the hiding place: scaled to `size` at its largest,
 * in the middle of its spot with its base on the ground, in the muted material for `tone`.
 */
export function CastProp({ id, size, tone, children }: CastPropProps) {
  const asset = ASSETS.find((a) => a.id === id)!;
  const gltf = useGLTF(libraryUrl(asset.path));

  const { model, top } = useMemo(() => {
    const { model, box } = prepareModel(gltf.scene, gltf.animations, MUTED[tone]);
    const largest = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) || 1;
    const scale = size / largest;
    model.scale.setScalar(scale);
    model.position.set(-((box.min.x + box.max.x) / 2) * scale, -box.min.y * scale, -((box.min.z + box.max.z) / 2) * scale);
    const top = (box.max.y - box.min.y) * scale;
    if (DEBUG) {
      const w = window as unknown as { vanahalvCast?: unknown[] };
      (w.vanahalvCast ??= []).push({ id, min: box.min.toArray(), max: box.max.toArray(), scale, top });
    }
    return { model, top };
  }, [gltf, id, size, tone]);
  useEffect(() => () => discardCopy(model), [model]);

  return (
    <>
      <primitive object={model} />
      {children?.(top)}
    </>
  );
}
