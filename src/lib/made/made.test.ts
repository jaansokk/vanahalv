import { readdirSync, readFileSync } from "node:fs";
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { SETTINGS } from "../backdrops";
import { GALLERY } from "../gallery";
import { ID_PATTERN } from "../level/validate";
import { BODY_PART, PEOPLE, THINGS, bodyIn, drawnOf, findThing, kindsOf, layersOf, poseOf, shownState, statesOf } from "./catalogue";
import type { MadeAbout, MadeThing } from "./contract";
import { triangles } from "./kit";
import { placeMade } from "./place";
import { SURFACES } from "./surfaces";

// The largest places take a second or two to build twice, and more on a busy machine.
vi.setConfig({ testTimeout: 20_000 });

const all: readonly MadeAbout[] = [...PEOPLE, ...THINGS];
/** How many triangles a thing Elli holds, a thing in a room and a place may come to. */
const BUDGET = { carry: 12_000, prop: 40_000, place: 160_000 };

/** Where a thing that is nothing but a swarm has its pieces to begin with. */
function swarmBounds(t: MadeThing): Box3 {
  const [box, kinds, start] = [new Box3(), kindsOf(t), shownState(t, undefined)];
  for (let i = 0; i < (t.swarm?.count ?? 0); i++) {
    const { at, turn, size = 1 } = t.swarm!.at(i, start, 0);
    const scale = typeof size === "number" ? new Vector3(size, size, size) : new Vector3(...size);
    box.union(new Box3().setFromBufferAttribute(kinds[i % kinds.length]!.geometry.getAttribute("position") as never).applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion(...turn), scale)));
  }
  return box;
}

function bounds(t: MadeThing): Box3 {
  if (layersOf(t).length === 0) return swarmBounds(t);
  const box = new Box3();
  for (const l of layersOf(t)) {
    // A part hidden to begin with, as a flame before the fire is lit, is measured where it will be.
    l.geometry.computeBoundingBox();
    box.union(l.geometry.boundingBox!);
  }
  return box;
}

