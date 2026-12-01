import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AnimationMixer, Box3, MeshStandardMaterial, type Group, type Mesh, type Object3D } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { libraryUrl } from "../lib/assets";
import { FIGURES } from "../lib/casting";
import { relaxArms, repairSkinWeights } from "../lib/pose";
import { playerState } from "./input";

// Muted and faceless, so figures from mixed packs read as one cast under the scene's light and
// fog, as the asset library's README intends. Elli alone keeps her own detail.
const MATERIALS: Record<string, MeshStandardMaterial> = {
  human: new MeshStandardMaterial({ color: "#3b3934", roughness: 0.92 }),
  animal: new MeshStandardMaterial({ color: "#3f3a31", roughness: 0.95 }),
  supernatural: new MeshStandardMaterial({ color: "#33363f", roughness: 0.9 }),
};

const DEBUG = new URLSearchParams(window.location.search).has("debug");

/** The clip a figure idles with: a plain idle, never a weapon's. */
function idleClip<T extends { name: string }>(clips: readonly T[]): T | undefined {
  const plain = clips.filter((c) => /idle/i.test(c.name) && !/sword|gun|attack/i.test(c.name));
  return plain.find((c) => /\|idle$/i.test(c.name) || /^idle$/i.test(c.name)) ?? plain[0];
}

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
    const model: Object3D = clone(gltf.scene);
    const material = MATERIALS[kind] ?? MATERIALS.human!;
    model.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) {
        const weights = mesh.geometry.getAttribute("skinWeight");
        if (weights && "setXYZW" in weights) repairSkinWeights(weights);
        mesh.material = material;
        mesh.castShadow = true;
        mesh.frustumCulled = false;
      }
    });
    const clip = idleClip(gltf.animations);
    if (!clip) relaxArms(model);
    // A skinned mesh measures through its bones, so their world matrices must be current first,
    // or a fresh clone measures as if lying down.
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model);
    const size = box.max.y - box.min.y || 1;
    const scale = height / size;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    if (DEBUG) {
      const w = window as unknown as { vanahalvCast?: unknown[] };
      (w.vanahalvCast ??= []).push({ id, min: box.min.toArray(), max: box.max.toArray(), scale });
    }
    const mixer = new AnimationMixer(model);
    if (clip) mixer.clipAction(clip).play();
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
