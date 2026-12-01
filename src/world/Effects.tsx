import {
  Bloom,
  BrightnessContrast,
  EffectComposer,
  HueSaturation,
  Noise,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { PRESETS } from "../lib/atmosphere";
import type { Mode } from "../lib/controls";

/** Bloom for fire and moon, filmic tone mapping, a light grade, vignette and grain. */
export function Effects({ mode }: { mode: Mode }) {
  const p = PRESETS[mode];
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur intensity={p.bloom} luminanceThreshold={0.85} luminanceSmoothing={0.25} radius={0.75} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <HueSaturation saturation={p.saturation} />
      <BrightnessContrast contrast={p.contrast} />
      <Vignette offset={0.22} darkness={0.7} />
      <Noise opacity={0.07} blendFunction={BlendFunction.OVERLAY} />
    </EffectComposer>
  );
}
