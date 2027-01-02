import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, Group, Mesh, type Object3D } from "three";
import { live } from "../lib/atmosphere";
import type { LevelModule } from "../lib/level/contract";
import { landOf } from "../lib/level/landscape/land";
import { MELTING, runnel, runOf, startOf, type Water } from "../lib/level/melting";
import type { Vec3 } from "../lib/traversal/body";
import { Lit, type Fallen } from "./gpu/lit";
import { ease, ownOf, tsl, type N } from "./gpu/tsl";
import { readNoise } from "./landscape/patterns";

const { Fn, abs, attribute, diffuseColor, dot, exp, float, length, materialColor, min, mix, normalView, normalize, positionGeometry, positionViewDirection, pow, property, vec2, vec3, vec4 } = tsl;

// The water of those who have melted in a staged moment: a puddle where each stood, a run of it over the
// ground, and rings where it comes into the water that takes it. ../lib/level/melting.ts has the
// rules, and ./ice.ts draws the figure until it has sunk. Everything here goes by the moment's clock, so
// it lasts as long under reduced motion.

/** One that melts now: who, where it stood, and how far it has turned. */
export interface Melts {
  id: string;
  from: Vec3;
  water: Water;
}

/** Steps along a run, and points across it. */
const ALONG = 30;
const ACROSS = 5;
/** How far off the ground a run lies, thick as it is. */
const OVER = 0.022;
/** How far the rings spread, in metres. */
const SPREAD = 1.5;

/** How far one's water has run now, in shares of its way, which its run and its rings are drawn by. */
interface Runs {
  front: number;
  tail: number;
  /** How wide the puddle is, and where along the way it starts. */
  swell: number;
  start: number;
  /** Seconds, for its ripples. */
  time: number;
  /** Seconds since it came to the water. */
  since: number;
  sky: Color;
  sun: Color;
}
const dry = (): Runs => ({ front: 0, tail: 0, swell: 0, start: 0, time: 0, since: -1, sky: new Color(), sun: new Color() });
const running = new WeakMap<Object3D, Runs>();
const DRY = dry();
const its = (what: keyof Runs): N => ownOf(DRY[what], (thing) => running.get(thing)?.[what]);
const u = { front: its("front"), tail: its("tail"), swell: its("swell"), start: its("start"), time: its("time"), since: its("since"), sky: its("sky"), sun: its("sun") };
const kept = (name: string): N => property("float", name);

const once = <T,>(make: () => T): (() => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};

