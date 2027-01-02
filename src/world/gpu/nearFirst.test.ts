import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, SphereGeometry } from "three";
import { beforeEach, expect, it } from "vitest";
import { nearFirst, seenFrom, type ToDraw } from "./nearFirst";

const ball = new SphereGeometry(1);
ball.computeBoundingSphere();
const [whole, cutOut] = [new MeshBasicMaterial(), new MeshBasicMaterial({ alphaTest: 0.4 })];
let id = 0;

const camera = new PerspectiveCamera();
camera.position.set(0, 0, 20);
camera.updateMatrixWorld();
beforeEach(() => seenFrom(camera));

const at = (object: Object3D, name: string, material = whole, more: Partial<ToDraw> = {}): ToDraw => {
  object.name = name;
  object.updateMatrixWorld();
  return { id: id++, object, material, groupOrder: 0, renderOrder: object.renderOrder, ...more };
};
const one = (name: string, z: number, material = whole, size = 1) => {
  const m = new Mesh(ball, material);
  m.position.z = z;
  m.scale.setScalar(size);
  return at(m, name, material);
};
/** Many of one shape, in the places `z`. */
const many = (name: string, z: readonly number[], material = whole) => {
  const m = new InstancedMesh(ball, material, z.length);
  z.forEach((to, i) => m.setMatrixAt(i, new Matrix4().makeTranslation(0, 0, to)));
  m.computeBoundingSphere();
  return at(m, name, material);
};
const order = (...things: ToDraw[]) => things.sort(nearFirst).map((t) => t.object.name);

it("draws the nearest first, and many of a shape by where they stand", () => {
  expect(order(one("far", -30), many("wood", [-8, -12]), one("near", 10), many("grass", [0, 2]))).toEqual(["near", "grass", "wood", "far"]);
});

it("goes by the near edge, as what is large hides the most", () => {
  expect(order(one("small", 3), one("large", -10, whole, 15))).toEqual(["large", "small"]);
});

it("draws what is cut out after all that is whole", () => {
  expect(order(many("leaves", [10], cutOut), one("ground", -30), many("needles", [0], cutOut))).toEqual(["ground", "leaves", "needles"]);
});

it("keeps to an order that the scene says, and to the order they came in where nothing tells two apart", () => {
  const sky = one("sky", -200);
  sky.renderOrder = -1;
  expect(order(one("a", 0), one("b", 0), sky)).toEqual(["sky", "a", "b"]);
  const [first, late] = [one("first", 5), one("late", 15)];
  late.groupOrder = 1;
  expect(order(late, first)).toEqual(["first", "late"]);
});

it("knows that the camera has moved by the next picture", () => {
  const [a, b] = [one("a", 10), one("b", -10)];
  expect(order(a, b)).toEqual(["a", "b"]);
  const behind = new PerspectiveCamera();
  behind.position.set(0, 0, -20);
  behind.updateMatrixWorld();
  seenFrom(behind);
  expect(order(a, b)).toEqual(["b", "a"]);
});
