// The camp's screens, as React renders them.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NOTHING, beginDream, endLevel, enterLevel, nextOf, type Kept } from "../lib/journey/dream";
import { PATHS } from "../lib/journey/paths";
import { campOf, reachedOf } from "../lib/journey/stars";
import type { ModeId } from "../lib/language/modes";
import { CampHud } from "./CampHud";

// The player and the keys are the browser's, and there is none here.
vi.mock("./Hud", () => ({ MenuButton: () => null }));
vi.mock("./overlay", () => ({ useOverlay: () => {} }));

const kept = (count: number): Kept => {
  let now = beginDream(NOTHING, PATHS[2]!, "d").kept;
  for (let i = 0; i < count; i++) {
    const { level } = nextOf(now.dream!)!;
    now = endLevel(enterLevel(now, level).kept, level, level === "mjp01007" ? "own-fire" : "end").kept;
  }
  return now;
};
const shows = (k: Kept, language: ModeId = "en", more: Partial<Parameters<typeof CampHud>[0]> = {}) =>
  renderToStaticMarkup(<CampHud camp={campOf(k)} language={language} quotes="both" screen={{ width: 1280, height: 720 }} paused={false} unsaved={false} reached={null} onPath={() => {}} onSleep={() => {}} onReached={() => {}} onBack={() => {}} onAgain={() => {}} onMenu={() => {}} {...more} />);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the camp", () => {
  it("has the logotype at its top left, named for a screen reader", () => {
    expect(shows(NOTHING)).toMatch(/<header[^>]*><div class="title"><svg class="logo"[^>]*role="img" aria-label="Vanahalv">/);
  });

  it("offers the three paths, in either language", () => {
    const en = shows(NOTHING);
    expect([...en.matchAll(/data-path="(\w+)"/g)].map((m) => m[1])).toEqual(["kindness", "wit", "courage"]);
    expect(words(en)).toContain("tell me what you hope to find. Kindness comes back to you Wit beats strength Courage to save someone");
    expect(words(shows(NOTHING, "et"))).toContain("Julgus kedagi päästa");
    expect(en).not.toContain("data-star");
  });

  it("shows what the path promises before the first level, credited, with the last star lit", () => {
    const html = shows(kept(0));
    expect(html).toContain('lang="et-x-seto"');
    expect(words(html)).toMatch(/puurĕ sepikojah.*Fall asleep.*Told by Anna Vaherpõld.*ERA II 174, 160\/4 \(18\), 1937\.$/);
    expect(html).not.toContain("AI model");
    expect([...html.matchAll(/data-star="(\w+)"/g)].map((m) => m[1])).toEqual(["next", "ahead", "promised"]);
    expect(words(html)).toContain("Tales dreamt: 0 of 3.");
    // Not which tale it is.
    expect(words(html)).not.toContain("Room for six");
  });

  it("sets the passage in lines like a book's, whose readings stay out of sight until the player turns one", () => {
    const html = shows(kept(0));
    expect(html.match(/class="book-unit"/g)!.length).toBeGreaterThan(3);
    // Each line can be turned to, and tells a screen reader its reading.
    expect(html).toMatch(/class="book-unit"[^>]*tabindex="0"[^>]*aria-label="One day the youngest brother was drilling/);
    const readings = [...html.matchAll(/data-side="reading" data-shown="(\w+)"/g)].map((m) => m[1]);
    expect(readings.length).toBeGreaterThan(3);
    expect(new Set(readings)).toEqual(new Set(["false"]));
  });

  it("shows the passage in one language alone where the player has chosen so, and nothing turns", () => {
    for (const quotes of ["reading", "seto"] as const) expect(shows(kept(0), "en", { quotes })).not.toContain('data-side="reading"');
    expect(words(shows(kept(0), "en", { quotes: "reading" }))).not.toContain("sepikojah");
    expect(words(shows(kept(0), "en", { quotes: "seto" }))).not.toContain("drilling");
  });

  it("leads on between the levels, and says when the promised one is next", () => {
    expect(words(shows(kept(1)))).toMatch(/The night isn’t over\..*The keyhole.*1 of 3.*Fall asleep again/);
    expect(words(shows(kept(2)))).toContain("The next tale is the one you hoped for.");
  });

  it("is built as the stylesheet lays it out on a low screen, where only what lies straight in the camp is moved", () => {
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    const named = new Set([...css.matchAll(/\.camp\[data-show="promise"\] > \.([\w-]+)/g)].map((m) => m[1]!));
    expect(named).toContain("dream-sky");
    // The classes of what lies straight in the camp's section, counted by how deep each tag is.
    const html = /<section[^>]*class="dream camp"[^>]*>([\s\S]*)<\/section>/.exec(shows(kept(0)))![1]!;
    const inside = new Set<string>();
    let deep = 0;
    for (const [tag, end, attributes, alone] of html.matchAll(/<(\/?)[a-z][\w-]*((?:\s[^>]*?)?)(\/?)>/gi)) {
      if (end) deep--;
      else {
        if (deep === 0) for (const name of /class="([^"]*)"/.exec(attributes!)?.[1]!.split(" ") ?? []) inside.add(name);
        if (!alone && !/^<(br|img|input|hr)\b/.test(tag)) deep++;
      }
    }
    for (const name of named) expect(inside, name).toContain(name);
  });

  it("has a button over the star of each finished tale, which goes by its title", () => {
    const html = shows(kept(2));
    expect([...html.matchAll(/data-reached="(\w+)"[^>]*aria-label="([^"]+)"/g)].map((m) => [m[1], m[2]])).toEqual([["mjp01100", "The keyhole"], ["mjp01007", "A shirtful of fire"]]);
    expect(html).not.toContain("aria-hidden=\"true\" aria-label");
    expect(shows(kept(0))).not.toContain("data-reached");
  });

  it("shows the ending a tale came to in place of what it says, with the whole tale, a replay and the way back", () => {
    const k = kept(2);
    const html = shows(k, "et", { reached: reachedOf(k.dream!, "mjp01007") });
    expect(words(html)).toContain("Särgitäis tuld Ta palus tuld ja kandis koju omaenda tule. Loe kogu lugu Mängi lugu uuesti Tagasi lõkke juurde");
    expect(html).toMatch(/<section[^>]*hidden=""/);
    // No service has said that it takes notes.
    expect(words(html)).not.toContain("Jäta sõnum");
  });

  it("names the finished tales at the end, each leading to its ending, and no path", () => {
    const html = shows(kept(3));
    // The titles do it for the keyboard, and the stars over them for the mouse alone.
    expect(html.match(/data-reached="\w+"[^>]*tabindex="-1" aria-hidden="true"/g)).toHaveLength(3);
    expect([...html.matchAll(/data-again="(\w+)"/g)].map((m) => m[1])).toEqual(["mjp01100", "mjp01007", "mjp01006"]);
    expect(html).not.toContain("data-path");
  });

  it("says when the device isn't keeping the dream", () => {
    expect(words(shows(kept(1), "en", { unsaved: true }))).toContain("keeping your progress just now");
  });
});
