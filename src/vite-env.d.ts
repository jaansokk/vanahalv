/// <reference types="vite/client" />

/** Whether this build carries the measuring mode: see src/world/bench/README.md. */
declare const __BENCH__: boolean;

/** The private levels the dev server finds outside the repository, by file: see src/lib/level/README.md. */
declare module "virtual:vanahalv-private-levels" {
  export const PRIVATE_LEVELS: Record<string, () => Promise<unknown>>;
}
