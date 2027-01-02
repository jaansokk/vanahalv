import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  Vector3,
} from "three";
import { NodeMaterial } from "three/webgpu";
import { live } from "../lib/atmosphere";
import { mulberry32 } from "../lib/random";
import { ease, fbm2, tsl, type N } from "./gpu/tsl";

const { Fn, If, attribute, cameraProjectionMatrix, cameraViewMatrix, dot, length, mix, mod, modelViewMatrix, positionGeometry, sin, uniform, uv, varyingProperty, vec2, vec3, vec4 } = tsl;

/** The mist's material, and what changes in it each frame. */
export function mistMaterial() {
  const u = { time: uniform(0) as N, flat: uniform(0) as N, around: uniform(new Vector3()) as N, follows: uniform(0) as N, colour: uniform(new Color()) as N, opacity: uniform(0.3) as N };
  const seed: N = attribute("aSeed", "float");
  const scale: N = attribute("aScale", "float");
  const out = (type: string, name: string): N => varyingProperty(type, name);
  const [vEdge, vUp, vSeen, vHer] = [out("float", "mistEdge"), out("float", "mistUp"), out("vec3", "mistSeen"), out("vec3", "mistHer")];
  const m = new NodeMaterial();
  Object.assign(m, { transparent: true, depthWrite: false, fog: false });
  m.vertexNode = Fn(() => {
    const c: N = attribute("aOffset", "vec3").toVar();
    // Drift slowly along x and wrap far away in the fog.
    c.x.assign(mod(c.x.add(u.time.mul(0.35).mul(seed.mul(0.8).add(0.6))).sub(u.around.x).add(60), 120).sub(60).add(u.around.x));
    vEdge.assign(1);
    If(u.follows.greaterThan(0.5), () => {
      // Round her in z too, clearing where it wraps, as that is nearer than the fog.
      const z: N = mod(c.z.sub(u.around.z).add(34), 40).toVar();
      vEdge.assign(ease(0, 4, z).mul(ease(40, 36, z)));
      c.z.assign(z.sub(34).add(u.around.z));
      c.y.addAssign(u.around.y);
    });
    c.z.addAssign(sin(u.time.mul(0.05).add(seed.mul(10))).mul(1.5));
    c.y.addAssign(sin(u.time.mul(0.11).add(seed.mul(6))).mul(0.15));
    // Seen from the side, mist is a billboard facing the camera, wide and low.
    const spread: N = positionGeometry.xy.mul(scale).mul(vec2(1, 0.42)).toVar();
    const billboard = modelViewMatrix.mul(vec4(c, 1)).add(vec4(spread, 0, 0));
    // How high over the ground she stands on, along the world's up as the camera sees it.
    vUp.assign(c.y.sub(u.around.y).add(dot(vec3(spread, 0), cameraViewMatrix.element(1).xyz)));
    // Seen from above, it lies flat over the ground, so it doesn't fill the frame. The plane's y runs
    // to -z, so its front face turns up to the camera rather than down, where it would be culled.
    // In a level it lies over what grows low there, or each bush would cut a hole with sharp edges in it.
    const ground = c.add(vec3(positionGeometry.x.mul(scale), u.follows.mul(1.4), positionGeometry.y.mul(scale).mul(-0.7)));
    const mv: N = mix(billboard, modelViewMatrix.mul(vec4(ground, 1)), u.flat).toVar();
    vSeen.assign(mv.xyz);
    vHer.assign(cameraViewMatrix.mul(vec4(u.around.add(vec3(0, 0.6, 0)), 1)).xyz);
    return cameraProjectionMatrix.mul(mv);
  })();
  m.fragmentNode = Fn(() => {
    const at: N = uv();
    const own: N = seed.toVarying();
    const falloff = ease(0.15, 1, length(at.sub(0.5).mul(vec2(1, 1.6))).mul(2)).oneMinus();
    const a: N = falloff.mul(u.opacity).mul(vEdge).toVar();
    // Fade out right in front of the camera, so the mist never fills the frame.
    a.mulAssign(ease(2, 9, vSeen.z.negate()));
    // Thinner where it lies before her, so that a pale coat still shows in pale mist.
    const off = length(vSeen.xy.div(vSeen.z).sub(vHer.xy.div(vHer.z))).mul(vHer.z.negate());
    const thin = mix(1, mix(0.25, 1, ease(0.5, 2.6, off)), ease(-0.5, 1, vSeen.z.sub(vHer.z)));
    // A standing sheet thins out towards the ground, or it would end in a hard line where it goes into it.
    a.mulAssign(mix(1, thin.mul(mix(ease(0.1, 1.3, vUp), 1, u.flat)), u.follows));
    // Its lumps are worked out last, and only where there is any of it: half of each sheet is past its edge.
    If(a.greaterThanEqual(0.002), () => {
      const n = fbm2(at.mul(vec2(3, 1.6)).add(vec2(u.time.mul(0.02).add(own.mul(13)), own.mul(7).sub(u.time.mul(0.01)))));
      a.mulAssign(ease(0.3, 0.8, n));
    });
    a.lessThan(0.002).discard();
    return vec4(u.colour, a);
  })();
  return { m, u };
}

/**
 * Drifting mist, round the middle of the world, or round the spot on the ground `follow` gives, for a
 * level longer than it reaches. While `indoors` says that she is in a room there is none: a room seen
 * from above stands open to it, and it would drift through the walls.
 */
export function Mist({ count = 70, follow, indoors }: { count?: number; follow?: () => { x: number; y: number; z: number }; indoors?: () => boolean }) {
  const { geometry, material, u } = useMemo(() => {
    const base = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute("position", base.attributes.position!);
    g.setAttribute("uv", base.attributes.uv!);
    const rand = mulberry32(3);
    const offsets: number[] = [];
    const scales: number[] = [];
    const seeds: number[] = [];
    for (let i = 0; i < count; i++) {
      offsets.push((rand() - 0.5) * 120, 0.5 + rand() * 1.4, -34 + rand() * 40);
      scales.push(7 + rand() * 11);
      seeds.push(rand());
    }
    g.setAttribute("aOffset", new InstancedBufferAttribute(new Float32Array(offsets), 3));
    g.setAttribute("aScale", new InstancedBufferAttribute(new Float32Array(scales), 1));
    g.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(seeds), 1));
    g.instanceCount = count;
    const { m, u } = mistMaterial();
    return { geometry: g, material: m, u };
  }, [count]);

  const dir = useMemo(() => new Vector3(), []);
  const outside = useRef<number | null>(null);
  useFrame((state, dt) => {
    u.time.value = state.clock.elapsedTime;
    if (follow) {
      const { x, y, z } = follow();
      const at = u.around.value as Vector3;
      // Up and down with the ground, a little at a time, so that no jump lifts it.
      at.set(x, u.follows.value === 0 ? y : at.y + (y - at.y) * 0.03, z);
      u.follows.value = 1;
    }
    (u.colour.value as Color).copy(live.mistColor);
    // How steeply the camera looks down decides between billboards and flat layers.
    const down = -state.camera.getWorldDirection(dir).y;
    const flat = Math.min(1, Math.max(0, (down - 0.25) / 0.25));
    u.flat.value = flat;
    const out = indoors?.() ? 0 : 1;
    outside.current = outside.current === null ? out : outside.current + (out - outside.current) * Math.min(1, dt * 2);
    u.opacity.value = live.mistOpacity * (1 - 0.45 * flat) * outside.current;
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}
