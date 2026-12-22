import { useSyncExternalStore } from "react";
import { figureStore, type Choice } from "../lib/figure";

/** The figure in play, what she wears and how her body is made. Whoever reads it draws again when it changes. */
export function useFigure(): Choice {
  return useSyncExternalStore(figureStore.subscribe, figureStore.get, figureStore.get);
}
