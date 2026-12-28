import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial, RGBAFormat, RepeatWrapping, type Mesh } from "three";
import { crumble, type Grain } from "../lib/level/bursts";
import type { Id, LevelModule, LevelState, SweepDef } from "../lib/level/contract";
import { roll } from "../lib/level/landscape/lines";
import { SWEEPS, deathOf, grappled, knotAt, spineOf, stepHeld, stepSweeps, tipLift, type Grappled, type Swing, type Sweeps } from "../lib/level/sweeps";
import { Burst } from "./Burst";

// The level's sweeps, drawn: each one long, tapered, wet body, with a groove down its back and a round
// tip that lifts as the sign that it is about to go. It is shaped each frame on the same spine that
// the rule reads (../lib/level/sweeps.ts), so what is seen is what touches her. It is drawn only, and
// no body in the physics: nothing stops it, and it stops nothing.

/**
 * Each frame that play runs, takes the sweeps on (`stepSweeps`), with the world as play shows it. Placed
 * before everything that reads where they are, as `MoverClock` is. `grip` is the one that Elli's hand is
 * on its way to, which lies still meanwhile, and `elli` what she and a sweep do to each other in a staged moment.
 */
export function SweepClock({ module, sweeps, running, staging, state, grip, elli }: { module: LevelModule; sweeps: MutableRefObject<Sweeps>; running: () => boolean; staging: () => boolean; state: () => LevelState; grip: () => Id | null; elli: () => Grappled }) {
  useFrame((_, rawDt) => {
    // A hidden tab can hand over a long frame: count no more than a short one.
    const dt = Math.min(rawDt, 1 / 20);
    if (running()) sweeps.current = grappled(stepSweeps(module, sweeps.current, dt, state(), grip()), elli());
    else if (staging()) sweeps.current = grappled(stepHeld(module, sweeps.current, dt, state()), elli());
  });
  return null;
}

/** How one is drawn, in metres and shares of its width, as trial values. */
const LOOK = {
  colour: "#802a31",
  /** Rings along it, closer together towards its tip. */
  rings: 104,
  /** The points round a ring, in degrees from its right side over its back: close together about the groove. */
  round: [0, 18, 36, 52, 64, 73, 80, 86, 90, 94, 100, 107, 116, 128, 144, 162, 180, 208, 236, 270, 304, 332],
  /** How deep and how wide the groove is, as shares of its height and its width. */
  groove: { deep: 0.62, wide: 0.13 },
  /** How high its tip lifts, and how much of its end lifts with it, in metres. */
  lift: 0.3,
  end: 0.8,
  /** How far into its hole it is drawn, and how far out of it it has bent round to the way it lies. */
  hole: { inside: 0.22, bend: 0.4 },
  /** How much it swells and narrows as it breathes: less than what may brush Elli. */
  swell: 0.05,
  /** How big its grain is, in metres. */
  grain: 0.16,
  /** The colour it dries to once it has died, before it falls to dust. */
  dry: "#8d8270",
} as const;
const COUNT = LOOK.round.length;
const DEG = Math.PI / 180;

const smooth = (u: number) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};
/** Ring `i`'s share of the way along. */
const shareOf = (i: number) => 1 - (1 - i / LOOK.rings) ** 1.7;

/** Small soft bumps that repeat, for its grain: the same every time. */
function grainTexture(): DataTexture {
  const n = 128;
  const height = new Float32Array(n * n);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let d = 0; d < 420; d++) {
    const [cx, cy, r] = [random() * n, random() * n, 2 + random() * 2.5];
    for (let y = -5; y <= 5; y++) {
      for (let x = -5; x <= 5; x++) {
        const i = ((Math.floor(cy) + y + n) % n) * n + ((Math.floor(cx) + x + n) % n);
        height[i] = Math.max(height[i]!, 1 - smooth(Math.hypot(x, y) / r));
      }
    }
  }
  const data = new Uint8Array(n * n * 4);
  height.forEach((h, i) => data.fill(Math.round(h * 255), i * 4, i * 4 + 4));
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** How far gone one is that has died, as its material shows it: how dry, and how much of it has fallen to dust, its tip first. */
interface Gone {
  uDry: { value: number };
  uDust: { value: number };
}

