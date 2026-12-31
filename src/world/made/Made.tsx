import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Euler, Matrix4, Quaternion, Vector3, type Group, type InstancedMesh } from "three";
import { kindsOf, layersOf, poseOf, shownState, statesOf, type Layer } from "../../lib/made/catalogue";
import type { Before, MadeThing, Swarm } from "../../lib/made/contract";
import { changeOf, cranked, placing, stirred, swarming, under, type Change, type Placing } from "../../lib/made/moving";
import { boredAt } from "../../lib/level/work";
import { playerState } from "../input";
import { castTogether, type Casting } from "../castTogether";
import { SURFACES } from "../../lib/made/surfaces";
import { sourceShares } from "../sourceGlow";
import { lightMaterial, materialOf, shaded, shades, shine } from "./materials";
import { stepWater } from "./water";

// A made thing or place, drawn in its own surfaces: each part a group that goes to where the
// asset's state has it, over the seconds that state takes, and stays there. What it is made of and
// where its parts go is the asset's own data (../../lib/made).

/** How long a change of state takes when its state doesn't say, in seconds. */
const CHANGE = 0.6;

/** How long after a restart what stands otherwise there is put so at once, in milliseconds: under the veil. */
const RESTARTS = 300;
/** How long a part takes to stir as much as its state says, once it is in it, in seconds. */
const STIRS_IN = 0.4;
/** How near a thing's own place is to where she bores for it to be what she turns, in metres. */
const CRANKED_NEAR = 1.2;
const place = new Vector3();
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

function Part({ thing, part, state, layers, glowsWith }: { thing: MadeThing; part: string; state: string; layers: readonly Layer[]; glowsWith?: string }) {
  const ref = useRef<Group>(null);
  const shownIn = useRef(state);
  const change = useRef<(Change & { seconds: number; takes: number; light: number }) | null>(null);
  const flickers = thing.flickers?.includes(part) ?? false;
  // Whether it stirs in any state: most things don't, and then nothing is asked each frame.
  const stirs = useMemo(() => Object.values(statesOf(thing)).some((s) => s.stirs?.[part]) && !prefersReducedMotion(), [thing, part]);
  const been = useRef(0);
  const water = useMemo(() => layers.some((l) => SURFACES[l.surface].water !== undefined), [layers]);
  const still = useMemo(() => prefersReducedMotion(), []);
  const start = useMemo(() => placing(poseOf(thing, state, part)), [thing, part]); // eslint-disable-line react-hooks/exhaustive-deps
  // The light it lays over things is its own, since the same surface may be dimmed otherwise elsewhere.
  const lights = useMemo(() => new Map(layers.filter((l) => SURFACES[l.surface].lightens).map((l) => [l.surface, lightMaterial(l.surface)])), [layers]);
  useEffect(() => () => lights.forEach((m) => m.dispose()), [lights]);
  const lit = useRef(poseOf(thing, state, part)?.light ?? 1);
  // What she turns with her hands goes with them, on top of where its state has it.
  const crank = thing.cranked?.part === part ? thing.cranked : null;
  const lies = useRef(start);
  const turned = useRef(0);
  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    if (water) stepWater(clock.elapsedTime, still);
    if (state !== shownIn.current) {
      const now = crank ? lies.current : { at: g.position.clone(), turn: g.quaternion.clone(), scale: g.scale.clone(), shown: g.visible };
      const to = statesOf(thing)[state];
      const atOnce = performance.now() - playerState.restartedAt < RESTARTS;
      const takes = atOnce ? 0.001 : Math.max(0.001, to?.takes?.[part] ?? to?.seconds ?? CHANGE);
      const [was, goes] = [shownIn.current, to?.goes?.[part]];
      // A way of its own begins where the state before had it, so not in the middle of a change.
      const way = goes && !change.current && goes(0, was) ? { goes: (u: number) => goes(u, was) } : {};
      change.current = { ...changeOf(now, poseOf(thing, was, part), poseOf(thing, state, part)), ...way, seconds: atOnce ? 0 : -(to?.waits?.[part] ?? 0), takes, light: lit.current };
      shownIn.current = state;
    }
    const c = change.current;
    if (c) {
      c.seconds += Math.min(rawDt, 1 / 20);
      // Until it sets off it is as it was.
      if (c.seconds >= 0) {
        const u = Math.min(1, c.seconds / c.takes);
        lies.current = under(c, u);
        put(g, lies.current);
        if (lights.size > 0) lit.current = c.light + ((poseOf(thing, state, part)?.light ?? 1) - c.light) * ease(u);
        if (u === 1) change.current = null;
      }
      been.current = 0;
    } else if (stirs) {
      const stir = statesOf(thing)[state]?.stirs?.[part];
      if (stir) {
        been.current += Math.min(rawDt, 1 / 20);
        const pose = poseOf(thing, state, part);
        put(g, stirred(placing(pose), pose, stir, clock.elapsedTime, Math.min(1, been.current / STIRS_IN)));
      }
    }
    if (crank) {
      const { bores } = playerState;
      const by = bores && g.parent!.getWorldPosition(place).distanceTo(bores.at as Vector3) < CRANKED_NEAR ? boredAt(bores.t) : 0;
      if (by !== 0 || turned.current !== 0) put(g, cranked(lies.current, crank, by));
      turned.current = by;
    }
    for (const m of lights.values()) shine(m, lit.current * (glowsWith === undefined ? 1 : (sourceShares.get(glowsWith) ?? 0)));
    if (flickers) {
      const t = clock.elapsedTime;
      const lift = 1 + 0.13 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7 + 1.3) + 0.05 * Math.sin(t * 41.3);
      g.scale.set(1 + 0.05 * Math.sin(t * 13.3), lift, 1 + 0.05 * Math.sin(t * 11.1 + 2));
    }
  });
  const casting = castingsOf(thing, part, layers);
  return (
    // By its name it can be moved apart from the rest (../LevelWorld.tsx `Gliding`).
    <group name={part}>
      <group ref={ref} position={start.at} quaternion={start.turn} scale={start.scale} visible={start.shown}>
        {layers.map((l, i) => (
          <mesh key={l.surface} {...casting[i]!} material={lights.get(l.surface) ?? materialOf(l.surface)} receiveShadow={shaded(l.surface)} renderOrder={shades(l.surface) ? 0 : 1} />
        ))}
      </group>
    </group>
  );
}

