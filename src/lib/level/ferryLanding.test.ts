// The invented ferry landing played through: picking up, using and putting down one thing at a time,
// with what Interact means chosen from where Elli stands and the way she faces. She is played at her
// own size: where she stands is within her reach, 0.98 m along the ground to most things.
import { describe, expect, it } from "vitest";
import { ADULT, ELLI, body, setBody, sized, type Flat } from "../traversal/body";
import { FLOAT } from "../traversal/step";
import { keys, last, play, seconds, simOn, type Sim } from "../traversal/testing";
import type { LevelState, Place } from "./contract";
import ferry from "./fixtures/ferry-landing.level";
import { lightAt } from "./light";
import { groundDistance, nearestOffer } from "./place";
import { PUT_AHEAD, preventsOf, reachOf, worldTerrain } from "./reach";
import { handover, heldAt } from "./gesture";
import { glowShares, roomAt, roomsOf, shiningAt } from "./roomLight";
import { failAttempt, interact, letGo, offerAt, offers, reach, restoreSave, snapshot, startLevel, worldShown, type Offer } from "./state";

const EAST: Flat = { x: 1, z: 0 };
const WEST: Flat = { x: -1, z: 0 };
const NORTH: Flat = { x: 0, z: -1 };

const yard = (x: number, z: number): Place => ({ location: "yard", x, z });
const house = (x: number, z: number): Place => ({ location: "boathouse", x, z });
const landing = (x: number, y?: number): Place => (y === undefined ? { location: "landing", x, z: 0 } : { location: "landing", x, z: 0, y });

function start(): LevelState {
  const s = startLevel(ferry);
  if (!s.ok) throw new Error(s.message);
  return s.state;
}

/** What Interact means at `at`, facing `facing`, with `current` shown. */
const means = (s: LevelState, at: Place, facing: Flat, current: string | null = null): Offer | null => offerAt(ferry, s, at, { facing, current });

/** Presses Interact at `at`, facing `facing`, expecting it to mean `id`, as the runtime does. */
function press(s: LevelState, at: Place, facing: Flat, id: string): LevelState {
  const o = means(s, at, facing);
  expect(o?.id).toBe(id);
  return interact(ferry, s, o!.id, at, o!.kind === "put" ? o!.place! : undefined).state;
}

/** How many lamps there are: in hand, set somewhere, or gone. Exactly one, always. */
function lamps(s: LevelState): { inHand: boolean; place: Place | "carried" | "gone" } {
  const place = s.world.objects.lamp!.place;
  expect(s.world.carrying === "lamp").toBe(place === "carried");
  return { inHand: s.world.carrying === "lamp", place };
}

const BENCH = house(-11.2, -5.6);
const BEAM = house(-9.8, -6.0);

/** The playthrough with the lamp in hand on the landing, the beam read and the bank's checkpoint saved. */
function onTheBank(): LevelState {
  let s = press(start(), BENCH, NORTH, "take:lamp");
  s = press(s, BEAM, NORTH, "read-beam");
  return reach(ferry, s, "on-the-bank").state;
}

/** Then the wicket opened, and the lamp hung on the landing post: the signal seen. */
function lit(): LevelState {
  let s = press(onTheBank(), landing(18.2), EAST, "open-wicket");
  return press(s, landing(18.9), EAST, "hang-landing");
}

/** Then the ferryman called by name, the rope freed and the ferry wound over to the jetty. */
function moored(): LevelState {
  let s = press(lit(), landing(20.3), EAST, "call-name");
  s = press(s, landing(17.3), WEST, "wind");
  s = press(s, landing(25, -3.4), EAST, "free-rope");
  return press(s, landing(17.3), WEST, "wind");
}

/** The light sources shining with Elli's feet at `at`, by id, and what each lights. */
function shining(s: LevelState, at: Place) {
  return shiningAt(ferry, s, lightAt(ferry, s, at).time, { x: at.x, y: at.y ?? 0, z: at.z });
}

