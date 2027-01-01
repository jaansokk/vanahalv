import { BufferGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, Float32BufferAttribute, PlaneGeometry, SRGBColorSpace, type Material } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlantInSnow } from "../../lib/level/landscape/planting";
import { rolls } from "../../lib/made/growing";
import { SURFACES } from "../../lib/made/surfaces";
import { mulberry32 } from "../../lib/random";
import { needleTexture } from "../foliage";
import { shared } from "../geometry";
import { surfaceMaterial, surfaces } from "../surface";
import { blades, boulder, card, grassMaterial, leafMaterial, merged, painted, pineClouds, pineTrunk, soft, STEM, MASS, type Part } from "./plants";

// The plants of a snowy land. A tree is mostly one part, drawn at once: its snow, its needles and even
// its trunk are all taken from the one picture, the snow and the bark from a single point of it each. So
// a snowy wood costs no more than a green one. Each kind is made when a level first asks for it.
//
// They follow photographs from Wikimedia Commons, looked at and not copied. How deep the snow lies is guessed.
// - Spruces under a load of snow: "Haanja 2010 01 1.jpg", Vaido Otsar, 2010, CC BY-SA 3.0, and "Talv
//   Munamäelt 09.jpg", Jaan Künnap, 2009, CC BY-SA 4.0.
// - Birches white with frost: "Karula vaade.jpg", Amadvr, 2009, CC BY-SA 3.0 ee.
// - Pines: "Külm hommik Liipsaares.jpg", Kylli28, 2021, CC BY-SA 4.0.
// - Bushes at a field's edge: "Sinine must valgõ 24 02 2013.jpg", Laanõ Valdis, 2013, CC BY-SA 3.0.
// - Stones and what stands through the snow: "Talvine Aruküla maastik.jpg", Kalev Vask, 2013, CC BY-SA
//   3.0, whose bales have such caps, and "Haanja looduspark 2014 11.jpg", Vaido Otsar, 2014, CC BY-SA 4.0.

/** Where on the needles' picture, and on the twigs', there is only snow. */
const SNOW = [0.3, 0.5] as const;
/** Where on the twigs' picture there is only bark. */
const BARK = [0.5, 0.02] as const;

/** How much there is of the haze between bare twigs: under what is drawn at all (`foliageMaterial`'s `alphaTest`). */
const HAZE = 0.2;

/** The needles' picture (../foliage.ts) with snow along the bough and its twigs, and the needles' tips out of it. */
function snowyNeedles(): CanvasTexture {
  const t = needleTexture();
  const g = (t.image as HTMLCanvasElement).getContext("2d")!;
  const { width: w, height: h } = t.image as HTMLCanvasElement;
  const random = mulberry32(211);
  const blot = (x: number, y: number, r: number, tone: string) => {
    g.fillStyle = tone;
    g.beginPath();
    g.ellipse(x, y, r * (1.1 + 0.5 * random()), r, random() * 3, 0, Math.PI * 2);
    g.fill();
  };
  const tones = ["#c3cedb", "#d3dce6", "#e2e8ee", "#dbe3eb"];
  g.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 120; i++) {
    const u = random() ** 0.8;
    const side = (random() + random() + random() - 1.5) / 1.5;
    blot(30 + u * (w - 70), h / 2 + side * (h / 2) * (1 - 0.75 * u), 5 + 11 * random() * (1 - 0.6 * u), tones[Math.floor(random() * tones.length)]!);
  }
  // The points that stand for all snow and for the dark among the needles. Its v runs up, and the canvas's y down.
  blot(SNOW[0] * w, (1 - SNOW[1]) * h, 14, "#e4eaf0");
  blot(MASS[0] * w, (1 - MASS[1]) * h, 7, "#1e3324");
  t.needsUpdate = true;
  return t;
}

/**
 * Bare twigs, fanned out from the picture's foot and white along one side with frost. Between them is a
 * haze too thin to be drawn from near by, which far off, where the twigs are finer than a point of the
 * screen, holds the crown together.
 */
