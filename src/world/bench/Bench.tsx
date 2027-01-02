import { useThree, type RootState } from "@react-three/fiber";
import { useAfterPhysicsStep, useBeforePhysicsStep } from "@react-three/rapier";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { headed, openedIn, type Device } from "../../lib/bench/figures";
import { playReport, type Timed } from "../../lib/bench/play";
import { codeSpeed } from "../../lib/bench/speed";
import { trail } from "../../lib/bench/trail";
import { SLOTS, SLOT_MS, WEIGHS_MS, weighReport, type Weighed } from "../../lib/bench/weigh";
import { taken } from "../gpu/finish";
import { watchPictures } from "../gpu/pace";
import { needsHelpers } from "../gpu/sideBySide";
import "./bench.css";
import { BENCH } from "./mode";
import { without } from "./without";

/** The canvas's state, once the world is in it. */
const canvas: { state: (() => RootState) | null } = { state: null };
/** What the physics has taken for the picture under way. */
const tally = { physics: 0, steps: 0 };
/** The shaders made since the page began, when, and whether the veil of the regular game hid the world just then. */
const shaders: { name: string; at: number; veiled: boolean }[] = [];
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

/** What this needs of three's own. */
interface Backend {
  device?: EventTarget & { lost: Promise<{ reason: string; message: string }> };
  createRenderPipeline(drawn: { material: { name: string; type: string } }, ...rest: unknown[]): void;
}

export function Probe() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    canvas.state = get;
    steps.mark("the graphics were ready");
    const { backend } = get().gl as unknown as { backend: Backend };
    const { device } = backend;
    const make = backend.createRenderPipeline;
    backend.createRenderPipeline = function (drawn, ...rest) {
      const { name, type } = drawn.material;
      shaders.push({ name: name || type, at: performance.now(), veiled: isVeiled() });
      make.call(this, drawn, ...rest);
    };
    const wrong = (e: Event) => void (trouble.length < 4 && trouble.push((e as Event & { error: Error }).error.message.slice(0, 200)));
    device?.addEventListener("uncapturederror", wrong);
    void device?.lost.then((e) => {
      if (e.reason === "destroyed") return;
      trouble.push(`the device was lost: ${e.message}`);
      steps.mark(`the graphics were lost (${e.message.slice(0, 120)})`);
    });
    return () => {
      canvas.state = null;
      backend.createRenderPipeline = make;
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

/**
 * Whether the veil between two scenes of the regular game (../../ui/MoveVeil.tsx) hides the world, as it doesn't
 * while it comes and goes. The next scene is put together as its fade should be over, when it may have a hair left.
 */
function isVeiled(): boolean {
  const veil = document.querySelector(".move");
  return veil !== null && Number(getComputedStyle(veil).opacity) > 0.9;
}

/** When the world was first there to be seen, in ms from the page's beginning. */
let openAt: number | null = null;
/** That, and what the address asked for about it, as far as it does anything here. */
function opened(): Device["opened"] {
  if (openAt === null) return undefined;
  const { cold, pages } = BENCH!.options;
  const webgpu = drawnBy() === "WebGPU";
  return { ms: openAt, cold: cold && webgpu, pages: webgpu && needsHelpers() ? pages : null };
}

const drawnBy = (): string => ((canvas.state!().gl as unknown as { backend: { isWebGPUBackend?: boolean } }).backend.isWebGPUBackend ? "WebGPU" : "WebGL 2");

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
    opened: opened(),
  };
}


type Now = { at: "waiting" } | { at: "ready" } | { at: "running"; left: number } | { at: "weighing"; left: number } | { at: "done"; report: string; copied: boolean };

/** The measuring mode's own corner of the page: a button, then the time left, then the report. Play goes on beside it. */
export function Panel() {
  const [now, setNow] = useState<Now>({ at: "waiting" });
  const [rate, setRate] = useState<number | null>(null);
  const text = useRef<HTMLPreElement>(null);
  const run = useRef<{ from: number; pictures: Timed[]; flickers: number[] } | null>(null);
  const weigh = useRef<{ from: number; pictures: Weighed[]; slot: number; undo: () => void } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!canvas.state || !isOpen()) return;
      window.clearInterval(timer);
      openAt = performance.now();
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
      const weighing = weigh.current;
      if (weighing) {
        const at = shown.at - weighing.from;
        weighing.pictures.push({ at, chip: shown.work + shown.rest, work: shown.work, ...taken });
        const slot = Math.floor(at / SLOT_MS);
        if (slot !== weighing.slot) {
          weighing.slot = slot;
          weighing.undo();
          const what = SLOTS[slot];
          weighing.undo = what ? without(canvas.state!(), what) : () => {};
        }
        if (slot >= SLOTS.length) {
          weigh.current = null;
          return setNow({ at: "done", report: headed(deviceNow(), weighReport({ place: placeNow(), by: drawnBy(), pictures: weighing.pictures, trouble })), copied: false });
        }
      }
      const timed = run.current;
      timed?.pictures.push(picture);
      if (shown.at - since < 1000) return;
      setRate(Math.round((count * 1000) / (shown.at - since)));
      [count, since] = [0, shown.at];
      if (weighing) return setNow({ at: "weighing", left: Math.ceil((WEIGHS_MS - shown.at + weighing.from) / 1000) });
      if (!timed) return;
      const left = Math.ceil(SECONDS - (shown.at - timed.from) / 1000);
      if (left > 0) return setNow({ at: "running", left });
      run.current = null;
      const { gl } = canvas.state!();
      const { domElement } = gl;
      const report = playReport({ ...timed, place: placeNow(), size: [domElement.width, domElement.height], by: drawnBy(), ...taken, trouble, shaders: shaders.filter((s) => s.at > timed.from) });
      setNow({ at: "done", report: headed(deviceNow(), report), copied: false });
    });
  }, []);

  const start = () => {
    run.current = { from: performance.now(), pictures: [], flickers: [] };
    setNow({ at: "running", left: SECONDS });
  };
  const startWeighing = () => {
    weigh.current = { from: performance.now(), pictures: [], slot: 0, undo: () => {} };
    setNow({ at: "weighing", left: Math.ceil(WEIGHS_MS / 1000) });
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
      {now.at === "ready" && opened() && <p>{openedIn(opened()!)}</p>}
      {now.at !== "done" && (
        <div className="bench-plans">
          <output>{rate ?? "–"} a second</output>
          {now.at === "ready" ? (
            <>
              <button type="button" onClick={start}>
                Time two minutes of play
              </button>
              <button type="button" onClick={startWeighing}>
                Weigh its parts
              </button>
            </>
          ) : now.at === "weighing" ? (
            <output>Stand still. {now.left} s left</output>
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
