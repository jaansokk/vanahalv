// Checks a reshaped child's own mesh against the built body in assets/elli/, standing at rest: her
// neck and her fingers are a child's for her size, her tummy is rounded and lies low without standing
// out from her chest, her back is one long curve, and the grown body is left as it was.
import { readFileSync } from "node:fs";
import { BufferAttribute, Group, SkinnedMesh, Vector3, type BufferGeometry } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { beforeAll, describe, expect, it } from "vitest";
import { FIGURES, figureOf, type FigureId, type Weight } from "./figure";
import { childGeometry, reshape, shapeOf } from "./reshape";
import { bonesByName } from "./rig";
import { childBody, sculpt } from "./sculpt";

let body: Group;

beforeAll(async () => {
  const data = readFileSync(new URL("../../assets/elli/elli-body.glb", import.meta.url));
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  body = await new Promise((resolve, reject) => new GLTFLoader().parse(buffer, "", (gltf) => resolve(gltf.scene), reject));
});

const CHILDREN = FIGURES.filter((f) => f.age !== null).map((f) => f.id) as Exclude<FigureId, "adult">[];

function meshOf(model: Group): SkinnedMesh {
  let mesh: SkinnedMesh | null = null;
  model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) mesh = o as SkinnedMesh;
  });
  return mesh!;
}

/** A child as she stands at rest, measured in centimetres on her. `made` is what her mesh is made by. */
function measured(id: Exclude<FigureId, "adult">, weight: Weight, made: (mesh: SkinnedMesh) => SkinnedMesh["geometry"] = childBody) {
  const model = clone(body) as Group;
  const plan = reshape(model, figureOf(id).height, shapeOf(id, weight));
  model.updateMatrixWorld(true);
  const mesh = meshOf(model);
  mesh.geometry = made(mesh);
  const cm = plan.scale * 100;
  const at = Array.from({ length: mesh.geometry.getAttribute("position").count }, (_, i) => mesh.getVertexPosition(i, new Vector3()).multiplyScalar(cm));
  const bones = bonesByName(model);
  const joint = (name: string) => bones.get(name)!.getWorldPosition(new Vector3()).multiplyScalar(cm);
  const index = mesh.geometry.getIndex()!;
  /** Her outline at a height, but for her arms: where the level plane there cuts her skin. */
  const cut = (y: number): [x: number, z: number][] => {
    const points: [number, number][] = [];
    for (let i = 0; i < index.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [at[index.getX(i + k)]!, at[index.getX(i + ((k + 1) % 3))]!];
        if (a.y < y === b.y < y) continue;
        const t = (y - a.y) / (b.y - a.y);
        points.push([a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]);
      }
    }
    return points.filter(([x]) => Math.abs(x) < 16);
  };
  /** How far round her a tape goes at a height: the length of the line drawn tight round her there. */
  const girth = (y: number) => {
    const points = cut(y);
    let far = 0;
    // The width of the outline seen from every side, whose mean times pi is the length round it.
    for (let n = 0; n < 90; n++) {
      const [c, s] = [Math.cos((n * Math.PI) / 90), Math.sin((n * Math.PI) / 90)];
      const across = points.map(([x, z]) => x * c + z * s);
      far += Math.max(...across) - Math.min(...across);
    }
    return (far / 90) * Math.PI;
  };
  const depths = (y: number) => {
    const z = cut(y)
      .filter(([x]) => Math.abs(x) < 6)
      .map((p) => p[1]);
    return { front: Math.max(...z), back: Math.min(...z) };
  };
  /** The tightest a tape goes round her neck, and the furthest round her head. */
  const [neckAt, headAt] = [joint("neck_01").y, joint("Head").y];
  const crown = Math.max(...at.map((p) => p.y));
  const heights = (from: number, to: number) => Array.from({ length: 13 }, (_, n) => from + ((to - from) * n) / 12);
  return {
    mesh,
    joint,
    depths,
    heights,
    neck: Math.min(...heights(neckAt, headAt).map(girth)),
    head: Math.max(...heights(headAt + (crown - headAt) * 0.4, headAt + (crown - headAt) * 0.8).map(girth)),
    neckLong: headAt - neckAt,
  };
}

