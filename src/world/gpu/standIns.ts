// Has the shaders of a whole level made while it opens. A shader is otherwise made when the first thing that
// needs it comes into the picture, and every picture waits for it: an iPhone 16 stood still for up to 1.8 s.
// Asking for them to be made aside in play doesn't help, as Safari holds the pictures back for those too. While
// a world opens they are made side by side (./sideBySide.ts).

import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, Mesh, Points, SkinnedMesh, type Material, type Object3D } from "three";

type Another = (worn: Material) => Material;
const later = new WeakMap<Object3D, readonly Another[]>();

/** Tells that what is under `object` will wear other materials at times in play, as a see-through one while it fades, and which each is for the one it wears now. */
export function willWear(object: Object3D, ...others: Another[]): void {
  later.set(object, others);
}

type Drawn = Mesh | Points;
type Numbers = Float32ArrayConstructor;
type Attribute = BufferAttribute | InterleavedBufferAttribute;

/** Whether numbers that lie side by side are for each time a thing is drawn, and not for each of its points. */
const eachTime = (data: InterleavedBuffer): data is InstancedInterleavedBuffer => (data as InstancedInterleavedBuffer).isInstancedInterleavedBuffer === true;

const isDrawn = (o: Object3D): o is Drawn => (o as Mesh).isMesh === true || (o as Points).isPoints === true;

/**
 * Has whole numbers of 8 and 16 bits in 32, as three does itself when it takes them to the chip. It looks a shader
 * up by how they are laid out, so the one made before they went there wasn't found for what came after.
 */
