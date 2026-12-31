// Light from a door or a window as it lies on snow and on a floor by night, by itself: flat shapes
// that add to what is under them, bright in the middle and soft at the edge. A level gives each the
// light source it goes with (`ObjectDef.glowsWith`), solid in no state, and lays it a finger's breadth
// over the ground.

import type { BufferGeometry } from "three";
import type { MadeThing } from "../contract";
import { sheet, type Drawn, type V3 } from "../kit";

/** Light has no grain of its own: its tone is all it says. */
export function flatTone(g: BufferGeometry, tone = 1): BufferGeometry {
  const grain = g.getAttribute("grain");
  for (let i = 0; i < grain.count; i++) grain.setW(i, tone);
  return g;
}

const soft = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Where light lies: from `near` to `far` along z, its half width there, and how high the ground is. */
interface Falls {
  near: number;
  far: number;
  half: (z: number) => number;
  y?: number;
  /** How much falls at a place across it, from -1 to 1 between its edges, and along z. */
  tone: (across: number, z: number) => number;
  steps?: readonly [number, number];
}

function falls({ near, far, half, y = 0.006, tone, steps = [20, 24] }: Falls): BufferGeometry {
  const at = (u: number, v: number): V3 => {
    const z = near + (far - near) * v;
    return [(u - 0.5) * 2 * half(z), y, z];
  };
  const g = flatTone(sheet(steps[0], steps[1], at));
  const [p, grain] = [g.getAttribute("position"), g.getAttribute("grain")];
  for (let i = 0; i < p.count; i++) grain.setW(i, Math.min(1, Math.max(0, tone(p.getX(i) / half(p.getZ(i)), p.getZ(i)))));
  return g;
}

/** How soft its sides are: sharp near the opening, blurred further out. */
const sides = (across: number, blur: number) => soft(0, blur, 1 - Math.abs(across));

/** The window's: how far from the wall it starts and ends, on level ground. */
const WINDOW = { near: 0.75, far: 3.3 } as const;
const windowLight: MadeThing = {
  id: "window-light",
  name: "Light from a window on snow",
  category: "building",
  settings: ["yard", "road"],
  draw: () => {
    // The shadows of its bars: two uprights, and the one across, which lies nearer the wall than the middle since the upper panes are the lower ones.
    const bar = (d: number, wide: number) => 1 - 0.62 * (1 - soft(0, wide, Math.abs(d)));
    const { near, far } = WINDOW;
    return [{ surface: "lightFallen", geometry: falls({ near, far, half: (z) => 0.44 + 0.17 * z, steps: [36, 34], tone: (a, z) => {
      const v = (z - near) / (far - near);
      return sides(a, 0.22 + 0.2 * v) * soft(0, 0.12, v) * soft(0, 0.28, 1 - v) * bar(a - 1 / 3, 0.13) * bar(a + 1 / 3, 0.13) * bar(v - 0.6, 0.075) * (1 - 0.35 * v);
    } }) }];
  },
  body: [{ at: [0, 0.005, 2.025], size: [1.2, 0.01, 2.550] }],
  references: [],
  changed: "",
  guessed: "How far it reaches and how soft it is.",
};

/** The doorway's measures: how wide it is, and where the porch's floor, its two steps and the snow begin, from the wall's middle out. */
const DOOR = { half: 0.47, porch: 0.17, steps: [1.53, 1.86, 2.2], drops: [0.16, 0.315], end: 3.75 } as const;
const doorHalf = (z: number) => DOOR.half + 0.12 * z;
const doorTone = (a: number, z: number) => sides(a, 0.1 + 0.07 * z) * (1 - 0.13 * z) * soft(0, 0.5, DOOR.end - z);
/** It opens with the door, from the side the door's edge is on. */
const OPENS: MadeThing["states"] = {
  shut: { label: "The door is shut", seconds: 0.9, parts: { body: { scale: [0.02, 1, 1], about: [-DOOR.half, 0, 0], light: 0 } } },
  open: { label: "The door is open", seconds: 0.9 },
};
const doorLight: MadeThing = {
  id: "door-light",
  name: "Light from an open door on its porch and steps",
  category: "building",
  settings: ["yard"],
  draw: () => {
    const [a, b, c] = DOOR.steps;
    const part = (near: number, far: number, y: number, rows: number): Drawn => ({ surface: "lightFallen", geometry: falls({ near, far, y, half: doorHalf, tone: doorTone, steps: [20, rows] }) });
    return [part(DOOR.porch, a, 0.008, 8), part(a, b, 0.008 - DOOR.drops[0], 2), part(b, c, 0.008 - DOOR.drops[1], 2)];
  },
  states: OPENS,
  body: [{ at: [0, 0.005, 1.185], size: [1.2, 0.01, 2.030] }],
  references: [],
  changed: "",
  guessed: "How far it reaches and how soft it is.",
};
const doorLightSnow: MadeThing = {
  id: "door-light-snow",
  name: "Light from an open door on the snow before its steps",
  category: "building",
  settings: ["yard"],
  draw: () => [{ surface: "lightFallen", geometry: falls({ near: DOOR.steps[2], far: DOOR.end, half: doorHalf, tone: doorTone, steps: [20, 14] }) }],
  states: OPENS,
  body: [{ at: [0, 0.005, 2.975], size: [1.6, 0.01, 1.550] }],
  references: [],
  changed: "",
  guessed: "How far it reaches and how soft it is.",
};

const floorLight: MadeThing = {
  id: "floor-light",
  name: "Light through a doorway on a floor",
  category: "building",
  settings: ["house"],
  draw: () => [{ surface: "lightFallen", geometry: falls({ near: 0.02, far: 3.4, half: (z) => 0.46 + 0.13 * z, tone: (a, z) => sides(a, 0.12 + 0.12 * z) * soft(0, 2.6, 3.4 - z), steps: [18, 20] }) }],
  body: [{ at: [0, 0.005, 1.710], size: [1.2, 0.01, 3.380] }],
  references: [],
  changed: "",
  guessed: "How far it reaches and how soft it is.",
};

export default [windowLight, doorLight, doorLightSnow, floorLight];
