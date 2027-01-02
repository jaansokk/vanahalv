import { useEffect } from "react";

let awaited = 0;

/** For the fallback of a `Suspense` round a model: while it shows, the model is still on its way. */
export function Awaited() {
  useEffect(() => {
    awaited++;
    return () => void awaited--;
  }, []);
  return null;
}

/** Whether every model that the world is waiting for has come, or has failed to. */
export const allHere = (): boolean => awaited === 0;
