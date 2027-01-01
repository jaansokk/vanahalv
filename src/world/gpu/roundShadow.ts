// How the shadows of a light that shines all round are read, as the camp's fire: for its `shadow.filterNode`.
// Three's own reads them in a loop, which every lit thing in the picture would pay for, and measures the light's
// bias by the depth, so that it was too little by the fire's stones and a metre by the trees.

import { tsl, type N } from "./tsl";

const { Fn, abs, cubeTexture, length, max, reference, renderGroup, vec3 } = tsl;

/** Where round the way to a point its shadow is read. The old shader read all eight corners of a small cube and its middle, and seen from the light the other four lie behind these. */
const CORNERS = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]] as const;

/** How much of the light comes to a point, from 0 to 1. */
export const roundShadow: N = Fn(({ depthTexture, bd3D, distance, shadow }: N) => {
  const own = (name: string, of: unknown = shadow, type = "float"): N => reference(name, type, of).setGroup(renderGroup);
  const [near, far] = [own("near", shadow.camera), own("far", shadow.camera)];
  const reach: N = far.sub(near).toVar();
  // The bias is a share of the light's reach, and so as many centimetres everywhere.
  const deep: N = distance.add(own("bias").mul(reach)).toVar();
  const wide: N = own("radius").div(own("mapSize", shadow, "vec2").x.mul(2)).toVar();
  const lit = (way: N): N => {
    const w: N = way.toVar();
    const a: N = abs(w).toVar();
    // As deep as the map has it, which is along the side of the cube that it is on.
    const along = max(a.x, a.y, a.z).div(length(w)).mul(deep);
    return cubeTexture(depthTexture, w).compare(far.sub(near.mul(far).div(along)).div(reach));
  };
  const sum: N = lit(bd3D).toVar();
  for (const c of CORNERS) sum.addAssign(lit(bd3D.add(vec3(...c).mul(wide))).mul(2));
  return sum.div(9);
});
