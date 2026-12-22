import { useSyncExternalStore } from "react";
import { figureStore, type Choice } from "../lib/figure";

/** The figure in play, what she wears and how full her body is. Whoever reads it draws again when it changes. */
export function useFigure(): Choice {
  return useSyncExternalStore(figureStore.subscribe, figureStore.get, figureStore.get);
}
