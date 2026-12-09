import { describe, expect, it } from "vitest";
import { controlsGuide, devControls, devKey, readDevOptions } from "./dev";

describe("readDevOptions", () => {
  it("turns developer mode on with ?dev, with or without a value", () => {
    expect(readDevOptions("?dev").dev).toBe(true);
    expect(readDevOptions("?dev=1&view=side").dev).toBe(true);
    expect(readDevOptions("?mode=scene&dev").dev).toBe(true);
  });

  it("leaves it off without ?dev, whatever else the address carries", () => {
    for (const search of ["", "?debug", "?stats&heritage", "?mode=scene&view=side&backdrop=lake", "?fixtures", "?developer", "?gallery"]) {
      expect(readDevOptions(search)).toEqual({ dev: false, gallery: false, asset: null });
    }
  });

  it("opens the gallery only in developer mode, on the asset it names", () => {
    expect(readDevOptions("?dev&gallery")).toEqual({ dev: true, gallery: true, asset: null });
    expect(readDevOptions("?dev&gallery=animal_fox")).toEqual({ dev: true, gallery: true, asset: "animal_fox" });
    expect(readDevOptions("?dev")).toEqual({ dev: true, gallery: false, asset: null });
    expect(readDevOptions("?gallery=animal_fox")).toEqual({ dev: false, gallery: false, asset: null });
  });
});

describe("devControls", () => {
  it("shows none of the developer controls without ?dev, on either screen", () => {
    for (const mode of ["dream", "scene"] as const) {
      expect(devControls(false, mode)).toEqual({ backdrop: false, light: false, view: false, screen: false, gallery: false });
    }
  });

  it("shows the screen switch and the gallery everywhere, and the backdrop, the light and the view in a scene", () => {
    expect(devControls(true, "scene")).toEqual({ backdrop: true, light: true, view: true, screen: true, gallery: true });
    expect(devControls(true, "dream")).toEqual({ backdrop: false, light: false, view: false, screen: true, gallery: true });
  });
});

describe("devKey", () => {
  const codes = ["KeyV", "KeyB", "KeyT", "KeyM", "KeyW", "KeyE", "Space", "Escape"];

  it("takes no key without ?dev", () => {
    for (const mode of ["dream", "scene"] as const) {
      for (const code of codes) expect(devKey(false, code, mode)).toBeNull();
    }
  });

  it("switches the view, the backdrop and the time of day in a scene, and the screen anywhere", () => {
    expect(devKey(true, "KeyV", "scene")).toBe("view");
    expect(devKey(true, "KeyB", "scene")).toBe("backdrop");
    expect(devKey(true, "KeyT", "scene")).toBe("time");
    expect(devKey(true, "KeyM", "scene")).toBe("screen");
    expect(devKey(true, "KeyM", "dream")).toBe("screen");
    expect(devKey(true, "KeyV", "dream")).toBeNull();
    expect(devKey(true, "KeyB", "dream")).toBeNull();
    // The dream keeps its own night.
    expect(devKey(true, "KeyT", "dream")).toBeNull();
  });

  it("leaves the player's keys alone", () => {
    for (const code of ["KeyW", "KeyE", "Space", "Escape"]) expect(devKey(true, code, "scene")).toBeNull();
  });
});

describe("controlsGuide", () => {
  const keys = (dev: boolean) => controlsGuide(dev).flatMap((line) => line.keys);

  it("lists every key a player uses without ?dev, the menu's too", () => {
    expect(keys(false)).toEqual(["WASD", "arrows", "Shift", "Space", "E", "1", "2", "Esc", "P"]);
  });

  it("adds the developer keys with ?dev", () => {
    expect(keys(true)).toEqual(["WASD", "arrows", "Shift", "Space", "E", "1", "2", "Esc", "P", "V", "B", "T", "M"]);
  });

  it("names each line once, so a hint can pick it", () => {
    const ids = controlsGuide(true).map((line) => line.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
