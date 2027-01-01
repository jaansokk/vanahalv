// The installed app: its manifest in either language, who is asked at the camp to install it, and how
// it is done in each browser.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_ICONS, APP_LANGUAGES, isAppLanguage, manifestFile, manifestOf } from "./manifest";
import { asksToInstall, offersInstall, wayOf, type Visitor } from "./install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/158.0.0.0 Mobile/15E148 Safari/604.1";
const IPHONE_INSTAGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 410.0.0.0";
const IPHONE_FACEBOOK = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari/604.1 [FBAN/FBIOS;FBAV/500.0]";
const IPHONE_OTHER_APP = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";
const ANDROID_FIREFOX = "Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0";
const ANDROID_APP = "Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0.0.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

describe("the manifest", () => {
  it("is the same app in either language, at the path the game is built for", () => {
    for (const base of ["/", "/p/"]) {
      const all = APP_LANGUAGES.map((l) => manifestOf(l, base, (f) => `${base}assets/${f}`));
      for (const m of all) {
        expect([m.id, m.scope, m.display]).toEqual([base, base, "fullscreen"]);
        expect(m.start_url.startsWith(m.scope)).toBe(true);
        expect(m.icons.every((i) => i.src.startsWith(base))).toBe(true);
      }
      expect(all.map((m) => m.start_url)).toEqual([base, `${base}?app=et`]);
    }
    expect(APP_LANGUAGES.map(manifestFile)).toEqual(["manifest.json", "manifest.et.json"]);
  });

  it("has the icons a browser asks for before it installs, at the size it says", () => {
    expect(APP_ICONS.filter((i) => i.purpose === "any").map((i) => i.sizes)).toEqual(["192x192", "512x512"]);
    expect(APP_ICONS.some((i) => i.purpose === "maskable")).toBe(true);
    for (const { file, sizes } of APP_ICONS) {
      const path = new URL(`../../../assets/app/${file}`, import.meta.url);
      expect(existsSync(path), file).toBe(true);
      // A PNG says its width and height at bytes 16 and 20.
      const png = readFileSync(path);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, file).toBe(sizes);
    }
  });

  it("knows its own languages alone", () => {
    expect(["en", "et", "seto", null].map(isAppLanguage)).toEqual([true, true, false, false]);
  });
});

describe("the way to install", () => {
  it.each([
    ["Safari on an iPhone", IPHONE, "ios"],
    ["Chrome on an iPhone", IPHONE_CHROME, "ios"],
    ["Chrome on Android", ANDROID, "android"],
    ["Firefox on Android", ANDROID_FIREFOX, "android"],
    ["Instagram", IPHONE_INSTAGRAM, "inside"],
    ["Facebook, which names Safari", IPHONE_FACEBOOK, "inside"],
    ["another app on an iPhone", IPHONE_OTHER_APP, "inside"],
    ["an app on Android", ANDROID_APP, "inside"],
    ["a computer", MAC, null],
  ])("%s", (_, userAgent, way) => {
    expect(wayOf({ userAgent, maxTouchPoints: way === null ? 0 : 5 })).toBe(way);
  });
});

describe("the question before the camp", () => {
  const phone: Visitor = { agent: { userAgent: IPHONE, maxTouchPoints: 5 }, touch: true, screen: { width: 393, height: 852 }, installed: false, search: "", choseBrowser: false, dreams: false };
  const asks = (over: Partial<Visitor> = {}) => asksToInstall({ ...phone, ...over });

  it("is for a phone's browser, either way up", () => {
    expect(asks()).toBe(true);
    expect(asks({ screen: { width: 852, height: 393 } })).toBe(true);
    expect(asks({ agent: { userAgent: ANDROID, maxTouchPoints: 5 } })).toBe(true);
  });

  it("isn't for a tablet, a computer or the installed app", () => {
    expect(asks({ screen: { width: 820, height: 1180 } })).toBe(false);
    expect(asks({ agent: { userAgent: MAC, maxTouchPoints: 0 }, touch: false, screen: { width: 1440, height: 900 } })).toBe(false);
    expect(asks({ installed: true })).toBe(false);
    expect(asks({ installed: true, search: "?install" })).toBe(false);
  });

  it("doesn't come back once the player has chosen the browser, nor over a dream kept there", () => {
    expect(asks({ choseBrowser: true })).toBe(false);
    expect(asks({ dreams: true })).toBe(false);
    expect(asks({ search: "?browser" })).toBe(false);
  });

  it("comes whenever ?install asks for it, but not where nothing can be installed", () => {
    expect(asks({ search: "?install", choseBrowser: true, dreams: true })).toBe(true);
    expect(asks({ search: "?install&lang=et", screen: { width: 820, height: 1180 } })).toBe(true);
    expect(asks({ search: "?install", agent: { userAgent: MAC, maxTouchPoints: 0 }, touch: false })).toBe(false);
  });

  it("stays in the menu of a phone's browser, whatever was chosen", () => {
    expect(offersInstall(phone)).toBe(true);
    expect(offersInstall({ ...phone, installed: true })).toBe(false);
    expect(offersInstall({ ...phone, screen: { width: 820, height: 1180 } })).toBe(false);
  });
});
