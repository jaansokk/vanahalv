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
const { ModelBoundary } = await import("./ModelBoundary");

describe("LoadModels", () => {
  it("loads each model under its own URL, as the prop that later shows it asks for it", () => {
    // A model loaded within a list is cached under the list, so revealing a prop during play would
    // load its model again.
    renderToString(<LoadModels urls={["/a.glb", "/b.glb"]} />);
    expect(preloaded).toEqual(["/a.glb", "/b.glb"]);
    expect(loaded).toEqual(["/a.glb", "/b.glb"]);
  });

  it("still loads each model under its own URL when it reports the ones that fail", () => {
    loaded.length = 0;
    preloaded.length = 0;
    renderToString(<LoadModels urls={["/a.glb", "/b.glb"]} onFailed={() => {}} />);
    expect(preloaded).toEqual(["/a.glb", "/b.glb"]);
    expect(loaded).toEqual(["/a.glb", "/b.glb"]);
  });

  it("tells a level once a model can't be loaded, so a room that needs it closes, and shows nothing in its place", () => {
    const failed: string[] = [];
    const boundary = new ModelBoundary({ id: "/oven.glb", fallback: null, children: null, onError: () => failed.push("/oven.glb") });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(ModelBoundary.getDerivedStateFromError()).toEqual({ failed: true });
    boundary.componentDidCatch(new Error("Could not load /oven.glb"));
    error.mockRestore();
    expect(failed).toEqual(["/oven.glb"]);
    boundary.state = { failed: true };
    expect(boundary.render()).toBeNull();
  });
});