function frostedTwigs(): CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas");
  const random = mulberry32(223);
  g.lineCap = "round";
  const lines: { at: readonly [number, number, number, number]; wide: number }[] = [];
  const grow = (x: number, y: number, a: number, long: number, wide: number, left: number) => {
    let [px, py, way] = [x, y, a];
    const steps = 5;
    for (let k = 1; k <= steps; k++) {
      way += (random() - 0.5) * 0.22 - 0.05 * Math.sin(way + Math.PI / 2);
      const [nx, ny] = [px + (Math.cos(way) * long) / steps, py + (Math.sin(way) * long) / steps];
      lines.push({ at: [px, py, nx, ny], wide: wide * (1 - (0.6 * k) / steps) });
      if (left > 0) for (const side of [-1, 1]) if (random() < 0.55) grow(nx, ny, way + side * (0.3 + 0.4 * random()), long * (0.3 + 0.24 * random()), wide * 0.55, left - 1);
      [px, py] = [nx, ny];
    }
  };
  for (let i = 0; i < 6; i++) grow(size / 2 + (i - 2.5) * 5, size - 6, -Math.PI / 2 + ((i - 2.5) / 2.5) * 0.72 + (random() - 0.5) * 0.12, 300 + 130 * random() - 26 * Math.abs(i - 2.5), 9, 2);
  // Drawn whole and then thinned as one, so that it is as thin where twigs cross.
  g.strokeStyle = "#a9b5c3";
  g.lineWidth = 22;
  g.beginPath();
  for (const { at } of lines) {
    g.moveTo(at[0], at[1]);
    g.lineTo(at[2], at[3]);
  }
  g.stroke();
  const pixels = g.getImageData(0, 0, size, size);
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i]! *= HAZE;
  g.putImageData(pixels, 0, 0);
  for (const [colour, by, share] of [["#4d4640", 0, 1], ["#d9e1ea", -1.2, 0.62]] as const) {
    g.strokeStyle = colour;
    for (const { at, wide } of lines) {
      g.lineWidth = Math.max(2.4, wide) * share + (by ? 0.6 : 0.8);
      g.beginPath();
      g.moveTo(at[0] + by, at[1] + by);
      g.lineTo(at[2] + by, at[3] + by);
      g.stroke();
    }
  }
  // The one point that is all bark, where the twigs start.
  g.fillStyle = "#5a534c";
  g.fillRect(size / 2 - 9, size - 18, 18, 18);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** `g` shown as snow: the picture's point of it, lit from above. */
function snowy(g: BufferGeometry): BufferGeometry {
  g.computeVertexNormals();
  const n = g.attributes.normal!;
  for (let i = 0; i < n.count; i++) {
    const [x, y, z] = [n.getX(i) * 0.8, Math.abs(n.getY(i)) + 0.35, n.getZ(i) * 0.8];
    const long = Math.hypot(x, y, z);
    n.setXYZ(i, x / long, y / long, z / long);
  }
  return painted(g, ...SNOW);
}

/** A strip of snow along +x from `from` to `to`, highest along its middle, with uneven edges, sinking by `droop` at 1 as the bough under it does. */
function tongue(random: () => number, from: number, to: number, wide: number, thick: number, droop: number, steps: number): BufferGeometry {
  const at: number[] = [];
  const row = (k: number) => {
    const t = from + ((to - from) * k) / steps;
    const full = Math.sin(Math.PI * (0.12 + 0.86 * (k / steps))) ** 0.6 * (0.7 + 0.6 * random());
    const y = -droop * (t / to) ** 2;
    const [l, r] = [wide * full * (0.75 + 0.5 * random()), wide * full * (0.75 + 0.5 * random())];
    return [[t, y - 0.015, -l / 2], [t, y + thick * full, (r - l) * 0.15], [t, y - 0.015, r / 2]] as const;
  };
  let last = row(0);
  for (let k = 1; k <= steps; k++) {
    const next = row(k);
    for (const s of [0, 1] as const) at.push(...last[s], ...last[s + 1]!, ...next[s], ...next[s], ...last[s + 1]!, ...next[s + 1]!);
    last = next;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new Float32BufferAttribute(new Array((at.length / 3) * 2).fill(0), 2));
  return snowy(g);
}

