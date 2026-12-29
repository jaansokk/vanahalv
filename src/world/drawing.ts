import type { EffectComposer } from "postprocessing";

/** What puts the picture together in the canvas on show, for the measuring mode (./bench/README.md) to time it and take parts of it away. */
export const drawing: { composer: EffectComposer | null } = { composer: null };

/** For the composer's ref. */
export const keepComposer = (composer: EffectComposer | null): void => {
  drawing.composer = composer;
};
