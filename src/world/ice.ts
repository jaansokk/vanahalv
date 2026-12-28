// A figure that turns to water, drawn (../lib/level/melting.ts has the rules). While it goes clear, its
// own surface ends at a line that climbs it from the feet, and below the line the same mesh is drawn
// again as ice, which shows what is behind it and lets the low sun through. Then the whole of it
// sinks, spreads at its foot and is gone, and its water is drawn by ./Meltwater.tsx. It works on any
// figure as it stands, whatever its meshes, and puts nothing back until it is done with.

import { Color, type Material, MeshDepthMaterial, MeshPhysicalMaterial, type Object3D, RGBADepthPacking, SkinnedMesh, Vector3, type Mesh, type WebGLProgramParametersWithUniforms } from "three";
import { live } from "../lib/atmosphere";
import { runOf, type Water } from "../lib/level/melting";
import { glowMaterial } from "./glow";
import { taughtAs } from "./RoomLight";

/** What the shaders of one figure read. */
interface Uniforms {
  /** Where it stands, in world space, and how tall it is as it stands or kneels. */
  uIceFoot: { value: Vector3 };
  uIceTall: { value: number };
  /** How high the ice has climbed it, in metres. */
  uIceLine: { value: number };
  /** How far it has sunk, and how much of it is still seen. */
  uIceSunk: { value: number };
  uIceThere: { value: number };
  /** What shines through it: the sky's colour and the sun's. */
  uIceSky: { value: Color };
  uIceSun: { value: Color };
}

const VERTEX_HEAD = /* glsl */ `
uniform vec3 uIceFoot;
uniform float uIceTall;
uniform float uIceSunk;
varying vec3 vIceAt;
// A body that melts: what is high comes down on what is low, its limbs draw in to it, and it ends as a
// low round swell of water, which spreads a little and runs in folds.
vec3 iceMelt( vec3 p, out vec2 by ) {
  float k = clamp( p.y / uIceTall, 0.0, 1.0 );
  float down = mix( uIceSunk * uIceSunk, uIceSunk, k );
  float tall = mix( 1.0, 0.012, down );
  float low = 1.0 - k * ( 1.0 - down );
  float out0 = max( length( p.xz ), 0.001 );
  float most = mix( 1.4, 0.4 + 0.1 * low, smoothstep( 0.0, 0.7, uIceSunk ) );
  float drawn = out0 / pow( 1.0 + pow( out0 / most, 4.0 ), 0.25 );
  float wide = ( drawn / out0 ) * ( 1.0 + 0.25 * uIceSunk * low );
  float folds = sin( p.x * 23.0 + p.z * 17.0 ) * sin( p.z * 29.0 - p.x * 11.0 + p.y * 9.0 );
  float way = atan( p.z, p.x );
  wide *= 1.0 + 0.16 * uIceSunk * ( sin( way * 3.0 + uIceFoot.x * 5.0 ) + 0.6 * sin( way * 5.0 + uIceFoot.z * 7.0 ) ) * low;
  by = vec2( wide, tall );
  // As it comes down it rounds: highest in the middle, thin at its edge.
  float dome = mix( 1.0, sqrt( max( 0.0, 1.0 - 0.96 * pow( min( 1.0, drawn / most ), 2.0 ) ) ), smoothstep( 0.35, 0.85, uIceSunk ) );
  return vec3( p.x * wide, max( p.y * tall * dome - 0.03 * uIceSunk * folds * tall, 0.004 ), p.z * wide );
}
`;

