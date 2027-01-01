import { useThree, type RootState } from "@react-three/fiber";
import { useAfterPhysicsStep, useBeforePhysicsStep } from "@react-three/rapier";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { headed, type Device } from "../../lib/bench/figures";
import { playReport, type Timed } from "../../lib/bench/play";
import { codeSpeed } from "../../lib/bench/speed";
import { trail } from "../../lib/bench/trail";
import { taken } from "../gpu/finish";
import { watchPictures } from "../gpu/pace";
import "./bench.css";
import { BENCH } from "./mode";

/** The canvas's state, once the world is in it. */
const canvas: { state: (() => RootState) | null } = { state: null };
/** What the physics has taken for the picture under way. */
const tally = { physics: 0, steps: 0 };
/** What the graphics have said was wrong. */
const trouble: string[] = [];

/** Where the browser keeps things between loads, if it lets the page have it. */
function shelf(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const steps = trail(shelf(), () => performance.now());
if (steps.before) trouble.push(`the load before this one was cut off. It had come to this: ${steps.before}`);
steps.mark("the page had begun");
window.addEventListener("pagehide", steps.rest);
document.addEventListener("visibilitychange", () => (document.hidden ? steps.rest() : steps.resume()));

/** How long play is timed for, in seconds. */
const SECONDS = 120;

export function Probe() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    canvas.state = get;
    steps.mark("the graphics were ready");
    const { device } = (get().gl as unknown as { backend: { device?: EventTarget & { lost: Promise<{ reason: string; message: string }> } } }).backend;
    const wrong = (e: Event) => void (trouble.length < 4 && trouble.push((e as Event & { error: Error }).error.message.slice(0, 200)));
    device?.addEventListener("uncapturederror", wrong);
    void device?.lost.then((e) => {
      if (e.reason === "destroyed") return;
      trouble.push(`the device was lost: ${e.message}`);
      steps.mark(`the graphics were lost (${e.message.slice(0, 120)})`);
    });
    return () => {
      canvas.state = null;
      device?.removeEventListener("uncapturederror", wrong);
    };
  }, [get]);
  return null;
}

/** Counts and times the physics' steps for each picture. */
export function Steps() {
  const from = useRef(0);
  useBeforePhysicsStep(() => {
    from.current = performance.now();
  });
  useAfterPhysicsStep(() => {
    tally.physics += performance.now() - from.current;
    tally.steps++;
  });
  return null;
}

/** Whether the world is there to be seen. */
const isOpen = (): boolean => document.querySelector<HTMLElement>(".level-world")?.dataset.open === "true";

/** Where Elli is, as the page says it. */
const placeNow = () => BENCH!.place ?? (document.querySelector(".level-place")?.textContent?.trim() || "where she stands");

function deviceNow(): Device {
  const params = new URLSearchParams(window.location.search);
  return {
    agent: navigator.userAgent,
    screen: `${window.innerWidth} × ${window.innerHeight} at ${window.devicePixelRatio}`,
    scheme: window.location.protocol.replace(":", ""),
    code: codeSpeed(() => performance.now()),
    when: new Date().toISOString().slice(0, 16).replace("T", " "),
    game: params.get("level") ?? "the regular game",
    // As index-BTXsn_Vy.js, or main.tsx on the dev server.
    build: document.querySelector<HTMLScriptElement>("script[type=module][src]")?.src.split("/").at(-1)?.replace(/[.?].*$/, "") ?? "unknown",
  };
}


type Now = { at: "waiting" } | { at: "ready" } | { at: "running"; left: number } | { at: "done"; report: string; copied: boolean };

/** The measuring mode's own corner of the page: a button, then the time left, then the report. Play goes on beside it. */
export function Panel() {
  const [now, setNow] = useState<Now>({ at: "waiting" });
  const [rate, setRate] = useState<number | null>(null);
  const text = useRef<HTMLPreElement>(null);
  const run = useRef<{ from: number; pictures: Timed[]; flickers: number[] } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!canvas.state || !isOpen()) return;
      window.clearInterval(timer);
      steps.mark("the level was open");
      setNow({ at: "ready" });
    }, 50);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let [count, since] = [0, performance.now()];
    return watchPictures((shown) => {
      const picture = { ...shown, ...tally };
      Object.assign(tally, { physics: 0, steps: 0 });
      count++;
      const timed = run.current;
      timed?.pictures.push(picture);
      if (shown.at - since < 1000) return;
      setRate(Math.round((count * 1000) / (shown.at - since)));
      [count, since] = [0, shown.at];
      if (!timed) return;
      const left = Math.ceil(SECONDS - (shown.at - timed.from) / 1000);
      if (left > 0) return setNow({ at: "running", left });
      run.current = null;
      const { gl } = canvas.state!();
      const { domElement, backend } = gl as unknown as { domElement: HTMLCanvasElement; backend: { isWebGPUBackend?: boolean } };
      const report = playReport({ ...timed, place: placeNow(), size: [domElement.width, domElement.height], by: backend.isWebGPUBackend ? "WebGPU" : "WebGL 2", ...taken, trouble });
      setNow({ at: "done", report: headed(deviceNow(), report), copied: false });
    });
  }, []);

  const start = () => {
    run.current = { from: performance.now(), pictures: [], flickers: [] };
    setNow({ at: "running", left: SECONDS });
  };
  const copy = async () => {
    if (now.at !== "done") return;
    const copied = await navigator.clipboard?.writeText(now.report).then(() => true, () => false);
    // Where the browser won't copy, the report is selected, to be copied by hand.
    if (!copied && text.current) window.getSelection()?.selectAllChildren(text.current);
    setNow({ ...now, copied: copied === true });
  };

  if (now.at === "waiting") return null;
  return createPortal(
    <div className="bench" data-bench data-at={now.at}>
      {now.at === "ready" && steps.before && <p>The load before this one was cut off. It had come to this: {steps.before}</p>}
      {now.at !== "done" && (
        <div className="bench-plans">
          <output>{rate ?? "–"} a second</output>
          {now.at === "ready" ? (
            <button type="button" onClick={start}>
              Time two minutes of play
            </button>
          ) : (
            <>
              <output>{now.left} s left</output>
              <button type="button" onClick={() => run.current?.flickers.push(performance.now() - run.current.from)}>
                It flickered
              </button>
            </>
          )}
        </div>
      )}
      {now.at === "done" && (
        <>
          <div className="bench-actions">
            <button type="button" onClick={() => void copy()}>
              {now.copied ? "Copied" : "Copy"}
            </button>
            <button type="button" onClick={() => setNow({ at: "ready" })}>
              Close
            </button>
          </div>
          <pre ref={text}>{now.report}</pre>
        </>
      )}
    </div>,
    document.body,
  );
}
