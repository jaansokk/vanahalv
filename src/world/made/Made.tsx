import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { layersOf, poseOf, shownState, statesOf, type Layer } from "../../lib/made/catalogue";
import type { MadeThing } from "../../lib/made/contract";
import { changeOf, during, placing, stirred, type Change, type Placing } from "../../lib/made/moving";
import { castTogether, type Casting } from "../castTogether";
import { SURFACES } from "../../lib/made/surfaces";
import { materialOf, shaded, shades } from "./materials";
import { stepWater } from "./water";

// A made thing or place, drawn in its own surfaces: each part a group that goes to where the
// asset's state has it, over the seconds that state takes, and stays there. What it is made of and
// where its parts go is the asset's own data (../../lib/made).

/** How long a change of state takes when its state doesn't say, in seconds. */
const CHANGE = 0.6;

/** How long a part takes to stir as much as its state says, once it is in it, in seconds. */
const STIRS_IN = 0.4;
const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** How each part of each thing casts its shadow, worked out once, and shared as its geometry is. */
const castings = new Map<string, readonly Casting[]>();
function castingsOf(thing: MadeThing, part: string, layers: readonly Layer[]): readonly Casting[] {
  const key = `${thing.id}|${part}`;
  const hit = castings.get(key);
  if (hit) return hit;
  const made = castTogether(layers.map((l) => ({ geometry: l.geometry, material: materialOf(l.surface), casts: shades(l.surface) })));
  castings.set(key, made);
  return made;
}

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
  // Whether it stirs in any state: most things don't, and then nothing is asked each frame.
  const stirs = useMemo(() => Object.values(statesOf(thing)).some((s) => s.stirs?.[part]) && !prefersReducedMotion(), [thing, part]);
  const been = useRef(0);
  const water = useMemo(() => layers.some((l) => SURFACES[l.surface].water !== undefined), [layers]);
  const still = useMemo(() => prefersReducedMotion(), []);
  const start = useMemo(() => placing(poseOf(thing, state, part)), [thing, part]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    if (water) stepWater(clock.elapsedTime, still);
    if (state !== shownIn.current) {
      const now = { at: g.position.clone(), turn: g.quaternion.clone(), scale: g.scale.clone(), shown: g.visible };
      const to = statesOf(thing)[state];
      const takes = Math.max(0.001, to?.takes?.[part] ?? to?.seconds ?? CHANGE);
      change.current = { ...changeOf(now, poseOf(thing, shownIn.current, part), poseOf(thing, state, part)), seconds: 0, takes };
      shownIn.current = state;
    }
    const c = change.current;
    if (c) {
      c.seconds += Math.min(rawDt, 1 / 20);
      const u = Math.min(1, c.seconds / c.takes);
      put(g, during(c, ease(u)));
      if (u === 1) change.current = null;
      been.current = 0;
    } else if (stirs) {
      const stir = statesOf(thing)[state]?.stirs?.[part];
      if (stir) {
        been.current += Math.min(rawDt, 1 / 20);
        const pose = poseOf(thing, state, part);
        put(g, stirred(placing(pose), pose, stir, clock.elapsedTime, Math.min(1, been.current / STIRS_IN)));
      }
    }
    if (flickers) {
      const t = clock.elapsedTime;
      const lift = 1 + 0.13 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7 + 1.3) + 0.05 * Math.sin(t * 41.3);
      g.scale.set(1 + 0.05 * Math.sin(t * 13.3), lift, 1 + 0.05 * Math.sin(t * 11.1 + 2));
    }
  });
  const casting = castingsOf(thing, part, layers);
  return (
    <group ref={ref} position={start.at} quaternion={start.turn} scale={start.scale} visible={start.shown}>
      {layers.map((l, i) => (
        <mesh key={l.surface} {...casting[i]!} material={materialOf(l.surface)} receiveShadow={shaded(l.surface)} renderOrder={shades(l.surface) ? 0 : 1} />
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
