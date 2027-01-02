// A figure that turns to water, drawn (../lib/level/melting.ts has the rules). While it goes clear, its
// own surface ends at a line that climbs it from the feet, and below the line the same mesh is drawn
// again as ice, which shows what is behind it and lets the low sun through. Then the whole of it
// sinks, spreads at its foot and is gone, and its water is drawn by ./Meltwater.tsx. It works on any
// figure as it stands, whatever its meshes, and puts nothing back until it is done with.
//
// All ice is one material, and each surface that ends at the line is one too, however many figures wear
// them: what differs from figure to figure is kept with its meshes. So the shaders of all of it are made
// while the level opens (`sampleIce`), and none as somebody begins to turn.

import { Color, type Material, type MeshStandardMaterial, type Object3D, SkinnedMesh, Vector3, type Mesh } from "three";
import { live } from "../lib/atmosphere";
import { runOf, type Water } from "../lib/level/melting";
import { glowMaterial } from "./glow";
import { Lit, type Fallen } from "./gpu/lit";
import { ease, fn, ownOf, sNoise, tsl, type N } from "./gpu/tsl";

const {
  Fn, If, abs, atan, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, diffuseColor, dot, exp, exp2, float, floor, fract, length, log2, materialColor, max, min, mix,
  modelNormalMatrix, modelWorldMatrix, modelWorldMatrixInverse, normalLocal, normalViewGeometry, normalWorld, normalize, positionLocal, positionViewDirection, positionWorld, pow, property,
  refract, roughness, screenCoordinate, screenSize, sin, specularColor, specularColorBlended, specularF90, sqrt, textureBicubicLevel, varyingProperty, vec2, vec3, vec4, vertexColor,
  viewportOpaqueMipTexture,
} = tsl;

/** How far one figure has turned, which its meshes and their ice are drawn by. */
interface Turned {
  /** Where it stands, in world space, and how tall it is as it stands or kneels. */
  foot: Vector3;
  tall: number;
  /** How high the ice has climbed it, in metres. */
  line: number;
  /** How far it has sunk, and how much of it is still seen. */
  sunk: number;
  there: number;
  /** What shines through it: the sky's colour and the sun's. */
  sky: Color;
  sun: Color;
}
const whole = (): Turned => ({ foot: new Vector3(), tall: 1, line: -1, sunk: 0, there: 1, sky: new Color(), sun: new Color() });
const turned = new WeakMap<Object3D, Turned>();
const WHOLE = whole();
const its = (what: keyof Turned): N => ownOf(WHOLE[what], (thing) => turned.get(thing)?.[what]);
const u = { foot: its("foot"), tall: its("tall"), line: its("line"), sunk: its("sunk"), there: its("there"), sky: its("sky"), sun: its("sun") };

/** Where a point is from the figure's foot, before it melts: what the ice's pattern and its line go by. */
const iceAt: N = varyingProperty("vec3", "iceAt");

/**
 * A body that melts, its points placed after its bones have them: what is high comes down on what is low, its
 * limbs draw in to it, and it ends as a low round swell of water, which spreads a little and runs in folds.
 */
const melts = (was: N): N =>
  (Fn(() => {
    if (was) positionLocal.assign(was);
    const to: N = positionLocal.toVar();
    const p: N = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(u.foot).toVar();
    iceAt.assign(p);
    If(u.sunk.greaterThan(0), () => {
      const k: N = p.y.div(u.tall).clamp(0, 1).toVar();
      const down: N = mix(u.sunk.mul(u.sunk), u.sunk, k).toVar();
      const tall: N = mix(1, 0.012, down).toVar();
      const low: N = float(1).sub(k.mul(down.oneMinus())).toVar();
      const out: N = max(length(p.xz), 0.001).toVar();
      const most: N = mix(1.4, low.mul(0.1).add(0.4), ease(0, 0.7, u.sunk)).toVar();
      const drawn: N = out.div(pow(pow(out.div(most), 4).add(1), 0.25)).toVar();
      const folds = sin(p.x.mul(23).add(p.z.mul(17))).mul(sin(p.z.mul(29).sub(p.x.mul(11)).add(p.y.mul(9))));
      const way: N = atan(p.z, p.x).toVar();
      const uneven = sin(way.mul(3).add(u.foot.x.mul(5))).add(sin(way.mul(5).add(u.foot.z.mul(7))).mul(0.6));
      const wide: N = drawn.div(out).mul(u.sunk.mul(0.25).mul(low).add(1)).mul(u.sunk.mul(0.16).mul(uneven).mul(low).add(1)).toVar();
      // As it comes down it rounds: highest in the middle, thin at its edge.
      const dome = mix(1, sqrt(max(0, float(1).sub(pow(min(1, drawn.div(most)), 2).mul(0.96)))), ease(0.35, 0.85, u.sunk));
      const flat: N = vec3(p.x.mul(wide), max(p.y.mul(tall).mul(dome).sub(u.sunk.mul(0.03).mul(folds).mul(tall)), 0.004), p.z.mul(wide)).toVar();
      to.assign(modelWorldMatrixInverse.mul(vec4(flat.add(u.foot), 1)).xyz);
      // Its normal turns in the world, and goes back into the figure's own space, out of which three takes it again.
      const n: N = normalize(normalize(modelNormalMatrix.mul(normalLocal)).mul(vec3(tall, wide, tall))).toVar();
      const side = (i: number): N => dot(modelWorldMatrix.element(i).xyz, n);
      normalLocal.assign(vec3(side(0), side(1), side(2)));
    });
    return to;
  }) as N)();

