// How bright a highlight may be. The sun or the moon mirrored in something smooth, as still water, a
// blade or a wet back, comes out of three's lighting up to a hundred times as bright as white, and
// far more on the smoothest surfaces. The bloom (./Effects.tsx) then spreads that over everything
// round it, so it blinds, and a number too great for the frame's half floats, or none at all, would
// spread as white and black. So every lit material keeps its highlights to a little over white, as
// it is worked out, and gives the frame only sound numbers, whatever its normals and roughness are.
//
// It is written into three's own shader chunks once, as this file is first read, before any material
// is compiled, so nothing drawn can be left out. What gives light, as a flame or a lit pane, isn't
// a highlight and keeps its brightness.

import { ShaderChunk } from "three";

/** In the scene's light, where a well lit white is about 1 and the bloom starts at 0.85. */
export const HIGHLIGHT = Object.freeze({
  /** Up to here a highlight is as three has it. */
  knee: 0.7,
  /** It comes ever nearer to this and never past it. */
  most: 1.7,
  /** The brightest anything lit may be, its own light with it. */
  frame: 64,
});

/**
 * How bright one of a room's sources may light a surface that faces it, before the surface's own turn
 * from it dims it (./roomShaders.ts). Close by, a source is as bright as you like, and something pale, as
 * a nightgown beside a lamp, would be a white patch without a fold in it. A dark floor hardly gets there.
 */
export const LAMPLIGHT = Object.freeze({ knee: 0.45, most: 0.95 });

/** The brightness, by its strongest colour, of light three has at `l`. As `softLight` in the shader. */
export function softened(l: number, { knee, most }: { knee: number; most: number }): number {
  return l <= knee ? l : knee + (most - knee) * (1 - Math.exp((knee - l) / (most - knee)));
}
/** The same of a highlight. As `softHighlight` in the shader. */
export const highlightAt = (l: number): number => softened(l, HIGHLIGHT);

const f = (n: number) => n.toFixed(4);

const COMMON = /* glsl */ `
// Only sound numbers: less than nothing and no number at all become none, and the greatest \`most\`.
vec3 soundLight( const in vec3 light, const in float most ) {
  return mix( vec3( 0.0 ), min( light, vec3( most ) ), greaterThan( light, vec3( 0.0 ) ) );
}
// As softened in highlights.ts.
vec3 softLight( const in vec3 light, const in float knee, const in float most ) {
  vec3 sound = soundLight( light, 10000.0 );
  float l = max( sound.r, max( sound.g, sound.b ) );
  if ( l <= knee ) return sound;
  return sound * ( ( knee + ( most - knee ) * ( 1.0 - exp( ( knee - l ) / ( most - knee ) ) ) ) / l );
}
vec3 softHighlight( const in vec3 light ) { return softLight( light, ${f(HIGHLIGHT.knee)}, ${f(HIGHLIGHT.most)} ); }
`;

// This chunk is only in the materials that lights fall on, after the last of the lights.
const LIGHTS_END = /* glsl */ `
reflectedLight.directSpecular = softHighlight( reflectedLight.directSpecular );
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect = softHighlight( clearcoatSpecularDirect );
#endif
`;

// A normal of no length, from a mesh's thinnest corner or a bump seen edge on, is no number at all, and
// all light worked out from it would be none either. It faces the camera instead.
const NORMAL = /* glsl */ `
if ( ! ( dot( normal, normal ) > 0.25 ) ) normal = vec3( 0.0, 0.0, 1.0 );
`;

const OPAQUE = /* glsl */ `
outgoingLight = soundLight( outgoingLight, ${f(HIGHLIGHT.frame)} );
`;

/** The mark that a chunk has been taught, so that a hot reload doesn't teach it twice. */
const MARK = "// highlights.ts";

/** Teaches three's chunks. Once is enough, and more does nothing. */
export function teachHighlights(chunks: Record<string, string> = ShaderChunk as unknown as Record<string, string>): void {
  if (chunks.common!.includes(MARK)) return;
  chunks.common = `${chunks.common}\n${MARK}${COMMON}`;
  chunks.normal_fragment_maps = `${chunks.normal_fragment_maps}\n${NORMAL}`;
  chunks.lights_fragment_end = `${chunks.lights_fragment_end}\n${LIGHTS_END}`;
  chunks.opaque_fragment = `${OPAQUE}\n${chunks.opaque_fragment}`;
}

teachHighlights();
