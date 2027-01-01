// The page's side of installing the game, with a browser that says what Android's does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LANGUAGE_KEY } from "./lib/language/preference";

const kept = new Map<string, string>();
const link = { href: "/manifest.json", setAttribute: (_: string, href: string) => void (link.href = href) };

/** The page opened at `search`, in the browser or as the installed app. */
async function opened({ search = "", app = false } = {}) {
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const page = Object.assign(new EventTarget(), { localStorage: store, location: { search }, screen: { width: 393, height: 852 }, matchMedia: (q: string) => ({ matches: app && q === "(display-mode: standalone)" }) });
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", { fullscreenEnabled: true, querySelector: () => link });
  vi.resetModules();
  return { page, installing: await import("./installing") };
}

describe("the language the game is installed in", () => {
  beforeEach(() => {
    kept.clear();
    link.href = "/manifest.json";
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("is the one on the screen, whatever was kept in the storage the app shares", async () => {
    for (const [before, shown, manifest] of [["en", "et", "/manifest.et.json"], ["et", "en", "/manifest.json"]] as const) {
      kept.set(LANGUAGE_KEY, before);
      const { page, installing } = await opened({ search: `?install&lang=${shown}` });
      installing.nameApp(shown);
      expect(link.href).toBe(manifest);
      expect(kept.get(LANGUAGE_KEY)).toBe(before);
      page.dispatchEvent(new Event("appinstalled"));
      expect(kept.get(LANGUAGE_KEY)).toBe(shown);
    }
  });

  it("leaves what was kept alone on a screen that names none", async () => {
    kept.set(LANGUAGE_KEY, "et");
    const { page } = await opened({ search: "?walk" });
    page.dispatchEvent(new Event("appinstalled"));
    expect(kept.get(LANGUAGE_KEY)).toBe("et");
  });

  it("comes along to an app that starts with nothing kept, until the player has chosen another there", async () => {
    await opened({ search: "?app=et", app: true });
    expect(kept.get(LANGUAGE_KEY)).toBe("et");
    kept.set(LANGUAGE_KEY, "en");
    await opened({ search: "?app=et", app: true });
    expect(kept.get(LANGUAGE_KEY)).toBe("en");
  });

  it("isn't taken from the app's address in a browser", async () => {
    await opened({ search: "?app=et" });
    expect(kept.has(LANGUAGE_KEY)).toBe(false);
  });
});
