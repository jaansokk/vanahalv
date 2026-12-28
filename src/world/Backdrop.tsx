import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackSide,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MirroredRepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { backdropUrl } from "../lib/assets";
import { live } from "../lib/atmosphere";
import { DREAM_PLATE, PLATES, plateImage } from "../lib/backdrops";
import type { Mode } from "../lib/controls";
import { easeStep } from "../lib/move";
import { backdropImages } from "../lib/readiness";
import type { TimeOfDay } from "../lib/timeOfDay";

// Painted backdrops: curved bands far behind the trees, facing the side view and the dream.
// They drift with the camera more slowly than the trees, for parallax, and are hazed into the
// fog colour so they sit in the same air. The plates are in assets/backdrops/.
//
// - A scene gets a low band of its plate, repeated (mirrored) across its width, that fades
//   out at the top so the live sky shows above it.
// - The dream gets a tall band of night sky that reaches above the moon.
// Bands crossfade as the screen, the scene's plate or its time of day changes, except under the veil
// of a move between scenes, where they switch at once. A plate painted for the time of day is tinted
// towards its light much less than the plate itself, which stands in where no variant was painted.

const RADIUS = 95;
const ARC = 1.9; // radians, about 109°
const ASPECT = 1.5; // width / height of the images

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRepeat;
  uniform float uShift;
  uniform float uTopFade;
  uniform float uOpacity;
  uniform float uPart;
  uniform float uOver;
  uniform vec3 uTint;
  uniform vec3 uFog;
  uniform float uHaze;
  uniform float uLow;
  uniform float uOpen;
  varying vec2 vUv;
  void main() {
    // Seen from inside the band, u runs right to left, so flip it.
    vec2 uv = vec2((1.0 - vUv.x) * uRepeat + uShift, vUv.y);
    vec3 c = texture2D(uMap, uv).rgb * uTint;
    // More haze low down, where the backdrop meets the fogged ground.
    float haze = uHaze * mix(1.0, 0.45, smoothstep(0.05, 0.6, vUv.y));
    // Behind land that rises, the picture comes out of the fog only over it, and by a foggy day
    // hardly even there, or the far trees, which are all fog, would stand out pale before it.
    haze = max(haze, uLow * mix(1.0, 0.76 * smoothstep(0.35, 0.75, uHaze), smoothstep(0.28, 0.7, vUv.y)));
    // Where the land falls away, only its foot is fog.
    haze = max(haze, uOpen * (1.0 - smoothstep(0.02, 0.2, vUv.y)));
    c = mix(c, uFog, haze);
    float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    float top = mix(1.0, 1.0 - smoothstep(0.45, 0.95, vUv.y), uTopFade);
    float a = edge * top * uOpacity;
    // One of several pictures of the same plate, each with its part of it, drawn over one another: it
    // counts on what those over it will cover, so that they always cover as much as one does.
    a = a * uPart / max(1e-4, 1.0 - a * uOver);
    if (a < 0.002) discard;
    gl_FragColor = vec4(c, a);
  }
