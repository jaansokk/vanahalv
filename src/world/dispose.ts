import { useEffect } from "react";

/** Something that holds GPU memory until it is disposed, such as a geometry or a material. */
interface Disposable {
  dispose(): void;
}

/**
 * Disposes the geometries and materials a component made, when it unmounts or makes new ones.
 * React Three Fiber disposes what it creates from JSX, but not what is handed to a mesh as a prop.
 * Pass a memoised list. Shared textures are left alone: disposing a material keeps its maps.
 */
export function useDispose(items: readonly (Disposable | null | undefined)[]) {
  useEffect(
    () => () => {
      for (const item of items) item?.dispose();
    },
    [items],
  );
}