function wetMaterial(def: SweepDef, gone: Gone): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.66, clearcoat: 0.55, clearcoatRoughness: 0.38, bumpMap: grainTexture(), bumpScale: 1.7 });
  // A room's own light is spread only (./roomShaders.ts), so nothing would shine wet in one: a glint
  // from above, as strong as the light that falls on it there.
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, gone, { uDryColour: { value: new Color(LOOK.dry) }, uAlong: { value: LOOK.grain / def.length } });
    shader.fragmentShader = `uniform float uDry;
      uniform float uDust;
      uniform vec3 uDryColour;
      uniform float uAlong;
      float speck(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
      ${shader.fragmentShader}`
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          // It pales and greys as it dries, and falls to dust in specks and patches, from its tip in.
          float light = dot( diffuseColor.rgb, vec3( 0.5, 0.4, 0.1 ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, uDryColour * ( 0.35 + 3.0 * light ), uDry );
          if ( uDust > 0.0 ) {
            float along = vBumpMapUv.x * uAlong;
            float left = 0.55 * speck( vBumpMapUv * vec2( 17.0, 23.0 ) ) + 0.45 * speck( vBumpMapUv * vec2( 4.0, 5.0 ) );
            if ( left < uDust * 1.9 - 0.9 * ( 1.0 - along ) ) discard;
          }
        }`,
      )
      .replace(
      "#include <opaque_fragment>",
      /* glsl */ `{
        vec3 wetFrom = normalize( ( viewMatrix * vec4( 0.2, 1.0, 0.3, 0.0 ) ).xyz );
        vec3 wetNormal = normalize( normal + 2.0 * nonPerturbedNormal );
        float wet = pow( max( dot( wetNormal, normalize( wetFrom + normalize( vViewPosition ) ) ), 0.0 ), 60.0 );
        outgoingLight += ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.08 ) ) * wet * 0.4 * ( 1.0 - uDry );
      }
      #include <opaque_fragment>`,
    );
  };
  return m;
}

