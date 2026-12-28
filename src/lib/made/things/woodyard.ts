// What stands where a farm splits its firewood: the axe, a log on a stump that comes in two, and the
// shed the wood dries in.

import { Euler, Matrix4, Vector3, type BufferGeometry } from "three";
import type { MadeThing } from "../contract";
import { bent, cut, own, put, type Drawn, type V2, type V3 } from "../kit";
import { toned } from "../logs";

const GUESSED = "All of it, as such things commonly are in Estonia, after no one source.";

// ---- The axe. It lies along x, its head at +x and its edge towards +z, as it is carried.

/** Where its handle ends, and where its head sits on it. */
const AXE = { butt: -0.3, eye: 0.265, thick: 0.034, edge: 0.128 } as const;

/** The line of its handle: a slight bow, and a turn at the end that stops the hand. */
const HAFT: readonly V3[] = [[AXE.butt, 0.019, 0.02], [-0.262, 0.019, 0.004], [-0.16, 0.019, -0.004], [0, 0.019, 0.002], [0.14, 0.019, 0.004], [AXE.eye + 0.036, 0.019, 0]];

/** Thins a head cut from a plate, from its full width round the eye to nothing at its edge. */
function forged(g: BufferGeometry): BufferGeometry {
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const out = at.getY(i) / AXE.edge;
    at.setZ(i, at.getZ(i) * (out < 0 ? 0.8 : out < 0.16 ? 1 : Math.max(0.05, 0.82 * Math.max(0, 1 - out) ** 0.8)));
  }
  g.deleteAttribute("normal");
  return own(g);
}

function axe(): Drawn[] {
  // Its poll behind the handle, its cheeks drawn in below the eye, and a beard that hangs towards the hand.
  const head: readonly V2[] = [
    [-0.028, -0.03], [0.026, -0.031], [0.03, 0.0], [0.028, 0.02], [0.031, 0.05], [0.041, 0.085], [0.05, 0.117], [0.045, 0.124], [0.02, AXE.edge], [-0.02, AXE.edge], [-0.052, 0.123], [-0.066, 0.113], [-0.052, 0.082], [-0.036, 0.05], [-0.029, 0.02], [-0.031, 0.0],
  ];
  const lay = (g: BufferGeometry) => put(g, [AXE.eye, 0.019, 0], [Math.PI / 2, 0, 0]);
  const iron = forged(cut(head, AXE.thick));
  // Bright only where it has been ground.
  const ground = forged(cut([[0.046, 0.11], [0.0515, 0.1175], [0.0455, 0.1255], [0.02, AXE.edge + 0.0015], [-0.02, AXE.edge + 0.0015], [-0.053, 0.1245], [-0.0672, 0.113], [-0.0615, 0.104], [-0.02, 0.114], [0.02, 0.1145]], AXE.thick * 1.12));
  return [
    { surface: "ironWorn", geometry: lay(iron) },
    { surface: "ironBright", geometry: lay(ground) },
    { surface: "wood", geometry: toned(bent(HAFT, (t) => 0.0145 + 0.0035 * Math.max(0, 1 - t * 7) + 0.0012 * Math.sin(t * 9), 10, 26), (x) => (x < 0.12 ? 0.92 : 1.02)) },
  ];
}

/** How it stands in a block: its edge down in the wood, `sunk` metres deep, and its handle up and out at `DEG` degrees, along -x. */
const STANDS = (() => {
  const [a, sunk] = [(34 * Math.PI) / 180, 0.03];
  const [c, n] = [Math.cos(a), Math.sin(a)];
  const m = new Matrix4().makeBasis(new Vector3(c, -n, 0), new Vector3(0, 0, 1), new Vector3(-n, -c, 0));
  const turn = new Euler().setFromRotationMatrix(m);
  const edge = new Vector3(AXE.eye - 0.01, 0.019, AXE.edge).applyMatrix4(m);
  return { turn: [turn.x, turn.y, turn.z] as V3, at: [-edge.x, -edge.y - sunk, -edge.z] as V3 };
})();

const theAxe: MadeThing = {
  id: "small-axe",
  name: "Small axe with a long handle",
  category: "prop",
  settings: ["forest", "yard"],
  draw: () => axe().map((d) => ({ ...d, part: "axe" })),
  states: {
    rest: { label: "Lying" },
    stuck: { label: "Standing in wood", parts: { axe: STANDS } },
  },
  body: [
    { at: [0, 0.03, 0.02], size: [0.66, 0.06, 0.2], in: ["rest"] },
    { at: [-0.22, 0.24, 0], size: [0.52, 0.42, 0.06], in: ["stuck"] },
  ],
  carry: true,
  haft: { grips: { l: [-0.165, 0.019, 0], r: [-0.03, 0.019, 0] }, along: [1, 0, 0], edge: [0, 0, 1], lands: [AXE.eye - 0.01, 0.019, AXE.edge - 0.02] },
  references: [],
  changed: "",
  guessed: GUESSED,
};

export default [theAxe];