describe("the lamp and the boathouse", () => {
  it("is picked up empty-handed, from in front of the bench, and lights the dark boathouse while carried", () => {
    const s = start();
    // The boathouse is a room: dark but for its doorway, while the lamp waits unlit on its bench.
    expect(roomAt(roomsOf(ferry), BENCH.x, 1, BENCH.z)).toBe(0);
    expect(shining(s, BENCH).map((l) => l.id)).toEqual(["boathouse-doorway"]);
    const holding = press(s, BENCH, NORTH, "take:lamp");
    expect(lamps(holding).inHand).toBe(true);
    // Carried, it shines from her hand, in the room she is in.
    const lamp = shining(holding, BENCH).find((l) => l.id === "lamp-light");
    expect(lamp?.at).toEqual([BENCH.x, 1, BENCH.z]);
    expect(lamp?.room).toBe(0);
    // One thing at a time: with the lamp in hand, the bucket isn't offered, even right by it.
    expect(offers(ferry, holding).some((o) => o.id === "take:bucket")).toBe(false);
  });

  it("glows on every side only while its light shines, which comes from its pane, in her hands and on the post", () => {
    const s = start();
    const pane = ferry.objects!.find((o) => o.id === "lamp")!.boxes!.find((b) => b.glowsWith === "lamp-light")!;
    expect(pane.glow).toBeDefined();
    // Unlit on its bench: a dull pane.
    expect(glowShares(ferry, s, "sunset")["lamp-light"]).toBe(0);
    const holding = press(s, BENCH, NORTH, "take:lamp");
    expect(glowShares(ferry, holding, "evening")["lamp-light"]).toBe(1);
    // In her hands, from the pane's middle, turned with her: facing the camera and facing away.
    for (const yaw of [Math.PI / 4, Math.PI + Math.PI / 4]) {
      const held = heldAt({ x: BENCH.x, y: 0, z: BENCH.z }, yaw, 0);
      const lamp = shiningAt(ferry, holding, "evening", { x: BENCH.x, y: 0, z: BENCH.z, held, heldYaw: yaw }).find((l) => l.id === "lamp-light")!;
      expect(lamp.at[0]).toBeCloseTo(held.x + pane.at[0]);
      expect(lamp.at[1]).toBeCloseTo(held.y + pane.at[1]);
      expect(lamp.at[2]).toBeCloseTo(held.z + pane.at[2]);
      expect(lamp.room).toBe(0);
    }
    // Hung on the landing post, from the pane on its hook, outside every room.
    const hung = lit();
    const hook = hung.world.objects.lamp!.place as Place;
    expect(glowShares(ferry, hung, "evening")["lamp-light"]).toBe(1);
    expect(shining(hung, landing(17.4)).find((l) => l.id === "lamp-light")).toMatchObject({ at: [hook.x, hook.y! + pane.at[1], hook.z], room: -1 });
  });

  it("lets Elli read the beam only by the lamp's light, an ability she loses when she puts it down", () => {
    const s = start();
    expect(means(s, BEAM, NORTH)).toBeNull();
    const holding = press(s, BENCH, NORTH, "take:lamp");
    expect(means(holding, BEAM, NORTH)?.id).toBe("read-beam");
    // Put down out of reach of the beam, the light goes and the carving with it.
    const down = press(holding, house(-9.8, -5.0), { x: 0, z: 1 }, "put:lamp");
    expect(shining(down, BEAM).some((l) => l.id === "lamp-light")).toBe(false);
    expect(glowShares(ferry, down, "evening")["lamp-light"]).toBe(0);
    expect(means(down, BEAM, NORTH)).toBeNull();
    // Read once, the name is remembered apart from the lamp, with nothing to show for it in her hands.
    const read = press(holding, BEAM, NORTH, "read-beam");
    expect(read.world.facts.name).toBe(true);
    expect(read.world.carrying).toBe("lamp");
  });

  it("offers the cord she can reach, not the nearer one behind the plank wall", () => {
    const s = start();
    const at = house(-8.05, -5.5);
    const list = offers(ferry, s);
    const net = list.find((o) => o.id === "pull-net")!;
    const shutter = list.find((o) => o.id === "pull-shutter")!;
    expect(groundDistance(net.place!, at)).toBeLessThan(groundDistance(shutter.place!, at));
    expect(groundDistance(shutter.place!, at)).toBeLessThanOrEqual(shutter.reach);
    // The first build's rule, by location and distance alone, would reach through the planks.
    expect(nearestOffer(list, at)?.id).toBe("pull-net");
    for (const facing of [EAST, NORTH, WEST]) expect(means(s, at, facing)?.id).toBe("pull-shutter");
    // Round the end of the wall, in the net store, its own cord is in reach.
    expect(means(s, house(-7.0, -5.0), WEST)?.id).toBe("pull-net");
  });
});

