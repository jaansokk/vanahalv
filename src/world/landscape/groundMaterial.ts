import { Color, MeshStandardMaterial } from "three";
import { LAND_KINDS, type LandKind } from "../../lib/level/landscape/contract";
import { canBeCalm, seenOf } from "../steady";
import { photoMaps } from "../surface";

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

const VERTEX_COMMON = /* glsl */ `
attribute vec4 kindsA;
attribute vec4 kindsB;
attribute vec4 way;
varying vec4 vKindsA;
varying vec4 vKindsB;
varying vec4 vWay;
varying vec3 vLand;
varying vec3 vLandNormal;
#ifdef LAND_PEAT
  attribute vec2 peat;
  varying vec2 vPeat;
#endif
#ifdef LAND_SNOW
  attribute vec2 snow;
  varying vec2 vSnow;
#endif
`;

const VERTEX = /* glsl */ `
vKindsA = kindsA;
vKindsB = kindsB;
vWay = way;
vLand = transformed;
vLandNormal = objectNormal;
#ifdef LAND_PEAT
  vPeat = peat;
#endif
#ifdef LAND_SNOW
  vSnow = snow;
#endif
`;

const FRAGMENT_COMMON = /* glsl */ `
varying vec4 vKindsA;
varying vec4 vKindsB;
varying vec4 vWay;
varying vec3 vLand;
varying vec3 vLandNormal;
#ifdef LAND_PEAT
  varying vec2 vPeat;
#endif
#ifdef LAND_SNOW
  varying vec2 vSnow;
#endif
uniform sampler2D uLandMap;
uniform sampler2D uLandNormal;
uniform sampler2D uLandStone;
uniform vec3 uKind[ ${LAND_KINDS.length} ];
uniform vec3 uKindToo[ ${LAND_KINDS.length} ];

float lHash( vec2 p ) {
  vec3 q = fract( vec3( p.xyx ) * 0.1031 );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float lNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( lHash( i ), lHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( lHash( i + vec2( 0.0, 1.0 ) ), lHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
// Pebbles: how high each stands, and a number of its own.
vec2 lPebbles( vec2 p ) {
  vec2 i = floor( p );
  vec2 best = vec2( 0.0 );
  for ( int a = -1; a <= 1; a ++ ) for ( int b = -1; b <= 1; b ++ ) {
    vec2 c = i + vec2( float( a ), float( b ) );
    float own = lHash( c + 7.3 );
    vec2 to = p - c - 0.5 - 0.8 * ( vec2( lHash( c ), lHash( c + 19.7 ) ) - 0.5 );
    to.x *= 0.7 + 0.6 * own;
    float high = 1.0 - dot( to, to ) / ( 0.05 + 0.24 * own * own );
    if ( high > best.x ) best = vec2( high, own );
  }
  return best;
}
// Needles dropped on the ground: thin streaks lying two ways.
float lNeedles( vec2 p ) {
  float a = lNoise( vec2( ( p.x * 0.92 + p.y * 0.39 ) * 52.0, ( p.y * 0.92 - p.x * 0.39 ) * 9.0 ) );
  float b = lNoise( vec2( ( p.x * 0.31 - p.y * 0.95 ) * 47.0 + 11.0, ( p.y * 0.31 + p.x * 0.95 ) * 8.0 ) );
  return smoothstep( 0.6, 0.82, max( a, b ) );
}
// As ../surface.ts, a bump from a height in metres.
vec3 lBump( vec3 p, vec3 n, float h, float faceDir ) {
  vec3 dpx = dFdx( p );
  vec3 dpy = dFdy( p );
  vec3 r1 = cross( dpy, n );
  vec3 r2 = cross( n, dpx );
  float det = dot( dpx, r1 ) * faceDir;
  vec3 grad = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
  // Seen exactly edge on there is nothing to work it out from, and a normal of no length is no number at all.
  vec3 bent = abs( det ) * n - grad;
  float len = length( bent );
  return len > 1e-12 ? bent / len : n;
}
`;

