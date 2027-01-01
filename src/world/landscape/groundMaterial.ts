import { Color, type MeshStandardMaterial } from "three";
import { LAND_KINDS, type LandKind } from "../../lib/level/landscape/contract";
import { Lit } from "../gpu/lit";
import { bumped, ease, fn, hash2, noise2, tsl, type N } from "../gpu/tsl";
import { photoMaps } from "../surface";

const {
  Fn, If, Loop, abs, attribute, cameraViewMatrix, dot, exp, float, floor, length, max, min, mix, normalGeometry, normalize, positionGeometry, positionView, pow, property,
  select, sin, step, texture, vec2, vec3, vec4,
} = tsl;

// The land's one material: every kind of ground in it, blended by how much of each there is at a
// point (../../lib/level/landscape/mesh.ts), with noise sharpening the change from one into the
// next, so that no edge runs straight. The kinds share the forest floor's photo
// (../surface.ts), greened, dusted or darkened, and pebbles, ruts and ripples are drawn in the shader.
// A road is two ruts worn down to pale sand and fine gravel, with grass between them where the land
// says it grows (`Way.grown`), a fringe of dirt and dropped needles, and the verge coming in over it.
// Over snow it is the snow itself, packed in two shallow ruts with a softer ridge between.

/** Each kind's own colour, and the colour of its patches. */
const COLOURS: Readonly<Record<LandKind, readonly [string, string]>> = {
  meadow: ["#4c5a2b", "#6d673a"],
  forest: ["#c9cfae", "#8f9482"],
  /** A road's ruts, and the dirt beside them. */
  road: ["#a18d77", "#5f5140"],
  mud: ["#4d4033", "#3a2f25"],
  "stream-bed": ["#8d8371", "#6c6455"],
  sand: ["#b29a78", "#9c8362"],
  cinders: ["#3a3735", "#5b5652"],
  /** The bright cushions, and the dark hollows between them. */
  moss: ["#5b672b", "#38441f"],
  /** Brown sand, and the black soil that shows through it. Both have little blue: under the moon's light a neutral brown turns violet. */
  peat: ["#463c24", "#1c1810"],
  /** As it fell, and as it is packed underfoot: as the made snow is (../../lib/made/surfaces.ts), a little bluer in the ruts. */
  snow: ["#d2dae2", "#9aabbd"],
};

/** Pebbles: how high each stands, and a number of its own. */
const lPebbles = fn("lPebbles", "vec2", { p: "vec2" }, (p) => {
  const i: N = floor(p).toVar();
  const best: N = vec2(0).toVar();
  Loop({ start: -1, end: 1, condition: "<=" }, { start: -1, end: 1, condition: "<=" }, ({ i: a, j: b }: N) => {
    const c: N = i.add(vec2(float(a), float(b))).toVar();
    const own: N = hash2(c.add(7.3)).toVar();
    const to: N = p.sub(c).sub(0.5).sub(vec2(hash2(c), hash2(c.add(19.7))).sub(0.5).mul(0.8)).toVar();
    to.x.mulAssign(own.mul(0.6).add(0.7));
    const high: N = float(1).sub(dot(to, to).div(own.mul(own).mul(0.24).add(0.05))).toVar();
    If(high.greaterThan(best.x), () => best.assign(vec2(high, own)));
  });
  return best;
});
/** Needles dropped on the ground: thin streaks lying two ways. */
const lNeedles = fn("lNeedles", "float", { p: "vec2" }, (p) => {
  const a = noise2(vec2(p.x.mul(0.92).add(p.y.mul(0.39)).mul(52), p.y.mul(0.92).sub(p.x.mul(0.39)).mul(9)));
  const b = noise2(vec2(p.x.mul(0.31).sub(p.y.mul(0.95)).mul(47).add(11), p.y.mul(0.31).add(p.x.mul(0.95)).mul(8)));
  return ease(0.6, 0.82, max(a, b));
});

const shade = (c: string): N => {
  const { r, g, b } = new Color(c);
  return vec3(r, g, b);
};
const KIND = LAND_KINDS.map((k) => shade(COLOURS[k][0]));
const KIND_TOO = LAND_KINDS.map((k) => shade(COLOURS[k][1]));