const VERTEX = /* glsl */ `
#include <skinning_vertex>
{
  vec3 iceAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz - uIceFoot;
  vIceAt = iceAt;
  if ( uIceSunk > 0.0 ) {
    vec2 iceBy;
    iceAt = iceMelt( iceAt, iceBy );
    transformed = ( inverse( modelMatrix ) * vec4( iceAt + uIceFoot, 1.0 ) ).xyz;
    #ifdef ICE_NORMAL
      vec3 iceN = inverseTransformDirection( vNormal, viewMatrix ) * vec3( iceBy.y, iceBy.x, iceBy.y );
      vNormal = normalize( ( viewMatrix * vec4( normalize( iceN ), 0.0 ) ).xyz );
    #endif
  }
}
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uIceTall;
uniform float uIceLine;
uniform float uIceThere;
uniform vec3 uIceSky;
uniform vec3 uIceSun;
varying vec3 vIceAt;
float iceHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float iceNoise( vec3 x ) {
  vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( iceHash( i ), iceHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( iceHash( i + vec3( 0, 1, 0 ) ), iceHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( iceHash( i + vec3( 0, 0, 1 ) ), iceHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( iceHash( i + vec3( 0, 1, 1 ) ), iceHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
// How far above the line where the ice ends a point is, in metres: it climbs in tongues, never level.
float iceOver() { return vIceAt.y - uIceLine - 0.13 * ( iceNoise( vIceAt * 7.0 ) - 0.5 ) - 0.05 * ( iceNoise( vIceAt * 26.0 ) - 0.5 ); }
`;

/** Above the line: the figure's own surface, paler with rime just over it. */
const OWN = /* glsl */ `
#include <color_fragment>
float iceUp = iceOver();
if ( iceUp < 0.0 ) discard;
float rime = 1.0 - smoothstep( 0.0, 0.11, iceUp );
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.72, 0.76 ), rime * ( 0.35 + 0.6 * iceNoise( vIceAt * 60.0 ) ) );
`;

/** Below it: ice, clouded and veined within, and the brighter the more edge-on it is seen and the nearer the sun is behind it. */
const ICE_COLOUR = /* glsl */ `
#include <color_fragment>
float iceUp = iceOver();
if ( iceUp > 0.0 ) discard;
float cloud = iceNoise( vIceAt * 5.0 ) * 0.6 + iceNoise( vIceAt * 13.0 ) * 0.4;
float vein = 1.0 - smoothstep( 0.0, 0.05, abs( iceNoise( vIceAt * vec3( 6.0, 3.5, 6.0 ) + 3.7 ) - 0.5 ) );
`;

const ICE_LIGHT = /* glsl */ `
#include <emissivemap_fragment>
{
  vec3 iceView = normalize( vViewPosition );
  vec3 iceFace = normalize( vNormal ) * ( gl_FrontFacing ? 1.0 : -1.0 );
  float edge = pow( 1.0 - clamp( abs( dot( iceFace, iceView ) ), 0.0, 1.0 ), 2.2 );
  float behind = 0.0;
  float glint = 0.0;
  #if NUM_DIR_LIGHTS > 0
    vec3 iceSun = directionalLights[ 0 ].direction;
    behind = pow( clamp( 0.5 - 0.5 * dot( iceView, iceSun ), 0.0, 1.0 ), 2.0 );
    vec3 iceRough = normalize( iceFace + 0.55 * ( vec3( iceNoise( vIceAt * 34.0 ), iceNoise( vIceAt * 34.0 + 9.0 ), iceNoise( vIceAt * 34.0 + 21.0 ) ) - 0.5 ) );
    glint = pow( clamp( dot( iceRough, normalize( iceSun + iceView ) ), 0.0, 1.0 ), 140.0 );
  #endif
  float rime = 1.0 - smoothstep( 0.0, 0.07, -iceUp );
  totalEmissiveRadiance += uIceSky * ( 0.015 + 0.62 * edge + 0.05 * cloud * cloud + 0.05 * vein + 0.55 * rime );
  totalEmissiveRadiance += uIceSun * min( behind * ( 0.015 + 0.42 * edge + 0.04 * vein ) + 0.55 * glint, 0.8 );
  totalEmissiveRadiance *= uIceThere;
}
`;