/** A cushion of snow, flat beneath, uneven and `r` across its middle. */
function pillow(random: () => number, r: number, thick: number, at: readonly [number, number, number]): BufferGeometry {
  const g = new ConeGeometry(r, thick, 8, 2, true);
  const p = g.attributes.position!;
  const turn = random() * 9;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i) / thick + 0.5, p.getZ(i)];
    const out = Math.hypot(x, z) / r;
    // From a cone to a cushion: its middle ring further out and nearly as high as its top.
    const k = (y > 0.4 && y < 0.6 ? 1.45 : 1) * (1 + 0.45 * rolls(x / r + turn, 0, z / r));
    p.setXYZ(i, x * k, thick * (y > 0.9 ? 1 : y > 0.4 ? 0.82 : 0) - 0.25 * thick * out * out, z * k);
  }
  return snowy(g).translate(...at);
}

/** A drooping card along +x, in three pieces so that it bends as its bough does. */
function bough(long: number, wide: number, roll: number, droop: number): BufferGeometry {
  const g = new PlaneGeometry(long, wide, 3, 1).translate(long / 2, 0, 0).rotateX(roll);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - droop * (p.getX(i) / long) ** 2);
  return g;
}

/** A spruce whose boughs hang under their snow. Far off it has fewer, straight ones. */
function snowySpruce(far: boolean): BufferGeometry {
  const random = mulberry32(far ? 227 : 229);
  const green: BufferGeometry[] = [];
  const white: BufferGeometry[] = [];
  green.push(painted(new CylinderGeometry(0.1, 0.2, 2.4, far ? 5 : 7, 1, true).translate(0, 1.2, 0), ...STEM));
  for (const [r, h, y] of far ? ([[0.62, 3.4, 2.5], [0.36, 3.6, 5]] as const) : ([[0.6, 2.6, 2.1], [0.46, 2.6, 3.6], [0.28, 2.4, 5.3]] as const)) green.push(painted(new ConeGeometry(r, h, far ? 6 : 9, 1, true).translate(0, y, 0), ...MASS));
  const whorls = far ? 9 : 13;
  for (let i = 0; i < whorls; i++) {
    const t = i / (whorls - 1);
    const y = 1.05 + 5.65 * t ** 0.92;
    const reach = 2 * (1 - t) ** 0.85 + 0.3;
    const count = Math.round(far ? 7 - 3 * t : 5 + 3 * (1 - t));
    for (let j = 0; j < count; j++) {
      const angle = (j / count) * Math.PI * 2 + i * 0.75 + (random() - 0.5) * 0.5;
      const long = reach * (0.82 + 0.34 * random());
      const wide = (0.45 + 0.5 * (1 - t)) * (0.85 + 0.3 * random());
      // The lowest rest on the snow, and don't go into it.
      const droop = Math.min(long * (0.3 + 0.16 * random()) * (1 - 0.55 * t), y - 0.3 - 0.15 * long);
      const tilt = -0.1 + 0.26 * t + (random() - 0.5) * 0.12;
      const put = (g: BufferGeometry) => g.rotateZ(tilt).rotateY(angle).translate(0, y, 0);
      if (far) {
        // Turned on edge, by turns to either side, so that so few still fill it from the side.
        green.push(card(long, wide * 1.35, Math.PI / 2 + (j % 2 ? 0.8 : -0.8) + 0.3 * (random() - 0.5), tilt - 0.28, angle, [0, y, 0]));
        if (random() < 0.75) white.push(tongue(random, long * 0.25, long * 0.9, wide * 0.46, 0.12, 0.05, 1).rotateZ(tilt - 0.28).rotateY(angle).translate(0, y + 0.04, 0));
      } else {
        for (const roll of [Math.PI / 2 - 0.55, Math.PI / 2 + 0.55]) green.push(put(bough(long, wide, roll + (random() - 0.5) * 0.2, droop)));
        // Some have shaken theirs off.
        if (random() < 0.88) white.push(put(tongue(random, long * (0.12 + 0.12 * random()), long * (0.84 + 0.12 * random()), wide * 0.56, 0.1, droop * 0.86, 3)));
      }
    }
  }
  for (const a of [0, Math.PI / 2]) green.push(card(0.9, 0.34, Math.PI / 2, Math.PI / 2, a, [0, 6.6, 0]));
  white.push(pillow(random, 0.13, 0.2, [0, 6.95, 0]));
  return merged([soft(merged(green), 3.8), ...white]);
}

