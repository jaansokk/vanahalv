import { Box3, BoxGeometry, Frustum, Group, Matrix4, Mesh, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { boundWhole } from "./libraryModel";

describe("a library model out of view", () => {
  it("is left out whole, however its meshes are turned and scaled, and not while any of it may show", () => {
    const model = new Group();
    const tail = new Mesh(new BoxGeometry(1, 1, 1));
    tail.scale.setScalar(0.1);
    tail.position.set(0.5, 0.1, 0);
    tail.rotation.set(0.3, 1.2, 0);
    const body = new Mesh(new BoxGeometry(1, 0.2, 0.2));
    model.add(body, tail);
    model.updateMatrixWorld(true);
    boundWhole(model, new Box3().setFromObject(model));

    const camera = new PerspectiveCamera(40, 1.5, 0.1, 100);
    camera.updateMatrixWorld();
    const seen = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const inView = (x: number) => {
      model.position.set(x, 0, -10);
      model.updateMatrixWorld(true);
      return [body, tail].map((m) => seen.intersectsObject(m));
    };
    expect(inView(0)).toEqual([true, true]);
    // The picture ends about 5.5 m to the side there: half of it shows, or an arm it reaches out.
    expect(inView(6)).toEqual([true, true]);
    expect(inView(9)).toEqual([false, false]);
  });
});
