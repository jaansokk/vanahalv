import { useGLTF } from "@react-three/drei";

function LoadModel({ url }: { url: string }) {
  useGLTF(url);
  return null;
}

/**
 * Loads every model in `urls`, holding the Suspense around it until all have, so play needs no
 * request. Each loads on its own, as the props and figures that show it ask for it: a model loaded
 * in a list is cached under the list, and a prop revealed later would load it again.
 */
export function LoadModels({ urls }: { urls: readonly string[] }) {
  // Start every load at once, then wait for each.
  for (const url of urls) useGLTF.preload(url);
  return (
    <>
      {urls.map((url) => (
        <LoadModel key={url} url={url} />
      ))}
    </>
  );
}
