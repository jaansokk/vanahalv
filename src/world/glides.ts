// Where the things that glide in a staged moment are drawn now, by id (../lib/level/moments.ts
// `glidingIn`). Empty outside a moment, when each is where the world has it.

import type { Id } from "../lib/level/contract";
import type { Vec3 } from "../lib/traversal/body";

export const glides = new Map<Id, Vec3>();
