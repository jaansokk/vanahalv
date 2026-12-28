// The invented practice level played through its pure steps: the hut, the bell carried down the
// lane, a fall into the ditch, the vanes, a save and resume, and the ending.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "./contract";
import yard from "./fixtures/practice-yard.level";
import { checkpointsAt, inArea, locate } from "./place";
import { failAttempt, hazardAt, interact, offerAt, offers, reach, restoreSave, snapshot, startLevel, type LevelEvent, type Step } from "./state";
import { plain } from "../language/text";
import { textOf } from "./text";

function start(choices: Record<string, string> = {}): LevelState {
  const started = startLevel(yard, choices);
  if (!started.ok) throw new Error(started.message);
  return started.state;
}

/** Interacts with what Interact would pick with Elli standing at `at`, and checks it is `id`. */
function press(state: LevelState, at: Place, id: string): Step {
  const offer = offerAt(yard, state, at);
  expect(offer?.id).toBe(id);
  return interact(yard, state, id, at, offer?.kind === "put" ? offer.place! : undefined);
}

/** Turns `vane` until it faces `facing`, or at most four times, noting the events in `events`. */
function turnUntil(state: LevelState, vane: string, facing: string, events: LevelEvent[] = []): LevelState {
  const at: Place = { location: "lane", x: yard.objects!.find((o) => o.id === vane)!.at.x, z: 0 };
  for (let i = 0; i < 4 && state.world.objects[vane]!.state !== facing && !state.world.solved.includes("vanes"); i++) {
    const step = press(state, at, `turn-${vane}`);
    events.push(...step.events);
    state = step.state;
  }
  return state;
}

const HUT: Place = { location: "hut", x: -11, z: -5.5 };
const LANE_START: Place = { location: "lane", x: 6, z: 0 };
const POST: Place = { location: "lane", x: 21.3, z: 0 };

