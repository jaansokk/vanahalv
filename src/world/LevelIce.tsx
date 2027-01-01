import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color, Vector2, Vector3, Vector4 } from "three";
import type { Id, LevelModule, ShapeDef } from "../lib/level/contract";
import { LAND_KINDS } from "../lib/level/landscape/contract";
import { landOf, type Land } from "../lib/level/landscape/land";
import { drawsIn, outOf } from "../lib/level/landscape/mesh";
import { hash2 } from "../lib/level/landscape/patterns";
import { MIRRORS, edgePoint, iceOf, type Ice } from "../lib/traversal/ice";
import { Lit } from "./gpu/lit";
import { ease, hash2 as hash2At, tsl, type N } from "./gpu/tsl";
import { groundMaterial } from "./landscape/groundMaterial";
import { readNoise } from "./landscape/patterns";
import { sourceShares, sourceSpots } from "./sourceGlow";
import { skyGivenBack } from "./water";

const {
  Fn, If, abs, attribute, cameraPosition, dot, exp, float, floor, fwidth, length, max, mix, normalize, positionGeometry, pow, property, select, sin, step, uniform, vec2, vec3, vec4,
} = tsl;

// Level ice, as a frozen puddle: one flat sheet with the ragged edge the rules have it end at
// (../lib/traversal/ice.ts), dark and half clear, with a pale rim, bubbles, a few cracks and snow blown over
// it, all drawn in its shader. It lies below the snow round it: a low lip of the land's own material
// runs along its edge. The light sources it names are given back as soft upright streaks, worked out in
// the same shader from where each is and how it shines now, so nothing of the scene is drawn twice.

/** Trial values, in metres. */
const LOOKS = {
  /** How far over its shape's top it is drawn, so that the land under it never shows through. */
  over: 0.003,
  /** How high the snow's lip stands over it, and how high that of other ground. */
  lip: 0.024,
  low: 0.005,
  /** The lip's rows: how far out from the edge each lies, and its share of the lip's height. The last runs into the land. */
  rows: [[-0.05, -0.3], [0.025, 0.7], [0.08, 1], [0.19, 0.5]] as const,
  ends: 0.36,
  /** How far apart the points of its edge are. */
  apart: 0.11,
  /** Half the width of a source with nothing drawn that glows with it, and the least and most of any. */
  wide: 0.1,
  widest: [0.05, 0.4] as const,
  /** The strength of a source that is given back as bright as it can be. */
  full: 6,
} as const;

const SNOW = LAND_KINDS.indexOf("snow");
const TAU = Math.PI * 2;

/** The points of its edge, one after another round it, about as far apart as `LOOKS.apart`. */
function edgeOf(ice: Ice): { x: number; z: number }[] {
  const fine = Array.from({ length: 721 }, (_, i) => edgePoint(ice, (i / 720) * TAU));
  const out = [fine[0]!];
  let gone = 0;
  for (let i = 1; i < fine.length; i++) {
    gone += Math.hypot(fine[i]!.x - fine[i - 1]!.x, fine[i]!.z - fine[i - 1]!.z);
    if (gone < LOOKS.apart || i > 716) continue;
    out.push(fine[i]!);
    gone = 0;
  }
  return out;
}

/** The sheet, with how far in from its edge each point lies. */
function sheet(ice: Ice): BufferGeometry {
  const edge = edgeOf(ice);
  const n = edge.length;
  const least = Math.min(ice.half.x, ice.half.z);
  const rings = [1, 0.93, 0.8, 0.5];
  const y = ice.top + LOOKS.over;
  const points: number[] = [];
  const rims: number[] = [];
  for (const k of rings) for (const p of edge) points.push(ice.at.x + (p.x - ice.at.x) * k, y, ice.at.z + (p.z - ice.at.z) * k), rims.push((1 - k) * least);
  points.push(ice.at.x, y, ice.at.z);
  rims.push(least);
  const faces: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)];
    faces.push(a, a + n, b, b, a + n, b + n);
  }
  for (let i = 0; i < n; i++) faces.push((rings.length - 1) * n + i, rings.length * n, (rings.length - 1) * n + ((i + 1) % n));
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(points.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("rim", new BufferAttribute(new Float32Array(rims), 1));
  g.setIndex(faces);
  return g;
}

