import { useGLTF } from "@react-three/drei";
import { ModelBoundary } from "./ModelBoundary";

function LoadModel({ url }: { url: string }) {
  useGLTF(url);
  return null;
}

/**
 * Loads every model in `urls`, holding the Suspense around it until all have, so play needs no
 * request. Each loads on its own, as the props and figures that show it ask for it: a model loaded
 * in a list is cached under the list, and a prop revealed later would load it again. With
 * `onFailed`, a model that can't be loaded is reported, by its URL, rather than stopping the rest.
 */
export function LoadModels({ urls, onFailed }: { urls: readonly string[]; onFailed?: (url: string) => void }) {
  // Start every load at once, then wait for each.
  for (const url of urls) useGLTF.preload(url);
  return (
    <>
      {urls.map((url) =>
        onFailed ? (
          <ModelBoundary key={url} id={url} fallback={null} onError={() => onFailed(url)}>
            <LoadModel url={url} />
          </ModelBoundary>
        ) : (
          <LoadModel key={url} url={url} />
        ),
      )}
    </>
  );
}
