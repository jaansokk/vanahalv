import { describe, expect, it } from "vitest";
import { ISO_OFFSET } from "./controls";
import { CLIPS } from "./locomotion";
import { LENS, MOST_FRAMES, MOST_ROWS, STRIP_CLIPS, longLens, moments, readStrip, rowsOf, standBack, stripApart, stripFrame, stripView } from "./strip";

describe("a strip's address", () => {
  it("asks for none without a clip it knows", () => {
    for (const search of ["", "?figures", "?figures&strip", "?figures&strip=dance"]) expect(readStrip(search)).toBeNull();
  });

  it("shows Elli as she plays, eight times from the front, unless it says otherwise", () => {
    expect(readStrip("?figures&strip=walk")).toEqual({ show: "walk", frames: 8, at: 0, rows: 1, from: "front", zoom: null, weight: "fuller", kit: false });
  });

  it("reads the clip, the copies, the view, and the build and the clips to compare hers with", () => {
    const strip = readStrip("?figures&strip=run&frames=4&at=0.25&rows=2&from=side&zoom=feet&weight=slight&gait=kit");
    expect(strip).toEqual({ show: "run", frames: 4, at: 0.25, rows: 2, from: "side", zoom: "feet", weight: "slight", kit: true });
  });

  it("shows no one but her: nothing in the address chooses another figure or outfit", () => {
    expect(readStrip("?figures&strip=walk&elli=adult&outfit=dark&body=mesh&weight=heavy")).toMatchObject({ weight: "fuller", kit: false });
  });

  it("keeps the copies and the moment within bounds", () => {
    expect(readStrip("?strip=idle&frames=0")?.frames).toBe(1);
    expect(readStrip("?strip=idle&frames=99")?.frames).toBe(MOST_FRAMES);
    expect(readStrip("?strip=idle&frames=many")?.frames).toBe(8);
    expect(readStrip("?strip=idle&at=7")?.at).toBe(1);
    expect(readStrip("?strip=idle&rows=0")?.rows).toBe(1);
    expect(readStrip("?strip=idle&rows=9")?.rows).toBe(MOST_ROWS);
    expect(readStrip("?strip=idle&frames=2&rows=3")?.rows).toBe(2);
    expect(readStrip("?strip=idle&from=below&zoom=ears")).toMatchObject({ from: "front", zoom: null });
  });

  it("names a clip for each thing it can show", () => {
    expect(STRIP_CLIPS.walk).toEqual({ clip: CLIPS.walk, loops: true });
    expect(STRIP_CLIPS.jump).toEqual({ clip: CLIPS.jumpStart, loops: false });
  });
});

describe("a strip's moments", () => {
  it("are evenly spaced through a loop, the last one step short of its start", () => {
    expect(moments(4, true)).toEqual([
      { at: 0, label: "0/4" },
      { at: 0.25, label: "1/4" },
      { at: 0.5, label: "2/4" },
      { at: 0.75, label: "3/4" },
    ]);
  });

  it("run from the start of a clip that plays once to its end", () => {
    expect(moments(3, false).map((m) => m.at)).toEqual([0, 0.5, 1]);
    expect(moments(3, false)[2]?.label).toBe("2/2");
  });

  it("hold one copy where the address says", () => {
    expect(moments(1, true, 0.25)).toEqual([{ at: 0.25, label: "0.25" }]);
    expect(moments(1, false, 0.5)).toEqual([{ at: 0.5, label: "0.50" }]);
    expect(moments(1, true)).toEqual([{ at: 0, label: "0.00" }]);
  });

  it("go round a loop from a later start, and spread over what is left of a clip that plays once", () => {
    expect(moments(4, true, 0.5).map((m) => m.at)).toEqual([0.5, 0.75, 0, 0.25]);
    expect(moments(3, false, 0.5).map((m) => m.at)).toEqual([0.5, 0.75, 1]);
  });
});

describe("a strip's rows", () => {
  it("keep the copies in order, as many in each row as fit evenly", () => {
    expect(rowsOf([0, 1, 2, 3, 4, 5, 6, 7], 1)).toEqual([[0, 1, 2, 3, 4, 5, 6, 7]]);
    expect(rowsOf([0, 1, 2, 3, 4, 5, 6, 7], 2)).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6, 7],
    ]);
    expect(rowsOf([0, 1, 2, 3, 4], 2)).toEqual([
      [0, 1, 2],
      [3, 4],
    ]);
  });
});

describe("a strip's view", () => {
  it("stands the copies clear of the clip's stride from her side, and of her arms from in front", () => {
    expect(stripApart("run", "side")).toBeGreaterThan(stripApart("walk", "side"));
    expect(stripApart("run", "above")).toBe(stripApart("run", "side"));
    expect(stripApart("run", "front")).toBe(stripApart("idle", "back"));
    expect(stripApart("fall", "front")).toBeGreaterThan(stripApart("run", "front"));
  });

  it("frames the whole row, with room for the copies at its ends", () => {
    const frame = stripFrame({ show: "walk", from: "side", zoom: null }, 8, 1.15);
    expect(frame.apart).toBeCloseTo(stripApart("walk", "side") * 1.15);
    expect(frame.wide).toBeCloseTo(8 * frame.apart);
    expect(frame.tall).toBeGreaterThan(1.15);
    expect(frame.middle).toBeCloseTo(0.575);
  });

  it("looks closely at a part of one copy", () => {
    const head = stripFrame({ show: "idle", from: "front", zoom: "head" }, 1, 1.15);
    expect(head.tall).toBeLessThan(0.6);
    expect(head.middle + head.tall / 2).toBeGreaterThan(1.15);
    const feet = stripFrame({ show: "idle", from: "front", zoom: "feet" }, 1, 1.15);
    expect(feet.middle - feet.tall / 2).toBeLessThan(0);
  });

  it("has a long lens, no wider across than its limit however wide the picture", () => {
    const across = (aspect: number) => (2 * Math.atan(Math.tan((longLens(aspect) * Math.PI) / 360) * aspect) * 180) / Math.PI;
    expect(longLens(1)).toBe(LENS.tall);
    expect(across(1)).toBeLessThan(LENS.across);
    expect(across(2)).toBeCloseTo(LENS.across);
    expect(across(4)).toBeCloseTo(LENS.across);
    expect(longLens(4)).toBeLessThan(longLens(2));
  });

  it("stands back far enough for the wider of the two, the width or the height", () => {
    // A view of 90 degrees sees as far to each side of its middle as it stands back.
    expect(standBack(1, 2, 90, 1)).toBeCloseTo(1);
    expect(standBack(4, 2, 90, 1)).toBeCloseTo(2);
    expect(standBack(4, 2, 90, 2)).toBeCloseTo(1);
    // A long lens stands much further back for the same picture.
    expect(standBack(4, 2, 10, 2)).toBeGreaterThan(10);
  });

  it("turns her to the camera's side, and looks from the play camera's angle from above", () => {
    expect(stripView("front")).toEqual({ turn: 0, pitch: 0 });
    expect(stripView("side")).toEqual({ turn: Math.PI / 2, pitch: 0 });
    expect(stripView("back")).toEqual({ turn: Math.PI, pitch: 0 });
    const above = stripView("above");
    expect(above.turn).toBeCloseTo(-Math.atan2(ISO_OFFSET.x, ISO_OFFSET.z));
    expect((above.pitch * 180) / Math.PI).toBeGreaterThan(30);
    expect((above.pitch * 180) / Math.PI).toBeLessThan(45);
  });
});
