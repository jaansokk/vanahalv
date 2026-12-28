import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, Group, Mesh, MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from "three";
import { live } from "../lib/atmosphere";
import type { LevelModule } from "../lib/level/contract";
import { landOf } from "../lib/level/landscape/land";
import { MELTING, runnel, runOf, startOf, type Water } from "../lib/level/melting";
import type { Vec3 } from "../lib/traversal/body";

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

interface RunUniforms {
  uFront: { value: number };
  uTail: { value: number };
  uSwell: { value: number };
  uStart: { value: number };
  uRunTime: { value: number };
  uSky: { value: Color };
  uSun: { value: Color };
}

const NOISE = /* glsl */ `
float mHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float mNoise( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mHash( i ), mHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( mHash( i + vec2( 0.0, 1.0 ) ), mHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
`;

/** Water that runs: clear, rounded at its edges, and quick with light where it ripples. */
function runMaterial(): { material: MeshStandardMaterial; uniforms: RunUniforms } {
  const uniforms: RunUniforms = { uFront: { value: 0 }, uTail: { value: 0 }, uSwell: { value: 0 }, uStart: { value: 0 }, uRunTime: { value: 0 }, uSky: { value: new Color() }, uSun: { value: new Color() } };
  const material = new MeshStandardMaterial({ color: "#2f4a52", roughness: 0.12, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 run;\nvarying vec3 vRun;\nvarying vec2 vRunAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRun = run;\nvRunAt = transformed.xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vRun;\nvarying vec2 vRunAt;\nuniform float uFront;\nuniform float uTail;\nuniform float uSwell;\nuniform float uStart;\nuniform float uRunTime;\nuniform vec3 uSky;\nuniform vec3 uSun;\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
// Along it, across it from -1 to 1, and half as wide as it is there, in metres.
float ragged = 0.05 * ( mNoise( vRunAt * 9.0 ) - 0.5 );
float into = min( ( uFront - vRun.x + ragged ) / 0.05, ( vRun.x - uTail + ragged ) / 0.09 );
// The puddle widens as the body comes down into it, and narrows as it runs out.
float puddle = 1.0 - smoothstep( uStart, uStart + 0.16, vRun.x );
float wide = mix( 1.0, uSwell, puddle ) * clamp( into, 0.0, 1.0 );
float side = abs( vRun.y ) + 0.9 * ragged;
float edge = ( wide - side ) * vRun.z;
float thick = smoothstep( 0.0, 0.05, edge ) * smoothstep( 0.0, 0.6, into );
if ( thick < 0.01 ) discard;
// Where it has come over the water it is lost in it.
float lost = 1.0 - smoothstep( 0.8, 0.97, vRun.x );
diffuseColor.a = thick * 0.34 * lost;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  vec2 flow = vec2( vRun.x * 16.0 - uRunTime * 3.4, vRun.y * 1.6 );
  vec2 tip = vec2( mNoise( flow + 0.15 ) - mNoise( flow - 0.15 ), mNoise( flow.yx * 1.7 + 4.2 ) - mNoise( flow.yx * 1.7 + 3.8 ) ) + 0.5 * vec2( mNoise( vRunAt * 31.0 - uRunTime * 2.0 ) - 0.5 );
  vec3 over = normalize( normal + 0.8 * vec3( tip.x, 0.0, tip.y ) );
  vec3 toEye = normalize( vViewPosition );
  float glance = pow( 1.0 - clamp( dot( over, toEye ), 0.0, 1.0 ), 2.0 );
  float lip = 1.0 - smoothstep( 0.0, 0.055, edge );
  float glint = 0.0;
  #if NUM_DIR_LIGHTS > 0
    glint = pow( clamp( dot( over, normalize( directionalLights[ 0 ].direction + toEye ) ), 0.0, 1.0 ), 40.0 );
  #endif
  totalEmissiveRadiance += uSky * ( 0.02 + 0.4 * glance + 0.16 * lip ) + uSun * min( 0.7 * glint, 0.6 );
  diffuseColor.a = clamp( diffuseColor.a + thick * lost * ( 0.3 * glance + 0.25 * lip + 0.5 * glint ), 0.0, 1.0 );
}`,
      );
  };
  material.customProgramCacheKey = () => "melt-run";
  return { material, uniforms };
}

interface RingUniforms {
  uSince: { value: number };
  uSky: { value: Color };
}

/** Rings on a water: the light and the dark side of each low wave, going out from where it came in. */
function ringMaterial(): { material: MeshStandardMaterial; uniforms: RingUniforms } {
  const uniforms: RingUniforms = { uSince: { value: -1 }, uSky: { value: new Color() } };
  const material = new MeshStandardMaterial({ color: "#1d2b30", roughness: 0.25, transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRing;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRing = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vRing;\nuniform float uSince;\nuniform vec3 uSky;\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float far = length( vRing ) * ( 1.0 + 0.22 * ( mNoise( vRing * 2.2 + uSince * 0.3 ) - 0.5 ) );
// No ring is whole: it is lost in the water's own ripples here and there.
float whole = smoothstep( 0.3, 0.7, mNoise( vRing * 3.4 + vec2( 7.0, -uSince * 0.6 ) ) );
float slope = 0.0;
for ( int i = 0; i < 3; i ++ ) {
  float t = uSince - float( i ) * 0.55;
  if ( t <= 0.0 ) continue;
  float at = 0.06 + 0.62 * t / ( 1.0 + 0.16 * t );
  float x = ( far - at ) / ( 0.045 + 0.02 * t );
  slope += x * exp( -x * x ) * exp( -0.75 * t ) * smoothstep( 0.0, 0.15, t );
}
// Where it runs in, the water is broken for as long as it does.
float broken = ( 1.0 - smoothstep( 0.05, 0.4, far ) ) * smoothstep( 0.0, 0.15, uSince ) * ( 1.0 - smoothstep( 0.9, 1.9, uSince ) );
slope += broken * 0.9 * ( mNoise( vRing * 22.0 + vec2( uSince * 5.0, -uSince * 3.0 ) ) - 0.5 );
slope *= mix( whole, 1.0, 0.12 );
float seen = clamp( abs( slope ) * 1.5, 0.0, 1.0 ) * ( 1.0 - smoothstep( ${(SPREAD * 0.75).toFixed(2)}, ${SPREAD.toFixed(2)}, far ) );
if ( seen < 0.004 ) discard;
diffuseColor.a = seen * 0.6;`,
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uSky * 0.7 * smoothstep( 0.0, 0.35, slope );");
  };
  material.customProgramCacheKey = () => "melt-rings";
  return { material, uniforms };
}