describe("the practice yard", () => {
  it("plays from the yard to the ending, through a failed jump and a resume", () => {
    const said: LevelEvent[] = [];
    const note = (step: Step) => (said.push(...step.events), step.state);
    let s = start();

    // The dog is greeted once; its prompt goes.
    s = note(press(s, { location: "yard", x: -1.5, z: 4.4 }, "greet-dog"));
    expect(offers(yard, s).some((o) => o.id === "greet-dog")).toBe(false);

    // In the hut, the bell on the bench. Taken, it travels with Elli.
    s = note(press(s, HUT, "take:bell"));
    expect(s.world.carrying).toBe("bell");

    // Walking onto the lane saves before the ditch.
    s = note(reach(yard, s, "lane-start"));
    expect(s).toMatchObject({ checkpoint: "lane-start", saved: { carrying: "bell" } });

    // Missing the jump: the ditch fails the attempt, and the checkpoint comes back with the bell in hand.
    const ditch = hazardAt(yard, s, { x: 10.5, y: -1.4, z: 0 });
    expect(ditch?.id).toBe("ditch");
    s = note(failAttempt(s, ditch!.id, ditch!.fail));
    expect(s.world.carrying).toBe("bell");
    expect(s.kept.attempts).toEqual({ ditch: 1 });
    // Jumping over it doesn't catch: Elli's feet stay above the ditch's edge.
    expect(hazardAt(yard, s, { x: 10.5, y: 0.6, z: 0 })).toBeNull();

    // The vanes: the wind is east by default, and the pennant shows it.
    expect(s.world.objects.pennant!.yaw).toBe(90);
    expect(offers(yard, s).filter((o) => o.id.startsWith("turn-")).length).toBe(3);
    s = turnUntil(s, "vane-1", "e", said);
    s = turnUntil(s, "vane-2", "e", said);
    expect(s.world.objects.gate!.state).toBe("closed");
    const before = s;
    s = turnUntil(s, "vane-3", "e", said);
    expect(s).not.toBe(before);
    expect(s.world.solved).toContain("vanes");
    expect(s.world.objects.gate).toEqual({ place: { location: "lane", x: 19.2, z: 0, y: 1.9 }, state: "open", yaw: 0 });
    expect(s.checkpoint).toBe("by-the-gate");
    expect(said).toContainEqual({ kind: "said", text: "gate-lifts" });

    // A repeat press on a spent vane does nothing, and no vane is offered any more.
    expect(interact(yard, s, "turn-vane-3", { location: "lane", x: 17.2, z: 0 })).toEqual({ state: s, events: [{ kind: "ignored", reason: "not-offered" }] });
    expect(offers(yard, s).some((o) => o.id.startsWith("turn-"))).toBe(false);

    // Saved and resumed, as a reload would: the solved vanes, the open gate and the bell all come back.
    const save = JSON.parse(JSON.stringify(snapshot(s))) as unknown;
    const resumed = restoreSave(yard, save);
    expect(resumed.ok).toBe(true);
    if (!resumed.ok) return;
    s = resumed.state;
    expect(s.world.objects.gate!.state).toBe("open");
    expect(s.world.carrying).toBe("bell");
    expect(s.kept.attempts).toEqual({ ditch: 1 });

    // Hanging the bell ends the level, so it is offered only while she faces the post: turned away
    // by it, she would put the bell down instead.
    const byPost: Place = { location: "lane", x: 20.8, z: 0 };
    expect(offerAt(yard, s, byPost, { facing: { x: -1, z: 0 } })?.id).toBe("put:bell");
    expect(offerAt(yard, s, byPost, { facing: { x: 1, z: 0 } })?.id).toBe("hang-bell");
    s = note(press(s, POST, "hang-bell"));
    expect(s.world.ending).toBe("bell-hung");
    expect(s.world.objects.bell).toEqual({ place: { location: "lane", x: 21.5, z: -0.4, y: 1 }, state: "hung", yaw: 0 });
    expect(said).toContainEqual({ kind: "ended", ending: "bell-hung" });

    // Every line the walk said has text in every language.
    for (const e of said) {
      const key = e.kind === "said" ? e.text : e.kind === "failed" ? e.text : null;
      if (key === null || key === true) continue;
      for (const lang of yard.languages) expect(yard.strings[lang]![key], `${key} in ${lang}`).toBeTypeOf("string");
    }
    expect(said.some((e) => e.kind === "error")).toBe(false);
  });

  it("asks for another answer to the vanes in a west wind, and a resume keeps the wind", () => {
    let s = start({ wind: "west" });
    expect(s.world.objects.pennant!.yaw).toBe(270);
    for (const v of ["vane-1", "vane-2", "vane-3"]) s = turnUntil(s, v, "e");
    expect(s.world.objects.gate!.state).toBe("closed");
    for (const v of ["vane-1", "vane-2", "vane-3"]) s = turnUntil(s, v, "w");
    expect(s.world.objects.gate!.state).toBe("open");
    const resumed = restoreSave(yard, JSON.parse(JSON.stringify(snapshot(s))));
    expect(resumed.ok && resumed.state.variation).toEqual({ time: "daytime", wind: "west" });
  });

  it("can't hang the bell before it is carried, nor reach the hut's bell from the yard", () => {
    const s = start();
    expect(offers(yard, s).some((o) => o.id === "hang-bell")).toBe(false);
    // Standing outside the hut's north wall, within a metre of the bell: the wall is in the way.
    expect(offerAt(yard, s, { location: "yard", x: -11, z: -7.4 })).toBeNull();
    expect(offerAt(yard, s, { location: "hut", x: -11, z: -5.6 })?.id).toBe("take:bell");
  });

  it("changes the view on the way to the lane and back, and holds the hut on its sill", () => {
    const along = (xs: number[], z: number, from: string) => xs.reduce<string[]>((seen, x) => [...seen, locate(yard.locations, { x, z }, seen.at(-1) ?? from)], []);
    expect(along([2, 4.2, 4.6, 8, 4.2, 3.6, 3.4], 0, "yard")).toEqual(["yard", "yard", "lane", "lane", "lane", "lane", "yard"]);
    const view = (id: string) => yard.locations.find((l) => l.id === id)!.view;
    expect([view("yard"), view("lane")]).toEqual(["iso", "side"]);
    // Through the doorway at x = -9, whose sill is z = -2.
    expect(locate(yard.locations, { x: -9, z: -2.3 }, "yard")).toBe("yard");
    expect(locate(yard.locations, { x: -9, z: -2.6 }, "yard")).toBe("hut");
    expect(locate(yard.locations, { x: -9, z: -1.7 }, "hut")).toBe("hut");
    expect(locate(yard.locations, { x: -9, z: -1.4 }, "hut")).toBe("yard");
  });

  it("leaves a doorway Elli fits through, and hides the hut's roof and front walls from inside", () => {
    const shape = (id: string) => yard.shapes!.find((s) => s.id === id)!;
    const westEdge = shape("hut-south-west").at[0] + shape("hut-south-west").size[0] / 2;
    const eastEdge = shape("hut-south-east").at[0] - shape("hut-south-east").size[0] / 2;
    // Elli's capsule is 0.56 m across and 1.66 m tall.
    expect(eastEdge - westEdge).toBeGreaterThan(0.9);
    expect(shape("hut-lintel").at[1] - shape("hut-lintel").size[1] / 2).toBeGreaterThan(1.8);
    const hidden = yard.shapes!.filter((s) => s.hiddenFrom?.includes("hut")).map((s) => s.id);
    expect(hidden).toEqual(["hut-east", "hut-south-west", "hut-south-east", "hut-lintel", "hut-roof"]);
  });

  it("saves on the lane before the ditch, and restores Elli out of every hazard", () => {
    expect(checkpointsAt(yard, LANE_START)).toEqual(["lane-start"]);
    for (const c of yard.checkpoints) {
      expect(yard.hazards!.some((h) => inArea(h.area, c.at) && (h.below === undefined || (c.at.y ?? 0) < h.below)), c.id).toBe(false);
    }
  });

  it("names everything in both languages", () => {
    const s = start();
    const take = offers(yard, s).find((o) => o.id === "take:bell")!;
    expect(plain(textOf(yard, "en", take.prompt, take.name))).toBe("Pick up the bell");
    expect(plain(textOf(yard, "et", take.prompt, take.name))).toBe("Võta kell");
    expect(plain(textOf(yard, "et", "title"))).toBe("Harjutusõu (välja mõeldud)");
  });
});