describe("carrying, putting down and loss", () => {
  it("puts the lamp down a little ahead on the ground, and picks it up again there", () => {
    const s = onTheBank();
    const o = means(s, landing(10), EAST)!;
    // As far ahead as her arms set a thing down: 0.42 m.
    const ahead = { location: "landing", x: 10 + sized(PUT_AHEAD), z: 0 };
    expect(ahead.x).toBeCloseTo(10.416, 3);
    expect(o).toMatchObject({ id: "put:lamp", kind: "put", place: ahead });
    const down = press(s, landing(10), EAST, "put:lamp");
    expect(lamps(down)).toEqual({ inHand: false, place: ahead });
    expect(means(down, landing(10.2), EAST)?.id).toBe("take:lamp");
    expect(lamps(press(down, landing(10.2), EAST, "take:lamp")).inHand).toBe(true);
  });

  it("keeps the lamp in hand where it would be lost: never over the river, and only where the ground is level", () => {
    const s = onTheBank();
    // At the jetty's end, facing the water: not ahead, over the river, but where she stands.
    expect(means(s, landing(20.9), EAST)?.place).toEqual(landing(20.9));
    // Facing the woodpile: not up on top of it, but at her feet.
    const yardHolding = press(start(), BENCH, NORTH, "take:lamp");
    expect(means(yardHolding, yard(-2, 4.8), { x: 0, z: 1 })?.place).toEqual(yard(-2, 4.8));
  });

  it("is placed badly on the mooring post, taken back from it, and then used on the landing post", () => {
    let s = press(onTheBank(), landing(15.9), EAST, "hang-mooring");
    expect(lamps(s).place).toEqual({ location: "landing", x: 15.8, z: -0.4, y: 0.45 });
    expect(s.world.solved).not.toContain("signal");
    s = press(s, landing(15.9), EAST, "take:lamp");
    expect(lamps(s).inHand).toBe(true);
    s = press(s, landing(18.2), EAST, "open-wicket");
    s = press(s, landing(18.9), EAST, "hang-landing");
    expect(s.world.solved).toContain("signal");
    expect(s.checkpoint).toBe("lamp-lit");
    expect(lamps(s).place).toEqual({ location: "landing", x: 19.3, z: -0.35, y: 0.85 });
  });

  it("can't get to the landing post past the shut wicket, and hangs the lamp there once it opens", () => {
    const s = onTheBank();
    const hook = offers(ferry, s).find((o) => o.id === "hang-landing")!;
    // Up against the shut wicket, whose near side is at x 18.56, the hook is a centimetre beyond her reach.
    const against = landing(18.56 - body.radius);
    expect(reachOf(hook.reach)).toBeCloseTo(0.985, 3);
    expect(groundDistance(hook.place!, against)).toBeGreaterThan(reachOf(hook.reach));
    expect(groundDistance(hook.place!, against) - reachOf(hook.reach)).toBeLessThan(0.02);
    expect(means(s, against, EAST)?.id).toBe("open-wicket");
    // Opened, she walks through, and the hook is hers from the wicket on.
    const open = press(s, landing(18.2), EAST, "open-wicket");
    expect(means(open, landing(18.2), EAST)?.id).toBe("ring");
    for (const x of [18.4, 18.9, 20.1]) expect(means(open, landing(x), EAST)?.id).toBe("hang-landing");
  });

  it("doesn't let a longer arm reach the landing post through the shut wicket", () => {
    // A body the grown Elli's size has the hook within its reach from in front of the wicket, which is in the way.
    setBody(ADULT.scale);
    try {
      const s = onTheBank();
      const at = landing(18.2);
      const hook = offers(ferry, s).find((o) => o.id === "hang-landing")!;
      expect(groundDistance(hook.place!, at)).toBeLessThanOrEqual(hook.reach);
      expect(means(s, at, EAST)?.id).toBe("open-wicket");
      const open = interact(ferry, s, "open-wicket", at).state;
      expect(means(open, at, EAST)?.id).toBe("hang-landing");
    } finally {
      setBody(ELLI.scale);
    }
  });

  it("names what each carried thing rules out: a climb for the bucket, and nothing for the lamp, which the river takes care of", () => {
    const s = onTheBank();
    expect(preventsOf(ferry, s.world).size).toBe(0);
    expect(ferry.objects!.flatMap((o) => o.prevents ?? [])).toEqual(["climb"]);
    const bucket = press(start(), yard(-2, 3.6), { x: 0, z: 1 }, "take:bucket");
    expect([...preventsOf(ferry, bucket.world)]).toEqual(["climb"]);
    expect(preventsOf(ferry, start().world).size).toBe(0);
  });
});

