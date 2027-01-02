import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import type { WebGPURenderer } from "three/webgpu";
import { graphicsLost } from "../lost";
import { whenLost } from "./gpu/lost";

/**
 * Has the page loaded again if the browser takes the canvas's graphics away (../lost.ts). For the canvases of the
 * game: the developer pages stay as they are. When a canvas goes, this goes before React Three Fiber lets the
 * graphics go by itself. It stands beside the world and not in it, so that it is there while the models load.
 */
export function WatchGraphics() {
  const gl = useThree((s) => s.gl) as unknown as WebGPURenderer;
  useEffect(() => whenLost(gl, graphicsLost), [gl]);
  return null;
}
