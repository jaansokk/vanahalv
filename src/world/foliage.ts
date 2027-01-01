import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../lib/random";

// Foliage from cards: flat planes with a painted, cut-out texture of needles or leaves, as most
// games build trees. The outline comes from the texture, not from solid shapes, so trees stop
// looking like blobs. The textures are drawn on a canvas at load time: no image files.

// ---------------------------------------------------------------- textures

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas");
  return { c, g };
}

function texture(c: HTMLCanvasElement) {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A spruce branch seen from above: spine from left (trunk) to right (tip), twigs and needles. */
export function needleTexture(): CanvasTexture {
  const W = 512;
  const H = 256;
  const { c, g } = canvas(W, H);
  const rand = mulberry32(17);
  const mid = H / 2;
  const greens = ["#1a3020", "#213a26", "#2a452c", "#335031", "#3e5c37", "#4b6a3d"];
  g.lineCap = "round";

  // Twigs, longest near the trunk.
  const twigs: [number, number, number, number][] = [];
  for (let x = 24; x < W - 40; x += 18 + rand() * 10) {
    for (const side of [-1, 1]) {
      const reach = (1 - x / (W + 20)) * 0.85 + 0.15;
      const len = Math.min(mid - 18, 118 * reach) * (0.75 + 0.35 * rand());
      const a = side * (0.55 + 0.35 * rand());
      twigs.push([x, mid, x + Math.cos(a) * len, mid + Math.sin(a) * len]);
    }
  }

  // A darker mass under the needles, so a card still reads as foliage when the texture is
  // minified in the distance, and the alpha test doesn't eat it away.
  g.fillStyle = "rgba(20, 36, 24, 0.85)";
  g.beginPath();
  g.moveTo(6, mid);
  for (const [, , x2, y2] of twigs.filter((t) => t[3] < mid)) g.lineTo(x2 * 0.97, mid + (y2 - mid) * 0.72);
  g.lineTo(W - 14, mid);
  for (const [, , x2, y2] of twigs.filter((t) => t[3] >= mid).reverse()) g.lineTo(x2 * 0.97, mid + (y2 - mid) * 0.72);
  g.closePath();
  g.fill();

  // Spine and twigs.
  for (let x = 0; x < W - 12; x += 4) {
    g.strokeStyle = "#3a2b20";
    g.lineWidth = 7 * (1 - x / W) + 1.2;
    g.beginPath();
    g.moveTo(x, mid);
    g.lineTo(x + 5, mid);
    g.stroke();
  }
  g.strokeStyle = "#3d2f22";
  g.lineWidth = 2;
  for (const [x1, y1, x2, y2] of twigs) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  // Needles along every twig and the spine, angled forward.
  const needles = (x1: number, y1: number, x2: number, y2: number, count: number, size: number) => {
    const dir = Math.atan2(y2 - y1, x2 - x1);
    for (let k = 0; k < count; k++) {
      const t = rand();
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      for (const side of [-1, 1]) {
        const a = dir + side * (0.8 + 0.45 * rand());
        const l = size * (0.7 + 0.6 * rand()) * (1 - 0.35 * t);
        g.strokeStyle = greens[Math.floor(rand() * greens.length)]!;
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
        g.stroke();
      }
    }
  };
  for (const [x1, y1, x2, y2] of twigs) needles(x1, y1, x2, y2, Math.hypot(x2 - x1, y2 - y1) / 2.6, 15);
  needles(0, mid, W - 10, mid, 90, 18);
  return texture(c);
}

/** A cluster of small leaves on thin twigs, for birch crowns and bushes. */
export function leafTexture(): CanvasTexture {
  const S = 512;
  const { c, g } = canvas(S, S);
  const rand = mulberry32(29);
  const cx = S / 2;
  const cy = S / 2;
  const leaves = ["#56662a", "#637330", "#728236", "#84913c", "#97a046", "#4a5a24"];

  // Underlying mass, with a ragged edge.
  g.fillStyle = "rgba(48, 60, 26, 0.85)";
  g.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = 150 + 40 * Math.sin(a * 5 + 1) * rand() + 25 * rand();
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.fill();

  // Twigs from the lower edge.
  g.strokeStyle = "#3a3026";
  g.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    g.lineWidth = 3 - i * 0.25;
    g.beginPath();
    g.moveTo(cx + (rand() - 0.5) * 60, S - 20);
    g.quadraticCurveTo(cx + (rand() - 0.5) * 300, cy, cx + (rand() - 0.5) * 380, cy + (rand() - 0.5) * 380);
    g.stroke();
  }

  // Leaves: small ellipses, denser in the middle, overflowing the mass for a ragged outline.
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 225;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    g.save();
    g.translate(x, y);
    g.rotate(rand() * Math.PI * 2);
    g.fillStyle = leaves[Math.floor(rand() * leaves.length)]!;
    g.beginPath();
    g.ellipse(0, 0, 11 + rand() * 6, 5.5 + rand() * 3, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  return texture(c);
}

export function foliageMaterial(map: CanvasTexture, color = "#ffffff"): MeshStandardMaterial {
  return new MeshStandardMaterial({
    name: "leaves",
    map,
    color,
    alphaTest: 0.42,
    side: DoubleSide,
    roughness: 0.85,
  });
}

// ---------------------------------------------------------------- geometry

/** One card along +x from the origin, rolled around its own axis and drooping towards the tip. */
function card(length: number, width: number, droop: number, roll: number): BufferGeometry {
  const g = new PlaneGeometry(length, width, 4, 1).translate(length / 2, 0, 0);
  g.rotateX(roll);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / length;
    p.setY(i, p.getY(i) - droop * t * t);
  }
  return g;
}

