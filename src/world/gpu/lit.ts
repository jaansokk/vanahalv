// The material of everything that light falls on, for WebGPU. It lights as three.js 0.172 did, which the game's
// look was made with. Later ones take the light that shines off a surface away from its colour, and work out
// more than a scene without an environment map shows. On top of that it has what the GLSL was taught: highlights
// kept to a little over white (../highlights.ts), and the rooms' own light (../roomShaders.ts).

import { Color, LightingModel, MeshStandardNodeMaterial, type WebGPURenderer } from "three/webgpu";
import { HIGHLIGHT, LAMPLIGHT } from "../highlights";
import { ROOMS, SOURCES, uniforms } from "../roomShaders";
import { soundLight, soundNormal, softLight, tsl, type N } from "./tsl";

const { If, BRDF_GGX, BRDF_Lambert, F_Schlick, all, diffuseContribution, dot, float, getDistanceAttenuation, getRoughness, int, length, max, mix, normalView, normalViewGeometry, normalWorld, positionViewDirection, positionWorld, renderGroup, roughness, select, specularColorBlended, specularF90, uniform, uniformArray, vec3, vec4 } = tsl;

/** Shared by all that is drawn in a picture. Three doesn't send a thing of a plain material its own values again until the material changes, so such a thing would never hear of a room or a lamp. */
const shared = (values: unknown[], type: string): N => (uniformArray(values, type) as N).setGroup(renderGroup);
const rooms = {
  min: shared(uniforms.uRoomMin.value, "vec3"),
  max: shared(uniforms.uRoomMax.value, "vec3"),
  existing: shared(uniforms.uRoomExisting.value, "vec3"),
  at: shared(uniforms.uRoomSourceAt.value, "vec3"),
  colour: shared(uniforms.uRoomSourceColour.value, "vec4"),
  least: (uniform(uniforms.uRoomsLeast.value) as N).setGroup(renderGroup),
  most: (uniform(uniforms.uRoomsMost.value) as N).setGroup(renderGroup),
  count: uniform(0, "int").setGroup(renderGroup).onRenderUpdate(() => uniforms.uRoomCount.value) as N,
};

const within = (least: N, most: N): N => (all(positionWorld.greaterThanEqual(least)) as N).and(all(positionWorld.lessThan(most)));

/**
 * The room a point is in, or -1. As `roomAt` in ../../lib/level/roomLight.ts: the first of those it is in. The rooms
 * are written out one after the other, as the sources are below. In loops they took half of what a
 * whole picture costs, likely as browsers guard every loop against running on for ever. Most of a picture is in
 * none, which one look at the box round them all tells.
 */
const roomIndex = (): N => {
  const room: N = int(-1).toVar();
  If(within(rooms.least, rooms.most), () => {
    for (let i = ROOMS - 1; i >= 0; i--) room.assign(select(within(rooms.min.element(i), rooms.max.element(i)).and(rooms.count.greaterThan(i)), int(i), room));
  });
  return room;
};

/** What has lit a surface, for what follows the lights. */
export interface Fallen {
  /** What it gives back so far, in parts that may be changed: `directDiffuse`, `directSpecular` and `indirectDiffuse`. */
  reflectedLight: N;
  /** The sun or the moon: the way to it as the camera sees it, its colour by its strength, and that as it falls here, past what stands before it. Null in a scene with neither. */
  sun: { way: N; colour: N; falls: N } | null;
}

/** A clear coat over a surface, as what is wet has one. It lies smooth over the bumps, and mirrors the sun and the moon only: a room's own light is spread. */
export interface Coat {
  /** How much of one there is, from 0 to 1, and how rough it is. */
  much: N;
  rough: N;
  /** What shines on top of it all, from the light that has fallen on the surface. */
  glint?: (fallen: Fallen) => N;
}
/** What it gives back of light from straight ahead, as most things do that are not of metal. */
const COATED = { f0: vec3(0.04), f90: float(1) };

class Light extends LightingModel {
  private sun: Fallen["sun"] = null;
  /** What the coat mirrors, and how rough it is with how fast the surface turns here. */
  private mirrored: N = null;
  private sheer: N = null;
  constructor(private readonly after: readonly ((fallen: Fallen) => void)[], private readonly coat: Coat | null, private readonly matt: boolean) {
    super();
  }

  override start(builder: N): void {
    if (this.coat) {
      this.mirrored = vec3(0).toVar();
      this.sheer = getRoughness({ roughness: float(this.coat.rough) }).toVar();
    }
    super.start(builder);
  }

  override direct({ lightDirection, lightColor, lightNode, reflectedLight }: N): void {
    const { light } = lightNode;
    if (light?.isDirectionalLight && !this.sun && this.after.length > 0) {
      const colour = uniform(new Color()).onRenderUpdate((_: N, self: N) => self.value.copy(light.color).multiplyScalar(light.intensity));
      this.sun = { way: lightDirection, colour, falls: lightColor };
    }
    const irradiance: N = dot(normalView, lightDirection).clamp(0, 1).mul(lightColor).toVar();
    reflectedLight.directDiffuse.addAssign(irradiance.mul(BRDF_Lambert({ diffuseColor: diffuseContribution })));
    if (!this.matt) reflectedLight.directSpecular.addAssign(irradiance.mul(BRDF_GGX({ lightDirection, f0: specularColorBlended, f90: specularF90, roughness })));
    if (!this.coat) return;
    const coated = dot(normalViewGeometry, lightDirection).clamp(0, 1).mul(lightColor);
    this.mirrored.addAssign(coated.mul(BRDF_GGX({ lightDirection, ...COATED, roughness: this.sheer, normalView: normalViewGeometry })));
  }

