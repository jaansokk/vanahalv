// An invented level for carrying, using and putting down one thing at a time. Nothing here comes from
// a tale. Elli takes the ferry lamp from a dark boathouse, where its light lets her read a name
// carved in a beam, carries it through a turn of the camera onto a landing seen from the side, opens
// a wicket and hangs the lamp on the landing post, where the ferryman across the river sees it.
// Called by name, he sends the rope ferry, which Elli winds over; its rope snags below, and she dives
// to free it, with empty hands: the lamp hangs on its post by then. She never swims with her hands
// full, so if she jumps into the river with the lamp, or with the bucket, she lets go and it is back
// where she picked it up. The winch's crank is spent once the ferry docks; its bell still rings. She
// boards, leaving the lamp burning.
//
// It covers: a carried thing through a view change; the wrong post, a bad placement to take back
// from; the nearer of two cords behind a plank wall beside one in reach; the lamp's light, a
// temporary ability; a river she can't take the lamp into, and a bucket that rules out climbing; a wicket
// that blocks the post for a while; competing targets, a gift and a departure among them; two
// remembered gifts, the ferryman's name and the mender's call, each surfacing where it matters; and
// a mechanism that is spent and changes, keeping its other use.
//
// Ground: the yard is x -14 to 2 and z -8 to 8, with the boathouse at x -12 to -6 and z -7 to -2.5,
// its net store behind a plank wall at x -7.6. The turn begins at x -1 and settles at x 6, on the
// landing, which runs along z = 0 from x 2 to 34: the bank to x 15, then the jetty to x 21 over the
// river, 3.2 m deep, to x 34.

import { defineLevel, placePerson, type InteractionDef, type ObjectChange, type Place } from "@vanahalv/level";

const GROUND = "#4f5140";
const BANK = "#5e5643";
const FENCE = "#4a3f33";
const WALL = "#5d4e3d";
const WOOD = "#7a6247";
const PLANK = "#6b5a45";
const WATER = "#2f4a55";
const STONE = "#8d8a7f";

/** Where the ferry and its ferryman stand: across the river, halfway, and at the jetty. */
const FERRY = { far: 29, halfway: 25.5, docked: 22.4 } as const;
const ferryAt = (x: number): Record<string, ObjectChange> => ({
  ferry: { place: { location: "landing", x, z: 0, y: -0.4 } },
  ferryman: { place: { location: "landing", x: x + 0.2, z: 0, y: -0.1 } },
});

/**
 * The landing post's hook, where the lamp is seen across the river, and the mooring post's, low by
 * the bank, where it isn't. Each is where the lamp hangs: she reaches `HOOK_ABOVE` higher to hang it,
 * which for the landing post has Elli on her toes (../README.md, Elli's measures).
 */
const LANDING_HOOK: Place = { location: "landing", x: 19.3, z: -0.35, y: 0.85 };
const MOORING_HOOK: Place = { location: "landing", x: 15.8, z: -0.4, y: 0.45 };
const HOOK_ABOVE = 0.4;
const at = (p: Place, x: number, z: number) => typeof p === "object" && p.location === "landing" && p.x === x && p.z === z;

/** A cord on the boathouse's plank wall, pulled for a line. */
const cord = (id: string, x: number, z: number) => ({
  id,
  name: id,
  location: "boathouse",
  at: { x, z, y: 0.9 },
  boxes: [
    { at: [0, 0, 0], size: [0.1, 0.12, 0.1], colour: "#c9b48a" },
    { at: [0, 0.45, 0], size: [0.03, 0.8, 0.03], colour: "#a8956c" },
  ],
}) as const;

const docked = (ctx: { world: { objects: Record<string, { state: string }> } }) => ctx.world.objects.crank?.state === "spent";