/**
 * Point every normal outward from the tree's axis and a little up, so the foliage shades as one
 * soft volume rather than as many flat planes.
 */
function volumeNormals(g: BufferGeometry, centerY: number, up: number): BufferGeometry {
  const p = g.attributes.position!;
  const n: number[] = [];
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), (p.getY(i) - centerY) * 0.4, p.getZ(i));
    const r = Math.hypot(v.x, v.z) || 1;
    v.set(v.x / r, v.y / Math.max(r, 1) + up, v.z / r).normalize();
    n.push(v.x, v.y, v.z);
  }
  g.setAttribute("normal", new Float32BufferAttribute(n, 3));
  return g;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts);
  if (!g) throw new Error("Could not merge foliage cards");
  return g;
}

/** Whorls of drooping branch cards, wide at the base and narrowing to the tip. */
export function spruceBranches(seed = 3): BufferGeometry {
  const rand = mulberry32(seed);
  const parts: BufferGeometry[] = [];
  const whorls = 14;
  const base = 1.0;
  const top = 6.7;
  for (let i = 0; i < whorls; i++) {
    const t = i / (whorls - 1);
    const h = base + (top - base) * Math.pow(t, 0.92);
    const reach = 2.0 * Math.pow(1 - t, 0.85) + 0.3;
    const count = Math.round(5 + 3 * (1 - t));
    for (let j = 0; j < count; j++) {
      const angle = (j / count) * Math.PI * 2 + i * 0.7 + (rand() - 0.5) * 0.5;
      const length = reach * (0.85 + 0.3 * rand());
      const width = (0.45 + 0.55 * (1 - t)) * (0.85 + 0.3 * rand());
      const droop = length * (0.18 + 0.15 * rand()) * (1 - 0.6 * t);
      const tilt = -0.08 + 0.3 * t + (rand() - 0.5) * 0.12;
      // Two crossed cards per branch, so it has body from the side and from above.
      for (const roll of [Math.PI / 2 - 0.62, Math.PI / 2 + 0.62]) {
        parts.push(
          card(length, width, droop, roll + (rand() - 0.5) * 0.2)
            .rotateZ(tilt)
            .rotateY(angle)
            .translate(0, h, 0),
        );
      }
    }
  }
  // The leader: two small upright cards at the tip.
  for (const a of [0, Math.PI / 2]) parts.push(card(0.9, 0.35, 0, Math.PI / 2).rotateZ(Math.PI / 2).rotateY(a).translate(0, top - 0.1, 0));
  return volumeNormals(merged(parts), 3.8, 0.35);
}

/** Leaf-cluster cards scattered through an ellipsoid crown. */
export function leafCrown(seed: number, center: [number, number, number], radii: [number, number, number], count: number, size: number): BufferGeometry {
  const rand = mulberry32(seed);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    // Biased towards the surface, so the outline is full and the inside isn't wasted.
    const u = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.4);
    const s = Math.sqrt(1 - u * u);
    const x = center[0] + Math.cos(a) * s * r * radii[0];
    const y = center[1] + u * r * radii[1];
    const z = center[2] + Math.sin(a) * s * r * radii[2];
    const k = size * (0.75 + 0.5 * rand());
    const g = new PlaneGeometry(k, k)
      .rotateX(rand() * Math.PI)
      .rotateY(rand() * Math.PI * 2)
      .rotateZ((rand() - 0.5) * 0.8)
      .translate(x, y, z);
    parts.push(g);
  }
  return volumeNormals(merged(parts), center[1], 0.3);
}
