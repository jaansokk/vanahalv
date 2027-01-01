import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { LoopRepeat, type Group } from "three";
import { libraryUrl } from "../lib/assets";
import { FIGURES } from "../lib/casting";
import { figureClips } from "../lib/clips";
import { footingOf, type Carriage } from "../lib/footing";
import { bankingOf } from "../lib/banking";
import { bankOf, bendOf, facing, stand, turnsOf, type Heading } from "../lib/turning";
import { useDetail } from "./detail";
import { playerState } from "./input";
import { discardBones, mutedFor, prepareModel } from "./libraryModel";

const DEG = Math.PI / 180;
const DEBUG = new URLSearchParams(window.location.search).has("debug");

interface CastFigureProps {
  id: string;
  kind: string;
  height: number;
}

/**
 * A library figure, scaled to `height` with its feet on the ground, turning to face Elli. An animal
 * looks at her with its head, and once that isn't enough steps round to her (../lib/turning.ts). A bird
 * in the air leans into its turn.
 */
export function CastFigure({ id, kind, height }: CastFigureProps) {
  const figure = FIGURES.find((f) => f.id === id)!;
  const gltf = useGLTF(libraryUrl(figure.path));
  const turn = useRef<Group>(null);
  const detail = useDetail();

  const { model, mixer, animal } = useMemo(() => {
    const { model, mixer, box } = prepareModel(gltf.scene, gltf.animations, detail ? null : mutedFor(kind));
    const size = box.max.y - box.min.y || 1;
    const scale = height / size;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    if (DEBUG) {
      const w = window as unknown as { vanahalvCast?: unknown[] };
      (w.vanahalvCast ??= []).push({ id, min: box.min.toArray(), max: box.max.toArray(), scale });
    }
    const turns = turnsOf(id, height);
    if (!turns) return { model, mixer, animal: null };
    const carrier = turns.air > 0 ? bankingOf(model) : turns.free ? null : footingOf(model);
    // What has no feet to step round with, a snake, goes on in the clip it crawls in as it turns.
    const { walk } = figureClips(gltf.animations.map((c) => c.name), height, figure.gaits);
    const crawl = turns.free || carrier ? undefined : gltf.animations.find((c) => c.name === walk?.name);
    const crawls = crawl ? mixer.clipAction(crawl).setLoop(LoopRepeat, Infinity).setEffectiveWeight(0).play() : null;
    const how: Carriage = { yaw: 0, bend: 0, look: 0, bank: 0, walks: false };
    return { model, mixer, animal: { turns, carrier, crawls, how, heading: null as Heading | null } };
  }, [gltf, id, kind, height, figure.gaits, detail]);

  useEffect(
    () => () => {
      mixer.stopAllAction();
      discardBones(model);
    },
    [mixer, model],
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const g = turn.current;
    const at = g?.parent?.position;
    if (animal && g && at) {
      const { turns, carrier, crawls, how } = animal;
      const goal = Math.atan2(playerState.position.x - at.x, playerState.position.z - at.z) / DEG;
      // It stands facing her as it appears.
      const h = (animal.heading = stand(animal.heading ?? facing(goal), goal, dt, turns));
      g.rotation.y = h.yaw * DEG;
      if (crawls) crawls.setEffectiveWeight(crawls.getEffectiveWeight() + ((h.turning ? 1 : 0) - crawls.getEffectiveWeight()) * (1 - Math.exp(-dt * 8)));
      how.yaw = h.yaw;
      how.bend = bendOf(h, 0, turns);
      how.look = h.look;
      how.bank = bankOf(h, 0, turns);
      if (carrier) carrier.carry(mixer, dt, how);
      else mixer.update(dt);
      return;
    }
    mixer.update(dt);
    if (!g) return;
    // Turn towards Elli, eased, about the vertical axis only.
    const wp = g.parent?.position;
    if (!wp) return;
    const target = Math.atan2(playerState.position.x - wp.x, playerState.position.z - wp.z);
    let d = target - g.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * (1 - Math.exp(-dt * 3));
  });

  return (
    <group ref={turn}>
      <primitive object={model} />
    </group>
  );
}
