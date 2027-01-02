import { BufferGeometry, type Material, type Mesh, type OrthographicCamera } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A thing is drawn once for each of its surfaces, and would be drawn as often again into the shadows,
// where its surfaces don't show. So of the pieces that move together the first one casts for all: its
// geometry holds theirs behind its own, and the picture and the shadows each draw their part of it.

/** One surface of what moves as one. */
export interface Piece {
  geometry: BufferGeometry;
  material: Material;
  /** Whether it casts a shadow at all. */
  casts: boolean;
}

/** What a piece's mesh is given. */
export interface Casting {
  geometry: BufferGeometry;
  castShadow: boolean;
  onBeforeRender?: Mesh["onBeforeRender"];
  onBeforeShadow?: Mesh["onBeforeShadow"];
}

const lengthOf = (g: BufferGeometry) => (g.index ?? g.getAttribute("position")).count;
// The renderer asks the same for the shadows as for the picture, and only the light's camera has no perspective.
const ownOnly: Mesh["onBeforeRender"] = (_renderer, _scene, camera, geometry) => geometry.setDrawRange(0, (camera as Partial<OrthographicCamera>).isOrthographicCamera ? Infinity : (geometry.userData.own as number));
const everyone: Mesh["onBeforeShadow"] = (_renderer, _scene, _camera, _shadow, geometry) => geometry.setDrawRange(0, Infinity);

/** What geometries must share to be put into one. */
const kindOf = ({ geometry, material }: Piece) => `${material.side}|${geometry.index !== null}|${Object.entries(geometry.attributes).map(([name, a]) => `${name}${a.itemSize}${a.normalized}${a.array.constructor.name}`).sort().join()}`;

/** How each of `pieces` is drawn, in the same order. Dispose the geometries that aren't the pieces' own. */
export function castTogether(pieces: readonly Piece[]): Casting[] {
  const out = pieces.map((p): Casting => ({ geometry: p.geometry, castShadow: p.casts }));
  const kinds = new Map<string, number[]>();
  pieces.forEach((p, i) => {
    if (p.casts) kinds.set(kindOf(p), [...(kinds.get(kindOf(p)) ?? []), i]);
  });
  for (const [first, ...rest] of kinds.values()) {
    if (first === undefined || rest.length === 0) continue;
    const geometry = mergeGeometries([first, ...rest].map((i) => pieces[i]!.geometry));
    if (!geometry) continue;
    geometry.userData.own = lengthOf(pieces[first]!.geometry);
    geometry.computeBoundingSphere();
    out[first] = { geometry, castShadow: true, onBeforeRender: ownOnly, onBeforeShadow: everyone };
    for (const i of rest) out[i]!.castShadow = false;
  }
  return out;
}