/** How far above the line where the ice ends a point is, in metres: it climbs in tongues, never level. */
const over = (): N => iceAt.y.sub(u.line).sub(sNoise(iceAt.mul(7)).sub(0.5).mul(0.13)).sub(sNoise(iceAt.mul(26)).sub(0.5).mul(0.05));

const speck = fn("iceSpeck", "float", { at: "vec3" }, (at) => {
  const p: N = fract(at.mul(0.3183099).add(0.1)).mul(17).toVar();
  return fract(p.x.mul(p.y).mul(p.z).mul(p.x.add(p.y).add(p.z)));
});
/** Ice lets most of the light by: its shadow is thin, and goes as it sinks. */
const shades = (): N => over().greaterThanEqual(0).or(speck(floor(screenCoordinate.xyx)).lessThanEqual(u.there.mul(0.34)));

const aboves = new WeakMap<Material, Material>();
/** `material` as its own surface above the line, paler with rime just over it. Every figure in `material` has the same. */
export function ownAbove(material: Material): Material {
  const has = aboves.get(material);
  if (has) return has;
  if (!(material as MeshStandardMaterial).isMeshStandardMaterial && !(material instanceof Lit)) return material;
  const m: N = new Lit().copy(material as unknown as Lit);
  const colour: N = m.colorNode ?? materialColor;
  // Three would lay a mesh's own colours over the rime.
  const painted = m.vertexColors === true;
  m.vertexColors = false;
  m.positionNode = melts(m.positionNode);
  m.maskShadowNode = shades();
  m.colorNode = Fn(() => {
    const c: N = vec4(colour).toVar();
    if (painted) c.mulAssign(vertexColor());
    const up: N = over().toVar();
    up.lessThan(0).discard();
    const rime = ease(0, 0.11, up).oneMinus();
    return vec4(mix(c.rgb, vec3(0.62, 0.72, 0.76), rime.mul(sNoise(iceAt.mul(60)).mul(0.6).add(0.35))), c.a);
  })();
  aboves.set(material, m);
  material.addEventListener("dispose", () => {
    m.dispose();
    aboves.delete(material);
  });
  return m;
}

/** How much slower light goes in it than in air, how thick it is taken to be, in metres, and the colour that is left of white light after `far` of it. */
const CLEAR = { slows: 1.16, thick: 0.22, colour: new Color("#8fc3cc"), far: 0.55 } as const;

class Ice extends Lit {
  static override get type(): string {
    return "Ice";
  }
  /** What shines off it straight: less than off other things, as it is nearly as light as air. */
  override setupSpecular(): void {
    const off = vec3(((CLEAR.slows - 1) / (CLEAR.slows + 1)) ** 2);
    (specularColor as N).assign(off);
    (specularColorBlended as N).assign(off);
    (specularF90 as N).assign(1);
  }
}

/**
 * What is seen through it: the picture as it was before anything see-through was drawn, bent by its surface and
 * dimmed by its thickness. As three.js 0.172 had it, which drew all that is solid a second time for it. Now the
 * picture is copied as it stands (`viewportOpaqueMipTexture`).
 */
