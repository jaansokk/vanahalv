import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Euler, Matrix4, Mesh, Quaternion, Vector3, type Group, type Material } from "three";
import { borneIn, everBorne, HANDS_S } from "../lib/level/bearing";
import type { Id, LevelModule, ObjectDef, ObjectState, WorldState } from "../lib/level/contract";
import { findThing, madeId, shownState } from "../lib/made/catalogue";
import { inGlow } from "./glow";
import { willWear } from "./gpu/standIns";
import { bearers, HANDS_LATE, handsNow } from "./inHands";
import { playerState } from "./input";
import { carry, ObjectBody, PUT } from "./LevelWorld";
import { seeThrough, showsBy } from "./seeThrough";

// The things that companions bear in their hands (../lib/level/bearing.ts), wherever they are now: in
// somebody's hands, in Elli's, or where they lie. Each is one drawing all the while, so that a
// change of its own, as coals tipped out of a shirt, goes on while it changes hands, and it goes from
// the one place to the other without a jump. Drawn after everything that moves whoever has it.

const DEG = Math.PI / 180;
/** How long after a restart it is at once where the world then has it, in milliseconds: under the veil. */
const RESTARTS = 300;
const UP = new Vector3(0, 1, 0);
const ease = (u: number) => u * u * (3 - 2 * u);
const [at, size] = [new Vector3(), new Vector3()];
const turn = new Quaternion();
const world = new Matrix4();
const facing = new Euler();

/** Shows what is under `g` as far as whoever bears it shows, in see-through materials while it is less than all. `faded` has what wears them, and its own. */
function fadeWith(g: Group, shown: number, faded: Map<Mesh, Material>): void {
  if (shown < 1 && faded.size === 0)
    g.traverse((o) => {
      if (!(o instanceof Mesh) || Array.isArray(o.material)) return;
      faded.set(o, o.material as Material);
      o.material = seeThrough(o.material as Material);
    });
  if (shown < 1) for (const [mesh, own] of faded) showsBy(mesh, own.opacity * shown);
  else {
    for (const [mesh, own] of faded) if (mesh.material === seeThrough(own)) mesh.material = own;
    faded.clear();
  }
}

/** Which of a made thing's own states `def` is drawn in while it is in `state`. */
const madeIn = (def: ObjectDef, state: string): string | null => {
  const id = def.asset ? madeId(def.asset) : null;
  return id === null ? null : shownState(findThing(id)!, state);
};

const HandedThing = memo(function HandedThing({ module, def, state }: { module: LevelModule; def: ObjectDef; state: ObjectState }) {
  const ref = useRef<Group>(null);
  const home = useRef<Group>(null);
  /** Who had it when it was last drawn, "" for nobody, and null when it wasn't. */
  const had = useRef<string | null>(null);
  const way = useRef({ since: Infinity, at: new Vector3(), turn: new Quaternion() });
  const faded = useRef(new Map<Mesh, Material>());
  const placed = useRef(false);
  const was = useRef(state.state);
  const by = borneIn(module, def.id, state.state)?.by ?? null;
  useEffect(() => {
    const [g, own, from] = [ref.current, faded.current, home.current];
    if (g) willWear(g, seeThrough, ...(def.carry ? [inGlow] : []));
    return () => {
      if (g) fadeWith(g, 1, own);
      // From Elli's hand, where React didn't put it, and back to where it did: strict mode goes on with it.
      if (g) from?.add(g);
      handsNow.delete(def.id);
    };
  }, [def]);
  const step = (rawDt: number) => {
    const g = ref.current;
    if (!g) return;
    const bearer = by === null ? undefined : bearers.get(by);
    const { place } = state;
    const shown = place === "gone" ? 0 : by !== null ? (bearer?.object === def.id ? bearer.shown : 0) : def.hiddenIn?.includes(state.state) ? 0 : 1;
    g.visible = shown > 0.01;
    if (!g.visible) {
      had.current = null;
      handsNow.delete(def.id);
      return;
    }
    fadeWith(g, shown, faded.current);
    const has = by ?? (place === "carried" ? "her" : "");
    if (by === null && place === "carried") {
      // Elli's own hands take it as they do anything.
      if (had.current !== has) placed.current = false;
      placed.current = carry(g, placed.current);
      had.current = has;
      handsNow.delete(def.id);
      return;
    }
    // Where it is in the world now, before it goes to where it is to be.
    g.updateWorldMatrix(true, false);
    if (had.current !== null && had.current !== has) {
      way.current.since = 0;
      g.matrixWorld.decompose(way.current.at, way.current.turn, size);
    }
    if (g.parent !== home.current) home.current!.add(g);
    if (by !== null) {
      bearer!.figure.updateWorldMatrix(true, false);
      world.multiplyMatrices(bearer!.figure.matrixWorld, bearer!.at).decompose(at, turn, size);
    } else {
      const { x, y = 0, z } = place as { x: number; y?: number; z: number };
      at.set(x, y, z);
      turn.setFromAxisAngle(UP, state.yaw * DEG);
    }
    const from = way.current;
    if (from.since < HANDS_S && (from.at.distanceTo(at) > PUT || performance.now() - playerState.restartedAt < RESTARTS)) from.since = Infinity;
    from.since += Math.min(rawDt, 1 / 20);
    const goes = from.since < HANDS_S;
    if (goes) {
      const u = ease(from.since / HANDS_S);
      at.lerpVectors(from.at, at, u);
      turn.slerpQuaternions(from.turn, turn, u);
    }
    had.current = has;
    g.position.copy(at);
    g.quaternion.copy(turn);
    if (by !== null || goes) handsNow.set(def.id, { x: at.x, y: at.y, z: at.z, yaw: facing.setFromQuaternion(turn, "YXZ").y, shown });
    else handsNow.delete(def.id);
  };
  // What the world changes with it is drawn so before the next frame, and so is this. It waits for that frame in a
  // companion's hands, and where it comes in another state of its own, as its parts go there only then.
  useLayoutEffect(() => {
    if (by === null && (had.current !== null || madeIn(def, was.current) === madeIn(def, state.state))) step(0);
  }, [state, by]);
  useFrame((_, rawDt) => {
    was.current = state.state;
    step(rawDt);
  }, HANDS_LATE);
  return (
    <group ref={home}>
      <group ref={ref} visible={false}>
        <ObjectBody def={def} state={state.state} carried />
      </group>
    </group>
  );
});

/** Everything of the level's that a companion ever bears, where `world` has it. What it blocks where it lies is with the other objects (./LevelWorld.tsx). */
export function HandedThings({ module, world }: { module: LevelModule; world: WorldState }) {
  const ids: ReadonlySet<Id> = useMemo(() => everBorne(module), [module]);
  return (
    <>
      {(module.objects ?? []).map((def) => ids.has(def.id) && <HandedThing key={def.id} module={module} def={def} state={world.objects[def.id]!} />)}
    </>
  );
}
