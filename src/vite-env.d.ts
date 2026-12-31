/// <reference types="vite/client" />

/** The private levels the dev server finds outside the repository, by file: see src/lib/level/README.md. */
declare module "virtual:vanahalv-private-levels" {
  export const PRIVATE_LEVELS: Record<string, () => Promise<unknown>>;
}

interface ImportMetaEnv {
  /** `on` builds in the recorder of what happens in play (./analytics.ts). */
  readonly VITE_ANALYTICS?: string;
  /** The commit the build was made from, which vite.config.ts sets. */
  readonly VITE_RELEASE?: string;
}