/** A pine's clouds of needles, with a cushion or two of snow on each. */
function snowyClouds(far: boolean): { crown: BufferGeometry; boughs: BufferGeometry[] } {
  const random = mulberry32(far ? 233 : 239);
  const { clouds, boughs, places } = pineClouds(mulberry32(far ? 73 : 71), far ? 6 : 10);
  const white = places.flatMap(([x, y, z, r]) =>
    Array.from({ length: far ? 2 : 4 }, (_, i) => {
      const a = i * (far ? 3.1 : 1.6) + random();
      const out = r * (0.3 + 0.3 * random());
      return pillow(random, r * (0.26 + 0.16 * random()), 0.2, [x + Math.cos(a) * out, y + 0.02 + 0.22 * random(), z + Math.sin(a) * out]);
    }),
  );
  return { crown: merged([soft(merged(clouds), 7.6, 0.5), ...white]), boughs };
}

/** A spray of twigs with its foot at `at`, `size` long, leaning `tilt` from the upright towards `angle`. */
const spray = (size: number, wide: number, roll: number, tilt: number, angle: number, at: readonly [number, number, number]) =>
  new PlaneGeometry(size * wide, size).translate(0, size / 2, 0).rotateY(roll).rotateZ(-tilt).rotateY(angle).translate(...at);

/** A bare birch's crown: sprays that rise from its trunk and its few boughs, and hang from their ends. */
function frostedCrown(far: boolean): { crown: BufferGeometry; boughs: BufferGeometry[] } {
  const random = mulberry32(far ? 241 : 251);
  const sprays: BufferGeometry[] = [];
  const boughs: BufferGeometry[] = [];
  const count = far ? 7 : 11;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = 2.5 + 2.5 * t;
    const angle = i * 2.4 + random() * 0.6;
    const long = (1.75 - 0.95 * t) * (0.85 + 0.3 * random());
    const rise = 0.75 - 0.2 * t;
    const [ux, uz] = [Math.cos(angle), -Math.sin(angle)];
    const on = (k: number): [number, number, number] => [ux * Math.sin(rise) * long * k, y + Math.cos(rise) * long * k, uz * Math.sin(rise) * long * k];
    if (!far) boughs.push(new CylinderGeometry(0.014, 0.042 - 0.014 * t, long, 5, 1, true).translate(0, long / 2, 0).rotateZ(-rise).rotateY(angle).translate(0, y, 0));
    const size = far ? 1.5 : 1.15;
    for (const k of far ? [0.55, 1] : [0.35, 0.65, 1]) {
      sprays.push(spray(size * (0.8 + 0.4 * random()), 0.95, random() * 3, rise + (random() - 0.5) * 0.8, angle + (random() - 0.5), on(k)));
      // What hangs, long and narrow.
      if (k > 0.5) sprays.push(spray(size * (0.9 + 0.5 * random()), 0.62, random() * 3, 2.35 + 0.5 * random(), angle + (random() - 0.5) * 1.6, on(k)));
    }
  }
  for (const a of [0.3, 1.9]) sprays.push(spray(far ? 1.9 : 1.6, 0.8, a, 0.08, a, [0, 5, 0]));
  return { crown: soft(merged(sprays), 4.9), boughs };
}

