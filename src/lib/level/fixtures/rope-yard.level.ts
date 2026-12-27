// An invented yard with a danger to jump over, for the runtime's tests and checks. Nothing here comes
// from a tale. A long red rope comes out of a hole low in the back wall and sweeps the ground from
// wall to wall like the hand of a clock, lies still a moment, and sweeps back. Elli jumps over it to
// fetch a peg that lies well inside its arc, and drives the peg through it while it lies still. Then
// she can pull it: two pulls at the pegged rope lift the gate in the far wall, and going out ends the
// level.
//
// Ground: the yard is x -2.95 to 2.95 and z -1.95 to 1.95, a small room's size. The rope is 2.7 m long
// from the middle of the back wall, so the two corners in front are out of its reach.

import { defineLevel, type Facts, type LevelContext } from "@vanahalv/level";

const GROUND = "#a39a86";
const WALL = "#8d8676";
const WOOD = "#6b543c";

/** Where the rope is pegged, as the world keeps it, or null. */
const pegged = (facts: Facts) => (facts.pegged ?? null) as { angle: number; along: number } | null;
const pulls = (ctx: LevelContext) => ctx.world.facts.pulls as number;

export default defineLevel({
  format: 1,
  id: "rope-yard",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Rope yard (invented)",
      yard: "Yard",
      rope: "the rope",
      peg: "the peg",
      gate: "the gate",
      "drive-peg": "Peg the rope down",
      "rope-pegged": "The peg goes through the rope and into the ground. It lies still.",
      "pull-rope": "Pull the rope",
      "gate-stirs": "The rope comes taut, and the gate lifts a little.",
      "gate-opens": "Another pull, and the gate stands open.",
      "rope-hits": "The rope catches Elli's feet.",
      "ending-out": "Elli walks out of the yard. The rope is behind her.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Köieõu (välja mõeldud)",
      yard: "Õu",
      rope: "köis",
      peg: "vai",
      gate: "värav",
      "drive-peg": "Löö köis vaiaga maa külge",
      "rope-pegged": "Vai läheb läbi köie maasse. Köis on paigal.",
      "pull-rope": "Tõmba köit",
      "gate-stirs": "Köis läheb pingule ja värav kerkib natuke.",
      "gate-opens": "Veel üks tõmme ja värav on lahti.",
      "rope-hits": "Köis tabab Elli jalgu.",
      "ending-out": "Elli läheb õuest välja. Köis jääb maha.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" }],
  locations: [{ id: "yard", name: "yard", kind: "exterior", view: "iso", distance: 0.6, area: { x: [-2.95, 2.95], z: [-1.95, 1.95] } }],
  shapes: [
    { id: "ground", at: [0, -0.25, 0], size: [30, 0.5, 30], colour: GROUND },
    // The back wall, in three pieces round the hole the rope comes out of, and the dark behind it.
    { id: "wall-back-west", at: [-1.62, 0.8, -2.05], size: [2.86, 1.6, 0.2], colour: WALL },
    { id: "wall-back-east", at: [1.62, 0.8, -2.05], size: [2.86, 1.6, 0.2], colour: WALL },
    { id: "wall-back-over", at: [0, 1.02, -2.05], size: [0.38, 1.16, 0.2], colour: WALL },
    { id: "hole", at: [0, 0.22, -2.16], size: [0.4, 0.44, 0.02], colour: "#16120f" },
    { id: "wall-west-north", at: [-3.05, 0.8, -0.85], size: [0.2, 1.6, 2.6], colour: WALL },
    { id: "wall-west-south", at: [-3.05, 0.8, 1.75], size: [0.2, 1.6, 0.6], colour: WALL },
    // Low towards the camera, and still too high to climb without meaning to.
    { id: "wall-east", at: [3.05, 0.25, 0], size: [0.2, 0.5, 4.3], colour: WALL },
    { id: "wall-front", at: [0, 0.25, 2.05], size: [6.3, 0.5, 0.2], colour: WALL },
  ],
  objects: [
    { id: "peg", name: "peg", location: "yard", at: { x: 0.3, z: -0.55 }, yaw: 35, carry: true, boxes: [{ at: [0, 0.04, 0], size: [0.07, 0.07, 0.42], colour: WOOD }, { at: [0, 0.05, 0.2], size: [0.13, 0.1, 0.08], colour: "#4a3a2a" }] },
    // The peg once it is driven in, through the rope.
    { id: "driven-peg", name: "peg", location: "yard", at: { x: 0, z: 0 }, state: "away", hiddenIn: ["away"], boxes: [{ at: [0, 0.13, 0], size: [0.07, 0.26, 0.07], colour: WOOD }, { at: [0, 0.27, 0], size: [0.13, 0.08, 0.13], colour: "#4a3a2a" }] },
    {
      id: "gate",
      name: "gate",
      location: "yard",
      at: { x: -2.95, z: 0.95 },
      state: "shut",
      solidIn: ["shut", "ajar"],
      boxes: [
        { at: [-0.1, 0.6, 0], size: [0.1, 1.2, 1], colour: WOOD, in: ["shut"] },
        { at: [-0.1, 0.85, 0], size: [0.1, 1.2, 1], colour: WOOD, in: ["ajar"] },
        { at: [-0.1, 1.75, 0], size: [0.1, 0.3, 1], colour: WOOD, in: ["open"] },
      ],
    },
  ],
  sweeps: [
    {
      id: "rope",
      name: "rope",
      location: "yard",
      root: { x: 0, y: 0.24, z: -1.95 },
      length: 2.7,
      from: -75,
      to: 75,
      catches: { fail: "rope-hits" },
      held: ({ world }) => {
        const at = pegged(world.facts);
        return at && { ...at, pulls: world.facts.pulls as number };
      },
    },
  ],
  interactions: [
    {
      id: "drive-peg",
      target: { sweep: "rope" },
      prompt: "drive-peg",
      offered: (ctx) => ctx.world.carrying === "peg" && !ctx.sweep("rope")!.held,
      // The world keeps the angle it lies at and where on it the peg went, so a restore finds it so.
      act: (ctx) => {
        const { angle, near } = ctx.sweep("rope")!;
        const { along, ...place } = near!;
        return { facts: { pegged: { angle, along } }, objects: { peg: { place: "gone" }, "driven-peg": { place, state: "driven" } }, solve: "peg-the-rope", say: "rope-pegged", checkpoint: "rope-pegged" };
      },
    },
    {
      id: "pull-rope",
      target: { sweep: "rope" },
      prompt: "pull-rope",
      offered: (ctx) => ctx.sweep("rope")!.held && pulls(ctx) < 2,
      act: (ctx) =>
        pulls(ctx) === 0
          ? { facts: { pulls: 1 }, objects: { gate: { state: "ajar" } }, say: "gate-stirs" }
          : { facts: { pulls: 2 }, objects: { gate: { state: "open" } }, solve: "open-the-gate", say: "gate-opens", checkpoint: "rope-pegged" },
    },
  ],
  encounters: [
    { id: "peg-the-rope", area: { x: [-2.95, 2.95], z: [-1.95, 1] } },
    { id: "open-the-gate", area: { x: [-2.95, 2.95], z: [-1.95, 1.95] } },
  ],
  arrivals: [{ id: "out", area: { x: [-2.95, -2.4], z: [0.5, 1.4] }, active: (ctx) => ctx.solved("open-the-gate"), act: () => ({ end: "out-of-the-yard" }) }],
  checkpoints: [
    { id: "yard-start", location: "yard", at: { x: 1.9, z: 1.4 } },
    { id: "rope-pegged", location: "yard", at: { x: 0, z: 1.4 } },
  ],
  start: "yard-start",
  endings: [{ id: "out-of-the-yard", text: "ending-out" }],
  facts: { pulls: 0 },
});
