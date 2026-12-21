import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const loaded: unknown[] = [];
const preloaded: unknown[] = [];
vi.mock("@react-three/drei", () => {
  const useGLTF = (url: unknown) => {
    loaded.push(url);
    return {};
  };
  useGLTF.preload = (url: unknown) => preloaded.push(url);
  return { useGLTF };
});

const { LoadModels } = await import("./LoadModels");

describe("LoadModels", () => {
  it("loads each model under its own URL, as the prop that later shows it asks for it", () => {
    // A model loaded within a list is cached under the list, so revealing a prop during play would
    // load its model again.
    renderToString(<LoadModels urls={["/a.glb", "/b.glb"]} />);
    expect(preloaded).toEqual(["/a.glb", "/b.glb"]);
    expect(loaded).toEqual(["/a.glb", "/b.glb"]);
  });
});