/** The low sun on it glints, and never burns a hole in the picture. */
const ICE_SUN = /* glsl */ `
#include <lights_fragment_end>
reflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( 0.55 ) );
reflectedLight.directDiffuse = min( reflectedLight.directDiffuse * 0.5, vec3( 0.4 ) );
`;

const DEPTH = /* glsl */ `
#include <clipping_planes_fragment>
// Ice lets most of the light by: its shadow is thin, and goes as it sinks.
if ( iceOver() < 0.0 && iceHash( floor( gl_FragCoord.xyx * 1.0 ) ) > 0.34 * uIceThere ) discard;
`;

/** `material` taught to melt, keeping what it was already taught. */
function teach(material: Material, uniforms: Uniforms, key: string, normal: boolean, fragment: (text: string) => string): void {
  const before = material.onBeforeCompile;
  const was = material.customProgramCacheKey();
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${normal ? "#define ICE_NORMAL" : ""}\n${VERTEX_HEAD}`).replace("#include <skinning_vertex>", VERTEX);
    shader.fragmentShader = fragment(shader.fragmentShader.replace("#include <common>", `#include <common>\n${FRAGMENT_HEAD}`));
  };
  material.customProgramCacheKey = () => `${was}|${key}`;
}

/** Its own surface above the line. */
function ownAbove(material: Material, uniforms: Uniforms): Material {
  const m = material.clone();
  // A clone has the settings but not what the original was taught.
  m.onBeforeCompile = material.onBeforeCompile;
  m.customProgramCacheKey = material.customProgramCacheKey;
  taughtAs(material, m);
  teach(m, uniforms, "ice-own", true, (text) => text.replace("#include <color_fragment>", OWN));
  return m;
}

/** The ice below it. */
function iceBelow(uniforms: Uniforms): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ color: "#eef7f8", roughness: 0.08, metalness: 0, transmission: 1, ior: 1.16, thickness: 0.22, attenuationColor: new Color("#8fc3cc"), attenuationDistance: 0.55 });
  teach(m, uniforms, "ice", true, (text) => text.replace("#include <color_fragment>", ICE_COLOUR).replace("#include <emissivemap_fragment>", ICE_LIGHT).replace("#include <lights_fragment_end>", ICE_SUN));
  return m;
}

function shadowOf(uniforms: Uniforms): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  teach(m, uniforms, "ice-shadow", false, (text) => text.replace("#include <clipping_planes_fragment>", DEPTH));
  return m;
}

const at = new Vector3();
/** What ice adds of its own to the sky it shows: a cold blue, by any light. */
const COLD = new Color("#7fa6b8");

/** How high the top of a figure's head is over `foot` as its joints are now. */
function tallNow(meshes: readonly Mesh[], foot: Vector3, height: number): number {
  let top = 0;
  for (const m of meshes) {
    if (!(m instanceof SkinnedMesh)) continue;
    for (const b of m.skeleton.bones) {
      at.setFromMatrixPosition(b.matrixWorld);
      // A made person's joints are in its own space (./made/Person.tsx).
      if (m.bindMode === "detached") at.applyMatrix4(m.matrixWorld);
      if (Number.isFinite(at.y)) top = Math.max(top, at.y - foot.y);
    }
  }
  return top > 0 ? Math.min(height * 1.05, top + height * 0.12) : height;
}

/** One figure turning to water. Made as it begins to, and put away once it stands as itself again. */
export class Icy {
  private readonly uniforms: Uniforms = {
    uIceFoot: { value: new Vector3() },
    uIceTall: { value: 1 },
    uIceLine: { value: -1 },
    uIceSunk: { value: 0 },
    uIceThere: { value: 1 },
    uIceSky: { value: new Color() },
    uIceSun: { value: new Color() },
  };
  private readonly own: { mesh: Mesh; was: Material | Material[]; now: Material[]; ice: Mesh; shadow: MeshDepthMaterial; shaded: MeshDepthMaterial | undefined }[] = [];
  private readonly ice: MeshPhysicalMaterial;

