import { Texture } from "three";

/**
 * The picture at `url`, decoded aside while it loads. One that comes during play as an `<img>` is decoded as it
 * is first drawn, and play stands still for it. It is let go of once the chip has it.
 */
export function loadPicture(url: string, onLoaded: () => void, onFailed: () => void): Texture {
  const texture = new Texture();
  // Turned over as it is decoded: WebGL 2 can't turn over one that is decoded already.
  texture.flipY = false;
  let gone = false;
  texture.addEventListener("dispose", () => (gone = true));
  fetch(url)
    .then((answer) => answer.blob())
    .then((file) => createImageBitmap(file, { imageOrientation: "flipY" }))
    .then((picture) => {
      if (gone) return picture.close();
      texture.image = picture;
      texture.onUpdate = () => picture.close();
      texture.needsUpdate = true;
      onLoaded();
    })
    .catch(() => gone || onFailed());
  return texture;
}
