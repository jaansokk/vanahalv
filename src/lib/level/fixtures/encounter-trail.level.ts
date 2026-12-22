// An invented level for checkpoints, failures and resuming. Nothing here comes from a tale. Elli
// leaves a yard, where lights off the path are a dead end, jumps a ditch on a lane, lowers a plank
// over a chasm with a winch (pulling the pin beside it drops the plank instead, an inevitable
// consequence), crosses a green while a goose walks its rounds (it catches her if she is too near),
// opens a gate and walks home. The bridge and the goose are its two encounters.
//
// Ground: the yard is x -8 to 2 and z -6 to 6, the lane x 2 to 21 along z = 0 with the ditch at x 8
// to 9 and the chasm at x 16 to 18, the green x 21 to 35 and z -6 to 6, and the road x 35 to 44.

import { defineLevel } from "@vanahalv/level";

const GROUND = "#4f5140";
const LANE = "#5e5643";
const FENCE = "#4a3f33";
const WOOD = "#7a6247";

export default defineLevel({
  format: 1,
  id: "encounter-trail",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Encounter trail (invented)",
      yard: "Yard",
      lane: "Lane",
      green: "Green",
      road: "Road",
      "follow-lights": "Follow the lights into the reeds",
      "lights-dead-end": "The lights lead nowhere. Elli rests on a stone and wakes at the trailhead.",
      pin: "the pin",
      "pull-pin": "Pull the pin",
      "plank-falls": "The pin was holding the plank. It falls into the chasm.",
      winch: "the winch",
      "wind-winch": "Wind the winch",
      "plank-lowers": "The plank comes down across the chasm.",
      plank: "the plank",
      "ditch-fail": "Elli slips into the ditch. Try jumping it.",
      "chasm-fail": "Elli falls into the chasm.",
      goose: "the goose",
      "goose-caught": "The goose catches Elli and chases her back.",
      "far-gate": "the gate",
      "open-gate": "Open the gate",
      "gate-opens": "The gate swings open onto the road.",
      "go-home": "Walk home",
      "home-line": "The road leads home.",
      "ending-home": "Elli is home. The encounter trail is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Katsumuste rada (välja mõeldud)",
      yard: "Õu",
      lane: "Rada",
      green: "Heinamaa",
      road: "Tee",
      "follow-lights": "Mine tulede järel roostikku",
      "lights-dead-end": "Tuled ei vii kuhugi. Elli puhkab kivil ja ärkab raja alguses.",
      pin: "tihvt",
      "pull-pin": "Tõmba tihvt välja",
      "plank-falls": "Tihvt hoidis lauda. Laud kukub kuristikku.",
      winch: "vints",
      "wind-winch": "Keera vintsi",
      "plank-lowers": "Laud laskub üle kuristiku.",
      plank: "laud",
      "ditch-fail": "Elli libiseb kraavi. Proovi üle hüpata.",
      "chasm-fail": "Elli kukub kuristikku.",
      goose: "hani",
      "goose-caught": "Hani püüab Elli kinni ja ajab ta tagasi.",
      "far-gate": "värav",
      "open-gate": "Ava värav",
      "gate-opens": "Värav avaneb teele.",
      "go-home": "Kõnni koju",
      "home-line": "Tee viib koju.",
      "ending-home": "Elli on kodus. Katsumuste rada on läbitud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["daytime", "evening"], default: "daytime" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-8, 2], z: [-6, 6] } },
    { id: "lane", name: "lane", kind: "exterior", view: "side", area: { x: [2, 21], z: [-2.2, 2.2] } },
    { id: "green", name: "green", kind: "exterior", view: "iso", area: { x: [21, 35], z: [-6, 6] } },
    { id: "road", name: "road", kind: "exterior", view: "side", area: { x: [35, 44], z: [-2.2, 2.2] } },
  ],
  shapes: [
    { id: "yard-ground", at: [-3, -0.25, 0], size: [10, 0.5, 12], colour: GROUND },
    { id: "yard-west", at: [-8, 0.5, 0], size: [0.15, 1, 12], colour: FENCE },
    { id: "yard-north", at: [-3, 0.5, -6], size: [10, 1, 0.15], colour: FENCE },
    { id: "yard-south", at: [-3, 0.5, 6], size: [10, 1, 0.15], colour: FENCE },
    { id: "yard-east-north", at: [2, 0.5, -3.4], size: [0.15, 1, 5.2], colour: FENCE },
    { id: "yard-east-south", at: [2, 0.5, 3.4], size: [0.15, 1, 5.2], colour: FENCE },
    { id: "funnel-north", at: [1, 0.5, -0.75], size: [2, 1, 0.12], colour: FENCE },
    { id: "funnel-south", at: [1, 0.5, 0.75], size: [2, 1, 0.12], colour: FENCE },
    { id: "reeds", at: [-6.6, 0.45, -5.2], size: [2, 0.9, 1], colour: "#5d6a3e" },
    { id: "lane-west", at: [5, -1, 0], size: [6, 2, 4.4], colour: LANE },
    { id: "ditch-floor", at: [8.5, -1.75, 0], size: [1, 0.5, 4.4], colour: "#2f3a2e" },
    { id: "lane-middle", at: [12.5, -1, 0], size: [7, 2, 4.4], colour: LANE },
    { id: "chasm-floor", at: [17, -3.25, 0], size: [2, 0.5, 4.4], colour: "#262b24" },
    { id: "lane-east", at: [19.5, -1, 0], size: [3, 2, 4.4], colour: LANE },
    { id: "green-ground", at: [28, -0.25, 0], size: [14, 0.5, 12], colour: GROUND },
    { id: "green-north", at: [28, 0.5, -6], size: [14, 1, 0.15], colour: FENCE },
    { id: "green-south", at: [28, 0.5, 6], size: [14, 1, 0.15], colour: FENCE },
    { id: "green-west-north", at: [21, 0.5, -3.6], size: [0.15, 1, 4.8], colour: FENCE },
    { id: "green-west-south", at: [21, 0.5, 3.6], size: [0.15, 1, 4.8], colour: FENCE },
    { id: "green-east-north", at: [34.2, 0.5, -3.75], size: [0.15, 1, 4.5], colour: FENCE },
    { id: "green-east-south", at: [34.2, 0.5, 3.75], size: [0.15, 1, 4.5], colour: FENCE },
    { id: "road-ground", at: [39.5, -1, 0], size: [9, 2, 4.4], colour: LANE },
    { id: "road-end", at: [43.8, 1, 0], size: [0.3, 2, 4.4], colour: FENCE },
  ],
  objects: [
    {
      id: "pin",
      name: "pin",
      location: "lane",
      at: { x: 12.2, z: -0.8 },
      boxes: [
        { at: [0, 0.45, 0], size: [0.12, 0.9, 0.12], colour: FENCE },
        { at: [0, 0.95, 0], size: [0.3, 0.12, 0.12], colour: "#b04a32" },
      ],
    },
    {
      id: "winch",
      name: "winch",
      location: "lane",
      at: { x: 14.5, z: -0.8 },
      boxes: [
        { at: [0, 0.5, 0], size: [0.15, 1, 0.15], colour: FENCE },
        { at: [0, 0.95, 0.15], size: [0.5, 0.3, 0.3], colour: WOOD },
      ],
    },
    // Up, it stands out of sight. Down, it bridges the chasm. Fallen, it lies at the bottom.
    {
      id: "plank",
      name: "plank",
      location: "lane",
      at: { x: 17, z: 0 },
      state: "up",
      hiddenIn: ["up"],
      solidIn: ["down"],
      boxes: [{ at: [0, -0.1, 0], size: [2.6, 0.2, 1.4], colour: WOOD }],
    },
    {
      id: "far-gate",
      name: "far-gate",
      location: "green",
      at: { x: 34.2, z: 0 },
      state: "closed",
      solidIn: ["closed"],
      boxes: [{ at: [0, 0.7, 0], size: [0.2, 1.4, 3], colour: WOOD }],
    },
  ],
  movers: [
    {
      id: "goose",
      name: "goose",
      location: "green",
      path: [
        { x: 28, z: -5.2 },
        { x: 28, z: 5.2 },
      ],
      speed: 1.6,
      boxes: [
        { at: [0, 0.3, 0], size: [0.4, 0.35, 0.65], colour: "#e8e4d8" },
        { at: [0, 0.65, 0.28], size: [0.1, 0.45, 0.1], colour: "#e8e4d8" },
        { at: [0, 0.86, 0.36], size: [0.08, 0.06, 0.16], colour: "#d08a2c" },
      ],
      restart: { "before-goose": 0 },
      // It stops short of Elli in its way, its beak 0.82 m from her middle, so it reaches a little further.
      catches: { reach: 1, fail: "goose-caught", active: (ctx) => !ctx.solved("goose-crossing") },
    },
  ],
  interactions: [
    { id: "follow-lights", target: { place: { location: "yard", x: -6.2, z: -4.2 } }, prompt: "follow-lights", act: () => ({ fail: "lights-dead-end", as: "dead-end" }) },
    {
      id: "pull-pin",
      target: { object: "pin" },
      prompt: "pull-pin",
      offered: (ctx) => !ctx.solved("bridge"),
      act: () => ({ fail: "plank-falls", as: "consequence", objects: { plank: { state: "fallen", place: { location: "lane", x: 17, z: 0, y: -1.3 } } } }),
    },
    {
      id: "wind-winch",
      target: { object: "winch" },
      prompt: "wind-winch",
      offered: (ctx) => !ctx.solved("bridge"),
      act: () => ({ objects: { plank: { state: "down" }, winch: { state: "wound", yaw: 90 } }, solve: "bridge", say: "plank-lowers", checkpoint: "at-the-winch" }),
    },
    {
      id: "open-gate",
      target: { object: "far-gate" },
      prompt: "open-gate",
      offered: (ctx) => !ctx.solved("goose-crossing"),
      act: () => ({ objects: { "far-gate": { state: "open", place: { location: "green", x: 33.9, z: 3.2 } } }, solve: "goose-crossing", say: "gate-opens", checkpoint: "past-goose" }),
    },
    { id: "go-home", target: { place: { location: "road", x: 42, z: 0 } }, prompt: "go-home", consequential: true, act: () => ({ say: "home-line", end: "home" }) },
  ],
  hazards: [
    { id: "ditch", area: { x: [8, 9], z: [-2.2, 2.2] }, below: -0.3, fail: "ditch-fail" },
    { id: "chasm", area: { x: [16, 18], z: [-2.2, 2.2] }, below: -0.5, fail: "chasm-fail" },
  ],
  encounters: [
    { id: "bridge", area: { x: [11, 19.5], z: [-2.2, 2.2] } },
    { id: "goose-crossing", area: { x: [24.5, 34.2], z: [-6, 6] } },
  ],
  checkpoints: [
    { id: "trailhead", location: "yard", at: { x: -3, z: 0 } },
    { id: "before-ditch", location: "lane", at: { x: 4, z: 0 }, reach: { x: [3, 5.5], z: [-2.2, 2.2] } },
    { id: "before-bridge", location: "lane", at: { x: 10.2, z: 0 }, reach: { x: [9.5, 11], z: [-2.2, 2.2] } },
    { id: "at-the-winch", location: "lane", at: { x: 14.5, z: 0 } },
    { id: "before-goose", location: "green", at: { x: 23, z: 0 }, reach: { x: [22, 24.5], z: [-2, 2] } },
    { id: "past-goose", location: "green", at: { x: 33.2, z: 0 } },
  ],
  start: "trailhead",
  endings: [{ id: "home", text: "ending-home" }],
  passages: [{ id: "plank-lowered", after: { solved: "bridge" }, ref: "INVENTED 4, no archive", credit: "Invented for tests", permission: "reference", invented: true }],
});
