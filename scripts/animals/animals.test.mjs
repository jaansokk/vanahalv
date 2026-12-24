// What every animal made here promises the game, read from the built files in the library.

import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import manifest from "../../assets/library/manifest.v1.json";
import { figureHeight } from "../../src/lib/casting";
import { ANIMALS } from "./kit/animals.mjs";
import { load, measureClip, shortName, trace } from "./kit/measure.mjs";

/**
 * What a clip played once starts and ends in: the first moment of each of these, so the game can play
 * them end to end. A fall starts from what the animal was doing, and ends lying where it fell.
 */
const JOINS = { StartUp: ["Sleep", "Idle"], TakeOff: ["Idle", "Flying"], Land: ["Flying", "Idle"], LookBack: ["Idle", "Idle"], RearAndStrike: ["Idle", "Idle"], FlyingOpenBeak: ["Flying", "Flying"], LowerBack: ["Swim", "Swim"], PickUp: ["Flying", "FlyingCarrying"], FlyIn: ["Flying", "Idle"], Strike: ["Idle", "Idle"], LiftWing: ["Idle", "Idle"], Fall: [/^(Idle|Crawl)$/, null] };
/** How far under the ground a clip may go, in heights: 0.02, but what lies down presses in, and what floats sinks. */
const UNDER = { Sleep: 0.035, StartUp: 0.035, LowerBack: 0.065 };
/** Clips that go round and round. The others are played once. */
const LOOPS = /^(Idle|Walk|Run|Gallop|Flying|Swim|Crawl|Eat|Eating|Sleep)/;

it("builds every animal the library follows references for, and nothing else", () => {
  const shaped = manifest.assets.filter((a) => a.category === "character" && a.sources.some((s) => s.title.startsWith("Reference: ")));
  expect(ANIMALS.map((n) => `animal_${n}`).sort()).toEqual(shaped.map((a) => a.id).sort());
});

describe.each(ANIMALS)("%s", (name) => {
  const asset = manifest.assets.find((a) => a.id === `animal_${name}`);
  const path = fileURLToPath(new URL(`../../assets/library/models/characters/animal_${name}.glb`, import.meta.url));

  it("is built, catalogued with what it follows, and has a height of its own", () => {
    expect(existsSync(path)).toBe(true);
    expect(asset).toBeDefined();
    expect(asset.sources.length).toBeGreaterThan(1);
    for (const s of asset.sources.slice(1)) {
      expect(s.title).toMatch(/^Reference: /);
      expect(s.notice).toBeTruthy();
    }
    expect(figureHeight(asset.id)).not.toBe(figureHeight("no such figure"));
  });

  it("joins its clips without a jump", async () => {
    const model = await load(path);
    const moment = (clip, end) => trace(model, model.clips.find((c) => (clip instanceof RegExp ? clip.test(shortName(c)) : shortName(c) === clip)), 1)[end ? 1 : 0];
    for (const [clip, [before, after]] of Object.entries(JOINS)) {
      if (!model.clips.some((c) => shortName(c) === clip)) continue;
      for (const [end, beside] of [[0, before], [1, after]]) {
        if (!beside) continue;
        const there = moment(beside, 0);
        const jump = Math.max(...moment(clip, end).map((p, k) => Math.hypot(...p.map((v, a) => v - there[k][a]))));
        expect(jump / model.height, `${clip} ${end ? "into" : "out of"} ${beside}`).toBeLessThan(0.01);
      }
    }
  });

  it("is light, faces +z on the ground, and says how fast its feet go", async () => {
    expect(statSync(path).size).toBeLessThan(600 * 1024);
    const model = await load(path);
    const measured = model.clips.map((c) => measureClip(model, c, Math.min(120, Math.max(24, Math.round(c.duration * 60)))));
    const names = model.clips.map(shortName);
    expect(new Set(names).size).toBe(names.length);
    const gaits = asset.gaits ?? {};
    for (const clip of Object.keys(gaits)) expect(names).toContain(clip);
    measured.forEach((m, i) => {
      const clip = names[i];
      expect(m.low, `${clip} goes under the ground`).toBeGreaterThan(-(UNDER[clip] ?? 0.02));
      if (LOOPS.test(clip)) expect(m.seam, `${clip} loops`).toBeLessThan(0.02);
      if (/^(Walk|Run|Gallop|Crawl)$/.test(clip)) {
        expect(m.slide, `${clip} slides`).toBeLessThan(0.05);
        expect(Math.abs(m.speed / gaits[clip] - 1), `${clip}'s pace in the manifest`).toBeLessThan(0.05);
      }
    });
  }, 20000);
});