describe("the river, which she doesn't swim with her hands full", () => {
  /** Her on the jetty past the open wicket, with whatever `s` has in her hands, as the toy physics moves her. */
  const onTheJetty = (s: LevelState): Sim => Object.assign(simOn(worldTerrain(ferry, s.world), { x: 20, y: 0, z: 0 }, "side"), { laden: s.world.carrying !== null });
  /** Walks her east off the jetty's end and into the river, letting go as the runtime does when the rules say so. */
  function intoTheRiver(s: LevelState): { w: Sim; state: LevelState; slipped: number } {
    const w = onTheJetty(s);
    let state = s;
    let slipped = 0;
    for (let i = 0; i < seconds(6); i++) {
      play(w, keys("KeyD"), 1);
      if (!last(w).letsGo || state.world.carrying === null) continue;
      const step = letGo(ferry, state);
      expect(step.events).toEqual([{ kind: "slipped", object: state.world.carrying }]);
      state = step.state;
      w.laden = false;
      slipped++;
    }
    return { w, state, slipped };
  }
  /** The wicket open and the lamp still in her hands, the signal not yet given. */
  const pastTheWicket = () => press(onTheBank(), landing(18.2), EAST, "open-wicket");
  const ON_THE_BENCH: Place = { location: "boathouse", x: -11.2, z: -6.4, y: 0.5 };
  const ON_THE_HOOK: Place = { location: "landing", x: 19.3, z: -0.35, y: 0.85 };

  it("has her let go of the lamp when she walks off the jetty with it: it is back on its bench, and she swims with empty hands", () => {
    const before = pastTheWicket();
    expect(before.world.pickedUp).toEqual({ place: ON_THE_BENCH, state: "rest", yaw: 0 });
    const { w, state, slipped } = intoTheRiver(before);
    // Nothing held her on the jetty, and she let go once, on the first frame she swam.
    expect(w.drives.some((d) => d.refused !== null || d.tooDeep)).toBe(false);
    expect(slipped).toBe(1);
    expect(w.drives.findIndex((d) => d.letsGo)).toBe(w.drives.findIndex((d) => d.pose === "swim"));
    expect(w.s.mode.kind).toBe("swim");
    expect(w.feet.y).toBeCloseTo(-0.3 - sized(FLOAT), 1);
    expect(w.feet.x).toBeGreaterThan(22);
    expect(lamps(state)).toEqual({ inHand: false, place: ON_THE_BENCH });
    expect(state.world.objects.lamp).toEqual(start().world.objects.lamp);
    expect("pickedUp" in state.world).toBe(false);
    // Its light goes with it: unlit on its bench again, as it was before she took it up.
    expect(shining(before, landing(20)).map((l) => l.id)).toContain("lamp-light");
    expect(shining(state, landing(22, -1)).map((l) => l.id)).not.toContain("lamp-light");
    expect(glowShares(ferry, state, "evening")["lamp-light"]).toBe(0);
    // What she learnt by its light stays, and what needs the lamp is no longer offered.
    expect(state.world.facts.name).toBe(true);
    expect(offers(ferry, state).map((o) => o.id).filter((id) => /lamp|landing|mooring|beam/.test(id))).toEqual(["take:lamp"]);
    // Nothing is lost for good: she fetches it from the bench, and hangs it as before.
    let s = press(state, BENCH, NORTH, "take:lamp");
    s = press(s, landing(18.9), EAST, "hang-landing");
    expect(s.world.solved).toContain("signal");
  });

  it("puts the lamp back on the post she took it from, still burning there, so the ferry can still be boarded", () => {
    let s = press(lit(), landing(18.9), EAST, "take:lamp");
    expect(s.world.pickedUp?.place).toEqual(ON_THE_HOOK);
    const { state, slipped } = intoTheRiver(s);
    expect(slipped).toBe(1);
    expect(lamps(state)).toEqual({ inHand: false, place: ON_THE_HOOK });
    const pane = ferry.objects!.find((o) => o.id === "lamp")!.boxes!.find((b) => b.glowsWith === "lamp-light")!;
    expect(shining(state, landing(22, -1)).find((l) => l.id === "lamp-light")).toMatchObject({ at: [ON_THE_HOOK.x, ON_THE_HOOK.y! + pane.at[1], ON_THE_HOOK.z] });
    expect(glowShares(ferry, state, "evening")["lamp-light"]).toBe(1);
    // The level goes on as if she had hung it back herself: called, wound, freed, docked, aboard.
    s = press(state, landing(20.3), EAST, "call-name");
    s = press(s, landing(17.3), WEST, "wind");
    s = press(s, landing(25, -3.4), EAST, "free-rope");
    s = press(s, landing(17.3), WEST, "wind");
    s = press(s, landing(18.2), EAST, "open-wicket");
    expect(interact(ferry, s, "board", landing(20.6)).state.world.ending).toBe("aboard");
  });

  it("puts it back where she last picked it up, not where she first found it, and a bucket the same", () => {
    // Put down on the jetty and taken again: that is where it goes back to.
    const down = press(pastTheWicket(), landing(20.5), WEST, "put:lamp");
    const spot = down.world.objects.lamp!.place as Place;
    expect(spot).toMatchObject({ location: "landing", z: 0 });
    expect(spot.x).toBeCloseTo(20.5 - sized(PUT_AHEAD));
    const again = press(down, landing(20.5), WEST, "take:lamp");
    expect(lamps(intoTheRiver(again).state)).toEqual({ inHand: false, place: spot });
    const bucket = press(start(), yard(-2, 3.6), { x: 0, z: 1 }, "take:bucket");
    expect(letGo(ferry, bucket).state.world.objects.bucket).toEqual(start().world.objects.bucket);
  });

  it("goes back to the bench when the place it came from is under the wicket, since shut", () => {
    // The rope freed, she takes the lamp from its hook, and has it from the open gateway: set there by
    // the level's steps themselves, since beside the bell and the hook a press means one of those.
    let s = press(lit(), landing(20.3), EAST, "call-name");
    s = press(s, landing(17.3), WEST, "wind");
    s = press(s, landing(25, -3.4), EAST, "free-rope");
    s = press(s, landing(18.9), EAST, "take:lamp");
    const gateway: Place = { location: "landing", x: 18.6, z: 0 };
    s = interact(ferry, s, "put:lamp", landing(18.3), gateway).state;
    s = interact(ferry, s, "take:lamp", landing(18.3)).state;
    expect(s.world.pickedUp?.place).toEqual(gateway);
    expect(letGo(ferry, s).state.world.objects.lamp!.place).toEqual(gateway);
    // The ferry docks and the wicket swings shut over that spot: the lamp would stand inside it.
    const docked = interact(ferry, s, "wind", landing(17.3)).state;
    expect(docked.world.objects.wicket!.state).toBe("shut");
    expect(docked.world.pickedUp?.place).toEqual(gateway);
    expect(lamps(letGo(ferry, docked).state)).toEqual({ inHand: false, place: ON_THE_BENCH });
    // Open again, the gateway is a place like any other.
    const open = press(docked, landing(18.2), EAST, "open-wicket");
    expect(letGo(ferry, open).state.world.objects.lamp!.place).toEqual(gateway);
  });

  it("holds through a checkpoint and a resume: saved in her hands it comes back to them, and let go it stays where it went", () => {
    // The bank's checkpoint was saved with the lamp in her hands: a failure after she lets go gives it back to them.
    const wet = intoTheRiver(pastTheWicket()).state;
    const failed = failAttempt(wet, "current", "current-fail", { module: ferry }).state;
    expect(lamps(failed)).toEqual({ inHand: true, place: "carried" });
    expect(lamps(letGo(ferry, failed).state)).toEqual({ inHand: false, place: ON_THE_BENCH });
    // A checkpoint reached after she let go saves the lamp on its bench, and a resume finds it there.
    const saved = reach(ferry, reach(ferry, wet, "start").state, "on-the-bank").state;
    expect(saved.saved).toBe(wet.world);
    const resumed = restoreSave(ferry, JSON.parse(JSON.stringify(snapshot(saved))));
    expect(resumed.ok && lamps(resumed.state)).toEqual({ inHand: false, place: ON_THE_BENCH });
    expect(resumed.ok && failAttempt(resumed.state, "current", "current-fail", { module: ferry }).state.world.carrying).toBeNull();
  });

  it("offers her nothing to pick up from the water, and still the rope to free under it", () => {
    // The lamp set down at the jetty's end, within her reach from the river beside it.
    const s = press(pastTheWicket(), landing(20.9), EAST, "put:lamp");
    const afloat = landing(21.3, -0.3 - sized(FLOAT));
    expect(offerAt(ferry, s, afloat, { facing: WEST, standing: false })?.id).toBe("take:lamp");
    expect(offerAt(ferry, s, afloat, { facing: WEST, standing: false, swimming: true })).toBeNull();
    let dived = press(lit(), landing(20.3), EAST, "call-name");
    dived = press(dived, landing(17.3), WEST, "wind");
    expect(offerAt(ferry, dived, landing(25, -3.4), { facing: EAST, standing: false, swimming: true })?.id).toBe("free-rope");
  });
});