/** One kind of the pieces of a thing's swarm: all of them drawn at once, each where it is by now. */
function Pieces({ thing, swarm, kind, kinds, state, layer }: { thing: MadeThing; swarm: Swarm; kind: number; kinds: number; state: string; layer: Omit<Layer, "part"> }) {
  const ref = useRef<InstancedMesh>(null);
  const mine = useMemo(() => Array.from({ length: Math.ceil((swarm.count - kind) / kinds) }, (_, n) => kind + n * kinds), [swarm, kind, kinds]);
  const now = useRef({ state, seconds: Infinity, from: null as Placing[] | null, was: null as Before | null, stood: null as Matrix4 | null, drawn: false });
  const still = useMemo(() => prefersReducedMotion(), []);
  useFrame((_, rawDt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const n = now.current;
    const takes = Math.max(0.001, statesOf(thing)[state]?.seconds ?? CHANGE);
    // As it is first seen it is long since in its state, except one they never come to rest in.
    if (n.seconds === Infinity && n.state === state) n.seconds = Math.max(takes, Number.isFinite(swarm.moving?.[state]) ? swarm.moving![state]! : 0);
    if (n.state !== state) {
      const [was, took, seconds] = [n.state, statesOf(thing)[n.state]?.seconds ?? CHANGE, n.seconds === Infinity ? 0 : n.seconds];
      n.from = mine.map((i, k) => swarming(swarm, i, n.from?.[k] ?? null, was, seconds, took, n.was));
      n.was = null;
      Object.assign(n, { state, seconds: 0, drawn: false });
      if (swarm.goes) {
        // It may have been put elsewhere with that. Its pieces are still where they were, unless that is far off.
        mesh.updateWorldMatrix(true, false);
        moved.copy(mesh.matrixWorld).invert().multiply(n.stood ?? mesh.matrixWorld).decompose(place, turned, sized);
        if (place.length() > FAR) n.from = null;
        else {
          n.from.forEach((p) => {
            p.at.applyMatrix4(moved);
            p.turn.premultiply(turned);
          });
          if (seconds >= took) n.was = { state: was, seconds, at: place.toArray(), yaw: facing.setFromQuaternion(turned, "YXZ").y };
        }
        if (!n.from) n.seconds = takes;
      }
    }
    if (swarm.goes) (n.stood ??= new Matrix4()).copy(mesh.matrixWorld);
    const lasts = Math.max(takes, swarm.moving?.[state] ?? 0);
    const moves = n.seconds < (still ? takes : lasts);
    mesh.visible = n.seconds < takes ? true : swarm.shownIn.includes(state);
    if (!mesh.visible || (!moves && n.drawn)) return;
    n.seconds += Math.min(rawDt, 1 / 20);
    // Under reduced motion they come to where the state would have them in the end, and stay there.
    const seconds = still && Number.isFinite(lasts) ? Math.max(n.seconds, lasts) : still ? Math.min(n.seconds, takes) : n.seconds;
    mine.forEach((i, k) => {
      const { at, turn, scale } = swarming(swarm, i, n.from?.[k] ?? null, state, seconds, takes, n.was);
      mesh.setMatrixAt(k, placed.compose(at, turn, scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
    n.drawn = !moves;
  });
  // Bounds of its own would be the first place's, and it goes far from there.
  return <instancedMesh ref={ref} args={[layer.geometry, materialOf(layer.surface), mine.length]} frustumCulled={false} castShadow={shades(layer.surface)} receiveShadow={shaded(layer.surface)} visible={false} />;
}
const [placed, moved] = [new Matrix4(), new Matrix4()];
const [turned, sized, facing] = [new Quaternion(), new Vector3(), new Euler()];
/** How far off a swarm may be put for its pieces to go there, in metres: further, as after a return, they are there at once. */
const FAR = 8;

/** A made thing at its own size, its base at the origin, in `state`: one of its own, or the one it starts in for any other. The light it lays over things shines with the level's light source `glowsWith`, if it names one. */
export function Made({ thing, state, glowsWith }: { thing: MadeThing; state?: string; glowsWith?: string }) {
  const parts = useMemo(() => {
    const byPart = new Map<string, Layer[]>();
    for (const l of layersOf(thing)) byPart.set(l.part, [...(byPart.get(l.part) ?? []), l]);
    return [...byPart];
  }, [thing]);
  const now = shownState(thing, state);
  return (
    <>
      {parts.map(([part, layers]) => (
        <Part key={part} thing={thing} part={part} state={now} layers={layers} glowsWith={glowsWith} />
      ))}
      {thing.swarm && kindsOf(thing).map((l, kind, all) => <Pieces key={kind} thing={thing} swarm={thing.swarm!} kind={kind} kinds={all.length} state={now} layer={l} />)}
    </>
  );
}