/** A bare bush: many thin stems from one foot, rising and leaning apart. */
function bareBush(count: number): BufferGeometry {
  const random = mulberry32(257);
  return soft(
    merged(
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + random() * 0.5;
        const out = 0.3 * random();
        return spray(1.16 * (0.8 + 0.28 * random()), 0.95, a + random(), 0.12 + 0.6 * random(), a, [Math.cos(a) * out, -0.09, -Math.sin(a) * out]);
      }),
    ),
    0.45,
    0.5,
  );
}

/** Snow on top of a boulder and down over its shoulders: the stone itself, a little larger where it faces up. */
function cap(detail: number): BufferGeometry {
  const stone = mergeVertices(boulder(detail));
  stone.computeVertexNormals();
  const [p, n] = [stone.attributes.position!, stone.attributes.normal!];
  const lies: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const up = n.getY(i) + 0.35 * rolls(x * 2.4, y * 2.4, z * 2.4) + 0.5 * (y - 0.4);
    const k = Math.min(1, Math.max(0, (up - 0.12) / 0.4));
    const by = -0.05 + 0.15 * k * k * (3 - 2 * k);
    lies.push(k);
    p.setXYZ(i, x + n.getX(i) * by, y + n.getY(i) * by + 0.03 * k, z + n.getZ(i) * by);
  }
  const index = stone.index!;
  const faces: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (face.some((k) => lies[k]! > 0)) faces.push(...face);
  }
  stone.setIndex(faces);
  stone.computeVertexNormals();
  return stone;
}

/** What a meadow leaves standing: bent grass, and a few tall stalks with a pinch of snow on their flat heads. */
function stalks(count: number, tall: number): BufferGeometry {
  const random = mulberry32(263);
  const at: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  const point = (p: readonly number[], c: readonly number[], n: readonly number[]) => void (at.push(...p), colours.push(...c), normals.push(...n));
  const [stem, frost] = [[0.95, 0.9, 0.85], [1.7, 1.95, 2.4]];
  for (let i = 0; i < tall; i++) {
    const [a, out, high] = [random() * 6.28, 0.22 * random(), 0.45 + 0.4 * random()];
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const [bx, bz] = [(random() - 0.5) * 0.2, (random() - 0.5) * 0.2];
    // Two crossed strips, so that it has a width from every side.
    for (const [ux, uz] of [[0.008, 0], [0, 0.008]] as const) {
      const [p, q, r, s] = [[x - ux, 0, z - uz], [x + ux, 0, z + uz], [x + bx + ux * 0.6, high, z + bz + uz * 0.6], [x + bx - ux * 0.6, high, z + bz - uz * 0.6]];
      for (const v of [p, q, r, p, r, s]) point(v, stem, [0.2, 0.95, 0.2]);
    }
    const [wide, sides] = [0.032 + 0.018 * random(), 5];
    for (let k = 0; k < sides; k++) {
      const [b, c] = [(k / sides) * 6.28, ((k + 1) / sides) * 6.28];
      const rim = (w: number) => [x + bx + Math.cos(w) * wide, high + 0.02, z + bz + Math.sin(w) * wide];
      point([x + bx, high + 0.008, z + bz], stem, [0, 0.5, 0.85]);
      point(rim(b), stem, [0, 0.5, 0.85]);
      point(rim(c), stem, [0, 0.5, 0.85]);
      point([x + bx, high + 0.05, z + bz], frost, [0, 1, 0]);
      point(rim(c), frost, [0, 1, 0]);
      point(rim(b), frost, [0, 1, 0]);
    }
  }
  const herbs = new BufferGeometry();
  herbs.setAttribute("position", new Float32BufferAttribute(at, 3));
  herbs.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  herbs.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return merged([blades(269, count, 0.42, count < 10 ? 0.022 : 0.015, 0.18, 0.75, 0.2), herbs]);
}