describe("the made assets", () => {
  it("each have an id of their own, a place in the gallery and settings a scene knows", () => {
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
    const shown = new Set(GALLERY.filter((e) => e.collection === "made").map((e) => e.id));
    for (const a of all) {
      expect(a.id).toMatch(ID_PATTERN);
      expect(shown.has(a.id), a.id).toBe(true);
      for (const s of a.settings) expect(SETTINGS as readonly string[], a.id).toContain(s);
    }
  });

  it("credit every reference with its maker, year, collection, page and licence, and say what was taken, changed and guessed", () => {
    for (const a of all) {
      for (const r of a.references) {
        expect(r.url, a.id).toMatch(/^https?:\/\//);
        for (const said of [r.title, r.maker, r.year, r.collection, r.licence, r.took]) expect(said.trim(), `${a.id}: ${r.url}`).not.toBe("");
      }
      expect(a.changed + a.guessed, a.id).not.toBe("");
      if (a.references.length === 0) expect(a.guessed, a.id).not.toBe("");
    }
  });

  it("name no telling, and nothing of the private research", () => {
    for (const dir of ["./things/", "./figures/"]) {
      for (const f of readdirSync(new URL(dir, import.meta.url)).filter((f) => f.endsWith(".ts"))) {
        expect(readFileSync(new URL(dir + f, import.meta.url), "utf8"), f).not.toMatch(/mjp\d|CRASH/);
      }
    }
  });
});

describe.each(THINGS.map((t) => [t.id, t] as const))("%s", (_, t) => {
  it("times only parts it has", () => {
    const parts = new Set([...layersOf(t).map((d) => d.part ?? "body"), "body"]);
    for (const [name, s] of Object.entries(t.states ?? {})) {
      for (const part of [...Object.keys(s.waits ?? {}), ...Object.keys(s.takes ?? {})]) expect(parts.has(part), `${name}: ${part}`).toBe(true);
    }
  });

  it("is built of whole pieces, the same each time, within its budget", () => {
    const build = () => (layersOf(t).length > 0 ? drawnOf(t) : (t.swarm?.kinds() ?? []));
    const drawn = build();
    expect(drawn.length).toBeGreaterThan(0);
    for (const d of drawn) {
      expect(d.surface in SURFACES).toBe(true);
      for (const name of ["position", "normal", "grain"]) {
        const values = d.geometry.getAttribute(name).array as Float32Array;
        expect(values.every(Number.isFinite), `${d.surface} ${name}`).toBe(true);
      }
      // A normal without a length turns the game's whole picture black.
      const normals = d.geometry.getAttribute("normal").array as Float32Array;
      let flat = 0;
      for (let i = 0; i < normals.length; i += 3) if (Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) < 1e-3) flat++;
      expect(flat, `${d.surface}: points whose normal has no length`).toBe(0);
    }
    const again = build();
    expect(again.map((d) => Array.from(d.geometry.getAttribute("position").array.slice(0, 60)))).toEqual(drawn.map((d) => Array.from(d.geometry.getAttribute("position").array.slice(0, 60))));
    // Each kind of a swarm is drawn as often as it has pieces of it.
    const times = layersOf(t).length > 0 ? 1 : t.swarm!.count / drawn.length;
    expect(triangles(drawn) * times).toBeLessThan(t.carry ? BUDGET.carry : t.category === "prop" ? BUDGET.prop : BUDGET.place);
  });

  it("stands on the ground, unless it is ground itself", () => {
    const { min } = bounds(t);
    if (t.category === "terrain" || t.category === "foliage") return;
    expect(min.y).toBeGreaterThan(-0.35);
    expect(min.y).toBeLessThan(0.1);
  });

  it("moves only parts it has, between states it has", () => {
    const parts = new Set(layersOf(t).map((l) => l.part));
    const states = Object.keys(statesOf(t));
    for (const [id, s] of Object.entries(statesOf(t))) {
      expect(s.label, id).not.toBe("");
      for (const p of Object.keys(s.parts ?? {})) expect(parts, `${id}: ${p}`).toContain(p);
    }
    for (const p of t.flickers ?? []) expect(parts).toContain(p);
    for (const b of t.body) for (const s of b.in ?? []) expect(states).toContain(s);
  });

  it("has a body in every state it blocks in, about as large as it is drawn", () => {
    const start = shownState(t, undefined);
    const body = new Box3();
    for (const b of bodyIn(t, start)) body.union(new Box3().setFromCenterAndSize(new Vector3(...b.at), new Vector3(...b.size)));
    expect(body.isEmpty()).toBe(false);
    if (t.category !== "prop") return;
    // The drawing as it starts, against its body: neither far outside the other.
    const drawn = new Box3();
    for (const l of layersOf(t)) {
      const pose = poseOf(t, start, l.part);
      if (pose) continue;
      drawn.union(new Box3().setFromBufferAttribute(l.geometry.getAttribute("position") as never));
    }
    if (drawn.isEmpty() && t.swarm) drawn.copy(swarmBounds(t));
    if (drawn.isEmpty()) return;
    const [a, b] = [drawn.getSize(new Vector3()), body.getSize(new Vector3())];
    for (const k of ["x", "y", "z"] as const) expect(Math.abs(a[k] - b[k]), `${k}: drawn ${a[k].toFixed(2)}, body ${b[k].toFixed(2)}`).toBeLessThan(Math.max(0.12, a[k] * 0.4));
  });

  it("goes in a level as an object with its body, and its ground as shapes", () => {
    const { object, shapes } = placeMade(t.id, { id: "it", name: "it", location: "here", at: { x: 3, z: -2 }, yaw: 90 });
    expect(object.asset).toBe(`made:${t.id}`);
    expect(object.boxes!.length + shapes.length).toBe(t.body.length);
    for (const s of shapes) expect(s.undrawn).toBe(true);
    // A level's shapes are always there, so ground can't come and go with a state: a box of the object can.
    for (const b of t.body) if (b.slope || b.grip || b.water) expect(b.in).toBeUndefined();
  });
});

describe("a made thing's states", () => {
  const bench = findThing("splitting-bench")!;
  it("show the first for a state it hasn't, so a level can name its own", () => {
    expect(shownState(bench, undefined)).toBe("whole");
    expect(shownState(bench, "rest")).toBe("whole");
    expect(shownState(bench, "split")).toBe("split");
  });
  it("leave a part as built where they say nothing of it", () => {
    expect(poseOf(bench, "whole", "left")).toBeNull();
    expect(poseOf(bench, "split", "left")).not.toBeNull();
    expect(poseOf(bench, "split", BODY_PART)).toBeNull();
  });
  it("change its body", () => {
    expect(bodyIn(bench, "whole")).toHaveLength(1);
    expect(bodyIn(bench, "split")).toHaveLength(2);
  });
});
