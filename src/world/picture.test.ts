import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyPicture, loadPicture } from "./picture";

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
    const texture = emptyPicture();
    loadPicture(texture, "far.jpg", loaded, failed);
    expect(texture.version).toBe(0);
    await settled();
    expect(decode).toHaveBeenCalledWith("a file", { imageOrientation: "flipY" });
    expect([texture.image, texture.flipY, texture.version]).toEqual([picture, false, 1]);
    expect([loaded.mock.calls.length, failed.mock.calls.length, picture.close.mock.calls.length]).toEqual([1, 0, 0]);
    texture.onUpdate!(texture);
    expect(picture.close).toHaveBeenCalledOnce();
  });

  it("isn't even decoded if nobody wants it any more as it comes", async () => {
    const loaded = vi.fn();
    const decode = has(bitmap());
    loadPicture(emptyPicture(), "far.jpg", loaded, vi.fn())();
    await settled();
    expect(decode).not.toHaveBeenCalled();
    expect(loaded).not.toHaveBeenCalled();
  });

  it("is there for what is mounted again after it was let go of, before it came or after", async () => {
    const [texture, loaded] = [emptyPicture(), vi.fn()];
    has(bitmap());
    loadPicture(texture, "far.jpg", vi.fn(), vi.fn())();
    const letGo = loadPicture(texture, "far.jpg", loaded, vi.fn());
    await settled();
    expect(loaded).toHaveBeenCalledOnce();
    const first = texture.image as ReturnType<typeof bitmap>;
    letGo();
    expect([first.close.mock.calls.length, texture.image]).toEqual([1, null]);
    const again = bitmap();
    has(again);
    loadPicture(texture, "far.jpg", vi.fn(), vi.fn());
    await settled();
    expect(texture.image).toBe(again);
    expect(again.close).not.toHaveBeenCalled();
  });

  it("says so if it can't be had", async () => {
    const [loaded, failed] = [vi.fn(), vi.fn()];
    has(null);
    loadPicture(emptyPicture(), "far.jpg", loaded, failed);
    await settled();
    expect([loaded.mock.calls.length, failed.mock.calls.length]).toEqual([0, 1]);
  });
});
