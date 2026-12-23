import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Euler, Quaternion, Vector3, type Group } from "three";
import { layersOf, poseOf, shownState, statesOf, type Layer } from "../../lib/made/catalogue";
import type { MadeThing, PartPose } from "../../lib/made/contract";
import { materialOf, shades } from "./materials";

// A made thing or place, drawn in its own surfaces: each part a group that goes to where the
// asset's state has it, over the seconds that state takes, and stays there. What it is made of and
// where its parts go is the asset's own data (../../lib/made).

/** How long a change of state takes when its state doesn't say, in seconds. */
const CHANGE = 0.6;

interface Placing {
  at: Vector3;
  turn: Quaternion;
  scale: Vector3;
  shown: boolean;
}

/** Where a part's group goes for a pose: about the pose's own point, so a lid turns on its hinge. */
function placing(pose: PartPose | null): Placing {
  const turn = new Quaternion().setFromEuler(new Euler(...(pose?.turn ?? [0, 0, 0])));
  const s = pose?.scale ?? 1;
  const scale = typeof s === "number" ? new Vector3(s, s, s) : new Vector3(...s);
  const about = new Vector3(...(pose?.about ?? [0, 0, 0]));
  const at = about.clone().sub(about.clone().multiply(scale).applyQuaternion(turn)).add(new Vector3(...(pose?.at ?? [0, 0, 0])));
  return { at, turn, scale, shown: pose?.hidden !== true };
}

/** A part's own point and turn on the way between two poses, `u` of the way. Turned about the point it turns about, so a lid swings rather than cuts across. */
function between(g: Group, from: PartPose | null, to: PartPose | null, u: number): void {
  const a = from ?? {};
  const b = to ?? {};
  const about = b.about ?? a.about;
  const turnOf = (p: PartPose) => new Quaternion().setFromEuler(new Euler(...(p.turn ?? [0, 0, 0])));
  const scaleOf = (p: PartPose) => (typeof p.scale === "object" ? new Vector3(...p.scale) : new Vector3().setScalar(p.scale ?? 1));
  const pivot = new Vector3(...(about ?? [0, 0, 0]));
  g.quaternion.slerpQuaternions(turnOf(a), turnOf(b), u);
  g.scale.lerpVectors(scaleOf(a), scaleOf(b), u);
  const shift = new Vector3(...(a.at ?? [0, 0, 0])).lerp(new Vector3(...(b.at ?? [0, 0, 0])), u);
  g.position.copy(pivot).sub(pivot.clone().multiply(g.scale).applyQuaternion(g.quaternion)).add(shift);
}

const ease = (u: number) => u * u * (3 - 2 * u);

function Part({ thing, part, state, layers }: { thing: MadeThing; part: string; state: string; layers: readonly Layer[] }) {
  const ref = useRef<Group>(null);
  const change = useRef({ from: state, to: state, seconds: 0 });
  const flickers = thing.flickers?.includes(part) ?? false;
  const start = useMemo(() => placing(poseOf(thing, state, part)), [thing, part]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    const c = change.current;
    if (state !== c.to) change.current = { from: c.to, to: state, seconds: 0 };
    const now = change.current;
    if (now.from !== now.to) {
      now.seconds += Math.min(rawDt, 1 / 20);
      const u = Math.min(1, now.seconds / Math.max(0.001, statesOf(thing)[now.to]?.seconds ?? CHANGE));
      const from = poseOf(thing, now.from, part);
      const to = poseOf(thing, now.to, part);
      between(g, from, to, ease(u));
      // What comes in is there from the start of the change, and what goes stays until its end.
      g.visible = u < 1 ? !(from?.hidden && to?.hidden) : !to?.hidden;
      if (u === 1) now.from = now.to;
    }
    if (flickers) {
      const t = clock.elapsedTime;
      const lift = 1 + 0.13 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7 + 1.3) + 0.05 * Math.sin(t * 41.3);
      g.scale.set(1 + 0.05 * Math.sin(t * 13.3), lift, 1 + 0.05 * Math.sin(t * 11.1 + 2));
    }
  });
  return (
    <group ref={ref} position={start.at} quaternion={start.turn} scale={start.scale} visible={start.shown}>
      {layers.map((l) => (
        <mesh key={l.surface} geometry={l.geometry} material={materialOf(l.surface)} castShadow={shades(l.surface)} receiveShadow={shades(l.surface)} renderOrder={shades(l.surface) ? 0 : 1} />
      ))}
    </group>
  );
}

/** A made thing at its own size, its base at the origin, in `state`: one of its own, or the one it starts in for any other. */
export function Made({ thing, state }: { thing: MadeThing; state?: string }) {
  const parts = useMemo(() => {
    const byPart = new Map<string, Layer[]>();
    for (const l of layersOf(thing)) byPart.set(l.part, [...(byPart.get(l.part) ?? []), l]);
    return [...byPart];
  }, [thing]);
  const now = shownState(thing, state);
  return (
    <>
      {parts.map(([part, layers]) => (
        <Part key={part} thing={thing} part={part} state={now} layers={layers} />
      ))}
    </>
  );
}
