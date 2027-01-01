import { useFrame } from "@react-three/fiber";
import {
  Bloom,
  BrightnessContrast,
  EffectComposer,
  HueSaturation,
  Noise,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode, type BloomEffect, type BrightnessContrastEffect, type HueSaturationEffect } from "postprocessing";
import { useCallback, useRef, type RefObject } from "react";
import { live, type Preset } from "../lib/atmosphere";
import { keepComposer } from "./drawing";
import { HIGHLIGHT } from "./highlights";
import { ripple } from "./water";

/** The effect wrappers type their refs as the effect's class rather than its instance. */
const asEffectRef = <T,>(ref: RefObject<T>) => ref as unknown as RefObject<never>;

/**
 * Has the bloom take only sound numbers from the frame. Lit materials give no others (./highlights.ts),
 * but the bloom would spread a single bad one, from whatever drew it, over half the picture.
 */
function soundBloom(bloom: BloomEffect | null): void {
  const m = bloom?.luminanceMaterial;
  if (!m || m.fragmentShader.includes("soundLight")) return;
  // three's `common`, which it includes, has the function.
  m.fragmentShader = m.fragmentShader.replace("float l=luminance(texel.rgb);", `texel.rgb=soundLight(texel.rgb,${HIGHLIGHT.frame.toFixed(1)});float l=luminance(texel.rgb);`);
  m.needsUpdate = true;
}

/**
 * Bloom for fire and moon, filmic tone mapping, a light grade, vignette and grain. The bloom and
 * the grade follow the live atmosphere, eased with the light, or stay at a fixed `preset`'s, as in the
 * asset gallery. They are set on the effects each frame: changing their props would rebuild them. The
 * light on open water, wherever there is any, moves on with them.
 */
export function Effects({ preset }: { preset?: Preset }) {
  const bloom = useRef<BloomEffect | null>(null);
  const hue = useRef<HueSaturationEffect>(null);
  const grade = useRef<BrightnessContrastEffect>(null);
  const start = useRef(preset ?? { bloom: live.bloom, saturation: live.saturation, contrast: live.contrast }).current;
  const onBloom = useCallback((b: BloomEffect | null) => {
    bloom.current = b;
    soundBloom(b);
  }, []);
  useFrame((state) => {
    const p = preset ?? live;
    ripple(state.clock.elapsedTime, p);
    if (bloom.current) bloom.current.intensity = p.bloom;
    if (hue.current) hue.current.saturation = p.saturation;
    if (grade.current) grade.current.contrast = p.contrast;
  });
  return (
    <EffectComposer ref={keepComposer} multisampling={4}>
      <Bloom ref={onBloom as unknown as RefObject<never>} mipmapBlur intensity={start.bloom} luminanceThreshold={0.85} luminanceSmoothing={0.25} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <HueSaturation ref={asEffectRef(hue)} saturation={start.saturation} />
      <BrightnessContrast ref={asEffectRef(grade)} contrast={start.contrast} />
      <Vignette offset={0.22} darkness={0.7} />
      <Noise opacity={0.07} blendFunction={BlendFunction.OVERLAY} />
    </EffectComposer>
  );
}
