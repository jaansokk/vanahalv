import { addEffect, useThree, type RootState } from "@react-three/fiber";
import { useAfterPhysicsStep, useBeforePhysicsStep } from "@react-three/rapier";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { headed, reportOf, type Device, type PlaceResult } from "../../lib/bench/figures";
import { PLANS, plansReport } from "../../lib/bench/plans";
import { codeSpeed } from "../../lib/bench/speed";
import type { Kept } from "../../lib/bench/options";
import "./bench.css";
import { BENCH, KEPT_KEY } from "./mode";
import { EACH_MS, REST_MS, measure, stageOf, timePlans, type Doing, type Stage } from "./run";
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

/** The frames a second over the last second, for a person to see while playing. */
function Rate() {
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => {
    let [count, from] = [0, performance.now()];
    return addEffect(() => {
      count++;
      const now = performance.now();
      if (now - from < 1000) return;
      setRate(Math.round((count * 1000) / (now - from)));
      [count, from] = [0, now];
    });
  }, []);
  return <output>{rate ?? "–"} a second</output>;
}

type Now = { at: "waiting" } | { at: "ready"; note: string | null } | { at: "running"; doing: Doing } | { at: "done"; report: string; copied: boolean };

/** The measuring mode's own corner of the page: a button, then what it is doing, then the report. */
export function Panel() {
  const { options, kept, place } = BENCH!;
  const [now, setNow] = useState<Now>({ at: "waiting" });
  const opened = useRef<number | null>(null);
  const text = useRef<HTMLPreElement>(null);
  const stage = useRef<Stage | null>(null);
  const [plan, setPlan] = useState("now");

  /** Runs one of the two runs, with the screen kept on where the browser lets it. */
  const run = useCallback(async (of: (stage: Stage, say: (doing: Doing) => void) => Promise<string | null>) => {
    if (!stage.current) return;
    setPlan("now");
    const awake = await navigator.wakeLock?.request("screen").catch(() => null);
    try {
      const report = await of(stage.current, (doing) => setNow({ at: "running", doing }));
      if (report !== null) setNow({ at: "done", report, copied: false });
      // The opening is long past when it is measured again without a reload.
      opened.current = null;
    } catch (e) {
      if (!(e instanceof Stopped)) console.error("The measuring stopped", e);
      setNow({ at: "ready", note: e instanceof Stopped ? "Play stopped while it was being measured. Close the menu and keep the page in front." : "The measuring failed. The console says why." });
    } finally {
      void awake?.release();
    }
  }, []);

  const start = useCallback(
    () =>
      run(async (on, say) => {
        const first = await measure(on, say, { place: place ?? placeNow(), view: viewNow(), opened: opened.current });
        const results: PlaceResult[] = [...kept, first];
        if (results.length < options.places.length) {
          window.sessionStorage.setItem(KEPT_KEY, JSON.stringify({ search: window.location.search, results } satisfies Kept));
          window.location.reload();
          return null;
        }
        window.sessionStorage.removeItem(KEPT_KEY);
        return reportOf(deviceNow(), results);
      }),
    [run, kept, options, place],
  );

  const startPlans = () =>
    run(async (on, say) => {
      const where = { place: place ?? placeNow(), view: viewNow() };
      const timed = await timePlans(on, say);
      return headed(deviceNow(), [plansReport({ ...where, each: EACH_MS, rest: REST_MS, timed })]);
    });

  const choose = (id: string) => {
    stage.current?.only(PLANS.find((p) => p.id === id)!.changes);
    setPlan(id);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!canvas.state || !isOpen()) return;
      window.clearInterval(timer);
      opened.current = performance.now();
      stage.current = stageOf(canvas.state);
      // A run over several places goes on by itself after its first.
      if (kept.length > 0) window.setTimeout(() => void start(), 2000);
      else setNow({ at: "ready", note: null });
    }, 50);
    return () => {
      window.clearInterval(timer);
      stage.current?.stop();
      stage.current = null;
    };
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
        <>
          <div className="bench-plans" role="group" aria-label="Play with">
            {[...PLANS].sort((a, b) => a.label.localeCompare(b.label)).map((p) => (
              <button key={p.id} type="button" title={p.says} aria-pressed={plan === p.id} onClick={() => choose(p.id)}>
                {p.label}
              </button>
            ))}
            <Rate />
          </div>
          <button type="button" onClick={() => void start()}>
            {options.places.length > 1 ? `Measure ${options.places.length} places` : "Measure here"}
          </button>
          <button type="button" onClick={() => void startPlans()}>
            Time the plans
          </button>
        </>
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
