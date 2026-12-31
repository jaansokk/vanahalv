// Every building of the catalogue, checked alike: what it says of itself and its credits, its
// geometry and what it costs to draw, each roof covering that suits it, its walk level, and that
// Elli can walk into every room of it with the doors open and into none with them shut.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { boxesGeometry } from "../../world/boxes";
import { partGeometry } from "../../world/HeritageBuildings";
import { placeBuilding } from "../level/placeBuilding";
import { loadLevel } from "../level/registry";
import { startLevel } from "../level/state";
import { validateLevel } from "../level/validate";
import { ROOM_LIGHT } from "../level/roomLight";
import { walkId, walkLevel } from "../level/walkLevel";
import { CELL, walkable } from "../level/walking";
import { body } from "../traversal/body";
import { WALK_INS, type BuildingSource, type Covering, type WalkIn } from ".";
import { COVERING_ABOUT, SNOW_ABOUT } from "./coverings/sources";
import { CREDITS_BEGIN, CREDITS_END, creditsOf } from "./credits";

/** What a building may cost, in all its parts and its doors, on a phone. */
const MOST = { triangles: 90_000, meshes: 90 } as const;
/** The least ground of a room she can stand on, in square metres, so that there is room to play. */
const ROOM = 3;

/** Whether a source is credited in full: its title, maker, licence and link, and what was taken from it. */
function inFull(r: BuildingSource) {
  for (const [k, value] of Object.entries(r)) expect(k === "url" ? /^https:\/\/\S+$/.test(value ?? "") : (value ?? "").trim().length > 2, `${r.title}: ${k}`).toBe(true);
}

const buildings = WALK_INS.filter((b) => b.about);
const geometries = (b: WalkIn, covering?: Covering) => b.parts.map((p) => ({ part: p.name, list: Object.values(partGeometry(b, p, covering)).filter((g): g is BufferGeometry => g !== null) }));
const triangles = (g: BufferGeometry) => (g.index ?? g.getAttribute("position")).count / 3;
/** Its door leaves, as a level draws them. */
const leaves = (b: WalkIn) => walkLevel(b.id).objects!.filter((o) => o.id.startsWith("yard-")).map((o) => boxesGeometry(o.boxes!)!);

/** The shortest normal on any triangle of these that has an area. One of no length blackens the whole picture once the light's glow spreads it, and no error says so. */
function leastNormal(list: readonly BufferGeometry[]): number {
  let least = Infinity;
  for (const g of list) {
    const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
    const at = (i: number) => new Vector3().fromBufferAttribute(p, i);
    for (let i = 0; i < n.count; i++) {
      const long = Math.hypot(n.getX(i), n.getY(i), n.getZ(i));
      if (long > 0.5) continue;
      const first = i - (i % 3);
      const a = at(first);
      if (at(first + 1).sub(a).cross(at(first + 2).sub(a)).length() > 1e-12) least = Math.min(least, long);
    }
  }
  return least;
}

/** What is walked to, by room, with every door of the yard's building open or shut. */
function reached(b: WalkIn, open: boolean) {
  const module = walkLevel(b.id);
  const started = startLevel(module);
  if (!started.ok) throw new Error(started.message);
  let { world } = started.state;
  if (open) world = { ...world, objects: Object.fromEntries(Object.entries(world.objects).map(([id, o]) => [id, id.startsWith("yard-") ? { ...o, state: "open" } : o])) };
  const { area } = module.buildings![0]!;
  const round = { x: [area.x[0] - 2.5, area.x[1] + 2.5], z: [area.z[0] - 2.5, area.z[1] + 2.5] } as const;
  const stands = walkable(module, world, { x: area.x[0] - 2, z: area.z[1] + 2 }, round);
  const rooms = Object.fromEntries(
    b.rooms.map((r) => {
      const l = module.locations.find((x) => x.id === `yard-${r.name}`)!.area;
      const edge = 0.3;
      return [r.name, stands.filter((s) => s.x > l.x[0] + edge && s.x < l.x[1] - edge && s.z > l.z[0] + edge && s.z < l.z[1] - edge && s.y > r.floor - 0.2 && s.y < r.ceiling).length * CELL * CELL];
    }),
  );
  return { outside: stands.length, rooms };
}