/** Its geometry before it is shaped: the rings joined up, each point's colour, and where its grain goes. */
function bodyGeometry(def: SweepDef): BufferGeometry {
  const rings = LOOK.rings + 1;
  const g = new BufferGeometry();
  for (const name of ["position", "normal"]) g.setAttribute(name, new BufferAttribute(new Float32Array(rings * COUNT * 3), 3).setUsage(DynamicDrawUsage));
  const uv = new Float32Array(rings * COUNT * 2);
  const colours = new Float32Array(rings * COUNT * 3);
  const base = new Color(def.colour ?? LOOK.colour);
  const deep = base.clone().multiplyScalar(0.32);
  const under = base.clone().multiplyScalar(0.5);
  const pale = base.clone().lerp(new Color("#c98d80"), 0.3);
  const c = new Color();
  for (let i = 0; i < rings; i++) {
    const k = shareOf(i);
    for (let j = 0; j < COUNT; j++) {
      const angle = LOOK.round[j]! * DEG;
      const [across, up] = [Math.cos(angle), Math.sin(angle)];
      // Paler along the two swells of its back, dark in the groove and beneath, darker towards its root.
      c.copy(up >= 0 ? pale : under);
      if (up >= 0) c.lerp(base, smooth(Math.abs(Math.abs(across) - 0.45) / 0.5)).lerp(deep, 0.85 * grooveAt(k) * Math.exp(-((across / (LOOK.groove.wide * 1.1)) ** 2)));
      c.lerp(deep, 0.75 * (1 - smooth(k / 0.3)));
      // Blotched, as a rough hide is: no two hands of it are quite one colour.
      c.multiplyScalar(0.62 + 0.76 * smooth(0.65 * roll(k * def.length * 7 + across, across * 2.2 + 3.1 + up) + 0.35 * roll(k * def.length * 19, across * 5 - up)));
      colours.set([c.r, c.g, c.b], (i * COUNT + j) * 3);
      // Its bumps go no further round than half, so no seam shows on its back.
      uv.set([(k * def.length) / LOOK.grain, 1 - Math.abs(LOOK.round[j]! - 90) / 90], (i * COUNT + j) * 2);
    }
  }
  g.setAttribute("color", new BufferAttribute(colours, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  const index: number[] = [];
  for (let i = 0; i < LOOK.rings; i++) {
    for (let j = 0; j < COUNT; j++) {
      const [a, b] = [i * COUNT + j, i * COUNT + ((j + 1) % COUNT)];
      index.push(a, b, a + COUNT, b, b + COUNT, a + COUNT);
    }
  }
  g.setIndex(index);
  return g;
}

/** How deep the groove is `k` of the way along, as a share: none at its root, and it runs out before its tip. */
function grooveAt(k: number): number {
  return smooth(k / 0.12) * (1 - smooth((k - 0.8) / 0.16));
}

/** Shapes the body on the spine as it lies now, `seconds` of play since the restart, which it breathes by. */
function shape(g: BufferGeometry, def: SweepDef, swing: Swing, seconds: number): void {
  const at = g.getAttribute("position") as BufferAttribute;
  const p = at.array as Float32Array;
  const rings = LOOK.rings + 1;
  const long = def.length * swing.out;
  const tip = ((def.thick?.tip ?? SWEEPS.thick.tip) * 0.8) / Math.max(long, 0.3);
  const lift = tipLift(def, swing);
  // Out of its hole, which faces the middle of its arc, it bends round to the way it lies.
  const { inside } = LOOK.hole;
  // Less far out of it once it has Elli in its coils, close by its hole.
  const bend = LOOK.hole.bend * (1 - 0.75 * (swing.taken?.u ?? 0));
  const faces = ((def.from + def.to) / 2) * DEG;
  const root = knotAt(def, swing, 0);
  const bent = knotAt(def, swing, Math.min(1, bend / long));
  const hands = swing.hold && Math.hypot(swing.hold.x - def.root.x, swing.hold.z - def.root.z);
  const curve = (u: number, behind: number, there: number, ahead: number) => (1 - u) ** 2 * behind + 2 * u * (1 - u) * there + u * u * ahead;
  const spine = Array.from({ length: rings }, (_, i) => {
    const drawn = shareOf(i) * (long + inside) - inside;
    const k = Math.max(0, drawn) / long;
    const knot = knotAt(def, swing, k);
    if (drawn < bent.r) {
      const u = (drawn + inside) / (bent.r + inside);
      knot.x = curve(u, root.x - Math.sin(faces) * inside, root.x, bent.x);
      knot.y = curve(u, root.y, root.y, bent.y);
      knot.z = curve(u, root.z - Math.cos(faces) * inside, root.z, bent.z);
    }
    // The tip is round: its last part closes in to a point.
    const close = k > 1 - tip ? Math.sqrt(Math.max(0, 1 - ((k - 1 + tip) / tip) ** 2)) : 1;
    const breath = 1 + LOOK.swell * Math.sin(k * def.length * 5 - seconds * 2.4) * (1 - swing.taut);
    // Where it is held it is pressed in, and where her hands are closed round it.
    const pinch = (swing.held === null ? 1 : 1 - 0.22 * Math.exp(-(((knot.r - (swing.along ?? def.length)) / 0.07) ** 2))) * (hands === null ? 1 : 1 - 0.4 * swing.hold!.share * Math.exp(-(((knot.r - hands) / 0.12) ** 2)));
    const wide = (knot.wide / 2) * close * breath * pinch;
    const high = (knot.high / 2) * close * (2 - breath) * pinch;
    const raised = lift * LOOK.lift * Math.max(0, (knot.r - long + LOOK.end) / LOOK.end) ** 2;
    // As it closes in it stays on the ground.
    return { x: knot.x, y: knot.y - (knot.high / 2 - high) * 0.8 + raised, z: knot.z, wide, high, k };
  });
  spine.forEach((s, i) => {
    const [a, b] = [spine[Math.max(0, i - 1)]!, spine[Math.min(rings - 1, i + 1)]!];
    let [tx, ty, tz] = [b.x - a.x, b.y - a.y, b.z - a.z];
    const n = Math.hypot(tx, ty, tz) || 1;
    [tx, ty, tz] = [tx / n, ty / n, tz / n];
    // Across it on the ground, and up out of its back.
    const m = Math.hypot(tx, tz) || 1;
    const [ax, az] = [tz / m, -tx / m];
    const [ux, uy, uz] = [-ty * (tx / m), m, -ty * (tz / m)];
    for (let j = 0; j < COUNT; j++) {
      const angle = LOOK.round[j]! * DEG;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const across = Math.sign(cos) * Math.abs(cos) ** 0.8 * s.wide;
      let up = Math.sign(sin) * Math.abs(sin) ** 0.75 * s.high;
      if (sin > 0) up *= 1 - LOOK.groove.deep * grooveAt(s.k) * Math.exp(-((cos / LOOK.groove.wide) ** 2));
      const v = (i * COUNT + j) * 3;
      p[v] = s.x + ax * across + ux * up;
      p[v + 1] = s.y + uy * up;
      p[v + 2] = s.z + az * across + uz * up;
    }
  });
  at.needsUpdate = true;
  g.computeVertexNormals();
}

function LevelSweep({ def, sweeps }: { def: SweepDef; sweeps: MutableRefObject<Sweeps> }) {
  const mesh = useRef<Mesh>(null);
  const gone = useMemo<Gone>(() => ({ uDry: { value: 0 }, uDust: { value: 0 } }), []);
  const material = useMemo(() => wetMaterial(def, gone), [def, gone]);
  useEffect(
    () => () => {
      material.bumpMap?.dispose();
      material.dispose();
    },
    [material],
  );
  // The dust it falls to, counted: it may die again in another playthrough on the same page.
  const [crumbs, setCrumbs] = useState<{ n: number; grains: Grain[] } | null>(null);
  const geometry = useMemo(() => bodyGeometry(def), [def]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const drawn = useRef<Swing | null>(null);
  useFrame(() => {
    const swing = sweeps.current.going[def.id];
    const m = mesh.current;
    // Where play stands still so does it, and it needs no shaping.
    if (!m || !swing || drawn.current === swing) return;
    const { dry, dust } = deathOf(swing);
    if (dust > 0 && dust < 1 && drawn.current && deathOf(drawn.current).dust === 0) {
      const grains = crumble(spineOf(def, swing, 18), SWEEPS.dies * (SWEEPS.dust[1] - SWEEPS.dust[0]));
      setCrumbs((c) => ({ n: (c?.n ?? 0) + 1, grains }));
    }
    drawn.current = swing;
    m.visible = swing.out > 0 && dust < 1;
    m.castShadow = dust < 0.4;
    gone.uDry.value = dry;
    gone.uDust.value = dust;
    // Never quite none, or its shader would be another one.
    material.clearcoat = 0.55 * Math.max(0.02, 1 - dry);
    if (m.visible) shape(geometry, def, swing, sweeps.current.seconds);
  });
  // Its box changes each frame, so it is never culled by where it was.
  return (
    <>
      <mesh ref={mesh} geometry={geometry} material={material} visible={false} castShadow receiveShadow frustumCulled={false} />
      {crumbs && <Burst key={crumbs.n} grains={crumbs.grains} />}
    </>
  );
}

/** The level's sweeps where they are now. Drawn only: they are no bodies. */
export function LevelSweeps({ module, sweeps }: { module: LevelModule; sweeps: MutableRefObject<Sweeps> }) {
  return (
    <>
      {(module.sweeps ?? []).map((def) => (
        <LevelSweep key={def.id} def={def} sweeps={sweeps} />
      ))}
    </>
  );
}