/** The lip of the land along its edge, with what the land's material asks of each point. */
function lip(ice: Ice, land: Land, peaty: boolean, snowy: boolean): BufferGeometry {
  const edge = edgeOf(ice);
  const n = edge.length;
  const rows = [...LOOKS.rows, [LOOKS.ends, 0] as const];
  const total = n * rows.length;
  const positions = new Float32Array(total * 3);
  const [kindsA, kindsB] = [new Uint8Array(total * 4), new Uint8Array(total * 4)];
  const [peat, snow, way] = [new Float32Array(total * 2), new Float32Array(total * 2), new Float32Array(total * 4)];
  edge.forEach((p, i) => {
    const [a, b] = [edge[(i + n - 1) % n]!, edge[(i + 1) % n]!];
    const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    // Out of it: the edge runs round from +x to +z.
    const [ox, oz] = [(b.z - a.z) / long, -(b.x - a.x) / long];
    const uneven = 0.75 + 0.35 * Math.sin(i * 0.9 + ice.seed) * Math.sin(i * 0.37 + ice.seed * 2);
    rows.forEach(([out, share], r) => {
      const at = r * n + i;
      const [x, z] = [p.x + ox * out, p.z + oz * out];
      const k = land.kinds(x, z);
      const high = (LOOKS.low + (LOOKS.lip - LOOKS.low) * k[SNOW]!) * uneven;
      const y = r === rows.length - 1 ? Math.min(ice.top, land.height(x, z)) - 0.004 : ice.top + high * share;
      positions.set([x, y, z], at * 3);
      for (let j = 0; j < 4; j++) kindsA[at * 4 + j] = Math.round(k[j]! * 255);
      for (let j = 4; j < 7; j++) kindsB[at * 4 + j - 4] = Math.round(k[j]! * 255);
      peat[at * 2] = k[LAND_KINDS.indexOf("peat")]!;
      const road = land.way(x, z);
      snow.set([k[SNOW]!, outOf(road)], at * 2);
      way.set(road ? [road.side, road.half, road.ruts, road.grown] : [60, 1, 0, 0], at * 4);
    });
  });
  const faces: number[] = [];
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)];
    faces.push(a, b, a + n, b, b + n, a + n);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(positions, 3));
  g.setAttribute("kindsA", new BufferAttribute(kindsA, 4, true));
  g.setAttribute("kindsB", new BufferAttribute(kindsB, 4, true));
  if (peaty) g.setAttribute("peat", new BufferAttribute(peat, 2));
  if (snowy) g.setAttribute("snow", new BufferAttribute(snow, 2));
  g.setAttribute("way", new BufferAttribute(way, 4));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

/** Half the width of what is drawn glowing with source `id`, as a window's pane. */
function halfWidth(module: LevelModule, id: Id): number {
  const boxes = [...(module.shapes ?? []), ...(module.objects ?? []).flatMap((o) => o.boxes ?? [])].filter((b) => b.glowsWith === id);
  const wide = boxes.length === 0 ? LOOKS.wide : Math.max(...boxes.map((b) => Math.max(b.size[0], b.size[2]))) / 2;
  return Math.min(LOOKS.widest[1], Math.max(LOOKS.widest[0], wide));
}

/** How many cracks a sheet has. */
const CRACKS = 4;
/** Where the cracks of `ice` run: which way each goes, a unit direction on the ground, and how far off its middle it lies. */
export function cracksOf({ half, seed }: Pick<Ice, "half" | "seed">): { x: number; z: number; off: number }[] {
  return Array.from({ length: CRACKS }, (_, k) => {
    const turn = seed * 1.7 + k * 1.13 + 0.5 * hash2(k, seed);
    return { x: Math.cos(turn), z: Math.sin(turn), off: (hash2(k + 5, seed) - 0.5) * Math.min(half.x, half.z) * 1.5 };
  });
}

