import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { WebGPURenderer } from "three/webgpu";
import { live, type Preset } from "../lib/atmosphere";
import { graphicsLost, isLost } from "../lost";
import { BENCH } from "./bench/mode";
import { Finish, drawn, grade } from "./gpu/finish";
import { play } from "./gpu/pace";
import { ripple } from "./water";

const wrong = (e: unknown) => console.error("A picture went wrong", e);

/**
 * Draws the scene, with bloom for fire and moon, filmic tone mapping, a light grade, vignette and grain
 * (./gpu/finish.ts). The bloom and the grade follow the live atmosphere, eased with the light, or stay at a
 * fixed `preset`'s, as in the asset gallery. The light on open water, wherever there is any, moves on with them.
 *
 * With `plays` it also sets the pace of play (./gpu/pace.ts), and the canvas's own loop has to be off
 * (`frameloop="never"`): while it is true the pictures follow one another, and while it is false the last one stays.
 */
export function Effects({ preset, plays }: { preset?: Preset; plays?: boolean }) {
  const gl = useThree((s) => s.gl) as unknown as WebGPURenderer;
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const get = useThree((s) => s.get);
  const finish = useMemo(() => new Finish(gl, scene, camera), [gl, scene, camera]);
  useEffect(() => () => finish.dispose(), [finish]);
  const pacing = useRef(false);

  useFrame((state) => {
    const p = preset ?? live;
    ripple(state.clock.elapsedTime, p);
    grade.bloom.value = p.bloom;
    grade.saturation.value = p.saturation;
    grade.contrast.value = p.contrast;
    grade.time.value = state.clock.elapsedTime;
  });
  // After everything has moved. Where play has a pace, the picture is drawn in its own time.
  useFrame(() => {
    if (pacing.current) return;
    try {
      finish.now();
    } catch (e) {
      // While the game stands still, React draws it, and would take the whole page away for an error.
      wrong(e);
    }
  }, 1);

  useEffect(() => {
    if (!plays) return;
    pacing.current = true;
    const stop = play({
      draw: () => finish.draw(),
      drawn: () => drawn(gl),
      show: () => finish.show(),
      work: (seconds) => {
        if (isLost()) return;
        const state = get();
        state.advance(state.clock.elapsedTime + seconds);
      },
      refresh: () => new Promise(requestAnimationFrame),
      now: () => performance.now(),
      everySecond: (tick) => {
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
      },
      wrong,
      gone: graphicsLost,
      apart: BENCH?.options.cap ? 1000 / BENCH.options.cap : 0,
    });
    return () => {
      stop();
      pacing.current = false;
    };
  }, [plays, finish, gl, get]);
  return null;
}