describe("the catalogue of buildings", () => {
  it("has each building once, by an id of its own", () => {
    expect(new Set(WALK_INS.map((b) => b.id)).size).toBe(WALK_INS.length);
    for (const b of WALK_INS) expect(b.id).toMatch(/^[a-z]+(_[a-z]+)*$/);
  });

  it("is credited in assets/heritage/CREDITS.md as each building says", () => {
    const file = fileURLToPath(new URL("../../../assets/heritage/CREDITS.md", import.meta.url));
    const text = readFileSync(file, "utf8");
    const [from, to] = [text.indexOf(CREDITS_BEGIN), text.indexOf(CREDITS_END) + CREDITS_END.length];
    expect(from).toBeGreaterThan(0);
    if (process.env.UPDATE_CREDITS) writeFileSync(file, text.slice(0, from) + creditsOf(WALK_INS) + text.slice(to));
    else expect(text.slice(from, to), "run UPDATE_CREDITS=1 npx vitest run src/lib/walkIn").toBe(creditsOf(WALK_INS));
  });

  it("credits what each roof covering follows, and every source its code names by a link", () => {
    for (const { references } of [...Object.values(COVERING_ABOUT), SNOW_ABOUT]) {
      expect(references.length).toBeGreaterThan(0);
      references.forEach(inFull);
    }
    const credits = readFileSync(new URL("../../../assets/heritage/CREDITS.md", import.meta.url), "utf8");
    const folder = new URL(".", import.meta.url);
    const files = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    const links = files.flatMap((f) => readFileSync(new URL(f, folder), "utf8").match(/https:\/\/(www\.muis\.ee|commons\.wikimedia\.org|evm\.ee|media\.voog\.com|vanaajamaja\.ee)[^\s"`]*[^\s"`.,;)]/g) ?? []).filter((l) => !l.includes("${"));
    expect(links.length).toBeGreaterThan(50);
    for (const l of links) expect(credits.includes(l), l).toBe(true);
  });
});

describe("thatch on every building that takes it", () => {
  it.each(WALK_INS.filter((b) => !b.coverings || b.coverings.includes("thatch")).map((b) => [b.id, b] as const))("%s shows its stalks: the whole of it says how its straw lies", (_, b) => {
    // One piece that doesn't say so leaves the whole roof one flat colour, and nothing else fails.
    const laid = b.parts.flatMap((p) => {
      const g = partGeometry(b, p, "thatch");
      return [g.thatch, g.thatchEnd].filter((x) => x !== null);
    });
    expect(laid.length).toBeGreaterThan(0);
    for (const g of laid) {
      const lay = g.getAttribute("lay");
      expect(lay?.count).toBe(g.getAttribute("position").count);
      expect((lay.array as Float32Array).every(Number.isFinite)).toBe(true);
      // Metres of straw on a roof of metres, and not one spot all over.
      const across = Array.from({ length: lay.count }, (_, i) => lay.getX(i));
      expect(across.reduce((m, v) => Math.max(m, v), -Infinity) - across.reduce((m, v) => Math.min(m, v), Infinity)).toBeGreaterThan(2);
    }
  });
});

describe.each(buildings.map((b) => [b.id, b] as const))("%s", (id, b) => {
  const about = b.about!;

  it("says what it follows, and credits every source in full", () => {
    expect(about.references.length).toBeGreaterThan(0);
    about.references.forEach(inFull);
    // No record of the tale corpus, and no link to a repository.
    expect(JSON.stringify(about)).not.toMatch(/mjp\d|github\.com/i);
    expect(about.settings.length).toBeGreaterThan(0);
  });

  it("draws every part, in finite numbers, within what a phone can take, under each covering", () => {
    expect(new Set(b.parts.map((p) => p.name)).size).toBe(b.parts.length);
    for (const covering of b.coverings ?? [undefined]) {
      const parts = geometries(b, covering);
      for (const { part, list } of parts) {
        expect(list.length, `${part} draws nothing`).toBeGreaterThan(0);
        for (const g of list) for (const name of ["position", "normal", "color"]) expect((g.getAttribute(name).array as Float32Array).every(Number.isFinite), `${part}'s ${name}`).toBe(true);
        expect(leastNormal(list), `${part} has a point without a direction it faces`).toBeGreaterThan(0.5);
      }
      const all = [...parts.flatMap((p) => p.list), ...leaves(b)];
      expect(all.reduce((n, g) => n + triangles(g), 0), `triangles under ${covering}`).toBeLessThanOrEqual(MOST.triangles);
      expect(all.length, "meshes").toBeLessThanOrEqual(MOST.meshes);
    }
  });

  it("shows every part in a level, by a box of its own", () => {
    const { shapes } = placeBuilding(id, { id: "it", at: { x: 0, z: 0 }, outside: "yard" });
    const shown = new Set(shapes.map((s) => s.of!.part));
    expect(b.parts.map((p) => p.name).filter((p) => !shown.has(p))).toEqual([]);
  });

  it("is finished: no part is a stand-in", () => {
    expect(b.parts.filter((p) => p.temporary).map((p) => p.name)).toEqual([]);
  });

  it("has a walk level, which validates under each covering", async () => {
    const loaded = await loadLevel(walkId(id));
    expect(loaded.ok, `src/lib/level/fixtures/${walkId(id)}.level.ts`).toBe(true);
    for (const covering of b.coverings ?? [undefined]) {
      const v = validateLevel(walkLevel(id, { covering }), { file: walkId(id) });
      expect(v.problems).toEqual([]);
      expect(v.temporary ?? []).toEqual([]);
    }
  });

  it("lets Elli into every room through open doors, with room to play, and into none through a shut one", () => {
    const open = reached(b, true);
    expect(open.outside).toBeGreaterThan(100);
    for (const [room, area] of Object.entries(open.rooms)) expect(area, `${room}, ground she reaches in m²`).toBeGreaterThanOrEqual(ROOM);
    const always = new Set(b.doorways.filter((d) => d.open && d.from === undefined).map((d) => d.into));
    for (const [room, area] of Object.entries(reached(b, false).rooms)) if (!always.has(room)) expect(area, `${room}, with the doors shut`).toBe(0);
  });

  it("gives each room a height she fits under and light of its own", () => {
    for (const r of b.rooms) {
      expect(r.ceiling - r.floor, r.name).toBeGreaterThan(body.height + 0.4);
      const lights = b.lights.filter((l) => l.room === r.name);
      expect(lights.length, `${r.name}'s lights`).toBeGreaterThan(0);
      expect(lights.length, `${r.name}'s lights`).toBeLessThanOrEqual(ROOM_LIGHT.most);
    }
  });
});
