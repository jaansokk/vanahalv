// Builds the shader of a material as the browser would be handed it, with no graphics chip, so that a test can
// tell whether it can be built at all, and read what it does. For tests only.

import { BufferGeometry, DirectionalLight, Float32BufferAttribute, FogExp2, HemisphereLight, InstancedMesh, Mesh, PerspectiveCamera, PlaneGeometry, PointLight, Scene, type Light, type Material } from "three";
import { LightsNode, WebGPURenderer } from "three/webgpu";
import { teachLit } from "./lit";
import { tsl, type N } from "./tsl";

const { color, densityFogFactor, fog } = tsl;

/** What a drawn thing can have more of than three's own plane: so many numbers for each point, by name. */
export type Extra = Readonly<Record<string, number>>;

export interface Built {
  vertex: string;
  fragment: string;
}

/** What three complained about while it built the last one. */
export const complaints: string[] = [];

let renderer: N = null;
function stand(): N {
  if (renderer) return renderer;
  const canvas = { width: 8, height: 8, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => null, setAttribute() {} };
  renderer = new WebGPURenderer({ canvas: canvas as unknown as HTMLCanvasElement });
  const { backend } = renderer;
  backend.renderer = renderer;
  renderer._bindings = undefined;
  backend.device = { features: new Set<string>(), limits: {} };
  // It is never started, and so can't tell what it can do.
  renderer.hasCompatibility = () => true;
  teachLit(renderer);
  return renderer;
}

/** A plane with `extra` for each of its points. */
export function plane(extra: Extra = {}): BufferGeometry {
  const g = new PlaneGeometry(1, 1);
  for (const [name, size] of Object.entries(extra)) g.setAttribute(name, new Float32BufferAttribute(new Float32Array(4 * size), size));
  return g;
}

/** The shader of `material` on a plane with `extra`, under the sky, a sun with a shadow and a lamp, in fog. `many` draws it instanced. */
export function built(material: Material, extra: Extra = {}, many = false): Built {
  const to = stand();
  const scene = new Scene();
  scene.fog = new FogExp2("#888888", 0.01);
  const sun = new DirectionalLight();
  const lights: Light[] = [new HemisphereLight(), sun, new PointLight()];
  const camera = new PerspectiveCamera();
  const mesh = many ? new InstancedMesh(plane(extra), material, 2) : new Mesh(plane(extra), material);
  scene.add(mesh, ...lights);
  const nodes: N = to.library.fromMaterial(material) ?? material;
  const b: N = to.backend.createNodeBuilder(mesh, to);
  Object.assign(b, { scene, material: nodes, camera, lightsNode: new LightsNode().setLights(lights), environmentNode: null, fogNode: fog(color(0.5, 0.5, 0.5), densityFogFactor(0.01)), clippingContext: null });
  b.context.material = nodes;
  const [error, warn] = [console.error, console.warn];
  complaints.length = 0;
  console.error = console.warn = (...said: unknown[]) => void complaints.push(said.map(String).join(" "));
  try {
    b.build();
  } finally {
    [console.error, console.warn] = [error, warn];
  }
  return { vertex: b.vertexShader, fragment: b.fragmentShader };
}
