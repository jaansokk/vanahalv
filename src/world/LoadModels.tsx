import { useGLTF } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { startTransition, Suspense, useEffect, useState, type ReactNode } from "react";
import bodyUrl from "../../assets/elli/elli-body.glb?url";
import clipsUrl from "../../assets/elli/elli-clips.glb?url";
import hairUrl from "../../assets/elli/elli-hair-buns.glb?url";
import { ModelBoundary } from "./ModelBoundary";

/** What Elli, and everybody made on her skeleton, asks for in every level (./Elli.tsx, ./made/Person.tsx). */
const HERS = [bodyUrl, clipsUrl, hairUrl];

function LoadModel({ url }: { url: string }) {
  useGLTF(url);
  return null;
}

/** Tells once it is there itself, and so is all that loads beside it. */
function Here({ onHere }: { onHere: () => void }) {
  useEffect(onHere, [onHere]);
  return null;
}

interface LoadModelsProps {
  urls: readonly string[];
  onFailed?: (url: string) => void;
  /** What to get done while they load, one after another: what the world would ask for as it is made, and is kept. */
  meanwhile?: () => (() => void)[];
  children?: ReactNode;
}

/**
 * Loads every model in `urls`, holding back the world, `children`, until all have, so play needs no
 * request. Each loads on its own, as the props and figures that show it ask for it: a model loaded
 * in a list is cached under the list, and a prop revealed later would load it again. With
 * `onFailed`, a model that can't be loaded is reported, by its URL, rather than stopping the rest.
 *
 * The world isn't made before that. In one `Suspense` with what it waits for, React would make all of it
 * while that loads, throw it away, and make it once more: in "Room for six" that was 3 s of 13 on a Mac.
 * So all that anything in it waits for is waited for here, its physics too.
 */
export function LoadModels({ urls, onFailed, meanwhile, children }: LoadModelsProps) {
  const [here, setHere] = useState(false);
  // In slices, so that the page isn't held up for all of it at once.
  const [onHere] = useState(() => () => startTransition(() => setHere(true)));
  useEffect(() => {
    if (here) return;
    const works = meanwhile?.() ?? [];
    // Each by itself, so that what has loaded is taken in between two.
    const next = () => {
      works.shift()?.();
      if (works.length > 0) timer = window.setTimeout(next);
    };
    let timer = window.setTimeout(next);
    return () => window.clearTimeout(timer);
  }, [here, meanwhile]);
  // Start every load at once, then wait for each.
  for (const url of [...HERS, ...urls]) useGLTF.preload(url);
  return (
    <>
      <Suspense fallback={null}>
        {HERS.map((url) => (
          <LoadModel key={url} url={url} />
        ))}
        {urls.map((url) =>
          onFailed ? (
            <ModelBoundary key={url} id={url} fallback={null} onError={() => onFailed(url)}>
              <LoadModel url={url} />
            </ModelBoundary>
          ) : (
            <LoadModel key={url} url={url} />
          ),
        )}
        {!here && <Physics>{null}</Physics>}
        <Here onHere={onHere} />
      </Suspense>
      {here && <Suspense fallback={null}>{children}</Suspense>}
    </>
  );
}