const trunk = (top: number, foot: number, high: number, sides: number) => new CylinderGeometry(top, foot, high, sides, 1, true).translate(0, high / 2, 0);
/** A far tree's trunk, taken from its crown's picture. */
const paintedTrunk = (g: BufferGeometry, middle: number, [u, v]: readonly [number, number]) => soft(painted(merged([g]), u, v), middle);

/** The shapes of each, one for each surface it is drawn in: near by, and far off. */
export const winterShapes: Readonly<Record<PlantInSnow, (far: boolean) => readonly BufferGeometry[]>> = {
  "spruce-snow": (far) => [snowySpruce(far)],
  "pine-snow": (far) => {
    const { crown, boughs } = snowyClouds(far);
    return far ? [merged([paintedTrunk(trunk(0.09, 0.19, 8.6, 5), 4, STEM), crown])] : [crown, merged([pineTrunk(), ...boughs])];
  },
  "birch-snow": (far) => {
    const { crown, boughs } = frostedCrown(far);
    return far ? [merged([paintedTrunk(trunk(0.03, 0.13, 6, 5), 3, BARK), crown])] : [crown, merged([trunk(0.03, 0.13, 6, 8), ...boughs])];
  },
  "bush-snow": (far) => [bareBush(far ? 5 : 8)],
  "stone-snow": (far) => [cap(far ? 2 : 4), boulder(far ? 2 : 4)],
  "dry-stalks": (far) => [stalks(far ? 8 : 18, far ? 2 : 3)],
};

/** A snowy land's plants, each made when it is first asked for. */
export interface WinterNursery {
  parts(id: PlantInSnow, far: boolean): readonly Part[];
  dispose(): void;
}

export function winterNursery(): WinterNursery {
  const kept: { dispose(): void }[] = [];
  const once = <T extends { dispose(): void }>(make: () => T) => {
    let made: T | undefined;
    return () => {
      if (!made) kept.push((made = make()));
      return made;
    };
  };
  const needles = once(snowyNeedles);
  const twigs = once(frostedTwigs);
  /** What each shape is drawn in, in the order of `winterShapes`, and whether it casts a shadow near by. */
  const surfacesOf: Readonly<Record<PlantInSnow, readonly { material: () => Material; shadow: boolean; toned: boolean }[]>> = {
    "spruce-snow": [{ material: once(() => leafMaterial(needles())), shadow: true, toned: true }],
    "pine-snow": [{ material: once(() => leafMaterial(needles(), "#eceeea")), shadow: true, toned: true }, { material: once(() => surfaces.bark()), shadow: true, toned: false }],
    "birch-snow": [{ material: once(() => leafMaterial(twigs())), shadow: false, toned: true }, { material: once(() => surfaces.birchBark()), shadow: true, toned: false }],
    "bush-snow": [{ material: once(() => leafMaterial(twigs(), "#a39a90")), shadow: false, toned: true }],
    "stone-snow": [{ material: once(() => surfaceMaterial(SURFACES.snowField)), shadow: false, toned: false }, { material: once(() => surfaces.fieldstone()), shadow: true, toned: false }],
    "dry-stalks": [{ material: once(() => grassMaterial("#8a7a58", 0.05)), shadow: false, toned: true }],
  };
  const made = new Map<string, readonly Part[]>();
  return {
    parts(id, far) {
      const key = `${id}|${far}`;
      const parts = made.get(key) ?? winterShapes[id](far).map((geometry, i): Part => {
        const { material, shadow, toned } = surfacesOf[id][i]!;
        kept.push(geometry);
        return { geometry: shared(geometry), material: material(), shadow: shadow && !far, toned };
      });
      made.set(key, parts);
      return parts;
    },
    dispose() {
      for (const k of kept) k.dispose();
    },
  };
}