  /** After the sun's and the sky's light, which are summed by then. */
  override indirect(builder: N): void {
    const { irradiance, reflectedLight } = builder.context;
    const room: N = roomIndex();
    // Sun and sky are kept out of a room down to a low floor, and its existing light joins the sky's.
    If(room.greaterThanEqual(0), () => {
      reflectedLight.directDiffuse.mulAssign(uniforms.uRoomFloor.value);
      reflectedLight.directSpecular.mulAssign(uniforms.uRoomFloor.value);
      irradiance.mulAssign(uniforms.uRoomFloor.value);
      irradiance.addAssign(rooms.existing.element(room));
    });
    const lambert: N = (BRDF_Lambert({ diffuseColor: diffuseContribution }) as N).toVar();
    // Only this room's own sources, or those outside every room.
    const first: N = select(room.lessThan(0), int(ROOMS), room).mul(SOURCES).toVar();
    for (let i = 0; i < SOURCES; i++) {
      const c: N = rooms.colour.element(first.add(i)).toVar();
      If(c.w.greaterThan(0), () => {
        const way: N = rooms.at.element(first.add(i)).sub(positionWorld).toVar();
        const d: N = length(way).toVar();
        // Past its reach none of it is left.
        If(d.lessThan(c.w), () => {
          const falls = getDistanceAttenuation({ lightDistance: d, cutoffDistance: c.w, decayExponent: float(2) });
          // Kept to what a pale thing can bear close by, before its turn from the light, so that its folds still show.
          const facing = softLight(c.rgb.mul(falls).mul(lambert), float(LAMPLIGHT.knee), float(LAMPLIGHT.most));
          reflectedLight.directDiffuse.addAssign(facing.mul(dot(normalWorld, way.div(max(d, 1e-4))).clamp(0, 1)));
        });
      });
    }
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(lambert));
    if (!this.matt) reflectedLight.directSpecular.assign(softLight(reflectedLight.directSpecular, float(HIGHLIGHT.knee), float(HIGHLIGHT.most)));
    for (const change of this.after) change({ reflectedLight, sun: this.sun });
  }

  /** The coat, over all the light the surface gives back. */
  override finish({ context }: N): void {
    if (!this.coat) return;
    const { outgoingLight, reflectedLight } = context;
    const much: N = float(this.coat.much).clamp(0, 1).toVar();
    const keeps = F_Schlick({ ...COATED, dotVH: dot(normalViewGeometry, positionViewDirection).clamp(0, 1) }).mul(much).oneMinus();
    outgoingLight.assign(outgoingLight.mul(keeps).add(softLight(this.mirrored, float(HIGHLIGHT.knee), float(HIGHLIGHT.most)).mul(much)));
    if (this.coat.glint) outgoingLight.addAssign(this.coat.glint({ reflectedLight, sun: this.sun }));
  }
}

/** A lit material, which stands in for three's MeshStandardMaterial wherever the game or a model uses one. */
export class Lit extends MeshStandardNodeMaterial {
  static override get type(): string {
    return "Lit";
  }
  /** Whether it has no shine at all. Then none is worked out either. */
  matt = false;
  /** How much of its shine it keeps, from 0 to 1: all of it by default. */
  shineNode: N = null;
  /** How much of the fog lies on it, from 0 to 1: all of it by default. */
  foggedNode: N = null;
  /** What is done to the light that has fallen on it, one after the other, as open water lays the sun's path on itself. */
  after: ((fallen: Fallen) => void)[] = [];
  /** A clear coat over it. None by default. */
  coat: Coat | null = null;

  override setupLightingModel(): N {
    return new Light(this.after, this.coat, this.matt);
  }
  override setupSpecular(): void {
    super.setupSpecular();
    if (!this.shineNode) return;
    const keeps: N = float(this.shineNode).toVar();
    (specularColorBlended as N).mulAssign(keeps);
    (specularF90 as N).assign(keeps);
  }
  override setupNormal(): N {
    return soundNormal(super.setupNormal());
  }
  override setupOutput(builder: N, outputNode: N): N {
    return super.setupOutput(builder, vec4(soundLight(outputNode.rgb, HIGHLIGHT.frame), outputNode.a) as N);
  }
  override setupFog(builder: N, outputNode: N): N {
    if (!this.foggedNode) return super.setupFog(builder, outputNode);
    const clear: N = outputNode.toVar();
    const fogged: N = super.setupFog(builder, clear);
    return vec4(mix(clear.rgb, fogged.rgb, this.foggedNode), clear.a);
  }
}

/** Has the renderer draw three's own lit materials, as the models have, as `Lit`. */
export function teachLit(renderer: WebGPURenderer): void {
  (renderer.library as N).materialNodes.set("MeshStandardMaterial", Lit);
}
