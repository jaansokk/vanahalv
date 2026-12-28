// The camp by the level's rules: the five stay at the fire, whoever walks up to the three on the road
// is seen, the path behind the bushes is safe and wide enough for the five, and what is read there opens
// the road.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { arrivalAt, arrive, finishBook, hazardAt, lightAt, paceAt } from "../..";
import { failAttempt } from "../../state";
import { worldTerrain } from "../../reach";
import { groundBelow } from "../../../traversal/terrain";
import { NO_COMPANY, companyGround } from "../../companions";
import { actOut } from "../../companionsTesting";
import { STONE } from "./camp";
import { after, begin, offered, reads, resumed } from "./playing";
import { FIVE } from "./six";
import { SEAM } from "./way";

const at = (x: number, z: number): Place => ({ location: "camp", x, y: 0, z });
const FIRE = at(55, 0);
const READING = at(STONE.x - 0.9, STONE.z);
const PATH = [at(55.4, -6.4), at(57.4, -6.4), at(59.4, -6), READING];
const NECK = at(62, -2.2);
const ROAD = [58, 60, 62, 65].map((x) => at(x, 0));

const comes = (s: LevelState, to: Place): LevelState => {
  const a = arrivalAt(level, s, to, true);
  return a ? comes(after(level, arrive(level, s, a.id, to)), to) : s;
};
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const seen = (s: LevelState, p: Place) => hazardAt(level, s, { x: p.x, y: 0, z: p.z })?.id ?? null;
/** How many pairs of eyes are open. */
const open = (s: LevelState) => Object.entries(s.world.objects).filter(([id, o]) => id.startsWith("camp-eyes-") && o.state !== "shut").length;

const DUSK = begin(level, { solve: "the-five-come", companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])) });
const NIGHT = comes(DUSK, { ...at(45, 0), location: "road" });
const CAMPED = comes(NIGHT, FIRE);
const HEARD = reads(level, CAMPED, "camp-book", READING);