/** Water that runs: clear, rounded at its edges, and quick with light where it ripples. All of it is one material, whoever's it is. */
export const runMaterial = once(() => {
  const m = new Lit({ color: "#2f4a52", roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.name = "melt-run";
  // Along it, across it from -1 to 1, and half as wide as it is there, in metres.
  const run: N = attribute("run", "vec3");
  const at: N = positionGeometry.xz;
  const [edge, thick, lost] = [kept("meltEdge"), kept("meltThick"), kept("meltLost")];
  m.colorNode = Fn(() => {
    const ragged: N = readNoise(at.mul(9)).sub(0.5).mul(0.05).toVar();
    const into: N = min(u.front.sub(run.x).add(ragged).div(0.05), run.x.sub(u.tail).add(ragged).div(0.09)).toVar();
    // The puddle widens as the body comes down into it, and narrows as it runs out.
    const puddle = ease(u.start, u.start.add(0.16), run.x).oneMinus();
    const wide = mix(1, u.swell, puddle).mul(into.clamp(0, 1));
    const side = abs(run.y).add(ragged.mul(0.9));
    edge.assign(wide.sub(side).mul(run.z));
    thick.assign(ease(0, 0.05, edge).mul(ease(0, 0.6, into)));
    thick.lessThan(0.01).discard();
    // Where it has come over the water it is lost in it.
    lost.assign(ease(0.8, 0.97, run.x).oneMinus());
    return vec4(materialColor.rgb, thick.mul(0.34).mul(lost));
  })();
  m.after.push(({ reflectedLight, sun }: Fallen) => {
    const flow: N = vec2(run.x.mul(16).sub(u.time.mul(3.4)), run.y.mul(1.6)).toVar();
    const across: N = flow.yx.mul(1.7).toVar();
    const tip: N = vec2(readNoise(flow.add(0.15)).sub(readNoise(flow.sub(0.15))), readNoise(across.add(4.2)).sub(readNoise(across.add(3.8)))).add(readNoise(at.mul(31).sub(u.time.mul(2))).sub(0.5).mul(0.5)).toVar();
    const over: N = normalize(normalView.add(vec3(tip.x, 0, tip.y).mul(0.8))).toVar();
    const glance: N = pow(dot(over, positionViewDirection).clamp(0, 1).oneMinus(), 2).toVar();
    const lip: N = ease(0, 0.055, edge).oneMinus().toVar();
    const glint: N = (sun ? pow(dot(over, normalize(sun.way.add(positionViewDirection))).clamp(0, 1), 40) : float(0)).toVar();
    reflectedLight.indirectDiffuse.addAssign(u.sky.mul(glance.mul(0.4).add(0.02).add(lip.mul(0.16))).add(u.sun.mul(min(glint.mul(0.7), 0.6))));
    diffuseColor.a.assign(diffuseColor.a.add(thick.mul(lost).mul(glance.mul(0.3).add(lip.mul(0.25)).add(glint.mul(0.5)))).clamp(0, 1));
  });
  return m;
});

/** Rings on a water: the light and the dark side of each low wave, going out from where it came in. All of them are one material. */
export const ringMaterial = once(() => {
  const m = new Lit({ color: "#1d2b30", roughness: 0.25, transparent: true, depthWrite: false });
  m.name = "melt-rings";
  const at: N = positionGeometry.xy;
  const slope = kept("meltSlope");
  m.colorNode = Fn(() => {
    const far: N = length(at).mul(readNoise(at.mul(2.2).add(u.since.mul(0.3))).sub(0.5).mul(0.22).add(1)).toVar();
    // No ring is whole: it is lost in the water's own ripples here and there.
    const whole = ease(0.3, 0.7, readNoise(at.mul(3.4).add(vec2(7, u.since.mul(-0.6)))));
    slope.assign(0);
    for (let i = 0; i < 3; i++) {
      // None before its time: its strength is nothing then.
      const t: N = u.since.sub(i * 0.55).toVar();
      const out = t.mul(0.62).div(t.mul(0.16).add(1)).add(0.06);
      const x: N = far.sub(out).div(t.mul(0.02).add(0.045)).toVar();
      slope.addAssign(x.mul(exp(x.mul(x).negate())).mul(exp(t.mul(-0.75))).mul(ease(0, 0.15, t)));
    }
    // Where it runs in, the water is broken for as long as it does.
    const broken = ease(0.05, 0.4, far).oneMinus().mul(ease(0, 0.15, u.since)).mul(ease(0.9, 1.9, u.since).oneMinus());
    slope.addAssign(broken.mul(0.9).mul(readNoise(at.mul(22).add(vec2(u.since.mul(5), u.since.mul(-3)))).sub(0.5)));
    slope.mulAssign(mix(whole, 1, 0.12));
    const seen: N = abs(slope).mul(1.5).clamp(0, 1).mul(ease(SPREAD * 0.75, SPREAD, far).oneMinus()).toVar();
    seen.lessThan(0.004).discard();
    return vec4(materialColor.rgb, seen.mul(0.6));
  })();
  m.emissiveNode = u.sky.mul(0.7).mul(ease(0, 0.35, slope));
  return m;
});

/** A run's shape: its points, what its material asks of each, and its faces. */
function stretchOf(at: number[], run: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute("run", new BufferAttribute(new Float32Array(run), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** What is drawn of a run and of its rings, whose shapes are `g` and `ring`. */
function drawnOf(g: BufferGeometry, ring: BufferGeometry): [Mesh, Mesh] {
  const [run, rings] = [new Mesh(g, runMaterial()), new Mesh(ring, ringMaterial())];
  run.renderOrder = rings.renderOrder = 3;
  return [run, rings];
}

/** A run and its rings that nobody sees, to have their shaders made before anybody melts (./gpu/standIns.ts). */
export const sampleMeltwater = (): Mesh[] => drawnOf(stretchOf([0, 0, 0], [0, 0, 0], [0, 0, 0]), new CircleGeometry(SPREAD, 3));

/** What is drawn for one: its run and its rings. Made as it begins to melt. */
class Stream {
  readonly group = new Group();
  private readonly now = dry();
  private readonly geometries: BufferGeometry[] = [];

  constructor({ from, water }: Melts, height: (x: number, z: number, near: number) => number) {
    const to = water.to!;
    const surface = to.y ?? from.y;
    const runs = runnel(from, to, ALONG);
    this.now.start = startOf(runs, from);
    const [at, run, index]: [number[], number[], number[]] = [[], [], []];
    runs.forEach((r, i) => {
      for (let j = 0; j < ACROSS; j++) {
        const t = (j / (ACROSS - 1)) * 2 - 1;
        // Wider than the water ever is, so that its edge is the shader's.
        const wide = r.half * 1.15 * t;
        const [x, z] = [r.x + r.side.x * wide, r.z + r.side.z * wide];
        at.push(x, Math.max(height(x, z, from.y), surface - 0.012) + OVER, z);
        run.push(r.s, t * 1.15, r.half);
        if (i < ALONG && j < ACROSS - 1) {
          const k = i * ACROSS + j;
          index.push(k, k + ACROSS, k + 1, k + 1, k + ACROSS, k + ACROSS + 1);
        }
      }
    });
    const g = stretchOf(at, run, index);
    // Whichever way round it was laid, its top is up. Its first points lie on one spot and say nothing of it.
    const n = g.getAttribute("normal") as BufferAttribute;
    let up = 0;
    for (let i = 0; i < n.count; i++) up += n.getY(i);
    if (up < 0) {
      for (let i = 0; i < n.array.length; i++) n.array[i]! *= -1;
      for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1]!, index[i]!];
      g.setIndex(index);
    }
    const ring = new CircleGeometry(SPREAD, 40);
    this.geometries.push(g, ring);
    const [water3, rings] = drawnOf(g, ring);
    for (const drawn of [water3, rings]) running.set(drawn, this.now);
    rings.rotation.x = -Math.PI / 2;
    rings.position.set(to.x, surface + 0.012, to.z);
    this.group.add(water3, rings);
  }

  show({ water }: Melts): void {
    const { sunk, tail, front } = runOf(water.melt);
    const { now } = this;
    now.front = now.start + (1.06 - now.start) * front + 0.14 * Math.min(1, sunk * 2);
    now.tail = -0.1 + 1.2 * tail;
    now.swell = Math.min(1, sunk * 1.7) * (1 - 0.6 * tail);
    now.time = water.since + 10;
    now.since = water.since;
    now.sky.copy(live.skyHorizon).lerp(live.skyTop, 0.4);
    now.sun.copy(live.keyColor);
    const [runs, rings] = this.group.children;
    runs!.visible = sunk > 0.02 && water.melt < 1;
    rings!.visible = water.since > 0 && water.since < MELTING.rings + 1;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const drawn of this.group.children) drawn.dispose();
    for (const g of this.geometries) g.dispose();
  }
}

/** The water of everyone who melts now. `melts` is read each frame. `ground` is how high the ground is that someone `near` a height stands on. */
export function Meltwater({ module, melts, ground }: { module: LevelModule; melts: () => readonly Melts[]; ground: (x: number, z: number, near: number) => number }) {
  const group = useRef<Group>(null);
  const streams = useMemo(() => new Map<string, Stream>(), []);
  useFrame(() => {
    const now = melts().filter((m) => m.water.to !== null);
    for (const [id, s] of streams) {
      if (now.some((m) => m.id === id)) continue;
      s.dispose();
      streams.delete(id);
    }
    if (now.length === 0) return;
    const land = landOf(module);
    // The land as it is drawn, which goes a little up and down from what is walked on.
    const height = (x: number, z: number, near: number) => (land && !land.gap(x, z) ? land.height(x, z) : ground(x, z, near));
    for (const m of now) {
      let s = streams.get(m.id);
      if (!s) {
        s = new Stream(m, height);
        streams.set(m.id, s);
        group.current?.add(s.group);
      }
      s.show(m);
    }
  });
  return <group ref={group} />;
}