const COLOUR = /* glsl */ `
vec2 lp = vLand.xz;
float lWide = lNoise( lp * 0.19 + 3.1 );
float lMid = lNoise( lp * 0.83 - 5.7 ) * 0.6 + lNoise( lp * 2.1 + 1.9 ) * 0.4;
// How much to draw of a pattern with so many cells in a metre (../steady.ts).
#ifdef CALM
  float lPixel = max( length( dFdx( lp ) ), length( dFdy( lp ) ) );
  #define lSeen( cells ) ${seenOf("( cells ) * lPixel")}
#else
  #define lSeen( cells ) 1.0
#endif
float lFine = mix( 0.5, lNoise( lp * 6.3 ), lSeen( 6.3 ) ) * 0.6 + mix( 0.5, lNoise( lp * 14.7 + 9.1 ), lSeen( 14.7 ) ) * 0.4;
float lNear = 1.0 - smoothstep( 14.0, 34.0, length( vViewPosition ) );

// What is where, its edges broken up: each kind stands out by a pattern of its own where two meet.
vec4 lA = vKindsA;
vec3 lB = vKindsB.xyz;
// The kinds add up to one, so the moss is what the others leave.
float lP = 0.0;
float lLow = 0.0;
#ifdef LAND_PEAT
  lP = vPeat.x;
  lLow = vPeat.y;
#endif
float lW = 0.0;
#ifdef LAND_SNOW
  lW = vSnow.x;
#endif
float lC = smoothstep( 0.03, 0.97, 1.0 - dot( vKindsA, vec4( 1.0 ) ) - dot( vKindsB.xyz, vec3( 1.0 ) ) - lP - lW );
float lEdge = lMid * 0.55 + lFine * 0.45;
lA = pow( max( vec4( 0.0 ), lA * ( 0.45 + vec4( lEdge, 1.0 - lMid, 1.0 - lEdge, lMid ) * 1.1 ) ), vec4( 3.0 ) );
lB = pow( max( vec3( 0.0 ), lB * ( 0.45 + vec3( 1.0 - lEdge, lEdge, 1.0 - lFine ) * 1.1 ) ), vec3( 3.0 ) );
lC = pow( max( 0.0, lC * ( 0.45 + lMid * 1.1 ) ), 3.0 );
lP = pow( max( 0.0, lP * ( 0.45 + ( 1.0 - lEdge ) * 1.1 ) ), 3.0 );
lW = pow( max( 0.0, lW * ( 0.45 + ( 0.3 * lMid + 0.7 * lFine ) * 1.1 ) ), 3.0 );

// The road's two ruts, wandering a little and never as wide for long, and the grass that stands
// between them, as wide as it has been left. A footpath is one rut.
float lRagged = 0.55 * ( lMid - 0.5 ) + 0.45 * ( lFine - 0.5 );
float lSide = abs( vWay.x + vWay.z * 0.2 * ( lNoise( lp * 0.31 + 17.0 ) - 0.5 ) );
float lRutAt = min( vWay.y * 0.55, 0.7 );
float lLeft = lRutAt * ( 0.12 + 0.56 * lNoise( lp * 0.36 + 9.0 ) );
float lGrown = smoothstep( 0.12, 0.62, vWay.w + 0.7 * lRagged );
float lStrip = vWay.z * lGrown * smoothstep( 0.13, -0.1, lSide - lLeft + 0.42 * lRagged );
float lWheels = smoothstep( -0.06, 0.14, lSide - lLeft * mix( 0.35, 1.0, lGrown ) + 0.34 * lRagged ) * smoothstep( 0.2, -0.16, lSide - lRutAt - 0.24 + 0.55 * lRagged );
float lFeet = smoothstep( 0.22, -0.12, abs( vWay.x ) - vWay.y * 0.6 + 0.3 * lRagged );
// The two are no twins: one is worn deeper here and the other there.
float lRut = mix( lFeet, lWheels * ( 0.62 + 0.5 * lNoise( lp * 0.27 + ( vWay.x < 0.0 ? 5.0 : 37.0 ) ) ), vWay.z );
lA.x += lStrip * lA.z * 1.7;
lA.z *= 1.0 - 0.85 * lStrip;
float lAll = dot( lA, vec4( 1.0 ) ) + dot( lB, vec3( 1.0 ) ) + lC + lP + lW + 1e-5;
lA /= lAll;
lB /= lAll;
lC /= lAll;
lP /= lAll;
lW /= lAll;

// The photo at two sizes, turned, so that it is never seen to repeat, and down the side of a bank.
vec3 lUp = normalize( vLandNormal );
float lSteep = smoothstep( 0.82, 0.6, lUp.y );
vec3 lPhoto = texture2D( uLandMap, lp / 2.4 ).rgb;
vec2 lTurned = vec2( lp.x * 0.8 - lp.y * 0.6, lp.x * 0.6 + lp.y * 0.8 ) / 5.7;
lPhoto = mix( lPhoto, texture2D( uLandMap, lTurned ).rgb, 0.25 + 0.5 * smoothstep( 0.35, 0.65, lWide ) );
vec2 lWall = vec2( vLand.x + vLand.z, vLand.y * 1.3 ) / 1.9;
lPhoto = mix( lPhoto, texture2D( uLandMap, lWall ).rgb, lSteep );
float lGrey = dot( lPhoto, vec3( 0.35, 0.45, 0.2 ) );
// The photo's grain about its middle, for the kinds that take its grain and not its colour.
float lGrain = clamp( lGrey / 0.115, 0.25, 2.2 );
float lStoneGrey = dot( texture2D( uLandStone, lp / 1.7 ).rgb, vec3( 0.33 ) );

// Turned and pushed about, so that they lie in no rows, with silt between them here and there.
vec2 lStrewn = vec2( lp.x * 0.81 - lp.y * 0.59, lp.x * 0.59 + lp.y * 0.81 ) + 0.5 * vec2( lNoise( lp * 1.3 ), lNoise( lp * 1.3 + 31.0 ) );
vec2 lPeb = lPebbles( lStrewn * 8.0 );
// A pebble has an edge, so it takes twice the pixels of a soft patch as large.
lPeb.x *= smoothstep( 0.22, 0.5, lMid * 0.7 + lFine * 0.3 ) * lSeen( 16.0 );
vec2 lBig = lPebbles( lStrewn.yx * 3.1 + 4.0 );
float lCob = lBig.y > 0.62 && lBig.x > 0.08 ? 1.0 : 0.0;
float lStones = max( lPeb.x * 0.6, lCob * ( 0.5 + lBig.x ) );

float lPatch = smoothstep( 0.35, 0.7, lWide * 0.6 + lMid * 0.4 );
vec3 land = vec3( 0.0 );
land += lA.x * mix( uKind[ 0 ], uKindToo[ 0 ], lPatch ) * mix( 1.0, lGrain, 0.75 ) * ( 0.7 + 0.5 * lFine );
// Low moss among the grass between the ruts.
land = mix( land, lA.x * vec3( 0.135, 0.16, 0.038 ) * ( 0.65 + 0.6 * lFine ), 0.8 * lStrip * smoothstep( 0.42, 0.62, lNoise( lp * 0.6 + 70.0 ) + 0.4 * lRagged ) );
land += lA.y * lPhoto * mix( uKind[ 1 ], uKindToo[ 1 ], lPatch ) * ( 0.85 + 0.35 * lMid );
float lGrit = 0.0;
if ( vKindsA.z > 0.01 ) {
  // Fine gravel in the ruts and by them, with a larger stone here and there.
  float lGravelSeen = lSeen( 27.0 );
  vec2 lFineGravel = lGravelSeen > 0.0 ? lPebbles( lStrewn * 27.0 ) : vec2( 0.0 );
  vec2 lSmall = lPebbles( lStrewn.yx * 11.0 + 2.0 );
  float lStony = smoothstep( 0.46, 0.7, lNoise( lp * 0.55 + 40.0 ) * 0.75 + lFine * 0.25 );
  float lGravelly = smoothstep( 0.72, 0.9, lFineGravel.y + 0.42 * lStony ) * smoothstep( 0.05, 0.4, lFineGravel.x ) * lNear * lGravelSeen;
  float lStoneBy = step( 0.94 - 0.08 * lStony, lSmall.y ) * smoothstep( 0.05, 0.3, lSmall.x ) * mix( 0.6, 1.0, lNear ) * lSeen( 22.0 );
  lGrit = max( lGravelly * 0.5, lStoneBy );
  // The sand: palest where the wheels have ground it finest, darker where it holds the damp.
  float lDamp = smoothstep( 0.52, 0.8, lWide * 0.75 + lMid * 0.35 );
  vec3 lSand = uKind[ 2 ] * ( 0.78 + 0.34 * lFine ) * ( 0.9 + 0.2 * lNoise( lp * 0.9 + 60.0 ) ) * ( 1.0 - 0.32 * lDamp );
  vec3 lDirt = uKindToo[ 2 ] * mix( 1.0, lGrain, 0.6 ) * ( 0.75 + 0.4 * lFine );
  vec3 lRoad = mix( lDirt, lSand, clamp( lRut * ( 0.62 + 0.75 * lMid ), 0.0, 1.0 ) );
  lRoad = mix( lRoad, mix( uKind[ 2 ], vec3( lStoneGrey ), 0.5 ) * ( 0.55 + 0.55 * lHash( floor( lStrewn * 27.0 ) ) ), clamp( lGravelly * 0.5 + lStoneBy, 0.0, 1.0 ) );
  // Needles and other litter, most by the edges and the grass, swept off where the wheels run.
  float lNeedlesSeen = lSeen( 52.0 );
  float lLitter = ( lNeedlesSeen > 0.0 ? mix( 0.12, lNeedles( lp ), lNeedlesSeen ) : 0.12 ) * smoothstep( 0.3, 0.6, lNoise( lp * 0.8 + 23.0 ) * 0.6 + lMid * 0.4 ) * ( 1.0 - 0.75 * lRut ) * lNear;
  lRoad = mix( lRoad, vec3( 0.13, 0.066, 0.034 ), 0.75 * lLitter );
  land += lA.z * lRoad;
}
land += lA.w * mix( uKind[ 3 ], uKindToo[ 3 ], lPatch ) * mix( 1.0, lGrain, 0.3 ) * ( 0.85 + 0.25 * lFine );
vec3 lGravel = mix( uKind[ 4 ], uKindToo[ 4 ], lPatch ) * ( 0.62 + 0.3 * lFine );
vec3 lStone = mix( uKind[ 4 ], vec3( lStoneGrey ) * 1.15, 0.45 ) * ( 0.65 + 0.75 * ( lCob > 0.5 ? lBig.y : lPeb.y ) );
land += lB.x * mix( lGravel, lStone, smoothstep( 0.05, 0.3, lStones ) * mix( 0.6, 1.0, lNear ) );
land += lB.y * mix( uKind[ 5 ], uKindToo[ 5 ], lPatch ) * ( 0.86 + 0.24 * lFine );
land += lB.z * mix( uKind[ 6 ], uKindToo[ 6 ], step( 0.72, lNoise( lp * 21.0 ) ) * 0.8 ) * ( 0.6 + 0.6 * lFine );
// Moss in low cushions, and between them here and there the needles that lie on a wood's floor.
float lCushion = lNoise( lp * 2.3 + 50.0 ) * 0.6 + lNoise( lp * 5.1 + 8.0 ) * 0.4;
if ( lC > 0.01 ) {
  vec3 lMossy = mix( uKindToo[ 7 ], uKind[ 7 ], smoothstep( 0.25, 0.72, lCushion ) ) * ( 0.72 + 0.5 * lFine ) * mix( 1.0, lGrain, 0.35 );
  float lLitterToo = smoothstep( 0.52, 0.68, lNoise( lp * 0.47 + 90.0 ) * 0.7 + lMid * 0.3 ) * ( 1.0 - 0.6 * lCushion );
  land += lC * mix( lMossy, lPhoto * uKind[ 1 ] * 0.9, lLitterToo );
}
#ifdef LAND_PEAT
if ( lP > 0.004 ) {
  // Brown sand, with black soil showing through it, more of it the nearer the water.
  float lBlack = smoothstep( 0.4, 0.6, lNoise( lp * 0.62 + 12.0 ) * 0.5 + lMid * 0.3 + lFine * 0.2 + 0.45 * ( lLow - 0.55 ) );
  vec3 lBank = mix( uKind[ 8 ] * ( 0.7 + 0.55 * lFine ), uKindToo[ 8 ] * ( 0.6 + 0.8 * lFine ), lBlack ) * mix( 1.0, lGrain, 0.6 );
  // Needles and bits: strewn over the dry of it, and washed up in lines where the water stood.
  float lWashed = smoothstep( 0.09, 0.0, abs( lLow - 0.62 + 0.3 * ( lMid - 0.5 ) ) ) + 0.7 * smoothstep( 0.07, 0.0, abs( lLow - 0.36 + 0.3 * ( lMid - 0.5 ) ) );
  float lStrewnToo = smoothstep( 0.42, 0.7, lNoise( lp * 0.9 + 27.0 ) ) * ( 1.0 - lLow );
  lBank = mix( lBank, vec3( 0.055, 0.038, 0.016 ), 0.8 * lNeedles( lp ) * min( 1.0, lWashed + lStrewnToo ) * mix( 0.5, 1.0, lNear ) );
  // Black and wet along the water.
  land += lP * lBank * ( 1.0 - 0.45 * smoothstep( 0.6, 1.0, lLow ) );
}
#endif
// Snow: how far it is packed, and how high it lies. Its swells are wide and low, so that it is never flat
// and never grainy. A lane in it is two ruts, or a footpath's one, trodden lightly between and beside them.
float lPacked = 0.0;
float lLies = 0.0;
#ifdef LAND_SNOW
if ( lW > 0.004 ) {
  // Its side is exact along one road, and runs through nothing where the nearer of two changes: how far out it is says which.
  float lOut = max( abs( vWay.x ) - vWay.y, vSnow.y - 0.25 );
  float lTwo = smoothstep( 0.2, -0.04, abs( lSide - lRutAt ) - 0.13 + 0.16 * lRagged );
  float lTrod = smoothstep( 0.16, -0.2, lOut + 0.4 * lRagged );
  lPacked = lTrod * max( mix( smoothstep( 0.22, -0.08, lOut + vWay.y * 0.3 + 0.25 * lRagged ), lTwo, vWay.z ), 0.34 );
  float lSwell = lNoise( lp * 0.47 + 60.0 );
  float lDrift = lNoise( vec2( lp.x * 0.86 + lp.y * 0.5, ( lp.y * 0.86 - lp.x * 0.5 ) * 1.9 ) * 1.25 + 14.0 );
  lLies = ( 0.13 * lSwell + 0.045 * lDrift ) * ( 1.0 - 0.8 * lPacked ) + 0.012 * lFine * lNear - 0.05 * lPacked;
  // Pushed up a little along its edge.
  lLies += 0.016 * exp( - lOut * lOut * 60.0 );
  vec3 lFell = uKind[ 9 ] * ( 0.9 + 0.1 * lSwell + 0.06 * ( lDrift - 0.5 ) );
  land += lW * mix( lFell, uKindToo[ 9 ] * ( 0.9 + 0.16 * lFine ), 0.85 * lPacked );
}
#endif
// Bare earth and roots where a bank is too steep for grass. Snow lies on steeper ones.
land = mix( land, uKindToo[ 2 ] * mix( 1.0, lGrain, 0.8 ) * 0.8, lSteep * ( 1.0 - lB.x ) * 0.85 * ( 1.0 - lW * smoothstep( 0.35, 0.6, lUp.y + 0.3 * ( lFine - 0.5 ) ) ) );
land *= 1.0 - 0.45 * vKindsB.w;
#ifdef LAND_PEAT
  // And what grows down to it is darker at its foot.
  land *= 1.0 - 0.35 * ( 1.0 - lP ) * smoothstep( 0.5, 1.0, lLow );
#endif
diffuseColor.rgb = land;
`;

