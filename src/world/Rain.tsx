import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  Color,
  FogExp2,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  Vector3,
} from "three";
import { NodeMaterial } from "three/webgpu";
import { live } from "../lib/atmosphere";
import { mulberry32 } from "../lib/random";
import { ease, tsl, type N } from "./gpu/tsl";
import { playerState } from "./input";

const { Fn, abs, attribute, cameraProjectionMatrix, cross, exp, float, fract, mix, mod, modelViewMatrix, normalize, positionGeometry, select, uniform, varyingProperty, vec2, vec3, vec4 } = tsl;

// Rain: thin streaks falling through a box of air round Elli, as much as the live atmosphere's
// `rain` asks for, so it eases in and out with the light. Each drop is a quad stretched along its
// fall and turned to face the camera, so it reads from the side view and from above. The box
// follows Elli, and drops wrap round inside it, so none jumps as she walks.

const SPAN = 40; // metres across, in x and z
const HEIGHT = 14; // metres, from the ground up
const SPEED = 9; // metres a second
const WIND = 1.2; // metres a second along x, so the rain slants a little
const WHITE = new Color(1, 1, 1);

/** The rain's material, and what changes in it each frame. */
export function rainMaterial() {
  const u = { time: uniform(0) as N, center: uniform(new Vector3()) as N, camera: uniform(new Vector3()) as N, amount: uniform(0) as N, colour: uniform(new Color()) as N, fog: uniform(new Color()) as N, fogDensity: uniform(0) as N, opacity: uniform(0.45) as N };
  const offset: N = attribute("aOffset", "vec3");
  const seed: N = attribute("aSeed", "float");
  const out = (name: string): N => varyingProperty("float", name);
  const [vAlpha, vAlong, vAcross, vDepth] = [out("rainAlpha"), out("rainAlong"), out("rainAcross"), out("rainDepth")];
  const m = new NodeMaterial();
  Object.assign(m, { name: "rain", transparent: true, depthWrite: false, fog: false });
  m.vertexNode = Fn(() => {
    const speed: N = fract(seed.mul(7.31)).mul(0.3).add(0.85).mul(SPEED).toVar();
    const fall = offset.y.mul(HEIGHT).add(u.time.mul(speed));
    const y: N = float(HEIGHT).sub(mod(fall, HEIGHT)).toVar();
    const base = offset.xz.mul(SPAN).add(vec2(u.time.mul(WIND), 0));
    const xz: N = u.center.xz.add(mod(base.sub(u.center.xz), SPAN)).sub(0.5 * SPAN).toVar();
    const head: N = vec3(xz.x, y, xz.y).toVar();
    const dir: N = normalize(vec3(WIND, speed.negate(), 0)).toVar();
    const len = fract(seed.mul(3.17)).mul(0.3).add(0.35);
    // Across the streak, square to its fall and to the line of sight.
    const side = normalize(cross(dir, head.sub(u.camera)));
    vAlong.assign(positionGeometry.y.add(0.5));
    vAcross.assign(positionGeometry.x.mul(2));
    const p = head.sub(dir.mul(len).mul(vAlong)).add(side.mul(positionGeometry.x).mul(0.024));
    const mv: N = modelViewMatrix.mul(vec4(p, 1)).toVar();
    vDepth.assign(mv.z.negate());
    // Drops fade in at the top of the box and out as they reach the ground.
    vAlpha.assign(ease(0, 1.5, float(HEIGHT).sub(y)).mul(ease(0, 0.3, y)));
    // Only a share of the drops falls, so the rain can thin out. The others are nowhere, or they would cost as much as those seen.
    return select(seed.greaterThan(u.amount), vec4(2, 2, 2, 1), cameraProjectionMatrix.mul(mv));
  })();
  m.fragmentNode = Fn(() => {
    const a: N = vAlpha.mul(u.opacity).mul(abs(vAcross).oneMinus()).mul(mix(1, 0.35, vAlong)).toVar();
    // Fade out right in front of the camera, so no drop fills the frame, and into the fog far away.
    a.mulAssign(ease(2.5, 8, vDepth));
    const thick: N = u.fogDensity.mul(vDepth).toVar();
    const f: N = exp(thick.mul(thick).negate()).oneMinus().toVar();
    a.mulAssign(f.mul(0.85).oneMinus());
    a.lessThan(0.002).discard();
    return vec4(mix(u.colour, u.fog, f), a);
  })();
  return { m, u };
}

export function Rain({ count = 6000 }: { count?: number }) {
  const scene = useThree((s) => s.scene);
  const mesh = useRef<Mesh>(null);
  const { geometry, material, u } = useMemo(() => {
    const quad = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position!);
    const rand = mulberry32(11);
    const offsets = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      offsets.set([rand(), rand(), rand()], i * 3);
      seeds[i] = rand();
    }
    g.setAttribute("aOffset", new InstancedBufferAttribute(offsets, 3));
    g.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    g.instanceCount = count;
    const { m, u } = rainMaterial();
    return { geometry: g, material: m, u };
  }, [count]);

  useFrame((state) => {
    const amount = live.rain;
    if (mesh.current) mesh.current.visible = amount > 0.01;
    if (amount <= 0.01) return;
    u.time.value = state.clock.elapsedTime;
    u.amount.value = amount;
    (u.center.value as Vector3).copy(playerState.position);
    (u.camera.value as Vector3).copy(state.camera.position);
    // Lit by the sky: lighter than the mist it falls through.
    (u.colour.value as Color).copy(live.mistColor).lerp(WHITE, 0.35);
    (u.fog.value as Color).copy(live.fogColor);
    u.fogDensity.value = scene.fog instanceof FogExp2 ? scene.fog.density : live.fogDensity;
  });

  // Each frame decides whether it shows: with no rain, none of its drops is drawn.
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
