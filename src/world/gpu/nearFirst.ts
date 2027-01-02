// The order in which solid things are drawn: the nearest first, so that what they hide isn't lit for nothing.
// Three goes by how far the middle of a thing's own shape is. Many plants are one thing to it, with the shape of one of
// them by the world's origin, and so a wood was drawn in no order at all.

import { Vector3, type Camera, type InstancedMesh, type Material, type Mesh, type Object3D } from "three";

/** What three's list of things to draw has of each. */
export interface ToDraw {
  id: number;
  object: Object3D;
  material: Material;
  groupOrder: number;
  renderOrder: number;
}

const eye = new Vector3();
const middle = new Vector3();
const edges = new Map<Object3D, number>();

/** Says where the next picture is seen from. */
export function seenFrom(camera: Camera): void {
  eye.setFromMatrixPosition(camera.matrixWorld);
  edges.clear();
}

/** How far off the near edge of a thing is, in metres: of all of it, where it is many. */
function edgeOf(o: Object3D): number {
  const known = edges.get(o);
  if (known !== undefined) return known;
  const round = (o as InstancedMesh).isInstancedMesh ? (o as InstancedMesh).boundingSphere : (o as Mesh).geometry.boundingSphere;
  const edge = round ? middle.copy(round.center).applyMatrix4(o.matrixWorld).distanceTo(eye) - round.radius * o.matrixWorld.getMaxScaleOnAxis() : 0;
  edges.set(o, edge);
  return edge;
}

/**
 * Sorts solid things for the renderer's `setOpaqueSort`. Where the scene says an order of its own, that comes first.
 * What is cut out of a picture, as leaves are, comes after all that is whole: only its shader finds its holes, so the
 * chip can't tell beforehand what it hides. In a valley full of needles this order took a tenth off the picture.
 */
export function nearFirst(a: ToDraw, b: ToDraw): number {
  return (
    a.groupOrder - b.groupOrder ||
    a.renderOrder - b.renderOrder ||
    Number(a.material.alphaTest > 0) - Number(b.material.alphaTest > 0) ||
    edgeOf(a.object) - edgeOf(b.object) ||
    a.id - b.id
  );
}
