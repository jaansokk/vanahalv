import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPicture } from "./picture";

const bitmap = () => ({ width: 3, height: 2, close: vi.fn() });
const settled = () => new Promise((ok) => setTimeout(ok));

/** The network has a picture, which decodes to `picture`, or to nothing. */
function has(picture: ReturnType<typeof bitmap> | null) {
  vi.stubGlobal("fetch", () => Promise.resolve({ blob: () => Promise.resolve("a file") }));
  const decode = vi.fn(() => (picture ? Promise.resolve(picture) : Promise.reject(new Error("no picture"))));
  vi.stubGlobal("createImageBitmap", decode);
  return decode;
}

describe("a picture that comes during play", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is decoded and turned over before it is drawn, and let go of once the chip has it", async () => {
    const [picture, loaded, failed] = [bitmap(), vi.fn(), vi.fn()];
    const decode = has(picture);
    const texture = loadPicture("far.jpg", loaded, failed);
    expect(texture.version).toBe(0);
    await settled();
    expect(decode).toHaveBeenCalledWith("a file", { imageOrientation: "flipY" });
    expect([texture.image, texture.flipY, texture.version]).toEqual([picture, false, 1]);
    expect([loaded.mock.calls.length, failed.mock.calls.length, picture.close.mock.calls.length]).toEqual([1, 0, 0]);
    texture.onUpdate!(texture);
    expect(picture.close).toHaveBeenCalledOnce();
  });

  it("is let go of at once if nobody wants it any more", async () => {
    const [picture, loaded] = [bitmap(), vi.fn()];
    has(picture);
    loadPicture("far.jpg", loaded, vi.fn()).dispose();
    await settled();
    expect(picture.close).toHaveBeenCalledOnce();
    expect(loaded).not.toHaveBeenCalled();
  });

  it("says so if it can't be had", async () => {
    const [loaded, failed] = [vi.fn(), vi.fn()];
    has(null);
    loadPicture("far.jpg", loaded, failed);
    await settled();
    expect([loaded.mock.calls.length, failed.mock.calls.length]).toEqual([0, 1]);
  });
});