const ROUGHNESS = /* glsl */ `
float roughnessFactor = roughness;
roughnessFactor = mix( 0.95, 0.72, lA.w * 0.8 + 0.4 * lRut );
roughnessFactor = mix( roughnessFactor, 0.6, vKindsB.w * 0.8 );
`;

/**
 * Peat takes the light and gives none back as a shine, and nor does what grows right by the water. Any
 * shine there is as strong as a low moon's light and as blue, so that dark ground looks like silver.
 */
const NO_SHINE = /* glsl */ `
#ifdef LAND_PEAT
{
  float shines = 1.0 - 0.95 * max( lP, lLow );
  material.specularColor *= shines;
  material.specularF90 *= shines;
}
#endif
#ifdef LAND_SNOW
material.specularColor *= 1.0 - 0.85 * lW;
material.specularF90 *= 1.0 - 0.85 * lW;
#endif
`;

const NORMAL = /* glsl */ `
{
  vec3 tn = texture2D( uLandNormal, lp / 2.4 ).xyz * 2.0 - 1.0;
  // The photo's own relief, laid on the land's slope: strong on a forest's floor, slight on a road.
  float strength = ( lA.x * 0.7 + lA.y + lA.z * 0.45 + lA.w * 0.35 + lB.x * 0.2 + lB.z * 0.6 + lC * 0.45 + lP * 0.6 ) * ( 1.0 - lSteep );
  vec3 bent = normalize( vec3( lUp.x + tn.x * strength, lUp.y, lUp.z + tn.y * strength ) );
  normal = normalize( ( viewMatrix * vec4( bent, 0.0 ) ).xyz );
  float h = lB.x * max( lPeb.x * 0.02, lCob * lBig.x * 0.055 );
  h += lB.y * 0.006 * sin( lp.x * 21.0 + 5.0 * lMid + lp.y * 6.0 );
  h += lA.z * ( 0.012 * lFine - 0.055 * lRut + 0.009 * lGrit ) + lA.w * 0.014 * lMid + lB.z * 0.02 * lFine + lP * 0.02 * lFine;
  normal = lBump( - vViewPosition, normal, h * lNear + lW * lLies, faceDirection );
}
`;

/** The land's material. Its photos are the game's own, loaded once and shared. Only land with `peat` or `snow` in it pays for drawing that. */
export function groundMaterial(peat = false, snow = false): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 1 });
  m.name = "land";
  if (peat) m.defines = { ...m.defines, LAND_PEAT: "" };
  if (snow) m.defines = { ...m.defines, LAND_SNOW: "" };
  const uniforms = {
    uLandMap: { value: photoMaps("forrest_ground_03").map },
    uLandNormal: { value: photoMaps("forrest_ground_03").normal },
    uLandStone: { value: photoMaps("lichen_rock").map },
    uKind: { value: LAND_KINDS.map((k) => new Color(COLOURS[k][0])) },
    uKindToo: { value: LAND_KINDS.map((k) => new Color(COLOURS[k][1])) },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${VERTEX_COMMON}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_COMMON}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${COLOUR}`)
      .replace("#include <roughnessmap_fragment>", ROUGHNESS)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${NORMAL}`)
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${NO_SHINE}`);
  };
  m.customProgramCacheKey = () => "land-5";
  return canBeCalm(m);
}