`;

interface BandProps {
  /** The image's URL: the plate, its variant for a time of day, or the dream's night sky. */
  url: string;
  /** Painted for the time of day it shows, so tinted towards that time's light much less. */
  painted: boolean;
  /** Height of the band in metres, and the height of its bottom edge. */
  height: number;
  bottom: number;
  /** Fade the top of the image into the sky. */
  topFade: boolean;
  /** Whether the band is showing. It fades in and out. */
  show: boolean;
  /** Whether the backdrop still wants the band loaded, to show soon. A band neither shown nor kept is dropped once it has faded out. */
  keep: boolean;
  /** A move between scenes is settling under the veil, so the band shows or hides at once. */
  settling: boolean;
  /** Called once the band has faded out, so that it can be dropped and its image freed. */
  onGone: (url: string) => void;
  /** Called if the image can't be loaded, so that the plate itself can stand in for its variant. */
  onFailed: (url: string) => void;
  /** Called once the image has loaded. */
  onLoaded?: (url: string) => void;
  /** How much of it shows, from 0 to 1, where the camera turns between two places: all of it by default. */
  share?: () => number;
  /**
   * Where the plate has several pictures up at once, as while one time of day turns into another: this
   * one's part of it now, and that of all those drawn over it. All of it, with nothing over it, by default.
   */
  part?: (loaded: boolean) => readonly [own: number, over: number];
  /** Which of them it is, counted down from the last, drawn over all the others: -1, -2 and so on. */
  order?: number;
  /** How far the picture has moved along behind the camera, in metres, for a band that goes with the camera all the way: 0 by default. */
  shift?: () => number;
  /** What a level has before it: land that rises, so that it comes out of the fog only over that, or land that falls away, so that only its foot is fog. */
  low?: "behind-land" | "open";
}

/** How much of the light's tint a plate painted for its time of day still takes. *Claude's choice, to revisit.* */
const PAINTED_TINT = 0.35;
const white = new Color("#ffffff");

export function Band({ url, painted, height, bottom, topFade, show, keep, settling, onGone, onFailed, onLoaded, share, part, order = 0, shift, low }: BandProps) {
  const mesh = useRef<Mesh>(null);
  const loaded = useRef(false);
  const gone = useRef(false);
  const { geometry, material, map } = useMemo(() => {
    const g = new CylinderGeometry(RADIUS, RADIUS, height, 64, 1, true, Math.PI - ARC / 2, ARC);
    g.translate(0, bottom + height / 2, 0);
    loaded.current = false;
    // The move between scenes waits for the band of the next scene's plate (../lib/readiness).
    backdropImages.loading(url);
    const map = new TextureLoader().load(
      url,
      () => {
        loaded.current = true;
        backdropImages.settle(url, "loaded");
        onLoaded?.(url);
      },
      undefined,
      () => {
        backdropImages.settle(url, "failed");
        onFailed(url);
      },
    );
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    map.wrapS = MirroredRepeatWrapping;
    // Repeat the image across the arc so it keeps its aspect at this height.
    const repeat = Math.max(1, Math.round((RADIUS * ARC) / (height * ASPECT)));
    const m = new ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uRepeat: { value: repeat },
        uShift: { value: 0 },
        uLow: { value: low === "behind-land" ? 1 : 0 },
        uOpen: { value: low === "open" ? 1 : 0 },
        uTopFade: { value: topFade ? 1 : 0 },
        uOpacity: { value: 0 },
        uPart: { value: 1 },
        uOver: { value: 0 },
        uTint: { value: new Color() },
        uFog: { value: new Color() },
        uHaze: { value: 0.4 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    return { geometry: g, material: m, map };
    // onFailed and onLoaded are stable; a new one shouldn't reload the image.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, height, bottom, topFade, low]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      map.dispose();
      backdropImages.forget(url);
    },
    [geometry, material, map, url],
  );

  useFrame((_, dt) => {
    const u = material.uniforms;
    // A band shows once its image has loaded, so it never shows blank.
    const target = show && loaded.current ? (share ? share() : 1) : 0;
    if (part) [u.uPart!.value, u.uOver!.value] = part(loaded.current);
    if (shift) u.uShift!.value = (shift() * u.uRepeat!.value) / (RADIUS * ARC);
    u.uOpacity!.value += (target - u.uOpacity!.value) * easeStep(dt, 1.4, settling);
    const tint = u.uTint!.value as Color;
    tint.copy(live.backdropTint);
    if (painted) tint.lerpColors(white, live.backdropTint, PAINTED_TINT);
    (u.uFog!.value as Color).copy(live.fogColor);
    u.uHaze!.value = live.backdropHaze;
    const visible = u.uOpacity!.value * u.uPart!.value > 0.002;
    if (mesh.current) mesh.current.visible = visible;
    // A band that is neither shown nor kept, as one of a time of day gone by, goes once it has faded
    // out, so its image is freed.
    if (!show && !keep && !visible && !gone.current) {
      gone.current = true;
      onGone(url);
    }
    if (show || keep) gone.current = false;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={order * 1e-3} frustumCulled={false} />;
}

interface Shown {
  url: string;
  painted: boolean;
  dream: boolean;
}

const DREAM_SKY: Shown = { url: backdropUrl(DREAM_PLATE), painted: false, dream: true };

/** The bands, with any of `wanted` they lack added once each. */
function withAll(bands: Shown[], wanted: Shown[]): Shown[] {
  const missing = wanted.filter((x, i) => !bands.some((y) => y.url === x.url) && wanted.findIndex((y) => y.url === x.url) === i);
  return missing.length ? [...bands, ...missing] : bands;
}

/**
 * The backdrop: in a scene, the plate its stage picked, in its variant for the time of day; in the
 * dream, the night sky. Every scene plate's image for the time of day loads from the start, as the
 * plates did before they had variants, so a scene's plate is ready by the time the veil of a move
 * lifts. So do those for the time of day `ahead`, the next block's, so that they are ready when the
 * time of day moves on under the veil. Where a variant can't be loaded, the plate itself stands in.
 * Bands of another time of day are kept only while they fade out.
 */
export function Backdrop({ mode, plate, time, ahead = null, settling }: { mode: Mode; plate: string; time: TimeOfDay; ahead?: TimeOfDay | null; settling: boolean }) {
  const group = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    // Slower than the camera, so the backdrop reads as far away.
    group.current?.position.set(camera.position.x * 0.85, 0, camera.position.z * 0.85);
  });
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const imageOf = useCallback(
    (id: string, at: TimeOfDay): Shown => {
      const image = plateImage(id, at);
      return failed.has(image.url) ? { url: backdropUrl(id), painted: false, dream: false } : { ...image, dream: false };
    },
    [failed],
  );
  const kept: Shown[] = useMemo(
    () => [DREAM_SKY, ...PLATES.map((p) => imageOf(p.id, time)), ...(ahead && ahead !== time ? PLATES.map((p) => imageOf(p.id, ahead)) : [])],
    [imageOf, time, ahead],
  );
  const current: Shown = useMemo(() => (mode === "dream" ? DREAM_SKY : imageOf(plate, time)), [mode, plate, time, imageOf]);
  const [bands, setBands] = useState<Shown[]>(() => withAll([], [...kept, current]));
  useEffect(() => setBands((b) => withAll(b, [...kept, current])), [kept, current]);
  const keep = useRef(new Set<string>());
  keep.current = new Set([...kept.map((x) => x.url), current.url]);
  const onGone = useCallback((url: string) => setBands((b) => b.filter((x) => x.url !== url || keep.current.has(x.url))), []);
  const onFailed = useCallback((url: string) => setFailed((f) => (f.has(url) ? f : new Set([...f, url]))), []);
  return (
    <group ref={group}>
      {bands.map((b) =>
        b.dream ? (
          <Band key={b.url} url={b.url} painted={false} height={(RADIUS * ARC) / ASPECT} bottom={-10} topFade={false} show={b.url === current.url} keep={keep.current.has(b.url)} settling={settling} onGone={onGone} onFailed={onFailed} />
        ) : (
          <Band key={b.url} url={b.url} painted={b.painted} height={42} bottom={-6} topFade show={b.url === current.url} keep={keep.current.has(b.url)} settling={settling} onGone={onGone} onFailed={onFailed} />
        ),
      )}
    </group>
  );
}