describe("competing targets", () => {
  it("chooses between the crank and the bell by distance and the way Elli faces, without flicker", () => {
    let s = lit();
    s = press(s, landing(20.3), EAST, "call-name");
    // Between the two: the one she faces.
    expect(means(s, landing(17.25), WEST)?.id).toBe("wind");
    expect(means(s, landing(17.25), EAST)?.id).toBe("ring");
    // Facing the winch post, where the two count alike, the one shown stays until the other is clearly nearer.
    expect(means(s, landing(17.35), NORTH)?.id).toBe("wind");
    expect(means(s, landing(17.35), NORTH, "ring")?.id).toBe("ring");
    expect(means(s, landing(17.25), NORTH, "ring")?.id).toBe("wind");
    expect(means(s, landing(17.45), NORTH, "wind")?.id).toBe("ring");
  });

  it("never gives the lamp away by surprise: the gift is offered only while Elli faces the ferryman", () => {
    let s = moored();
    s = press(s, landing(18.2), EAST, "open-wicket");
    s = press(s, landing(18.9), EAST, "take:lamp");
    // Within reach of the post: the post, whichever way she faces.
    expect(means(s, landing(20.1), EAST)?.id).toBe("hang-landing");
    expect(means(s, landing(20.1), WEST)?.id).toBe("hang-landing");
    // Between the post and the ferryman, beyond her reach to either, she would only put the lamp down.
    expect(means(s, landing(20.3), EAST)?.id).toBe("put:lamp");
    // At the jetty's end, the gift only while she faces him; turned away, she would put the lamp down.
    expect(means(s, landing(20.8), EAST)?.id).toBe("give-lamp");
    expect(means(s, landing(20.8), WEST)?.id).toBe("put:lamp");
  });

  it("never leaves by surprise: stepping aboard is offered only while Elli faces the ferry", () => {
    let s = moored();
    s = press(s, landing(18.2), EAST, "open-wicket");
    // Within reach of the ferry and of the lamp on its post: whichever she faces.
    expect(means(s, landing(20.2), EAST)?.id).toBe("board");
    expect(means(s, landing(20.2), WEST)?.id).toBe("take:lamp");
    // With the lamp in hand, the ferry doesn't take her: she leaves it burning on the post.
    const holding = press(s, landing(20.2), WEST, "take:lamp");
    expect(offers(ferry, holding).some((o) => o.id === "board")).toBe(false);
    const end = press(s, landing(20.2), EAST, "board");
    expect(end.world.ending).toBe("aboard");
  });
});

