import { Texture } from "three";

/** What a picture will be drawn from, with nothing in it yet. */
export function emptyPicture(): Texture {
  const texture = new Texture();
  // Turned over as it is decoded: WebGL 2 can't turn over one that is decoded already.
  texture.flipY = false;
  return texture;
}

/**
 * Loads the picture at `url` into `texture`, and decodes it aside. One that comes during play as an `<img>` is
 * decoded as it is first drawn, and play stands still for it. It is let go of once the chip has it.
 *
 * Call this as what shows it is mounted, and the function it returns as that goes. Not while React renders: what
 * it renders and throws away would leave its pictures decoded behind it, and what it mounts twice, as it does in
 * development, would be left with one that is let go of.
 */
export function loadPicture(texture: Texture, url: string, onLoaded: () => void, onFailed: () => void): () => void {
  let wanted = true;
  let picture: ImageBitmap | null = null;
  fetch(url)
    .then((answer) => answer.blob())
    .then((file) => (wanted ? createImageBitmap(file, { imageOrientation: "flipY" }) : null))
    .then((decoded) => {
      if (!wanted || !decoded) return decoded?.close();
      picture = decoded;
      texture.image = decoded;
      texture.onUpdate = () => decoded.close();
      texture.needsUpdate = true;
      onLoaded();
    })
    .catch(() => wanted && onFailed());
  return () => {
    wanted = false;
    picture?.close();
    texture.onUpdate = null;
    texture.image = null;
    texture.dispose();
  };
}
