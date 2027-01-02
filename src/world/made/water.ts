import { Color, type MeshStandardMaterial } from "three";
import { live } from "../../lib/atmosphere";
import type { SurfaceRecipe } from "../../lib/made/surfaces";
import type { Lit } from "../gpu/lit";
import { ease, sNoise, tsl, type N } from "../gpu/tsl";
import { workedOf } from "../surface";

const { Fn, attribute, cameraViewMatrix, dot, min, mix, normalize, positionViewDirection, pow, property, uniform, vec2, vec3, vec4 } = tsl;

// Water that is part of a made asset, taught what its grain alone doesn't show: it moves, along x of
// each piece's own grain as fast as its surface says, with ripples that go over it, and it gives back
// the sky, the more the lower the eye looks over it, as the landscape's still water does
// (../landscape/Landscape.tsx). Its clock and the sky are shared by all of it, and set once a frame
// (`stepWater`). Under reduced motion it lies still.

const shared = { clock: uniform(0) as N, sky: uniform(new Color()) as N };

/** How bright the sky on the water is at the least, so that at night it doesn't look like a hole. */
const NIGHT = 0.14;
let at = -1;

/** Takes all made water on to `seconds` on the scene's clock, `still` for a player who asks for less motion. */
export function stepWater(seconds: number, still: boolean): void {
  if (seconds === at) return;
  at = seconds;
  if (!still) shared.clock.value = seconds % 3600;
  // The sky well over the far shore, not the glow at the foot of it.
  const sky = shared.sky.value.copy(live.skyHorizon).lerp(live.skyTop, 0.93);
  sky.multiplyScalar(Math.max(1, NIGHT / Math.max(0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b, 1e-4)));
}

/** How far along x water that runs at `runs` metres a second has come by now, for its grain to go with it. */
export const runOf = (runs: number): N => shared.clock.mul(runs);

/** Teaches a surface's material, made with its grain running (`runOf`), how its water ripples, breaks and gives back the light. */
export function teachWater(m: MeshStandardMaterial, { runs, chop, broken = 0 }: NonNullable<SurfaceRecipe["water"]>): void {
  const lit = m as unknown as Lit;
  const { mid, fine } = workedOf(m);
  const clock = shared.clock;
  const tilt = Fn(() => {
    // Ripples of two sizes, longer across the way it runs, one set going over the other.
    const over: N = attribute("grain", "vec4").xz.sub(vec2(runOf(runs), 0)).toVar();
    const r1: N = vec3(over.mul(vec2(2.4, 1.2)).add(vec2(0.11, 0.06).mul(clock)), clock.mul(0.08)).toVar();
    const r2: N = vec3(over.yx.mul(vec2(5.3, 3.1)).sub(vec2(0.14, 0.09).mul(clock)), clock.mul(0.1)).toVar();
    const tip: N = vec2(sNoise(r1.add(0.2)).sub(sNoise(r1.sub(0.2))), sNoise(r1.yxz.add(5.2)).sub(sNoise(r1.yxz.add(4.8))))
      .add(vec2(sNoise(r2.add(9.2)).sub(sNoise(r2.add(8.8))), sNoise(r2.yxz.add(3.2)).sub(sNoise(r2.yxz.add(2.8)))).mul(0.6))
      .toVar();
    return cameraViewMatrix.mul(vec4(tip.x, 0, tip.y, 0)).xyz;
  }) as N;
  // Where it is broken it is white, in streaks that go with it.
  const white = property("float", "waterWhite") as N;
  const leans = property("vec3", "waterLeans") as N;
  const [colour, roughness, normal]: N[] = [lit.colorNode, lit.roughnessNode, lit.normalNode];
  lit.colorNode = Fn(() => {
    const c: N = colour.toVar();
    leans.assign(tilt());
    white.assign(ease(0.44, 0.74, mid.add(fine.sub(0.5).mul(0.3))).mul(broken));
    return vec4(mix(c.rgb, vec3(0.72, 0.77, 0.78), white), c.a);
  })();
  lit.roughnessNode = mix(roughness, 0.8, white);
  // The way it faces for the sky it gives back, over the bumps of its grain too.
  const calm = property("vec3", "waterCalm") as N;
  lit.normalNode = Fn(() => {
    const bent: N = normal.toVar();
    calm.assign(normalize(bent.add(leans.mul(chop))));
    // For the sun they are steeper, so that it glitters here and there, however low it stands.
    return normalize(bent.add(leans.mul(chop + 0.75)));
  })();
  const glance = pow(dot(calm, positionViewDirection).clamp(0, 1).oneMinus(), 2.4);
  // Water is lit from within by little: what light it gives comes off its top.
  lit.after.push(({ reflectedLight }) => {
    reflectedLight.directDiffuse.mulAssign(0.1 + 0.9 * broken);
    reflectedLight.indirectDiffuse.mulAssign(0.4 + 0.6 * broken);
    // The sky on it is laid on here, and not as light of its own, which three works out before the way it faces.
    reflectedLight.directSpecular.assign(min(reflectedLight.directSpecular.mul(0.4), vec3(3)).add(shared.sky.mul(glance.mul(0.8).add(0.05))));
  });
}