/** One sheet's own material: all sheets share its shader, but for how many sources each gives back and whether a leaf lies in it. */
export function iceMaterial(ice: Ice, mirrors: number, leaf?: { x: number; z: number }) {
  const m = new Lit({ roughness: 0.55, metalness: 0 });
  m.name = "ice";
  const uniforms = {
    uMirrorAt: Array.from({ length: mirrors }, () => uniform(new Vector3()) as N),
    uMirror: Array.from({ length: mirrors }, () => uniform(new Vector4()) as N),
  };
  const middle: N = uniform(new Vector2(ice.at.x, ice.at.z));
  const blownBy: N = uniform(ice.seed * 3);
  const cracks: N[] = cracksOf(ice).map(({ x, z, off }) => uniform(new Vector3(x, z, off)));
  const at: N = positionGeometry.xz;
  // How far in from its edge a point lies.
  const rim: N = attribute("rim", "float");
  // Worked out with the colour, which comes first, and read by the roughness and by what it gives back.
  const kept = (type: string, name: string): N => property(type, name);
  const [eye, thin, snow] = [kept("vec3", "iceEye"), kept("float", "iceThin"), kept("float", "iceSnow")];

  m.colorNode = Fn(() => {
    eye.assign(normalize(cameraPosition.sub(positionGeometry)));
    // What lies in the ice and under it is seen through it, a little further along.
    const into: N = eye.xz.negate().div(max(eye.y, 0.25)).toVar();
    const deep: N = at.add(into.mul(0.05)).toVar();
    const broken: N = readNoise(at.mul(3.1).add(4)).mul(0.6).add(readNoise(at.mul(9)).mul(0.4)).toVar();
    const cloud = readNoise(deep.mul(1.35).add(9)).mul(0.65).add(readNoise(deep.mul(4.3).add(2)).mul(0.35));
    const c: N = mix(vec3(0.018, 0.028, 0.041), vec3(0.075, 0.105, 0.135), ease(0.25, 0.8, cloud)).toVar();
    // Paler where it is thin, along its edge.
    thin.assign(ease(0.34, 0.02, rim.add(broken.sub(0.5).mul(0.24))));
    c.assign(mix(c, vec3(0.2, 0.25, 0.3), thin.mul(0.8)));
    // Bubbles held in it, in there where it is thin.
    const b: N = deep.mul(11).toVar();
    const cell: N = floor(b).toVar();
    const off: N = b.sub(cell).sub(0.5).sub(vec2(hash2At(cell.add(3.1)), hash2At(cell.add(17.9))).sub(0.5).mul(0.5)).toVar();
    const size: N = hash2At(cell.add(41)).mul(0.24).add(0.1).toVar();
    const here = step(0.62, hash2At(cell.add(71))).mul(ease(0.46, 0.2, rim)).mul(ease(0.02, 0.07, rim));
    const r: N = length(off).toVar();
    c.addAssign(vec3(0.15, 0.18, 0.2).mul(here).mul(ease(size, size.mul(0.6), r)).mul(ease(size.mul(0.35), size.mul(0.85), r).mul(0.55).add(0.45)));
    // A few cracks right across it, each broken off here and there.
    const cracked: N = float(0).toVar();
    const q: N = at.sub(middle).toVar();
    cracks.forEach((way, n) => {
      const runs: N = dot(q, way.xy).toVar();
      const beside: N = dot(q, vec2(way.y.negate(), way.x)).sub(way.z).add(readNoise(vec2(runs.mul(1.1), n * 7)).sub(0.5).mul(0.34)).add(readNoise(vec2(runs.mul(6), n * 3)).sub(0.5).mul(0.07)).toVar();
      const there: N = ease(0.36, 0.52, readNoise(vec2(runs.mul(0.8).add(20), n * 11))).toVar();
      const half: N = fwidth(beside).mul(0.35).add(0.008).toVar();
      cracked.assign(max(cracked, there.mul(ease(half.mul(1.6), half.mul(0.5), abs(beside))).mul(float(0.012).div(max(half, 0.012)))));
      // The face of the break, going down into it.
      cracked.assign(max(cracked, there.mul(0.2).mul(ease(0.05, 0, abs(beside.sub(0.02))))));
    });
    c.assign(mix(c, vec3(0.42, 0.48, 0.54), cracked.mul(0.8)));
    // Snow blown over it in low tongues, all one way, and lying in along its edge.
    const wind: N = vec2(at.x.mul(0.94).add(at.y.mul(0.34)), at.y.mul(0.94).sub(at.x.mul(0.34))).toVar();
    const blown = readNoise(wind.mul(vec2(0.62, 2.3)).add(blownBy)).mul(0.72).add(readNoise(wind.mul(vec2(2.2, 7))).mul(0.28));
    snow.assign(max(ease(0.56, 0.8, blown).mul(0.8), ease(0.1, 0, rim.add(broken.sub(0.5).mul(0.1)))));
    const white = vec3(0.6, 0.68, 0.76);
    if (!leaf) return vec4(mix(c, white, snow), 1);
    // A leaf frozen in: a pointed oval with its stalk, a little larger than life. No snow stays over it.
    const to: N = at.add(into.mul(0.03)).sub(uniform(new Vector2(leaf.x, leaf.z))).toVar();
    const l: N = vec2(to.x.mul(0.83).add(to.y.mul(0.56)), to.y.mul(0.83).sub(to.x.mul(0.56))).div(0.18).toVar();
    const wide = l.x.mul(l.x).oneMinus().mul(l.x.mul(-0.28).add(1)).mul(0.62).add(sin(l.x.mul(19)).mul(0.05));
    const blade = ease(0.1, -0.06, abs(l.y).sub(wide)).mul(step(abs(l.x), 1));
    const stalk = ease(0.09, 0.03, abs(l.y.add(l.x.add(1).mul(0.12)))).mul(step(-1.6, l.x)).mul(step(l.x, 0.8));
    snow.mulAssign(ease(0.9, 1.9, length(l)));
    const brown = mix(vec3(0.23, 0.11, 0.035), vec3(0.32, 0.17, 0.06), readNoise(l.mul(3)));
    return vec4(mix(mix(mix(c, white, snow), brown, blade.mul(0.92)), vec3(0.1, 0.05, 0.02), stalk.mul(0.85)), 1);
  })();
  m.roughnessNode = mix(0.55, 1, snow);
  m.emissiveNode = Fn(() => {
    const glance: N = pow(eye.y.clamp(0, 1).oneMinus(), 3).toVar();
    const bare: N = snow.oneMinus().toVar();
    const light: N = (skyGivenBack as N).mul(bare).mul(glance.mul(0.5).add(0.05)).toVar();
    if (mirrors === 0) return light;
    const from: N = at.sub(cameraPosition.xz).toVar();
    const up: N = cameraPosition.y.sub(positionGeometry.y).toVar();
    // The ice is never quite even, so a streak wavers and is broken across.
    const wavers: N = readNoise(at.mul(5).add(31)).sub(0.5).mul(0.07).add(readNoise(at.mul(17)).sub(0.5).mul(0.03)).toVar();
    const dims: N = bare.mul(glance.mul(0.38).add(0.62)).mul(thin.mul(-0.5).add(1)).toVar();
    uniforms.uMirror.forEach((mirror, k) => {
      If(mirror.w.greaterThan(0), () => {
        const source: N = uniforms.uMirrorAt[k]!;
        const toIt: N = source.xz.sub(cameraPosition.xz).toVar();
        const far: N = length(toIt).toVar();
        const along: N = toIt.div(far).toVar();
        const a: N = dot(from, along).toVar();
        If(a.greaterThan(0.1).and(a.lessThan(far.sub(0.05))), () => {
          const side: N = from.x.mul(along.y).sub(from.y.mul(along.x)).add(wavers).toVar();
          // As a lit thing's mirror image does, it narrows towards whoever looks.
          const half = mirror.w.mul(a).div(far).add(0.03);
          // How far the ice would have to tip here to give it back into the eye: none where a mirror would show it.
          const tips: N = up.div(a).sub(max(source.y.sub(positionGeometry.y), 0.05).div(far.sub(a))).mul(0.5).toVar();
          const long = exp(tips.mul(tips).negate().div(select(tips.greaterThan(0), float(0.034), float(0.012))));
          const t: N = side.div(half).toVar();
          const streak = exp(t.mul(t).negate()).add(exp(t.mul(t).mul(-0.12)).mul(0.22));
          const bands = readNoise(vec2(a.mul(7), side.mul(2).add(k * 5))).mul(0.56).add(0.72);
          light.addAssign(mirror.rgb.mul(streak).mul(long).mul(bands).mul(dims));
        });
      });
    });
    return light;
  })();
  return { m, uniforms };
}