function widen(geometry: BufferGeometry): void {
  for (const a of Object.values(geometry.attributes) as Attribute[]) {
    if (a.normalized || (a as InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
    const { array } = a;
    if (array instanceof Uint8Array || array instanceof Uint16Array) Object.assign(a, { array: new Uint32Array(array) });
    else if (array instanceof Int8Array || array instanceof Int16Array) Object.assign(a, { array: new Int32Array(array) });
  }
}

/** Three points in one spot, or for what is drawn many times one of it, laid out in memory as in `of`: the shader is made for that too. */
function noSize(of: BufferGeometry): BufferGeometry {
  const many = (of as InstancedBufferGeometry).isInstancedBufferGeometry === true;
  const geometry = many ? new InstancedBufferGeometry() : new BufferGeometry();
  if (many) (geometry as InstancedBufferGeometry).instanceCount = 1;
  const shared = new Map<InterleavedBuffer, InterleavedBuffer>();
  for (const [name, a] of Object.entries(of.attributes) as [string, Attribute][]) {
    const Kind = a.array.constructor as Numbers;
    if ((a as InterleavedBufferAttribute).isInterleavedBufferAttribute) {
      const { data, offset } = a as InterleavedBufferAttribute;
      if (!shared.has(data)) shared.set(data, eachTime(data) ? new InstancedInterleavedBuffer(new Kind(data.stride), data.stride, data.meshPerAttribute) : new InterleavedBuffer(new Kind(3 * data.stride), data.stride));
      geometry.setAttribute(name, new InterleavedBufferAttribute(shared.get(data)!, a.itemSize, offset, a.normalized));
    } else if ((a as InstancedBufferAttribute).isInstancedBufferAttribute) geometry.setAttribute(name, new InstancedBufferAttribute(new Kind(a.itemSize), a.itemSize, a.normalized));
    else geometry.setAttribute(name, new BufferAttribute(new Kind(3 * a.itemSize), a.itemSize, a.normalized));
  }
  return geometry;
}

/** What a shader is made for, beside the material: two things alike in all of it share theirs. */
function kindOf(o: Drawn): string {
  const attributes = (Object.entries(o.geometry.attributes) as [string, Attribute][]).map(([name, a]) => {
    const { data, offset } = a as InterleavedBufferAttribute;
    return [name, a.array.constructor.name, a.itemSize, a.normalized, data ? `${data.stride}+${offset}${eachTime(data) ? " each" : ""}` : ""].join(" ");
  });
  const many = (o as InstancedMesh).isInstancedMesh ? `${(o as InstancedMesh).instanceMatrix.count} ${(o as InstancedMesh).instanceColor !== null}` : "";
  return [o.type, ...attributes.sort(), many, (o as SkinnedMesh).skeleton?.bones.length, o.receiveShadow, o.castShadow].join("|");
}

/** One that is otherwise made as `o`, in `material`, and never seen. What `changes` in play casts a shadow here in any case: it may be gone for now, and its shadow with it. */
function standIn(o: Drawn, geometry: BufferGeometry, material: Material, changes: boolean): Object3D {
  let stand: Drawn;
  if ((o as SkinnedMesh).isSkinnedMesh) {
    const { bindMode, bindMatrix, skeleton } = o as SkinnedMesh;
    const s = new SkinnedMesh(geometry, material);
    s.bindMode = bindMode;
    s.bind(skeleton, bindMatrix);
    stand = s;
  } else if ((o as InstancedMesh).isInstancedMesh) {
    const { instanceMatrix, instanceColor } = o as InstancedMesh;
    stand = Object.assign(new InstancedMesh(geometry, material, 0), { instanceMatrix, instanceColor, count: 1 });
  } else stand = (o as Points).isPoints ? new Points(geometry, material) : new Mesh(geometry, material);
  return Object.assign(stand, { receiveShadow: o.receiveShadow, castShadow: o.castShadow || changes, frustumCulled: false });
}

/**
 * For each kind of thing in `scene` a triangle of no size, made as it otherwise is: also for what is hidden,
 * out of the picture or turned away from, for what each will wear later (`willWear`), and for what `coming`
 * has that isn't there yet. A material that isn't drawn for now, as Elli's glow, is stood in for by a copy that
 * is: the shader is the same. Drawn once, they have every shader made. The things themselves would do it too,
 * but would take their shapes to the chip with them. Keep them for as long as the scene: a shader that nothing
 * uses any more is thrown away.
 */
export function standIns(scene: Object3D, coming: readonly Object3D[] = []): Object3D[] {
  const stands: Object3D[] = [];
  const has = new Map<Material, Set<string>>();
  const shapes = new Map<string, BufferGeometry>();
  const drawn = new Map<Material, Material>();
  const asked = new Map<Another, Set<string>>();
  const add = (o: Drawn, kind: string, material: Material, changes: boolean): void => {
    const kinds = has.get(material) ?? has.set(material, new Set()).get(material)!;
    if (kinds.has(kind)) return;
    kinds.add(kind);
    const shape = shapes.get(kind) ?? shapes.set(kind, noSize(o.geometry)).get(kind)!;
    if (!material.visible && !drawn.has(material)) drawn.set(material, Object.assign(material.clone(), { visible: true }));
    stands.push(standIn(o, shape, drawn.get(material) ?? material, changes));
  };
  const visit = (o: Object3D, others: readonly Another[]): void => {
    const all = [...others, ...(later.get(o) ?? [])];
    if (isDrawn(o)) {
      widen(o.geometry);
      const kind = kindOf(o);
      for (const worn of [o.material].flat()) {
        add(o, kind, worn, all.length > 0);
        for (const to of all) {
          // It may make a new one each time, so only the first of a kind asks.
          const of = `${worn.uuid} ${kind}`;
          const before = asked.get(to) ?? asked.set(to, new Set()).get(to)!;
          if (!before.has(of)) add(o, kind, to(worn), true);
          before.add(of);
        }
      }
    }
    for (const child of o.children) visit(child, all);
  };
  visit(scene, []);
  for (const o of coming) visit(o, []);
  return stands;
}

/** Puts `stands` into `scene` a few at a time, one call for each picture, and out again. Says whether all have been drawn. */
export function drawnInTurn(scene: Object3D, stands: readonly Object3D[], each: number): () => boolean {
  const group = new Group();
  let next = 0;
  return () => {
    group.clear();
    if (next >= stands.length) {
      group.removeFromParent();
      return true;
    }
    if (next === 0) scene.add(group);
    group.add(...stands.slice(next, (next += each)));
    return false;
  };
}

/** Lets go of `stands`, once what they stand in for is gone. What they wear is the things' own. */
export function discard(stands: readonly Object3D[]): void {
  for (const s of stands) {
    s.parent?.removeFromParent();
    (s as Drawn).geometry.dispose();
    // What three keeps to draw it with goes only when it says so itself, as what it wears stays. Not by its own
    // `dispose`, which would take away the places it shares with a thing drawn many times.
    s.dispatchEvent({ type: "dispose" });
  }
}
