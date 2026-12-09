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
import { useRef, type RefObject } from "react";
import { live, type Preset } from "../lib/atmosphere";

/** The effect wrappers type their refs as the effect's class rather than its instance. */
const asEffectRef = <T,>(ref: RefObject<T>) => ref as unknown as RefObject<never>;

/**
 * Bloom for fire and moon, filmic tone mapping, a light grade, vignette and grain. The bloom and
 * the grade follow the live atmosphere, eased with the light, or stay at a fixed `preset`'s, as in the
 * asset gallery. They are set on the effects each frame: changing their props would rebuild them.
 */
export function Effects({ preset }: { preset?: Preset }) {
  const bloom = useRef<BloomEffect>(null);
  const hue = useRef<HueSaturationEffect>(null);
  const grade = useRef<BrightnessContrastEffect>(null);
  const start = useRef(preset ?? { bloom: live.bloom, saturation: live.saturation, contrast: live.contrast }).current;
  useFrame(() => {
    const p = preset ?? live;
    if (bloom.current) bloom.current.intensity = p.bloom;
    if (hue.current) hue.current.saturation = p.saturation;
    if (grade.current) grade.current.contrast = p.contrast;
  });
  return (
    <EffectComposer multisampling={4}>
      <Bloom ref={asEffectRef(bloom)} mipmapBlur intensity={start.bloom} luminanceThreshold={0.85} luminanceSmoothing={0.25} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <HueSaturation ref={asEffectRef(hue)} saturation={start.saturation} />
      <BrightnessContrast ref={asEffectRef(grade)} contrast={start.contrast} />
      <Vignette offset={0.22} darkness={0.7} />
      <Noise opacity={0.07} blendFunction={BlendFunction.OVERLAY} />
    </EffectComposer>
  );
}
