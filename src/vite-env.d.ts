/// <reference types="vite/client" />

/** Whether this build carries the measuring mode: see src/world/bench/README.md. */
declare const __BENCH__: boolean;

/** The private levels the dev server finds outside the repository, by file: see src/lib/level/README.md. */
declare module "virtual:vanahalv-private-levels" {
  export const PRIVATE_LEVELS: Record<string, () => Promise<unknown>>;
}

interface ImportMetaEnv {
  /** `on` builds in the recorder of what happens in play (./analytics.ts). */
  readonly VITE_ANALYTICS?: string;
  /** `on` builds in the notes that a player can leave (./notes.ts). */
  readonly VITE_NOTES?: string;
  /** The commit the build was made from, which vite.config.ts sets. */
  readonly VITE_RELEASE?: string;
}