describe("a mechanism spent, and a remembered gift", () => {
  it("answers a stranger's call with nothing, and comes when called by the name read on the beam", () => {
    let s = press(start(), BENCH, NORTH, "take:lamp");
    s = reach(ferry, s, "on-the-bank").state;
    s = press(s, landing(18.2), EAST, "open-wicket");
    s = press(s, landing(18.9), EAST, "hang-landing");
    expect(means(s, landing(20.3), EAST)?.id).toBe("call");
    expect(press(s, landing(20.3), EAST, "call").world.solved).not.toContain("called");
    expect(means(lit(), landing(20.3), EAST)?.id).toBe("call-name");
  });

  it("surfaces the mender's call at the bell once she has taught it, beside the name, with nothing to choose from", () => {
    const taught = press(lit(), yard(-6.5, -0.4), NORTH, "greet-mender");
    expect(taught.world.facts).toMatchObject({ name: true, tune: true });
    const s = press(taught, landing(20.3), EAST, "call-name");
    expect(means(s, landing(17.6), EAST)?.id).toBe("ring-call");
    expect(offers(ferry, s).some((o) => o.id === "ring")).toBe(false);
  });

  it("winds the ferry halfway, won't wind while the rope is caught, and docks once it is freed under water", () => {
    let s = press(lit(), landing(20.3), EAST, "call-name");
    s = press(s, landing(17.3), WEST, "wind");
    expect(s.world.objects.ferry!.place).toMatchObject({ x: 25.5 });
    const stuck = interact(ferry, s, "wind", landing(17.3));
    expect(stuck.state.world).toEqual(s.world);
    expect(stuck.events).toEqual([{ kind: "said", text: "rope-caught" }]);
    // The snag is reached by diving to it.
    expect(means(s, landing(25, -1.4), EAST)).toBeNull();
    s = press(s, landing(25, -3.4), EAST, "free-rope");
    expect(s.world.objects["snag-rope"]!.state).toBe("freed");
    s = press(s, landing(17.3), WEST, "wind");
    expect(s.world.objects.ferry!.place).toMatchObject({ x: 22.4 });
    expect(s.checkpoint).toBe("docked");
  });

  it("changes the spent crank visibly and retires only its exhausted action: the bell still rings", () => {
    const s = moored();
    expect(s.world.objects.crank!.state).toBe("spent");
    expect(ferry.objects!.find((o) => o.id === "crank")!.hiddenIn).toContain("spent");
    expect(ferry.objects!.find((o) => o.id === "crank-slack")!.hiddenIn).not.toContain("spent");
    const ids = offers(ferry, s).map((o) => o.id);
    expect(ids).not.toContain("wind");
    expect(ids).toContain("ring");
    expect(means(s, landing(17.3), WEST)?.id).toBe("ring");
    expect(interact(ferry, s, "wind", landing(17.3)).events).toEqual([{ kind: "ignored", reason: "not-offered" }]);
  });

  it("keeps the wicket's shutting after docking a temporary block: the post comes back in reach once it is opened", () => {
    const s = moored();
    expect(s.world.objects.wicket!.state).toBe("shut");
    expect(means(s, landing(18.2), EAST)?.id).toBe("open-wicket");
    expect(means(press(s, landing(18.2), EAST, "open-wicket"), landing(18.9), EAST)?.id).toBe("take:lamp");
  });
});

