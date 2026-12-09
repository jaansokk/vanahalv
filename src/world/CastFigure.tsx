import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { libraryUrl } from "../lib/assets";
import { FIGURES } from "../lib/casting";
import { playerState } from "./input";
import { mutedFor, prepareModel } from "./libraryModel";

const DEBUG = new URLSearchParams(window.location.search).has("debug");

interface CastFigureProps {
  id: string;
  kind: string;
  height: number;
}

/** A library figure, scaled to `height` with its feet on the ground, turning to face Elli. */
export function CastFigure({ id, kind, height }: CastFigureProps) {
  const figure = FIGURES.find((f) => f.id === id)!;
  const gltf = useGLTF(libraryUrl(figure.path));
  const turn = useRef<Group>(null);

  const { model, mixer } = useMemo(() => {
    const { model, mixer, box } = prepareModel(gltf.scene, gltf.animations, mutedFor(kind));
    const size = box.max.y - box.min.y || 1;
    const scale = height / size;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    if (DEBUG) {
      const w = window as unknown as { vanahalvCast?: unknown[] };
      (w.vanahalvCast ??= []).push({ id, min: box.min.toArray(), max: box.max.toArray(), scale });
    }
    return { model, mixer };
  }, [gltf, kind, height]);

  useEffect(() => () => void mixer.stopAllAction(), [mixer]);

  useFrame((_, dt) => {
    mixer.update(Math.min(dt, 1 / 20));
    const g = turn.current;
    if (!g) return;
    // Turn towards Elli, eased, about the vertical axis only.
    const wp = g.parent?.position;
    if (!wp) return;
    const target = Math.atan2(playerState.position.x - wp.x, playerState.position.z - wp.z);
    let d = target - g.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * (1 - Math.exp(-Math.min(dt, 1 / 20) * 3));
  });

  return (
    <group ref={turn}>
      <primitive object={model} />
    </group>
  );
}