const through = Fn(() => {
  const [n, v]: N[] = [normalize(normalWorld).toVar(), normalize(cameraPosition.sub(positionWorld)).toVar()];
  const long = (i: number): N => length(modelWorldMatrix.element(i).xyz);
  const ray: N = normalize(refract(v.negate(), n, 1 / CLEAR.slows)).mul(vec3(long(0), long(1), long(2)).mul(CLEAR.thick)).toVar();
  const leaves: N = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(positionWorld.add(ray), 1))).toVar();
  const at: N = leaves.xy.div(leaves.w).mul(0.5).add(0.5).toVar();
  const blurred = log2(screenSize.x).mul(roughness.mul(Math.min(1, CLEAR.slows * 2 - 2)));
  const behind: N = textureBicubicLevel(viewportOpaqueMipTexture(vec2(at.x, at.y.oneMinus())), blurred);
  const { r, g, b } = CLEAR.colour;
  const left = exp(vec3(Math.log(r), Math.log(g), Math.log(b)).mul(length(ray).div(CLEAR.far)));
  // What shines off it instead, the more the more edge-on it is seen.
  const turns: N = roughness.mul(vec4(-1, -0.0275, -0.572, 0.022)).add(vec4(1, 0.0425, 1.04, -0.04)).toVar();
  const edge: N = min(turns.x.mul(turns.x), exp2(dot(n, v).clamp(0, 1).mul(-9.28))).mul(turns.x).add(turns.y).toVar();
  const shines = specularColor.mul(edge.mul(-1.04).add(turns.z)).add(edge.mul(1.04).add(turns.w));
  return behind.rgb.mul(diffuseColor.rgb).mul(left).mul(shines.oneMinus());
}) as N;

let ice: Ice | null = null;
/** The ice below the line: clouded and veined within, and the brighter the more edge-on it is seen and the nearer the sun is behind it. */
export function iceBelow(): Material {
  if (ice) return ice;
  const m = (ice = new Ice({ color: "#eef7f8", roughness: 0.08, metalness: 0 }));
  m.name = "ice";
  const kept = (name: string): N => property("float", name);
  const [up, cloud, vein] = [kept("iceUp"), kept("iceCloud"), kept("iceVein")];
  m.positionNode = melts(null);
  m.colorNode = Fn(() => {
    up.assign(over());
    up.greaterThan(0).discard();
    cloud.assign(sNoise(iceAt.mul(5)).mul(0.6).add(sNoise(iceAt.mul(13)).mul(0.4)));
    vein.assign(ease(0, 0.05, abs(sNoise(iceAt.mul(vec3(6, 3.5, 6)).add(3.7)).sub(0.5))).oneMinus());
    return vec4(materialColor.rgb, 1);
  })();
  // It is drawn after all that is solid, and what is seen through it takes the place of the light on it.
  m.backdropNode = through();
  m.after.push(({ reflectedLight, sun }: Fallen) => {
    const [view, face]: N[] = [positionViewDirection, normalize(normalViewGeometry).toVar()];
    const edge: N = pow(abs(dot(face, view)).clamp(0, 1).oneMinus(), 2.2).toVar();
    const rime = ease(0, 0.07, up.negate()).oneMinus();
    const shines: N = u.sky.mul(edge.mul(0.62).add(0.015).add(cloud.mul(cloud).mul(0.05)).add(vein.mul(0.05)).add(rime.mul(0.55))).toVar();
    if (sun) {
      const behind = pow(float(0.5).sub(dot(view, sun.way).mul(0.5)).clamp(0, 1), 2);
      const rough = normalize(face.add(vec3(sNoise(iceAt.mul(34)), sNoise(iceAt.mul(34).add(9)), sNoise(iceAt.mul(34).add(21))).sub(0.5).mul(0.55)));
      const glint = pow(dot(rough, normalize(sun.way.add(view))).clamp(0, 1), 140);
      shines.addAssign(u.sun.mul(min(behind.mul(edge.mul(0.42).add(0.015).add(vein.mul(0.04))).add(glint.mul(0.55)), 0.8)));
    }
    // The low sun on it glints, and never burns a hole in the picture.
    reflectedLight.directSpecular.assign(min(reflectedLight.directSpecular, vec3(0.55)).add(shines.mul(u.there)));
  });
  return m;
}

const at = new Vector3();
/** What ice adds of its own to the sky it shows: a cold blue, by any light. */
const COLD = new Color("#7fa6b8");
/** Before all else that is see-through, which isn't seen through it. */
const FIRST = -1000;

