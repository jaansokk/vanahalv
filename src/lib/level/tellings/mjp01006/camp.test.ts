// The camp by the level's rules: the five stay at the fire, whoever walks up to the three on the road
// is seen, the path behind the bushes is safe, and what is read there opens the road.
import { describe, expect, it } from "vitest";
import type { LevelState, Place } from "@vanahalv/level";
import level from "../mjp01006.level";
import { arrivalAt, arrive, finishBook, hazardAt, lightAt, paceAt } from "../..";
import { failAttempt } from "../../state";
import { worldTerrain } from "../../reach";
import { groundBelow } from "../../../traversal/terrain";
import { STONE } from "./camp";
import { after, begin, offered, reads, resumed } from "./playing";
import { FIVE } from "./six";
import { SEAM } from "./way";

const at = (x: number, z: number): Place => ({ location: "camp", x, y: 0, z });
const FIRE = at(55, 0);
const READING = at(STONE.x - 0.9, STONE.z);
const PATH = [at(55.4, -6.4), at(57.4, -6.4), at(59.4, -6), READING];
const NECK = at(62, -2.5);
const ROAD = [58, 60, 62, 65].map((x) => at(x, 0));

const comes = (s: LevelState, to: Place): LevelState => {
  const a = arrivalAt(level, s, to, true);
  return a ? comes(after(level, arrive(level, s, a.id, to)), to) : s;
};
const doing = (s: LevelState) => FIVE.map((id) => s.world.companions?.[id]?.doing);
const seen = (s: LevelState, p: Place) => hazardAt(level, s, { x: p.x, y: 0, z: p.z })?.id ?? null;
const three = (s: LevelState) => Object.values(s.world.objects).filter((o) => o.state === "awake").length;

const DUSK = begin(level, { solve: "the-five-come", companions: Object.fromEntries(FIVE.map((id) => [id, { doing: "following" as const }])) });
const NIGHT = comes(DUSK, { ...at(45, 0), location: "road" });
const CAMPED = comes(NIGHT, FIRE);
const HEARD = reads(level, CAMPED, "camp-book", READING);

describe("the camp", () => {
  it("falls dark on the way in, and saves there", () => {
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
    expect(three(CAMPED)).toBe(3);
    for (const p of [...ROAD, NECK]) expect(seen(CAMPED, p), `at ${p.x}, ${p.z}`).toBe("camp-watched");
    const back = failAttempt(CAMPED, "camp-watched", "camp-seen", { as: "capture", encounter: "plan-heard", module: level }).state;
    expect(back.checkpoint).toBe("camp-by-the-fire");
    expect(doing(back)).toEqual(FIVE.map(() => "waiting"));
    expect(three(back)).toBe(3);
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

  it("empties the road and brings the morning once the plan is heard, and the five get up", () => {
    expect(HEARD.world.solved).toContain("plan-heard");
    expect(three(HEARD)).toBe(0);
    expect(lightAt(level, HEARD, null).time).toBe("sunset");
    expect(doing(HEARD)).toEqual(FIVE.map(() => "following"));
    for (const p of [...ROAD, NECK]) expect(seen(HEARD, p)).toBeNull();
    expect(paceAt(level, HEARD, PATH[1]!)).toBeNull();
    expect(HEARD.checkpoint).toBe("camp-by-the-stone");
    const later = resumed(level, HEARD);
    expect([three(later), doing(later)[0]]).toEqual([0, "following"]);
    // Going back by the fire, the five aren't told to stay again.
    expect(doing(comes(HEARD, FIRE))).toEqual(FIVE.map(() => "following"));
  });

  it("hands her on along a flat and empty road", () => {
    const terrain = worldTerrain(level, HEARD.world);
    for (let x = 57; x <= SEAM.pond; x += 0.5) for (const z of [-1.2, 0, 1.2]) expect(groundBelow(terrain, x, z, 0.3), `at ${x}, ${z}`).toBeCloseTo(0);
  });
});