describe("the child of six in her own mesh", () => {
  it("has a neck about half as far round as her head, where the grown body's scaled down is thin", () => {
    const { neck, head, neckLong } = measured("child-6", "fuller");
    expect(neck / head).toBeGreaterThan(0.49);
    expect(neck / head).toBeLessThan(0.57);
    // In centimetres: a child of six has a neck of about 26 cm.
    expect(neck).toBeGreaterThan(24.5);
    expect(neck).toBeLessThan(28);
    expect(neckLong).toBeLessThan(3.6);
  });

  it("has short fingers: her middle one no longer than her palm, where the grown body's is longer", () => {
    for (const weight of ["slight", "fuller"] as const) {
      const { joint } = measured("child-6", weight);
      const finger = joint("middle_01_l").distanceTo(joint("middle_04_leaf_l"));
      const palm = joint("hand_l").distanceTo(joint("middle_01_l"));
      const grown = (() => {
        body.updateMatrixWorld(true);
        const place = (name: string) => bonesByName(body).get(name)!.getWorldPosition(new Vector3());
        return place("middle_01_l").distanceTo(place("middle_04_leaf_l")) / place("hand_l").distanceTo(place("middle_01_l"));
      })();
      expect(finger / palm).toBeLessThan(grown * 0.85);
      expect(finger / palm).toBeGreaterThan(grown * 0.7);
    }
  });

  it("has a tummy that is rounded and low, and stands no more than a little ahead of her chest", () => {
    const { joint, depths, heights } = measured("child-6", "fuller");
    const [hip, neck] = [joint("thigh_l").y, joint("neck_01").y];
    const front = heights(hip, hip + 0.8 * (neck - hip)).map((y) => ({ up: (y - hip) / (neck - hip), z: depths(y).front }));
    const chest = Math.max(...front.filter((p) => p.up > 0.55).map((p) => p.z));
    const tummy = front.filter((p) => p.up <= 0.55).reduce((best, p) => (p.z > best.z ? p : best));
    expect(tummy.z).toBeGreaterThan(chest - 0.5);
    expect(tummy.z).toBeLessThan(chest + 1.5);
    // Furthest forward in the lower half of her trunk, not under her ribs.
    expect(tummy.up).toBeLessThan(0.5);
  });

  it("has a back that is one long shallow curve, where scaling alone leaves it drawn in over a shelf", () => {
    const hollow = (made?: (mesh: SkinnedMesh) => SkinnedMesh["geometry"]) => {
      const { joint, depths, heights } = measured("child-6", "fuller", made);
      const [hip, neck] = [joint("thigh_l").y, joint("neck_01").y];
      const back = (from: number, to: number) => heights(hip + from * (neck - hip), hip + to * (neck - hip)).map((y) => depths(y).back);
      // How far the small of her back is ahead of her seat.
      return Math.max(...back(0.25, 0.6)) - Math.min(...back(-0.1, 0.25));
    };
    expect(hollow((mesh) => childGeometry(mesh.geometry))).toBeGreaterThan(4);
    expect(hollow()).toBeLessThan(3.2);
    expect(hollow()).toBeGreaterThan(1);
  });
});

/** Every value of one of a mesh's attributes, point by point: the body's own share one array between them, so that array says nothing. */
const valuesOf = (geometry: BufferGeometry, name: string) => {
  const attribute = geometry.getAttribute(name);
  return Array.from({ length: attribute.count * attribute.itemSize }, (_, n) => attribute.getComponent(Math.floor(n / attribute.itemSize), n % attribute.itemSize));
};
/** Whether two lists hold the same numbers: said plainly, since they are too long to print. */
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.from(a).every((value, i) => value === b[i]);

describe.each(CHILDREN)("%s in her own mesh", (id) => {
  it("only has her points moved: each keeps its bones and its faces, with a unit normal", () => {
    for (const weight of ["slight", "fuller"] as const) {
      const { mesh } = measured(id, weight);
      const grown = meshOf(body).geometry;
      const position = mesh.geometry.getAttribute("position") as BufferAttribute;
      expect(position.count).toBe(grown.getAttribute("position").count);
      for (const name of ["skinIndex", "skinWeight"]) expect(same(valuesOf(mesh.geometry, name), valuesOf(grown, name)), name).toBe(true);
      expect(same(mesh.geometry.getIndex()!.array, grown.getIndex()!.array)).toBe(true);
      expect(valuesOf(mesh.geometry, "position").every(Number.isFinite)).toBe(true);
      const normal = mesh.geometry.getAttribute("normal") as BufferAttribute;
      const n = new Vector3();
      for (let i = 0; i < normal.count; i += 41) expect(n.fromBufferAttribute(normal, i).length()).toBeCloseTo(1, 3);
    }
  });

  it("stands as tall as before, on the same soles", () => {
    const tall = (made: (mesh: SkinnedMesh) => SkinnedMesh["geometry"]) => {
      const { mesh } = measured(id, "fuller", made);
      const ys = Array.from({ length: mesh.geometry.getAttribute("position").count }, (_, i) => mesh.getVertexPosition(i, new Vector3()).y);
      return [Math.min(...ys), Math.max(...ys)] as const;
    };
    const [before, now] = [tall((mesh) => mesh.geometry), tall(childBody)];
    expect(Math.abs(now[0] - before[0])).toBeLessThan(0.002);
    expect(Math.abs(now[1] - before[1])).toBeLessThan(0.004);
  });
});

describe("making a child's mesh", () => {
  it("leaves the mesh it is made from as it was, and gives none where the skeleton has no neck to measure from", () => {
    const model = clone(body) as Group;
    reshape(model, figureOf("child-6").height, shapeOf("child-6", "fuller"));
    model.updateMatrixWorld(true);
    const mesh = meshOf(model);
    const grown = mesh.geometry;
    const was = ["position", "normal"].map((name) => valuesOf(grown, name));
    const child = childBody(mesh);
    expect(mesh.geometry).toBe(grown);
    expect(child).not.toBe(grown);
    ["position", "normal"].forEach((name, k) => expect(same(valuesOf(grown, name), was[k]!), name).toBe(true));
    mesh.skeleton.bones.find((bone) => bone.name === "neck_01")!.name = "somewhere";
    expect(sculpt(mesh)).toBeNull();
  });
});