/** The meshes of a figure that turn: all but the glow. */
function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((o) => void ((o as Mesh).isMesh && (o as Mesh).material !== glowMaterial && meshes.push(o as Mesh)));
  return meshes;
}

const above = (mesh: Mesh): Material | Material[] => (Array.isArray(mesh.material) ? mesh.material.map(ownAbove) : ownAbove(mesh.material));

/** `mesh` drawn again in `material`, in the same pose. */
function again(mesh: Mesh, material: Material | Material[]): Mesh {
  const twin = mesh instanceof SkinnedMesh ? new SkinnedMesh(mesh.geometry, material) : (mesh.clone(false) as Mesh);
  twin.material = material;
  if (mesh instanceof SkinnedMesh && twin instanceof SkinnedMesh) {
    twin.bindMode = mesh.bindMode;
    twin.bind(mesh.skeleton, mesh.bindMatrix);
    twin.boundingSphere = mesh.boundingSphere;
  }
  twin.position.copy(mesh.position);
  twin.quaternion.copy(mesh.quaternion);
  twin.scale.copy(mesh.scale);
  twin.frustumCulled = mesh.frustumCulled;
  return twin;
}

/** The ice of `mesh`, to hang beside it. */
function iceOf(mesh: Mesh): Mesh {
  const twin = again(mesh, iceBelow());
  twin.castShadow = false;
  twin.renderOrder = FIRST;
  return twin;
}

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
  private readonly now = whole();
  private readonly own: { mesh: Mesh; was: Material | Material[]; layers: number; ice: Mesh }[] = [];

  /** `root` is the figure, `height` metres tall, standing at `foot`. */
  constructor(
    root: Object3D,
    foot: { x: number; y: number; z: number },
    height: number,
  ) {
    this.now.foot.set(foot.x, foot.y, foot.z);
    root.updateWorldMatrix(true, true);
    const meshes = meshesOf(root).filter((m) => m.visible);
    this.now.tall = tallNow(meshes, this.now.foot, height);
    for (const mesh of meshes) {
      const ice = iceOf(mesh);
      mesh.parent?.add(ice);
      for (const m of [mesh, ice]) turned.set(m, this.now);
      this.own.push({ mesh, was: mesh.material, layers: mesh.layers.mask, ice });
      mesh.material = above(mesh);
    }
  }

  /** Draws it as far gone as `water` says. */
  show(water: Water): void {
    const { now } = this;
    const { sunk } = runOf(water.melt);
    now.line = -0.12 + (now.tall + 0.3) * water.clear;
    now.sunk = sunk;
    // What is left of it at the last is only its puddle, which runs away.
    now.there = 1 - Math.min(1, Math.max(0, (sunk - 0.86) / 0.14));
    now.sky.copy(live.skyHorizon).lerp(live.hemiSky, 0.5).lerp(COLD, 0.55);
    now.sun.copy(live.keyColor);
    const left = sunk < 0.999;
    for (const { mesh, ice } of this.own) {
      // No tongue of it reaches the feet before. For as long as it is in the picture all of that is copied for it.
      ice.visible = left && now.line > -0.09;
      mesh.castShadow = left;
      // All of it is ice, and nothing of its own surface is left to draw.
      if (water.clear >= 1) mesh.layers.disableAll();
      ice.matrixAutoUpdate = mesh.matrixAutoUpdate;
    }
  }

  dispose(): void {
    for (const { mesh, was, layers, ice } of this.own) {
      mesh.material = was;
      mesh.castShadow = true;
      mesh.layers.mask = layers;
      turned.delete(mesh);
      ice.removeFromParent();
      // Its material serves everybody and is kept, so three would keep what it has of this mesh too.
      ice.dispose();
    }
  }
}

/** What draws each figure that may turn in the level that is open. */
const mayTurn = new Set<() => Object3D | null>();

/** Tells of a figure that may turn to water in this level, so that what it wears then is ready. The function it returns takes that back. */
export function mayMelt(figure: () => Object3D | null): () => void {
  mayTurn.add(figure);
  return () => void mayTurn.delete(figure);
}

/** All that is drawn of those who may turn, as it is when they do, to have its shaders made before (./gpu/standIns.ts). */
export const sampleIce = (): Mesh[] =>
  [...mayTurn].flatMap((figure) => {
    const root = figure();
    return root ? meshesOf(root).flatMap((mesh) => [Object.assign(again(mesh, above(mesh)), { castShadow: true, receiveShadow: mesh.receiveShadow }), iceOf(mesh)]) : [];
  });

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
