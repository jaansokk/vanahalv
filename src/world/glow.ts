// Elli's glow in a level: a soft glow of her own figure, in her pose, drawn only where something
// hides her, which fades in while she is fully concealed (../lib/level/occlusion.ts). Nothing else
// glows, so a room kept whole still keeps what is inside unseen.
//
// How it is drawn: a copy of each of her meshes, sharing her skeleton, in a material that passes the
// depth test only where something is already nearer the camera (`GreaterDepth`), and writes no
// depth. It is drawn after everything else that is opaque and before Elli herself, by render order,
// so the depth it tests against holds the world but not her: her own arm in front of her body never
// makes her glow, and where she shows, she is drawn over it. It is opaque to three.js, so it stays in
// that order, and blends by its own alpha, leaving the frame's alpha as it was. It is unlit and
// untouched by fog, kept under the bloom's threshold so it never haloes, and drawn not at all while
// its strength is 0.

import { Color, CustomBlending, GreaterDepth, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor, type Object3D, type Vector3 } from "three";

/** The render order of the glow, and of Elli and what she carries, drawn after it. Everything else opaque is 0. */
export const GLOW_ORDER = 1;
export const ELLI_ORDER = 2;

const vertexShader = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vNormalView = normalize(transformedNormal);
  vToEye = -mvPosition.xyz;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 colour;
uniform float strength;
uniform float fill;
uniform float rim;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  // Brightest at her outline, where her surface turns away from the camera.
  float facing = abs(dot(normalize(vNormalView), normalize(vToEye)));
  float edge = pow(1.0 - facing, 2.0);
  gl_FragColor = vec4(colour, strength * mix(fill, rim, edge));
  #include <colorspace_fragment>
}
`;

/** The glow's material, shared by every copy, skinned or not. A level tunes it with its trial values (`tuneGlow`). */
export const glowMaterial = new ShaderMaterial({
  uniforms: {
    colour: { value: new Color("#ffffff") },
    strength: { value: 0 },
    fill: { value: 0.3 },
    rim: { value: 0.8 },
  },
  vertexShader,
  fragmentShader,
  transparent: false,
  depthWrite: false,
  depthFunc: GreaterDepth,
  blending: CustomBlending,
  blendSrc: SrcAlphaFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
  fog: false,
});
glowMaterial.visible = false;

/** Gives the glow its colour, a CSS colour, and how opaque its fill and its rim are at full strength. */
export function tuneGlow({ colour, fill, rim }: { colour: string; fill: number; rim: number }) {
  (glowMaterial.uniforms.colour!.value as Color).set(colour);
  glowMaterial.uniforms.fill!.value = fill;
  glowMaterial.uniforms.rim!.value = rim;
}

/** Sets how strongly the glow shows, from 0 to 1. At 0 nothing of it is drawn. */
export function setGlow(strength: number) {
  glowMaterial.uniforms.strength!.value = strength;
  glowMaterial.visible = strength > 0.002;
}

/** How strongly the glow shows now, from 0 to 1. */
export const glowNow = (): number => (glowMaterial.visible ? (glowMaterial.uniforms.strength!.value as number) : 0);

/**
 * Elli's body in a level. For whether she is concealed: her figure, to tell whether it is shown, and
 * points on her in the world, her joints and the top of her head, which her figure writes each frame.
 * And her bones, for a tool that hangs from her hand (./besideHand.ts).
 */
export const elliBody: { figure: Object3D | null; points: Vector3[]; bones: ReadonlyMap<string, Object3D> | null } = { figure: null, points: [], bones: null };

/** Whether `o` is shown: it and everything it hangs from. */
export function shown(o: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

/**
 * A copy of `mesh` in the glow, to hang beside it from the same parent: sharing its geometry and, for
 * a skinned mesh, its skeleton, so it takes the same pose. It casts and takes no shadow.
 */
export function glowCopy(mesh: Mesh): Mesh {
  const copy = mesh.clone(false);
  copy.material = glowMaterial;
  copy.castShadow = false;
  copy.receiveShadow = false;
  copy.renderOrder = GLOW_ORDER;
  copy.userData = { glow: true };
  return copy;
}

/**
 * Makes what she carries, under `group`, glow with her: each of its meshes is drawn after the glow,
 * with a glow copy of its own hung from it. Only once for each, so it can be asked every frame as a
 * model loads. A skinned mesh is left out: nothing she carries is one.
 */
export function glowWith(group: Object3D) {
  const meshes: Mesh[] = [];
  group.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && !mesh.userData.glow && !mesh.userData.glows && !(mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) meshes.push(mesh);
  });
  for (const mesh of meshes) {
    mesh.userData.glows = true;
    mesh.renderOrder = ELLI_ORDER;
    const copy = new Mesh(mesh.geometry, glowMaterial);
    copy.renderOrder = GLOW_ORDER;
    copy.frustumCulled = mesh.frustumCulled;
    // A mesh that casts for others draws only its own part of its geometry (./castTogether.ts), and so does its glow.
    copy.onBeforeRender = mesh.onBeforeRender;
    copy.userData = { glow: true };
    mesh.add(copy);
  }
}
