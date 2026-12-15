import { useEffect } from "react";
import { DreamOpening, QuestSidebar } from "./components/Quest";
import { Scene } from "./components/Scene";
import { useGame } from "./store";

export default function App() {
  const { view, status, error, begin, restart, end } = useGame();

  useEffect(() => {
    void begin(new URLSearchParams(window.location.search));
  }, [begin]);

  const canGiveUp = view && !view.over && (view.phase === "dream" || view.goal);
  const hasSidebar = view && (view.walk || view.survey);
  return (
    <div className={`mx-auto px-4 py-6 sm:py-10 ${hasSidebar ? "max-w-2xl lg:max-w-5xl" : "max-w-2xl"}`}>
      <header className="mb-6 flex items-center justify-between gap-4">
        <p className="text-sm font-semibold tracking-wide">
          Vanahalv <span className="font-normal text-muted">· text prototype</span>
        </p>
        <button
          type="button"
          disabled={status !== "idle"}
          onClick={() => void (canGiveUp ? end() : restart())}
          className="text-sm underline text-muted disabled:opacity-50"
        >
          {canGiveUp ? "Give up" : "New session"}
        </button>
      </header>

      {error && (
        <p role="alert" className="mb-4 rounded-md border border-accent/40 bg-white p-3 text-sm text-accent">
          {error}
        </p>
      )}
      {view?.over && (
        <p role="status" className="mb-4 rounded-md bg-white p-3 text-sm">{view.over}</p>
      )}

      {status === "loading" && <p role="status" className="text-muted">Preparing your search…</p>}
      {status === "travelling" && <p role="status" className="mb-4 text-muted">Finding the next tale…</p>}
      {status === "working" && view?.phase === "dream" && (
        <p role="status" className="mb-4 text-muted">Finding your way…</p>
      )}
      {view && (
        <div className={hasSidebar ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]" : undefined}>
          {hasSidebar && (
            <div className="lg:order-last">
              <QuestSidebar key={view.session} view={view} />
            </div>
          )}
          {view.phase === "dream" ? <DreamOpening key={view.session} view={view} /> : <Scene view={view} />}
        </div>
      )}
    </div>
  );
}
