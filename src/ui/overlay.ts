import { useEffect, useLayoutEffect, useRef } from "react";
import { createOverlays } from "../lib/overlays";

/** The overlays open over the game, which Esc closes, the newest first, before it opens the menu. */
export const overlays = createOverlays();

/** Puts an overlay on the list while it is shown, so that Esc closes it with `onClose`. */
export function useOverlay(onClose: () => void) {
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  useEffect(() => overlays.add(() => close.current()), []);
}