const wind: InteractionDef = {
  id: "wind",
  target: { object: "crank" },
  prompt: "wind",
  offered: (ctx) => ctx.solved("called") && ctx.world.objects.crank?.state !== "spent",
  act: (ctx) => {
    const crank = ctx.world.objects.crank!.state;
    if (crank === "ready") return { objects: { ...ferryAt(FERRY.halfway), crank: { state: "once" }, "crank-slack": { state: "once" } }, say: "ferry-halfway" };
    if (ctx.world.facts.freed !== true) return { say: "rope-caught" };
    // The ferry docks, the wicket swings shut against it, and the crank's last turn is spent: it hangs
    // slack and its prompt goes. The bell beside it still rings.
    return {
      objects: {
        ...ferryAt(FERRY.docked),
        crank: { state: "spent" },
        "crank-slack": { state: "spent" },
        wicket: { state: "shut", place: { location: "landing", x: 18.6, z: 0 }, yaw: 0 },
      },
      solve: "crossing",
      say: "ferry-docks",
      checkpoint: "docked",
    };
  },
};

export default defineLevel({
  format: 1,
  id: "ferry-landing",
  revision: 1,
  title: "title",
  languages: ["en", "et"],
  strings: {
    en: {
      title: "Ferry landing (invented)",
      yard: "Boat yard",
      boathouse: "Boathouse",
      landing: "Landing",
      lamp: "the lamp",
      bucket: "the bucket",
      mender: "the net-mender",
      "shutter-cord": "the shutter cord",
      "net-cord": "the net-store cord",
      shutter: "the shutter",
      crank: "the crank",
      bell: "the bell",
      wicket: "the wicket",
      ferry: "the ferry",
      ferryman: "the ferryman",
      snag: "the snag",
      "pull-shutter": "Pull the shutter cord",
      "shutter-up": "The shutter swings up on the river side.",
      "shutter-down": "The shutter drops shut.",
      "pull-net": "Pull the net-store cord",
      "net-drops": "In the net store, a net slides off its peg.",
      "read-beam": "Read the carving on the beam",
      "beam-name": "By the lamp's light: TOBI, FERRYMAN, cut deep in the beam.",
      "greet-mender": "Greet the net-mender",
      "mender-tune": "She hums the ferry call, three short and one long. Elli will remember it.",
      "open-wicket": "Open the wicket",
      "wicket-opens": "The wicket swings back against the rail.",
      "hang-mooring": "Hang the lamp on the mooring post",
      "lamp-low": "The lamp hangs low by the bank. Across the river, nothing stirs.",
      "hang-landing": "Hang the lamp on the landing post",
      "lamp-answered": "The lamp swings high on the landing post. A light answers across the river.",
      call: "Call across the river",
      "no-answer": "Nobody answers a stranger's call.",
      "call-name": "Call Tobi by name",
      "ferryman-ready": "“Tobi!” Across the water the ferryman lifts a hand and slips the ferry's rope.",
      wind: "Wind the ferry rope",
      "ferry-halfway": "The ferry comes halfway, then the rope jerks tight: it is caught on something under the water.",
      "rope-caught": "The rope won't come. It is caught below.",
      "ferry-docks": "The rope runs free and the ferry bumps the jetty. The wicket swings shut, and the crank's last turn is spent.",
      ring: "Ring the bell",
      "bell-rings": "The bell rings out over the water.",
      "ring-call": "Ring the mender's call",
      "bell-call": "Three short, one long. The ferryman knocks his pole on the deck in answer.",
      "free-rope": "Free the rope",
      "rope-freed": "Elli slips the rope off the sunken post.",
      "give-lamp": "Give the lamp to the ferryman",
      "ferryman-keeps": "The ferryman takes the lamp and poles back into the dark.",
      board: "Step aboard the ferry",
      "current-fail": "The current carries Elli back towards the bank.",
      "ending-aboard": "Elli steps aboard. Behind her the lamp burns on the landing post. The ferry landing is done.",
    },
    // Invented test strings, pending a language review.
    et: {
      title: "Parvesild (välja mõeldud)",
      yard: "Paadiõu",
      boathouse: "Paadikuur",
      landing: "Sild",
      lamp: "latern",
      bucket: "ämber",
      mender: "võrguparandaja",
      "shutter-cord": "luugi nöör",
      "net-cord": "võrgukambri nöör",
      shutter: "luuk",
      crank: "vänt",
      bell: "kell",
      wicket: "värav",
      ferry: "parv",
      ferryman: "parvemees",
      snag: "takistus",
      "pull-shutter": "Tõmba luugi nöörist",
      "shutter-up": "Jõepoolne luuk kerkib üles.",
      "shutter-down": "Luuk langeb kinni.",
      "pull-net": "Tõmba võrgukambri nöörist",
      "net-drops": "Võrgukambris libiseb võrk varnast maha.",
      "read-beam": "Loe talasse lõigatud kirja",
      "beam-name": "Laterna valgel: TOBI, PARVEMEES, sügavale talasse lõigatud.",
      "greet-mender": "Tervita võrguparandajat",
      "mender-tune": "Ta ümiseb parvekutset, kolm lühikest ja üks pikk. Elli jätab selle meelde.",
      "open-wicket": "Ava värav",
      "wicket-opens": "Värav pöördub vastu käsipuud.",
      "hang-mooring": "Riputa latern sildumispostile",
      "lamp-low": "Latern ripub madalal kalda ääres. Üle jõe ei liigu miski.",
      "hang-landing": "Riputa latern silla postile",
      "lamp-answered": "Latern kõigub kõrgel silla postil. Üle jõe vastab tuluke.",
      call: "Hüüa üle jõe",
      "no-answer": "Võõra hüüdele ei vasta keegi.",
      "call-name": "Hüüa Tobit nimepidi",
      "ferryman-ready": "„Tobi!“ Teisel kaldal tõstab parvemees käe ja laseb parve köie lahti.",
      wind: "Keri parveköit",
      "ferry-halfway": "Parv tuleb poole jõeni, siis tõmbub köis pingule: see on vee all millegi taha kinni jäänud.",
      "rope-caught": "Köis ei tule. See on all kinni.",
      "ferry-docks": "Köis jookseb vabalt ja parv põrkab vastu silda. Värav lööb kinni ja vända viimane pööre on tehtud.",
      ring: "Löö kella",
      "bell-rings": "Kell heliseb üle vee.",
      "ring-call": "Löö võrguparandaja kutset",
      "bell-call": "Kolm lühikest, üks pikk. Parvemees koputab vastuseks teivast vastu parve.",
      "free-rope": "Vabasta köis",
      "rope-freed": "Elli libistab köie uppunud posti otsast lahti.",
      "give-lamp": "Anna latern parvemehele",
      "ferryman-keeps": "Parvemees võtab laterna ja tõukab parve tagasi pimedusse.",
      board: "Astu parvele",
      "current-fail": "Hoovus kannab Elli kalda poole tagasi.",
      "ending-aboard": "Elli astub parvele. Tema selja taga põleb latern silla postil. Parvesild on läbitud.",
    },
  },
  variations: [{ id: "time", scope: "playthrough", options: ["sunset", "evening"], default: "sunset" }],
  locations: [
    { id: "yard", name: "yard", kind: "exterior", view: "iso", area: { x: [-14, 2], z: [-8, 8] } },
    { id: "boathouse", name: "boathouse", kind: "interior", view: "iso", distance: 0.85, area: { x: [-12, -6], z: [-7, -2.5] }, ceiling: 2.4 },
    { id: "landing", name: "landing", kind: "exterior", view: "side", lane: 0, area: { x: [2, 34], z: [-2, 2] } },
  ],
  turns: [{ id: "onto-the-landing", from: "yard", to: "landing", area: { x: [-2, 7], z: [-3, 3] }, begins: { x: -1, z: 0 }, settles: { x: 6, z: 0 } }],
  // The boathouse is a room, dark but for the light from its doorway and its shutter, once it is up,
  // until Elli carries the lamp in. The lamp is lit once she takes it up, and burns on its post once
  // it hangs there: its light, carried, lets her read the beam, an ability she has only while she holds it.
  sources: [
    { id: "lamp-light", object: "lamp", colour: "#ffc27a", strength: 4, reach: 5, active: (ctx) => ctx.world.carrying === "lamp" || ctx.solved("signal") },
    { id: "boathouse-doorway", at: { x: -9, z: -3, y: 1.2 }, colour: "#d9dde6", strength: 2, reach: 3.5, window: true },
    { id: "shutter-light", object: "shutter", at: { x: -9, z: -6.5, y: 1.5 }, colour: "#d9dde6", strength: 3, reach: 4, states: { shut: 0 }, window: true },
  ],
  shapes: [
    // The yard, fenced, open to the east where the funnel leads onto the landing.
    { id: "yard-ground", at: [-6, -0.25, 0], size: [16, 0.5, 16], colour: GROUND },
    { id: "yard-west", at: [-14, 0.5, 0], size: [0.15, 1, 16], colour: FENCE },
    { id: "yard-north", at: [-6, 0.5, -8], size: [16, 1, 0.15], colour: FENCE },
    { id: "yard-south", at: [-6, 0.5, 8], size: [16, 1, 0.15], colour: FENCE },
    { id: "yard-east-north", at: [0, 0.5, -5.5], size: [0.15, 1, 5], colour: FENCE },
    { id: "yard-east-south", at: [0, 0.5, 5.5], size: [0.15, 1, 5], colour: FENCE },
    // The funnel onto the landing, as at the sluice crossing: each step outside the band.
    { id: "funnel-north-1", at: [1.5, 0.5, -3], size: [3, 1, 0.12], colour: FENCE },
    { id: "funnel-south-1", at: [1.5, 0.5, 3], size: [3, 1, 0.12], colour: FENCE },
    { id: "funnel-north-2", at: [3.75, 0.5, -1.9], size: [1.5, 1, 0.12], colour: FENCE },
    { id: "funnel-south-2", at: [3.75, 0.3, 1.9], size: [1.5, 0.6, 0.12], colour: FENCE },
    { id: "funnel-north-3", at: [5.75, 0.5, -1.1], size: [2.5, 1, 0.12], colour: FENCE },
    { id: "funnel-south-3", at: [5.75, 0.2, 1.1], size: [2.5, 0.4, 0.12], colour: FENCE },
    // The turn's landmarks: an upturned boat where it begins, and a milestone where it settles.
    { id: "upturned-boat", at: [0.9, 0.35, -4.2], size: [1.2, 0.7, 2.6], colour: PLANK },
    { id: "milestone", at: [6, 0.6, -1.5], size: [0.4, 1.2, 0.3], colour: STONE },
    // The woodpile, whose edge can be caught, but not with a bucket in hand.
    { id: "woodpile", at: [-2, 1, 5.6], size: [2.4, 2, 1.2], colour: "#6e5638", grip: "ledge" },
    // The boathouse, whose roof and camera-facing walls hide while Elli is inside.
    { id: "boathouse-floor", at: [-9, 0.01, -4.75], size: [5.8, 0.02, 4.3], colour: "#5b4c3c", solid: false },
    { id: "boathouse-north", at: [-9, 1.2, -7], size: [6.2, 2.4, 0.2], colour: WALL },
    { id: "boathouse-west", at: [-12, 1.2, -4.75], size: [0.2, 2.4, 4.7], colour: WALL },
    { id: "boathouse-east", at: [-6, 1.2, -4.75], size: [0.2, 2.4, 4.7], colour: WALL, hiddenFrom: ["boathouse"] },
    { id: "boathouse-south-west", at: [-10.8, 1.2, -2.5], size: [2.4, 2.4, 0.2], colour: WALL, hiddenFrom: ["boathouse"] },
    { id: "boathouse-south-east", at: [-7.2, 1.2, -2.5], size: [2.4, 2.4, 0.2], colour: WALL, hiddenFrom: ["boathouse"] },
    { id: "boathouse-lintel", at: [-9, 2.2, -2.5], size: [1.2, 0.4, 0.2], colour: WALL, hiddenFrom: ["boathouse"] },
    { id: "boathouse-roof", at: [-9, 2.5, -4.75], size: [6.4, 0.2, 4.9], colour: "#3f342b", hiddenFrom: ["boathouse"] },
    // The plank wall between the boathouse and its net store, open to the south.
    { id: "net-store-wall", at: [-7.6, 1.2, -5.8], size: [0.15, 2.4, 2.4], colour: PLANK },
    { id: "lamp-bench", at: [-11.2, 0.25, -6.4], size: [1.2, 0.5, 0.6], colour: "#5a4632" },
    // The carved beam, on the wall at 1.55 m: Elli reads it on her toes.
    { id: "beam", at: [-9.8, 1.55, -6.85], size: [1.6, 0.18, 0.1], colour: "#7d6548" },
    // The landing: the bank, the jetty over the river, and the far side where the current runs.
    { id: "bank", at: [7.5, -1.75, 0], size: [11, 3.5, 4], colour: BANK },
    { id: "bank-edge", at: [14, -1.75, 0], size: [2, 3.5, 4], colour: BANK, grip: "ledge" },
    { id: "jetty", at: [18, -0.15, 0], size: [6, 0.3, 1.6], colour: PLANK, grip: "ledge" },
    { id: "river-bed", at: [24.5, -3.75, 0], size: [19, 0.5, 4], colour: "#262b24" },
    { id: "river", at: [24.5, -1.9, 0], size: [19, 3.2, 4], colour: WATER, water: true },
    { id: "far-wall", at: [34.25, -1.5, 0], size: [0.5, 3, 4], colour: BANK },
    { id: "mooring-post", at: [15.8, 0.7, -0.6], size: [0.2, 1.4, 0.2], colour: WOOD },
    { id: "winch-post", at: [17, 0.6, -0.8], size: [0.25, 1.2, 0.25], colour: WOOD },
    { id: "bell-arm", at: [17.3, 1.25, -0.8], size: [0.6, 0.06, 0.06], colour: WOOD, solid: false },
    { id: "landing-post", at: [19.3, 1.1, -0.6], size: [0.2, 2.2, 0.2], colour: WOOD },
    { id: "landing-backing", at: [11, 0.35, -2.1], size: [18, 0.7, 0.3], colour: "#40512f" },
  ],
  actors: [{ id: "mender", name: "mender", ...placePerson("woman-plain", "stand"), location: "yard", at: { x: -6.5, z: -1.2 } }],
  objects: [
    // The ferry lamp: carried, it lights the boathouse and lets Elli read the beam. Its pane glows all
    // round while its light is lit, and its light comes from the pane.
    {
      id: "lamp",
      name: "lamp",
      location: "boathouse",
      at: { x: -11.2, z: -6.4, y: 0.5 },
      carry: true,
      boxes: [
        { at: [0, 0.02, 0], size: [0.22, 0.04, 0.22], colour: "#3b3026" },
        { at: [0, 0.16, 0], size: [0.17, 0.24, 0.17], colour: "#7a6e57", glow: "#ffd38a", glowsWith: "lamp-light" },
        { at: [0, 0.3, 0], size: [0.22, 0.04, 0.22], colour: "#3b3026" },
        { at: [0, 0.37, 0], size: [0.04, 0.1, 0.12], colour: "#3b3026" },
      ],
    },
    // A full bucket, which rules out climbing while she carries it.
    {
      id: "bucket",
      name: "bucket",
      location: "yard",
      at: { x: -2, z: 4.2 },
      carry: true,
      prevents: ["climb"],
      boxes: [
        { at: [0, 0.16, 0], size: [0.3, 0.32, 0.3], colour: "#8a7a5c" },
        { at: [0, 0.38, 0], size: [0.3, 0.03, 0.03], colour: "#3b3026" },
      ],
    },
    cord("shutter-cord", -7.75, -6.3),
    cord("net-cord", -7.45, -5.4),
    { id: "shutter", name: "shutter", location: "boathouse", at: { x: -9, z: -6.85, y: 1.1 }, state: "shut", boxes: [{ at: [0, 0.4, 0], size: [1, 0.8, 0.06], colour: PLANK }] },
    // The wicket across the jetty: shut, it blocks the way and the landing post's hook behind it.
    { id: "wicket", name: "wicket", location: "landing", at: { x: 18.6, z: 0 }, state: "shut", solidIn: ["shut"], boxes: [{ at: [0, 0.95, 0], size: [0.08, 1.9, 1.6], colour: WOOD }] },
    // The winch's crank: level while it turns, hanging slack once it is spent.
    { id: "crank", name: "crank", location: "landing", at: { x: 16.9, z: -0.5, y: 0.9 }, state: "ready", hiddenIn: ["spent"], boxes: [{ at: [0, 0, 0], size: [0.12, 0.12, 0.12], colour: "#3b3026" }, { at: [0.2, 0, 0], size: [0.4, 0.05, 0.05], colour: "#9a8a6a" }, { at: [0.4, 0.08, 0], size: [0.05, 0.16, 0.05], colour: "#9a8a6a" }] },
    { id: "crank-slack", name: "crank", location: "landing", at: { x: 16.9, z: -0.5, y: 0.9 }, state: "ready", hiddenIn: ["ready", "once"], boxes: [{ at: [0, 0, 0], size: [0.12, 0.12, 0.12], colour: "#3b3026" }, { at: [0, -0.2, 0], size: [0.05, 0.4, 0.05], colour: "#6f6450" }] },
    { id: "bell", name: "bell", location: "landing", at: { x: 17.6, z: -0.75, y: 0.95 }, boxes: [{ at: [0, 0.1, 0], size: [0.16, 0.2, 0.16], colour: "#b08d4a" }, { at: [0, 0.25, 0], size: [0.02, 0.1, 0.02], colour: "#3b3026" }] },
    // The rope ferry and its ferryman, across the river until the ferry is wound over.
    { id: "ferry", name: "ferry", location: "landing", at: { x: FERRY.far, z: 0, y: -0.4 }, boxes: [{ at: [0, 0.15, 0], size: [2.4, 0.3, 1.4], colour: PLANK }, { at: [-1.1, 0.4, 0], size: [0.1, 0.3, 1.4], colour: WOOD }] },
    { id: "ferryman", name: "ferryman", location: "landing", at: { x: FERRY.far + 0.2, z: 0, y: -0.1 }, boxes: [{ at: [0, 0.75, 0], size: [0.4, 1.1, 0.3], colour: "#3c3a36" }, { at: [0, 1.45, 0], size: [0.26, 0.28, 0.26], colour: "#8c7a66" }, { at: [0.3, 1, 0], size: [0.04, 2, 0.04], colour: WOOD }] },
    // Where the rope snags under the water, and the rope's loop, gone once she frees it.
    { id: "snag", name: "snag", location: "landing", at: { x: 25, z: -0.5, y: -3.5 }, boxes: [{ at: [0, 0.45, 0], size: [0.2, 0.9, 0.2], colour: "#3a3128" }] },
    { id: "snag-rope", name: "snag", location: "landing", at: { x: 25, z: -0.5, y: -3.5 }, state: "caught", hiddenIn: ["freed"], boxes: [{ at: [0, 0.75, 0.25], size: [0.5, 0.08, 0.3], colour: "#a8956c" }] },
  ],
  interactions: [
    {
      id: "pull-shutter",
      target: { object: "shutter-cord" },
      prompt: "pull-shutter",
      act: (ctx) =>
        ctx.world.objects.shutter!.state === "shut"
          ? { objects: { shutter: { state: "up", place: { location: "boathouse", x: -9, z: -6.85, y: 1.7 } } }, say: "shutter-up" }
          : { objects: { shutter: { state: "shut", place: { location: "boathouse", x: -9, z: -6.85, y: 1.1 } } }, say: "shutter-down" },
    },
    { id: "pull-net", target: { object: "net-cord" }, prompt: "pull-net", act: () => ({ say: "net-drops" }) },
    // The lamp's light is a temporary ability: the carving can be read only while she holds it.
    {
      id: "read-beam",
      target: { place: { location: "boathouse", x: -9.8, z: -6.7, y: 1.25 } },
      prompt: "read-beam",
      offered: (ctx) => ctx.world.carrying === "lamp" && ctx.world.facts.name !== true,
      act: () => ({ facts: { name: true }, say: "beam-name" }),
    },
    { id: "greet-mender", target: { actor: "mender" }, prompt: "greet-mender", offered: (ctx) => ctx.world.facts.tune !== true, act: () => ({ facts: { tune: true }, say: "mender-tune" }) },
    {
      id: "open-wicket",
      target: { object: "wicket" },
      prompt: "open-wicket",
      offered: (ctx) => ctx.world.objects.wicket?.state === "shut",
      act: () => ({ objects: { wicket: { state: "open", place: { location: "landing", x: 18.6, z: -0.95 }, yaw: 90 } }, say: "wicket-opens" }),
    },
    // Two posts to hang the lamp on: the mooring post's hook is the wrong place, and the lamp can be taken back from it.
    {
      id: "hang-mooring",
      target: { place: { ...MOORING_HOOK, y: MOORING_HOOK.y! + HOOK_ABOVE } },
      prompt: "hang-mooring",
      offered: (ctx) => ctx.world.carrying === "lamp",
      act: () => ({ objects: { lamp: { place: MOORING_HOOK } }, say: "lamp-low" }),
    },
    {
      id: "hang-landing",
      target: { place: { ...LANDING_HOOK, y: LANDING_HOOK.y! + HOOK_ABOVE } },
      prompt: "hang-landing",
      offered: (ctx) => ctx.world.carrying === "lamp",
      act: (ctx) => (ctx.solved("signal") ? { objects: { lamp: { place: LANDING_HOOK } } } : { objects: { lamp: { place: LANDING_HOOK } }, solve: "signal", say: "lamp-answered", checkpoint: "lamp-lit" }),
    },
    // The ferryman's name, a remembered gift, surfaces where Elli calls across the river.
    {
      id: "call",
      target: { place: { location: "landing", x: 20.3, z: 0 } },
      prompt: "call",
      offered: (ctx) => ctx.solved("signal") && ctx.world.facts.name !== true,
      act: () => ({ say: "no-answer" }),
    },
    {
      id: "call-name",
      target: { place: { location: "landing", x: 20.3, z: 0 } },
      prompt: "call-name",
      offered: (ctx) => ctx.solved("signal") && ctx.world.facts.name === true && !ctx.solved("called"),
      act: () => ({ solve: "called", say: "ferryman-ready" }),
    },
    wind,
    // The bell on the winch post keeps ringing after the crank is spent. The mender's call, the
    // other remembered gift, surfaces here.
    { id: "ring", target: { object: "bell" }, prompt: "ring", offered: (ctx) => ctx.world.facts.tune !== true, act: () => ({ say: "bell-rings" }) },
    { id: "ring-call", target: { object: "bell" }, prompt: "ring-call", offered: (ctx) => ctx.world.facts.tune === true, act: () => ({ say: "bell-call" }) },
    {
      id: "free-rope",
      target: { place: { location: "landing", x: 25, z: 0, y: -3.3 } },
      prompt: "free-rope",
      offered: (ctx) => ctx.world.objects.crank?.state === "once" && ctx.world.facts.freed !== true,
      act: () => ({ facts: { freed: true }, objects: { "snag-rope": { state: "freed" } }, say: "rope-freed" }),
    },
    // A gift and a departure, each offered only while Elli faces it.
    {
      id: "give-lamp",
      target: { object: "ferryman" },
      prompt: "give-lamp",
      reach: 2.4,
      consequential: true,
      offered: (ctx) => docked(ctx) && ctx.world.carrying === "lamp",
      act: () => ({ fail: "ferryman-keeps", as: "consequence", objects: { lamp: { place: "gone" }, ...ferryAt(FERRY.far) } }),
    },
    {
      id: "board",
      target: { place: { location: "landing", x: 21, z: 0 } },
      prompt: "board",
      consequential: true,
      offered: (ctx) => docked(ctx) && at(ctx.world.objects.lamp!.place as Place, LANDING_HOOK.x, LANDING_HOOK.z),
      act: () => ({ end: "aboard" }),
    },
  ],
  hazards: [{ id: "current", area: { x: [30, 34], z: [-2, 2] }, below: -0.2, fail: "current-fail" }],
  encounters: [
    { id: "signal", area: { x: [15, 21], z: [-2, 2] } },
    { id: "crossing", area: { x: [15, 34], z: [-2, 2] } },
  ],
  checkpoints: [
    { id: "start", location: "yard", at: { x: -4, z: 3 } },
    { id: "on-the-bank", location: "landing", at: { x: 8, z: 0 }, reach: { x: [7.5, 9], z: [-2, 2] } },
    { id: "lamp-lit", location: "landing", at: { x: 18, z: 0 } },
    { id: "docked", location: "landing", at: { x: 17.6, z: 0 } },
  ],
  start: "start",
  endings: [{ id: "aboard", text: "ending-aboard" }],
});
