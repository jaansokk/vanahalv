import { useFrame, useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, Vector3 } from "three";
import { NodeMaterial } from "three/webgpu";
import { mulberry32 } from "../lib/random";
import { useDispose } from "./dispose";
import { tsl, type N } from "./gpu/tsl";

const { Fn, attribute, cameraProjectionMatrix, exp, length, modelViewMatrix, positionGeometry, sin, uniform, uv, vec3, vec4 } = tsl;

// The dream's stars, strewn over the whole sky. The sums are those of drei's `Stars`, which draws them as points:
// WebGPU has none wider than a pixel, so here each is a small sheet.

const COUNT = 7000;
/** How far off the nearest may be, in metres, and how much further the others. */
const [NEAR, DEEPER] = [150, 30];

/** Where each star is, and how large. */
export function starfield(count = COUNT): { at: Float32Array; size: Float32Array } {
  const rand = mulberry32(19);
  const size = Float32Array.from({ length: count }, () => (0.5 + 0.5 * rand()) * 6);
  const at = new Float32Array(count * 3);
  const v = new Vector3();
  let r = NEAR + DEEPER;
  for (let i = 0; i < count; i++) {
    r -= (DEEPER / count) * rand();
    v.setFromSphericalCoords(r, Math.acos(1 - rand() * 2), rand() * 2 * Math.PI).toArray(at, i * 3);
  }
  return { at, size };
}

/** The stars' material, and what changes in it each frame. */
export function starMaterial() {
  const u = { time: uniform(0) as N, scale: uniform(1) as N };
  const m = new NodeMaterial();
  m.name = "stars";
  Object.assign(m, { transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending });
  m.vertexNode = Fn(() => {
    const mv: N = modelViewMatrix.mul(vec4(attribute("aAt", "vec3"), 0.5)).toVar();
    // So many pixels wide whatever the picture's size: the further off, the smaller. All twinkle together.
    const wide = attribute("aSize", "float").mul(30).mul(sin(u.time.add(100)).add(3)).div(u.scale);
    return cameraProjectionMatrix.mul(mv.add(vec4(positionGeometry.xy.mul(wide), 0, 0)));
  })();
  m.fragmentNode = Fn(() => {
    const d: N = length(uv().sub(0.5));
    return vec4(vec3(0.9), exp(d.sub(0.25).mul(16)).add(1).reciprocal());
  })();
  return { m, u };
}

export function Stars() {
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const projection = useThree((s) => s.camera.projectionMatrix);
  const geometry = useMemo(() => {
    const { at, size } = starfield();
    const sheet = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = sheet.index;
    g.setAttribute("position", sheet.attributes.position!);
    g.setAttribute("uv", sheet.attributes.uv!);
    g.setAttribute("aAt", new InstancedBufferAttribute(at, 3));
    g.setAttribute("aSize", new InstancedBufferAttribute(size, 1));
    g.instanceCount = COUNT;
    return g;
  }, []);
  const { m: material, u } = useMemo(starMaterial, []);
  useDispose(useMemo(() => [geometry, material], [geometry, material]));
  useFrame((state) => {
    u.time.value = state.clock.elapsedTime * 0.4;
    // Pixels per world unit at distance 1.
    u.scale.value = height * 0.5 * projection.elements[5]!;
  });
  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}