/** What is drawn for one: its run and its rings. Made as it begins to melt. */
class Stream {
  readonly group = new Group();
  private readonly run = runMaterial();
  private readonly rings = ringMaterial();
  private readonly start: number;
  private readonly geometries: BufferGeometry[] = [];

  constructor({ from, water }: Melts, height: (x: number, z: number, near: number) => number) {
    const to = water.to!;
    const surface = to.y ?? from.y;
    const runs = runnel(from, to, ALONG);
    this.start = startOf(runs, from);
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
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
    g.setAttribute("run", new BufferAttribute(new Float32Array(run), 3));
    g.setIndex(index);
    g.computeVertexNormals();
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
    const water3 = new Mesh(g, this.run.material);
    water3.renderOrder = 3;
    const rings = new Mesh(ring, this.rings.material);
    rings.rotation.x = -Math.PI / 2;
    rings.position.set(to.x, surface + 0.012, to.z);
    rings.renderOrder = 3;
    this.group.add(water3, rings);
  }

  show({ water }: Melts): void {
    const { sunk, tail, front } = runOf(water.melt);
    const { uniforms: u } = this.run;
    u.uStart.value = this.start;
    u.uFront.value = this.start + (1.06 - this.start) * front + 0.14 * Math.min(1, sunk * 2);
    u.uTail.value = -0.1 + 1.2 * tail;
    u.uSwell.value = Math.min(1, sunk * 1.7) * (1 - 0.6 * tail);
    u.uRunTime.value = water.since + 10;
    u.uSky.value.copy(live.skyHorizon).lerp(live.skyTop, 0.4);
    u.uSun.value.copy(live.keyColor);
    const [runs, rings] = this.group.children;
    runs!.visible = sunk > 0.02 && water.melt < 1;
    rings!.visible = water.since > 0 && water.since < MELTING.rings + 1;
    this.rings.uniforms.uSince.value = water.since;
    this.rings.uniforms.uSky.value.copy(u.uSky.value);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geometries) g.dispose();
    this.run.material.dispose();
    this.rings.material.dispose();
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