const colour = new Color();

function Sheet({ module, shape }: { module: LevelModule; shape: ShapeDef }) {
  const ice = useMemo(() => iceOf(shape.id, shape.at, shape.size), [shape]);
  const def = shape.ice === true ? undefined : shape.ice;
  const mirrors = useMemo(
    () =>
      (def?.mirrors ?? []).slice(0, MIRRORS).flatMap((id) => {
        const source = module.sources?.find((s) => s.id === id);
        return source ? [{ source, wide: halfWidth(module, id) }] : [];
      }),
    [module, def],
  );
  const land = landOf(module);
  const { surface, own, edge, ground } = useMemo(() => {
    const { peaty, snowy } = land ? drawsIn(land) : { peaty: false, snowy: false };
    return { surface: sheet(ice), own: iceMaterial(ice, mirrors.length, def?.leaf), edge: land && lip(ice, land, peaty, snowy), ground: land && groundMaterial(peaty, snowy) };
  }, [ice, land, mirrors, def]);
  useEffect(
    () => () => {
      surface.dispose();
      own.m.dispose();
      edge?.dispose();
      ground?.dispose();
    },
    [surface, own, edge, ground],
  );
  useFrame(() => {
    mirrors.forEach(({ source, wide }, i) => {
      const at = sourceSpots.get(source.id);
      const share = at ? (sourceShares.get(source.id) ?? 0) : 0;
      const by = Math.min(1.5, (Math.max(0, source.strength) * share) / LOOKS.full);
      colour.set(source.colour).multiplyScalar(by);
      if (at) own.uniforms.uMirrorAt[i]!.value.set(...at);
      own.uniforms.uMirror[i]!.value.set(colour.r, colour.g, colour.b, by > 0.002 ? wide : 0);
    });
  });
  return (
    <>
      <mesh geometry={surface} material={own.m} receiveShadow />
      {edge && ground && <mesh geometry={edge} material={ground} receiveShadow />}
    </>
  );
}

/** Every sheet of level ice in the level. Its boxes are the level's solid shapes, as any ground is. */
export function LevelIce({ module }: { module: LevelModule }) {
  return (
    <>
      {(module.shapes ?? []).filter((s) => s.ice).map((s) => (
        <Sheet key={s.id} module={module} shape={s} />
      ))}
    </>
  );
}