describe("ownership through restores and a resume", () => {
  it("restores the lamp in hand to a checkpoint saved while carrying it, after a bad placement and a failure", () => {
    const saved = onTheBank();
    expect(saved.saved.carrying).toBe("lamp");
    const placed = press(saved, landing(15.9), EAST, "hang-mooring");
    const failed = failAttempt(placed, "current", "current-fail", { module: ferry }).state;
    expect(lamps(failed)).toEqual({ inHand: true, place: "carried" });
  });

  it("restores the lamp to the post after use, wherever she had taken it since", () => {
    let s = lit();
    expect(s.saved.objects.lamp!.place).toMatchObject({ x: 19.3, y: 0.85 });
    s = press(s, landing(18.9), EAST, "take:lamp");
    s = press(s, landing(12), WEST, "put:lamp");
    const failed = failAttempt(s, "current", "current-fail", { module: ferry }).state;
    expect(lamps(failed)).toEqual({ inHand: false, place: { location: "landing", x: 19.3, z: -0.35, y: 0.85 } });
    expect(failed.world.solved).toContain("signal");
    expect(failed.world.facts.name).toBe(true);
  });

  it("shows a gift as a consequence, then gives the lamp back: one lamp, on its post", () => {
    let s = moored();
    s = press(s, landing(18.2), EAST, "open-wicket");
    s = press(s, landing(18.9), EAST, "take:lamp");
    const step = interact(ferry, s, "give-lamp", landing(20.8));
    const failed = step.events.find((e) => e.kind === "failed");
    expect(failed).toMatchObject({ as: "consequence", by: "give-lamp" });
    expect(failed?.kind === "failed" && failed.shown?.objects.lamp!.place).toBe("gone");
    expect(lamps(step.state)).toEqual({ inHand: false, place: { location: "landing", x: 19.3, z: -0.35, y: 0.85 } });
    expect(step.state.world.objects.ferry!.place).toMatchObject({ x: 22.4 });
  });

  it("holds a gift out to the ferryman, and lets the lamp's light go with it while the failure shows, though the checkpoint has the lamp on its post", () => {
    let s = moored();
    s = press(s, landing(18.2), EAST, "open-wicket");
    s = press(s, landing(18.9), EAST, "take:lamp");
    const at = landing(20.8);
    const step = interact(ferry, s, "give-lamp", at);
    const shown = worldShown(s.world, step);
    // Out towards him, not back to the hook, where the checkpoint's world, already restored, has it.
    const him = { x: 22.6, y: 0.5, z: 0 };
    expect(step.state.world.objects.lamp!.place).toMatchObject({ x: 19.3, z: -0.35 });
    expect(handover(s.world, shown, him, { ...at, y: 0 })).toMatchObject({ way: "give", thing: { x: him.x, z: him.z } });
    // Shown, the lamp is gone, and its light and its pane's glow with it, until the restore.
    const failing = { ...step.state, world: shown };
    expect(shining(failing, at).map((l) => l.id)).not.toContain("lamp-light");
    expect(glowShares(ferry, failing, "evening")["lamp-light"]).toBe(0);
    expect(shining(step.state, landing(17.6)).find((l) => l.id === "lamp-light")?.at[0]).toBe(19.3);
  });

  it("resumes with the lamp where the save left it, in hand or on its post, and nothing doubled", () => {
    for (const s of [onTheBank(), lit(), moored()]) {
      const restored = restoreSave(ferry, JSON.parse(JSON.stringify(snapshot(s))));
      expect(restored.ok).toBe(true);
      if (!restored.ok) continue;
      expect(restored.state.world).toEqual(s.saved);
      expect(lamps(restored.state)).toEqual(lamps({ ...s, world: s.saved }));
      expect(restored.state.world.facts).toEqual(s.saved.facts);
    }
  });
});