  /** `root` is the figure, `height` metres tall, standing at `foot`. */
  constructor(
    root: Object3D,
    foot: { x: number; y: number; z: number },
    height: number,
  ) {
    this.uniforms.uIceFoot.value.set(foot.x, foot.y, foot.z);
    this.ice = iceBelow(this.uniforms);
    const meshes: Mesh[] = [];
    root.updateWorldMatrix(true, true);
    root.traverse((o) => void ((o as Mesh).isMesh && o.visible && (o as Mesh).material !== glowMaterial && meshes.push(o as Mesh)));
    this.uniforms.uIceTall.value = tallNow(meshes, this.uniforms.uIceFoot.value, height);
    for (const mesh of meshes) {
      const was = mesh.material;
      const now = (Array.isArray(was) ? was : [was]).map((m) => ownAbove(m, this.uniforms));
      const ice = mesh instanceof SkinnedMesh ? new SkinnedMesh(mesh.geometry, this.ice) : (mesh.clone(false) as Mesh);
      ice.material = this.ice;
      if (mesh instanceof SkinnedMesh && ice instanceof SkinnedMesh) {
        ice.bindMode = mesh.bindMode;
        ice.bind(mesh.skeleton, mesh.bindMatrix);
        ice.boundingSphere = mesh.boundingSphere;
      }
      ice.position.copy(mesh.position);
      ice.quaternion.copy(mesh.quaternion);
      ice.scale.copy(mesh.scale);
      ice.castShadow = false;
      ice.renderOrder = mesh.renderOrder;
      ice.frustumCulled = mesh.frustumCulled;
      mesh.parent?.add(ice);
      const shadow = shadowOf(this.uniforms);
      const shaded = mesh.customDepthMaterial as MeshDepthMaterial | undefined;
      mesh.customDepthMaterial = shadow;
      mesh.material = Array.isArray(was) ? now : now[0]!;
      this.own.push({ mesh, was, now, ice, shadow, shaded });
    }
  }

  /** Draws it as far gone as `water` says. */
  show(water: Water): void {
    const u = this.uniforms;
    const { sunk } = runOf(water.melt);
    u.uIceLine.value = -0.12 + (u.uIceTall.value + 0.3) * water.clear;
    u.uIceSunk.value = sunk;
    // What is left of it at the last is only its puddle, which runs away.
    u.uIceThere.value = 1 - Math.min(1, Math.max(0, (sunk - 0.86) / 0.14));
    u.uIceSky.value.copy(live.skyHorizon).lerp(live.hemiSky, 0.5).lerp(COLD, 0.55);
    u.uIceSun.value.copy(live.keyColor);
    const left = sunk < 0.999;
    for (const { mesh, ice, now } of this.own) {
      ice.visible = left;
      mesh.castShadow = left;
      if (water.clear >= 1) for (const m of now) m.visible = false;
      ice.matrixAutoUpdate = mesh.matrixAutoUpdate;
    }
  }

  dispose(): void {
    for (const { mesh, was, now, ice, shadow, shaded } of this.own) {
      mesh.material = was;
      mesh.castShadow = true;
      mesh.customDepthMaterial = shaded as never;
      ice.removeFromParent();
      for (const m of now) m.dispose();
      shadow.dispose();
    }
    this.ice.dispose();
  }
}

/** Keeps a figure turned as far as its water says: made, shown and put away as it comes and goes. */
export class Icing {
  private icy: Icy | null = null;

  /** Whether it is turning now. */
  get on(): boolean {
    return this.icy !== null;
  }

  step(water: Water | null, root: () => { figure: Object3D; foot: { x: number; y: number; z: number }; height: number } | null): void {
    if (!water) {
      this.icy?.dispose();
      this.icy = null;
      return;
    }
    if (!this.icy) {
      const r = root();
      if (!r) return;
      this.icy = new Icy(r.figure, r.foot, r.height);
    }
    this.icy.show(water);
  }
}
