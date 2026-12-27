import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { layersOf, poseOf, shownState, statesOf, type Layer } from "../../lib/made/catalogue";
import type { MadeThing } from "../../lib/made/contract";
import { changeOf, during, placing, type Change, type Placing } from "../../lib/made/moving";
import { materialOf, shades } from "./materials";

// A made thing or place, drawn in its own surfaces: each part a group that goes to where the
// asset's state has it, over the seconds that state takes, and stays there. What it is made of and
// where its parts go is the asset's own data (../../lib/made).

/** How long a change of state takes when its state doesn't say, in seconds. */
const CHANGE = 0.6;

/** Puts a part's group where `p` says. */
function put(g: Group, p: Placing): void {
  g.position.copy(p.at);
  g.quaternion.copy(p.turn);
  g.scale.copy(p.scale);
  g.visible = p.shown;
}

const ease = (u: number) => u * u * (3 - 2 * u);

function Part({ thing, part, state, layers }: { thing: MadeThing; part: string; state: string; layers: readonly Layer[] }) {
  const ref = useRef<Group>(null);
  const shownIn = useRef(state);
  const change = useRef<(Change & { seconds: number; takes: number }) | null>(null);
  const flickers = thing.flickers?.includes(part) ?? false;
  const start = useMemo(() => placing(poseOf(thing, state, part)), [thing, part]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    if (state !== shownIn.current) {
      const now = { at: g.position.clone(), turn: g.quaternion.clone(), scale: g.scale.clone(), shown: g.visible };
      const takes = Math.max(0.001, statesOf(thing)[state]?.seconds ?? CHANGE);
      change.current = { ...changeOf(now, poseOf(thing, shownIn.current, part), poseOf(thing, state, part)), seconds: 0, takes };
      shownIn.current = state;
    }
    const c = change.current;
    if (c) {
      c.seconds += Math.min(rawDt, 1 / 20);
      const u = Math.min(1, c.seconds / c.takes);
      put(g, during(c, ease(u)));
      if (u === 1) change.current = null;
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
