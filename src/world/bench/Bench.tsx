import { useThree, type RootState } from "@react-three/fiber";
import { useAfterPhysicsStep, useBeforePhysicsStep } from "@react-three/rapier";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { reportOf, type Device, type PlaceResult } from "../../lib/bench/figures";
import { codeSpeed } from "../../lib/bench/speed";
import type { Kept } from "../../lib/bench/options";
import "./bench.css";
import { BENCH, KEPT_KEY } from "./mode";
import { measure, type Doing } from "./run";
import { Stopped, tally } from "./watch";

/** The canvas's state, once the world is in it. */
const canvas: { state: (() => RootState) | null } = { state: null };

export function Probe() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    canvas.state = get;
    return () => {
      canvas.state = null;
    };
  }, [get]);
  return null;
}

/** Counts and times the physics' steps in each frame. */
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

/** Whether the world is there to be seen: a level says so, and the regular game is once it has drawn for a while. */
function isOpen(): boolean {
  const level = document.querySelector<HTMLElement>(".level-world");
  if (level) return level.dataset.open === "true";
  return (canvas.state?.().gl.info.render.frame ?? 0) > 60;
}

/** Where Elli is, as the page says it. */
const placeNow = () => document.querySelector(".level-place")?.textContent?.trim() || "here";
/** The view the camera has: the isometric one looks down, and the side one nearly level. */
const viewNow = () => ((canvas.state?.().camera.matrixWorld.elements[9] ?? 0) > 0.3 ? "isometric" : "side");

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

type Now = { at: "waiting" } | { at: "ready"; note: string | null } | { at: "running"; doing: Doing } | { at: "done"; report: string; copied: boolean };

/** The measuring mode's own corner of the page: a button, then what it is doing, then the report. */
export function Panel() {
  const { options, kept, place } = BENCH!;
  const [now, setNow] = useState<Now>({ at: "waiting" });
  const opened = useRef<number | null>(null);
  const text = useRef<HTMLPreElement>(null);

  const start = useCallback(async () => {
    const state = canvas.state;
    if (!state) return;
    // The screen stays on while it measures, where the browser lets it.
    const awake = await navigator.wakeLock?.request("screen").catch(() => null);
    try {
      const first = await measure(state, (doing) => setNow({ at: "running", doing }), { place: place ?? placeNow(), view: viewNow(), opened: opened.current });
      const results: PlaceResult[] = [...kept, first];
      if (results.length < options.places.length) {
        window.sessionStorage.setItem(KEPT_KEY, JSON.stringify({ search: window.location.search, results } satisfies Kept));
        window.location.reload();
        return;
      }
      window.sessionStorage.removeItem(KEPT_KEY);
      // Measured again without a reload, the opening is long past.
      opened.current = null;
      setNow({ at: "done", report: reportOf(deviceNow(), results), copied: false });
    } catch (e) {
      if (!(e instanceof Stopped)) console.error("The measuring stopped", e);
      setNow({ at: "ready", note: e instanceof Stopped ? "Play stopped while it was being measured. Close the menu and keep the page in front." : "The measuring failed. The console says why." });
    } finally {
      void awake?.release();
    }
  }, [kept, options, place]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!canvas.state || !isOpen()) return;
      window.clearInterval(timer);
      opened.current = performance.now();
      // A run over several places goes on by itself after its first.
      if (kept.length > 0) window.setTimeout(() => void start(), 2000);
      else setNow({ at: "ready", note: null });
    }, 50);
    return () => window.clearInterval(timer);
  }, [kept, start]);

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
      {now.at === "ready" && (
        <button type="button" onClick={() => void start()}>
          {options.places.length > 0 ? `Measure ${options.places.length === 1 ? "this place" : `${options.places.length} places`}` : "Measure here"}
        </button>
      )}
      {now.at === "ready" && now.note && <p>{now.note}</p>}
      {now.at === "running" && (
        <p>
          {options.places.length > 1 && `Place ${kept.length + 1} of ${options.places.length}. `}
          {now.doing.step} of {now.doing.of}: {now.doing.label}. Leave the page as it is.
        </p>
      )}
      {now.at === "done" && (
        <>
          <div className="bench-actions">
            <button type="button" onClick={() => void copy()}>
              {now.copied ? "Copied" : "Copy"}
            </button>
            <button type="button" onClick={() => setNow({ at: "ready", note: null })}>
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