/** The land's material. Its photos are the game's own, loaded once and shared. Only land with `peat` or `snow` in it pays for drawing that. */
export function groundMaterial(peat = false, snow = false): MeshStandardMaterial {
  const m = new Lit({ roughness: 1 });
  m.name = "land";
  const photo = texture(photoMaps("forrest_ground_03").map) as N;
  const relief = texture(photoMaps("forrest_ground_03").normal) as N;
  const stone = texture(photoMaps("lichen_rock").map) as N;
  const at: N = positionGeometry;
  const lp: N = at.xz;
  const [kindsA, kindsB, way]: N[] = [attribute("kindsA", "vec4"), attribute("kindsB", "vec4"), attribute("way", "vec4")];
  const [peaty, snowy]: N[] = [peat ? attribute("peat", "vec2") : vec2(0), snow ? attribute("snow", "vec2") : vec2(0)];
  // Worked out with the colour, which comes first, and read by the roughness, the shine and the bumps.
  const kept = (type: string, name: string): N => property(type, name);
  const [lA, lB] = [kept("vec4", "landA"), kept("vec3", "landB")];
  const [lC, lP, lW] = [kept("float", "landMoss"), kept("float", "landPeat"), kept("float", "landSnow")];
  const [lMid, lFine, lNear] = [kept("float", "landMid"), kept("float", "landFine"), kept("float", "landNear")];
  const [lRut, lGrit, lSteep, lCob] = [kept("float", "landRut"), kept("float", "landGrit"), kept("float", "landSteep"), kept("float", "landCob")];
  const [lPeb, lBig, lLies, lUp] = [kept("vec2", "landPebble"), kept("vec2", "landBig"), kept("float", "landLies"), kept("vec3", "landUp")];
  const lLow: N = peaty.y;

  m.colorNode = Fn(() => {
    const noise = (scale: number, by = 0): N => noise2(lp.mul(scale).add(by));
    const lWide: N = noise(0.19, 3.1).toVar();
    lMid.assign(noise(0.83, -5.7).mul(0.6).add(noise(2.1, 1.9).mul(0.4)));
    lFine.assign(noise(6.3).mul(0.6).add(noise(14.7, 9.1).mul(0.4)));
    lNear.assign(ease(14, 34, length(positionView)).oneMinus());

    // What is where, its edges broken up: each kind stands out by a pattern of its own where two meet.
    // The kinds add up to one, so the moss is what the others leave.
    lC.assign(ease(0.03, 0.97, float(1).sub(dot(kindsA, vec4(1))).sub(dot(kindsB.xyz, vec3(1))).sub(peaty.x).sub(snowy.x)));
    const edge: N = lMid.mul(0.55).add(lFine.mul(0.45)).toVar();
    const stands = (much: N, by: N, zero: N): N => pow(max(zero, much.mul(by.mul(1.1).add(0.45))), zero.add(3));
    lA.assign(stands(kindsA, vec4(edge, lMid.oneMinus(), edge.oneMinus(), lMid), vec4(0)));
    lB.assign(stands(kindsB.xyz, vec3(edge.oneMinus(), edge, lFine.oneMinus()), vec3(0)));
    lC.assign(stands(lC, lMid, float(0)));
    lP.assign(peat ? stands(peaty.x, edge.oneMinus(), float(0)) : 0);
    lW.assign(snow ? stands(snowy.x, lMid.mul(0.3).add(lFine.mul(0.7)), float(0)) : 0);

    // The road's two ruts, wandering a little and never as wide for long, and the grass that stands
    // between them, as wide as it has been left. A footpath is one rut.
    const ragged: N = lMid.sub(0.5).mul(0.55).add(lFine.sub(0.5).mul(0.45)).toVar();
    const side: N = abs(way.x.add(way.z.mul(0.2).mul(noise(0.31, 17).sub(0.5)))).toVar();
    const rutAt: N = min(way.y.mul(0.55), 0.7).toVar();
    const left: N = rutAt.mul(noise(0.36, 9).mul(0.56).add(0.12)).toVar();
    const grown: N = ease(0.12, 0.62, way.w.add(ragged.mul(0.7))).toVar();
    const strip: N = way.z.mul(grown).mul(ease(0.13, -0.1, side.sub(left).add(ragged.mul(0.42)))).toVar();
    const wheels = ease(-0.06, 0.14, side.sub(left.mul(mix(0.35, 1, grown))).add(ragged.mul(0.34))).mul(ease(0.2, -0.16, side.sub(rutAt).sub(0.24).add(ragged.mul(0.55))));
    const feet = ease(0.22, -0.12, abs(way.x).sub(way.y.mul(0.6)).add(ragged.mul(0.3)));
    // The two are no twins: one is worn deeper here and the other there.
    lRut.assign(mix(feet, wheels.mul(noise2(lp.mul(0.27).add(select(way.x.lessThan(0), float(5), float(37)))).mul(0.5).add(0.62)), way.z));
    lA.x.addAssign(strip.mul(lA.z).mul(1.7));
    lA.z.mulAssign(strip.mul(0.85).oneMinus());
    const all: N = dot(lA, vec4(1)).add(dot(lB, vec3(1))).add(lC).add(lP).add(lW).add(1e-5).toVar();
    for (const part of [lA, lB, lC, lP, lW]) part.divAssign(all);

    // The photo at two sizes, turned, so that it is never seen to repeat, and down the side of a bank.
    lUp.assign(normalize(normalGeometry));
    lSteep.assign(ease(0.82, 0.6, lUp.y));
    const turned = vec2(lp.x.mul(0.8).sub(lp.y.mul(0.6)), lp.x.mul(0.6).add(lp.y.mul(0.8))).div(5.7);
    const wall = vec2(at.x.add(at.z), at.y.mul(1.3)).div(1.9);
    const floorOf: N = mix(mix(photo.sample(lp.div(2.4)).rgb, photo.sample(turned).rgb, ease(0.35, 0.65, lWide).mul(0.5).add(0.25)), photo.sample(wall).rgb, lSteep).toVar();
    // The photo's grain about its middle, for the kinds that take its grain and not its colour.
    const grain: N = dot(floorOf, vec3(0.35, 0.45, 0.2)).div(0.115).clamp(0.25, 2.2).toVar();
    const stoneGrey: N = dot(stone.sample(lp.div(1.7)).rgb, vec3(0.33)).toVar();
    const grained = (by: number): N => mix(1, grain, by);

    // Turned and pushed about, so that they lie in no rows, with silt between them here and there.
    const strewn: N = vec2(lp.x.mul(0.81).sub(lp.y.mul(0.59)), lp.x.mul(0.59).add(lp.y.mul(0.81))).add(vec2(noise(1.3), noise(1.3, 31)).mul(0.5)).toVar();
    lPeb.assign(vec2(0));
    lBig.assign(vec2(0));
    lCob.assign(0);
    const patch: N = ease(0.35, 0.7, lWide.mul(0.6).add(lMid.mul(0.4))).toVar();
    const kind = (i: number): N => mix(KIND[i], KIND_TOO[i], patch);
    const land: N = lA.x.mul(kind(0)).mul(grained(0.75)).mul(lFine.mul(0.5).add(0.7)).toVar();
    // Low moss among the grass between the ruts.
    land.assign(mix(land, lA.x.mul(vec3(0.135, 0.16, 0.038)).mul(lFine.mul(0.6).add(0.65)), strip.mul(0.8).mul(ease(0.42, 0.62, noise(0.6, 70).add(ragged.mul(0.4))))));
    land.addAssign(lA.y.mul(floorOf).mul(kind(1)).mul(lMid.mul(0.35).add(0.85)));
    lGrit.assign(0);
    If(kindsA.z.greaterThan(0.01), () => {
      // Fine gravel in the ruts and by them, with a larger stone here and there.
      const fineGravel: N = lPebbles(strewn.mul(27)).toVar();
      const small: N = lPebbles(strewn.yx.mul(11).add(2)).toVar();
      const stony: N = ease(0.46, 0.7, noise(0.55, 40).mul(0.75).add(lFine.mul(0.25))).toVar();
      const gravelly: N = ease(0.72, 0.9, fineGravel.y.add(stony.mul(0.42))).mul(ease(0.05, 0.4, fineGravel.x)).mul(lNear).toVar();
      const stoneBy: N = step(float(0.94).sub(stony.mul(0.08)), small.y).mul(ease(0.05, 0.3, small.x)).mul(mix(0.6, 1, lNear)).toVar();
      lGrit.assign(max(gravelly.mul(0.5), stoneBy));
      // The sand: palest where the wheels have ground it finest, darker where it holds the damp.
      const damp = ease(0.52, 0.8, lWide.mul(0.75).add(lMid.mul(0.35)));
      const sand = KIND[2].mul(lFine.mul(0.34).add(0.78)).mul(noise(0.9, 60).mul(0.2).add(0.9)).mul(damp.mul(0.32).oneMinus());
      const dirt = KIND_TOO[2].mul(grained(0.6)).mul(lFine.mul(0.4).add(0.75));
      const road: N = mix(dirt, sand, lRut.mul(lMid.mul(0.75).add(0.62)).clamp(0, 1)).toVar();
      road.assign(mix(road, mix(KIND[2], vec3(stoneGrey), 0.5).mul(hash2(floor(strewn.mul(27))).mul(0.55).add(0.55)), gravelly.mul(0.5).add(stoneBy).clamp(0, 1)));
      // Needles and other litter, most by the edges and the grass, swept off where the wheels run.
      const litter = lNeedles(lp).mul(ease(0.3, 0.6, noise(0.8, 23).mul(0.6).add(lMid.mul(0.4)))).mul(lRut.mul(0.75).oneMinus()).mul(lNear);
      road.assign(mix(road, vec3(0.13, 0.066, 0.034), litter.mul(0.75)));
      land.addAssign(lA.z.mul(road));
    });
    land.addAssign(lA.w.mul(kind(3)).mul(grained(0.3)).mul(lFine.mul(0.25).add(0.85)));
    // Only a stream's bed has pebbles and cobbles.
    If(lB.x.greaterThan(0.002), () => {
      lPeb.assign(lPebbles(strewn.mul(8)));
      lPeb.x.mulAssign(ease(0.22, 0.5, lMid.mul(0.7).add(lFine.mul(0.3))));
      lBig.assign(lPebbles(strewn.yx.mul(3.1).add(4)));
      lCob.assign(step(0.62, lBig.y).mul(step(0.08, lBig.x)));
      const stones = max(lPeb.x.mul(0.6), lCob.mul(lBig.x.add(0.5)));
      const gravel = kind(4).mul(lFine.mul(0.3).add(0.62));
      const one = mix(KIND[4], vec3(stoneGrey).mul(1.15), 0.45).mul(mix(lPeb.y, lBig.y, lCob).mul(0.75).add(0.65));
      land.addAssign(lB.x.mul(mix(gravel, one, ease(0.05, 0.3, stones).mul(mix(0.6, 1, lNear)))));
    });
    land.addAssign(lB.y.mul(kind(5)).mul(lFine.mul(0.24).add(0.86)));
    land.addAssign(lB.z.mul(mix(KIND[6], KIND_TOO[6], step(0.72, noise(21)).mul(0.8))).mul(lFine.mul(0.6).add(0.6)));
    // Moss in low cushions, and between them here and there the needles that lie on a wood's floor.
    If(lC.greaterThan(0.01), () => {
      const cushion: N = noise(2.3, 50).mul(0.6).add(noise(5.1, 8).mul(0.4)).toVar();
      const mossy = mix(KIND_TOO[7], KIND[7], ease(0.25, 0.72, cushion)).mul(lFine.mul(0.5).add(0.72)).mul(grained(0.35));
      const litter = ease(0.52, 0.68, noise(0.47, 90).mul(0.7).add(lMid.mul(0.3))).mul(cushion.mul(0.6).oneMinus());
      land.addAssign(lC.mul(mix(mossy, floorOf.mul(KIND[1]).mul(0.9), litter)));
    });
    if (peat)
      If(lP.greaterThan(0.004), () => {
        // Brown sand, with black soil showing through it, more of it the nearer the water.
        const black = ease(0.4, 0.6, noise(0.62, 12).mul(0.5).add(lMid.mul(0.3)).add(lFine.mul(0.2)).add(lLow.sub(0.55).mul(0.45)));
        const bank: N = mix(KIND[8].mul(lFine.mul(0.55).add(0.7)), KIND_TOO[8].mul(lFine.mul(0.8).add(0.6)), black).mul(grained(0.6)).toVar();
        // Needles and bits: strewn over the dry of it, and washed up in lines where the water stood.
        const line = (wide: number, where: number): N => ease(wide, 0, abs(lLow.sub(where).add(lMid.sub(0.5).mul(0.3))));
        const washed = line(0.09, 0.62).add(line(0.07, 0.36).mul(0.7));
        const strewnToo = ease(0.42, 0.7, noise(0.9, 27)).mul(lLow.oneMinus());
        bank.assign(mix(bank, vec3(0.055, 0.038, 0.016), lNeedles(lp).mul(0.8).mul(min(1, washed.add(strewnToo))).mul(mix(0.5, 1, lNear))));
        // Black and wet along the water.
        land.addAssign(lP.mul(bank).mul(ease(0.6, 1, lLow).mul(0.45).oneMinus()));
      });
    // Snow: how far it is packed, and how high it lies. Its swells are wide and low, so that it is never flat
    // and never grainy. A lane in it is two ruts, or a footpath's one, trodden lightly between and beside them.
    lLies.assign(0);
    if (snow)
      If(lW.greaterThan(0.004), () => {
        // Its side is exact along one road, and runs through nothing where the nearer of two changes: how far out it is says which.
        const out: N = max(abs(way.x).sub(way.y), snowy.y.sub(0.25)).toVar();
        const two = ease(0.2, -0.04, abs(side.sub(rutAt)).sub(0.13).add(ragged.mul(0.16)));
        const trod = ease(0.16, -0.2, out.add(ragged.mul(0.4)));
        const packed: N = trod.mul(max(mix(ease(0.22, -0.08, out.add(way.y.mul(0.3)).add(ragged.mul(0.25))), two, way.z), 0.34)).toVar();
        const swell: N = noise(0.47, 60).toVar();
        const drift: N = noise2(vec2(lp.x.mul(0.86).add(lp.y.mul(0.5)), lp.y.mul(0.86).sub(lp.x.mul(0.5)).mul(1.9)).mul(1.25).add(14)).toVar();
        lLies.assign(swell.mul(0.13).add(drift.mul(0.045)).mul(packed.mul(0.8).oneMinus()).add(lFine.mul(0.012).mul(lNear)).sub(packed.mul(0.05)));
        // Pushed up a little along its edge.
        lLies.addAssign(exp(out.mul(out).mul(-60)).mul(0.016));
        const fell = KIND[9].mul(swell.mul(0.1).add(0.9).add(drift.sub(0.5).mul(0.06)));
        land.addAssign(lW.mul(mix(fell, KIND_TOO[9].mul(lFine.mul(0.16).add(0.9)), packed.mul(0.85))));
      });
    // Bare earth and roots where a bank is too steep for grass. Snow lies on steeper ones.
    const holds = lW.mul(ease(0.35, 0.6, lUp.y.add(lFine.sub(0.5).mul(0.3)))).oneMinus();
    land.assign(mix(land, KIND_TOO[2].mul(grained(0.8)).mul(0.8), lSteep.mul(lB.x.oneMinus()).mul(0.85).mul(holds)));
    land.mulAssign(kindsB.w.mul(0.45).oneMinus());
    // And what grows down to peat is darker at its foot.
    if (peat) land.mulAssign(lP.oneMinus().mul(0.35).mul(ease(0.5, 1, lLow)).oneMinus());
    return vec4(land, 1);
  })();

  m.roughnessNode = mix(mix(0.95, 0.72, lA.w.mul(0.8).add(lRut.mul(0.4))), 0.6, kindsB.w.mul(0.8));

  // Peat takes the light and gives none back as a shine, and nor does what grows right by the water. Any
  // shine there is as strong as a low moon's light and as blue, so that dark ground looks like silver.
  if (peat || snow) m.shineNode = (peat ? max(lP, lLow).mul(0.95).oneMinus() : float(1)).mul(snow ? lW.mul(0.85).oneMinus() : float(1));

  m.normalNode = Fn(() => {
    const tn: N = relief.sample(lp.div(2.4)).xyz.mul(2).sub(1).toVar();
    // The photo's own relief, laid on the land's slope: strong on a forest's floor, slight on a road.
    const strength: N = dot(lA, vec4(0.7, 1, 0.45, 0.35)).add(lB.x.mul(0.2)).add(lB.z.mul(0.6)).add(lC.mul(0.45)).add(lP.mul(0.6)).mul(lSteep.oneMinus()).toVar();
    const bent = normalize(vec3(lUp.x.add(tn.x.mul(strength)), lUp.y, lUp.z.add(tn.y.mul(strength))));
    const h: N = lB.x.mul(max(lPeb.x.mul(0.02), lCob.mul(lBig.x).mul(0.055))).toVar();
    h.addAssign(lB.y.mul(0.006).mul(sin(lp.x.mul(21).add(lMid.mul(5)).add(lp.y.mul(6)))));
    h.addAssign(lA.z.mul(lFine.mul(0.012).sub(lRut.mul(0.055)).add(lGrit.mul(0.009))));
    h.addAssign(lA.w.mul(lMid).mul(0.014).add(lB.z.mul(lFine).mul(0.02)).add(lP.mul(lFine).mul(0.02)));
    return bumped(normalize(cameraViewMatrix.mul(vec4(bent, 0)).xyz), h.mul(lNear).add(lW.mul(lLies)));
  })();
  return m as unknown as MeshStandardMaterial;
}
