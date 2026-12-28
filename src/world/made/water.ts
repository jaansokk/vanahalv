import { Color, type MeshStandardMaterial } from "three";
import { live } from "../../lib/atmosphere";
import type { SurfaceRecipe } from "../../lib/made/surfaces";

// Water that is part of a made asset, taught what its grain alone doesn't show: it moves, along x of
// each piece's own grain as fast as its surface says, with ripples that go over it, and it gives back
// the sky, the more the lower the eye looks over it, as the landscape's still water does
// (../landscape/Landscape.tsx). Its clock and the sky are shared by all of it, and set once a frame
// (`stepWater`). Under reduced motion it lies still.

const shared = { uWaterClock: { value: 0 }, uWaterSky: { value: new Color() } };

/** How bright the sky on the water is at the least, so that at night it doesn't look like a hole. */
const NIGHT = 0.14;
let at = -1;

/** Takes all made water on to `seconds` on the scene's clock, `still` for a player who asks for less motion. */
export function stepWater(seconds: number, still: boolean): void {
  if (seconds === at) return;
  at = seconds;
  if (!still) shared.uWaterClock.value = seconds % 3600;
  // The sky well over the far shore, not the glow at the foot of it.
  const sky = shared.uWaterSky.value.copy(live.skyHorizon).lerp(live.skyTop, 0.93);
  sky.multiplyScalar(Math.max(1, NIGHT / Math.max(0.2126 * sky.r + 0.7152 * sky.g + 0.0722 * sky.b, 1e-4)));
}

/** Teaches a surface's material how its water runs. Its `mid`, `fine` and `sp` are the grain's (../surface.ts). */
export function teachWater(m: MeshStandardMaterial, { runs, chop, broken = 0 }: NonNullable<SurfaceRecipe["water"]>): void {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  const own = { uWaterRuns: { value: runs }, uWaterChop: { value: chop }, uWaterBroken: { value: broken } };
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    Object.assign(shader.uniforms, shared, own);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uWaterClock;\nuniform float uWaterRuns;\nuniform float uWaterChop;\nuniform float uWaterBroken;\nuniform vec3 uWaterSky;")
      .replace("vec3 sp = vSurfPos * uSurfStretch * uSurfScale;", "vec3 sp = ( vSurfPos - vec3( uWaterRuns * uWaterClock, 0.0, 0.0 ) ) * uSurfStretch * uSurfScale;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  // Ripples of two sizes, longer across the way it runs, one set going over the other.
  vec2 over = vSurfPos.xz - vec2( uWaterRuns * uWaterClock, 0.0 );
  vec3 r1 = vec3( over * vec2( 2.4, 1.2 ) + uWaterClock * vec2( 0.11, 0.06 ), 0.08 * uWaterClock );
  vec3 r2 = vec3( over.yx * vec2( 5.3, 3.1 ) - uWaterClock * vec2( 0.14, 0.09 ), 0.1 * uWaterClock );
  vec2 tip = vec2( sNoise( r1 + 0.2 ) - sNoise( r1 - 0.2 ), sNoise( r1.yxz + 5.2 ) - sNoise( r1.yxz + 4.8 ) )
    + 0.6 * vec2( sNoise( r2 + 9.2 ) - sNoise( r2 + 8.8 ), sNoise( r2.yxz + 3.2 ) - sNoise( r2.yxz + 2.8 ) );
  vec3 tilt = ( viewMatrix * vec4( tip.x, 0.0, tip.y, 0.0 ) ).xyz;
  vec3 calm = normalize( normal + tilt * uWaterChop );
  float glance = pow( 1.0 - clamp( dot( calm, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.4 );
  totalEmissiveRadiance += uWaterSky * ( 0.05 + 0.8 * glance );
  // For the sun they are steeper, so that it glitters here and there, however low it stands.
  normal = normalize( normal + tilt * ( uWaterChop + 0.75 ) );
  // Where it is broken it is white, in streaks that go with it.
  float white = uWaterBroken * smoothstep( 0.44, 0.74, mid + 0.3 * ( fine - 0.5 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.72, 0.77, 0.78 ), white );
  roughnessFactor = mix( roughnessFactor, 0.8, white );
}`,
      )
      // Water is lit from within by little: what light it gives comes off its top.
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nfloat body = mix( 0.1, 1.0, uWaterBroken );\nreflectedLight.directDiffuse *= body;\nreflectedLight.indirectDiffuse *= mix( 0.4, 1.0, uWaterBroken );\nreflectedLight.directSpecular = min( reflectedLight.directSpecular * 0.4, vec3( 3.0 ) );");
  };
  m.customProgramCacheKey = () => `${key}|water`;
}