describe("the camp", () => {
  it("is reached in the evening, and saves there", () => {
    expect(lightAt(level, DUSK, null).time).toBe("evening");
    expect(NIGHT.world.arrived).toContain("at-the-camp");
    expect(lightAt(level, NIGHT, null).time).toBe("evening");
    expect(NIGHT.checkpoint).toBe("camp-by-the-road");
    expect(doing(NIGHT)).toEqual(FIVE.map(() => "following"));
  });

  it("leaves the five at the fire, each in a place of its own", () => {
    expect(doing(CAMPED)).toEqual(FIVE.map(() => "waiting"));
    const places = FIVE.map((id) => {
      const c = CAMPED.world.companions![id]!;
      return c.doing === "waiting" ? c.place! : null!;
    });
    places.forEach((p, i) => places.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.9)));
    expect(CAMPED.checkpoint).toBe("camp-by-the-fire");
    expect(seen(CAMPED, FIRE)).toBeNull();
  });

  it("puts her back at the fire when the three see her, from the road or out of the bushes", () => {
    expect(open(DUSK)).toBe(0);
    expect(open(CAMPED)).toBe(3);
    for (const p of ROAD.slice(0, 2)) expect(seen(CAMPED, p), `at ${p.x}, ${p.z}`).toBe("camp-seen");
    for (const p of [...ROAD.slice(2), NECK]) expect(seen(CAMPED, p), `at ${p.x}, ${p.z}`).toBe("camp-seen-beyond");
    const back = failAttempt(CAMPED, "camp-seen", true, { as: "capture", encounter: "plan-heard", module: level }).state;
    expect(back.checkpoint).toBe("camp-by-the-fire");
    expect(doing(back)).toEqual(FIVE.map(() => "waiting"));
    expect(open(back)).toBe(3);
    expect(back.world.solved).toEqual(["the-five-come"]);
  });

  it("lets her creep unseen along the path to the book", () => {
    for (const p of PATH) expect(seen(CAMPED, p), `at ${p.x}, ${p.z}`).toBeNull();
    expect(paceAt(level, CAMPED, PATH[1]!)).toBe("stealth");
    expect(paceAt(level, CAMPED, FIRE)).toBeNull();
    expect(offered(level, CAMPED, READING)).toBe("read:camp-book");
    // Put back before its last page, it changes nothing.
    expect(finishBook(level, CAMPED, "camp-book", READING)).toEqual({ state: CAMPED, events: [] });
  });

  it("shuts the eyes and brings the sunset once the plan is heard, and the five get up", () => {
    expect(HEARD.world.solved).toContain("plan-heard");
    expect(open(HEARD)).toBe(0);
    expect(lightAt(level, HEARD, null).time).toBe("sunset");
    expect(doing(HEARD)).toEqual(FIVE.map(() => "following"));
    for (const p of [...ROAD, NECK]) expect(seen(HEARD, p)).toBeNull();
    expect(paceAt(level, HEARD, PATH[1]!)).toBeNull();
    expect(HEARD.checkpoint).toBe("camp-by-the-stone");
    const later = resumed(level, HEARD);
    expect([open(later), doing(later)[0]]).toEqual([0, "following"]);
    // Going back by the fire, the five aren't told to stay again.
    expect(doing(comes(HEARD, FIRE))).toEqual(FIVE.map(() => "following"));
  });

  it("stages what happens in three to ten seconds, and a mistake in five at most, and nobody runs or speaks", () => {
    for (const m of level.moments!.filter((m) => m.id.startsWith("camp-"))) {
      const seconds = m.beats.reduce((sum, b) => sum + b.seconds, 0);
      expect(seconds, m.id).toBeGreaterThan(3);
      expect(seconds, m.id).toBeLessThan(m.id.startsWith("camp-eyes-from") ? 5 : 10);
      expect(m.beats.some((b) => b.run || b.say), m.id).toBe(false);
    }
  });

  it("opens more eyes the nearer they are to her, until she is among them", () => {
    for (const [id, from] of [["camp-eyes-from-the-road", at(57.4, 0)], ["camp-eyes-from-the-neck", at(62.4, -2.6)]] as const) {
      const { beats } = level.moments!.find((m) => m.id === id)!;
      const far = beats.slice(1).map((b) => {
        const all = Object.keys(b.objects!).filter((o) => o.startsWith("camp-eyes-more")).map((o) => level.objects!.find((x) => x.id === o)!.at!);
        return all.reduce((sum, p) => sum + Math.hypot(p.x - from.x, p.z - from.z), 0) / all.length;
      });
      expect(far, id).toEqual([...far].sort((a, b) => b - a));
      expect(far.at(-1), id).toBeLessThan(3.2);
    }
  });

  it("has all five walk to the fire, and come along the path once the eyes are shut", () => {
    const camped = level.moments!.find((m) => m.id === "camp-reached-fire")!.beats[0]!.walk!;
    const up = level.moments!.find((m) => m.id === "camp-eyes-shut")!.beats.at(-1)!.walk!;
    const following = actOut(level, NIGHT, NO_COMPANY, "camp-reached-fire", FIRE);
    for (const w of following.company.walkers) expect(Math.hypot(w.x - camped[w.id]!.x, w.z - camped[w.id]!.z), w.id).toBeLessThan(0.5);
    const waiting = actOut(level, CAMPED, NO_COMPANY, "camp-eyes-shut", READING);
    for (const w of waiting.company.walkers) expect(Math.hypot(w.x - up[w.id]!.x, w.z - up[w.id]!.z), w.id).toBeLessThan(1);
  });

  it("leaves a grown body room to pass the stone, and nowhere behind it to be caught", () => {
    const ground = companyGround(level, HEARD);
    // Before it there is a way for two abreast, and nobody at all gets in behind it.
    for (const z of [-7.6, -6.6]) for (let x = 56; x <= 62.8; x += 0.4) expect(ground.room(x, z, 0.3), `at ${x}, ${z}`).toBeCloseTo(0);
    for (let x = STONE.x - 0.5; x <= STONE.x + 0.5; x += 0.25) expect(ground.room(x, STONE.z + 0.55, 0.3), `behind it at ${x}`).toBeNull();
  });

  it("hands her on along a flat and empty road", () => {
    const terrain = worldTerrain(level, HEARD.world);
    for (let x = 57; x <= SEAM.pond; x += 0.5) for (const z of [-1.2, 0, 1.2]) expect(groundBelow(terrain, x, z, 0.3), `at ${x}, ${z}`).toBeCloseTo(0);
  });
});
