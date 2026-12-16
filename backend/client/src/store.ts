import { create } from "zustand";
import { ApiError, api } from "./api";
import type { ArrivalRating, Cohort, GameView, SurveyRatings } from "./types";

type Status = "idle" | "loading" | "working" | "travelling";

interface GameState {
  view: GameView | null;
  status: Status;
  error: string | null;
  /** Resume ?session= or open a dream. An explicit ?start= opens an episode directly. */
  begin: (params: URLSearchParams) => Promise<void>;
  restart: () => Promise<void>;
  answerDream: (text: string) => Promise<boolean>;
  confirmGoal: (card: string | null) => Promise<boolean>;
  pick: (option: string) => Promise<boolean>;
  takeExit: (exit: string) => Promise<boolean>;
  answerArrival: (answer: string | null, rating: ArrivalRating | null) => Promise<boolean>;
  submitSurvey: (ratings: SurveyRatings, comment: string | null) => Promise<boolean>;
  end: () => Promise<boolean>;
  /** Count this quest, and this browser's next ones, as the team's play or a newcomer's. */
  setTeam: (team: boolean) => Promise<boolean>;
}

const COHORT_KEY = "vanahalv.cohort";

/** The cohort this browser chose in the sidebar, if any. Storage can be unavailable. */
function rememberedCohort(): Cohort | null {
  try {
    return window.localStorage.getItem(COHORT_KEY) === "team" ? "team" : null;
  } catch {
    return null;
  }
}

function rememberCohort(cohort: Cohort) {
  try {
    if (cohort === "team") window.localStorage.setItem(COHORT_KEY, cohort);
    else window.localStorage.removeItem(COHORT_KEY);
  } catch {
    // The choice still applies to this quest.
  }
}

function remember(session: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("session", session);
  window.history.replaceState(null, "", url);
}

const GONE = "This session was left too long, or the game was restarted, so it can’t go on.";

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const useGame = create<GameState>((set, get) => {
  async function update(
    operation: (view: GameView) => Promise<GameView> | undefined,
    status: "working" | "travelling" = "working",
    allowOver = false,
  ) {
    const { view, status: currentStatus } = get();
    if (!view || (view.over && !allowOver) || currentStatus !== "idle") return false;
    set({ status, error: null });
    try {
      const next = await operation(view);
      if (next) set({ view: next });
      return Boolean(next);
    } catch (error) {
      // The service no longer has the session. Without a view, the header offers a new one.
      if (error instanceof ApiError && error.status === 404) {
        set({ view: null, error: GONE });
        return false;
      }
      // A failed jump can exhaust the session. Show the authoritative state in that case.
      const current = status === "travelling" ? await api.current(view.session).catch(() => view) : view;
      set({ view: current, error: current.over && !allowOver ? null : message(error) });
      return false;
    } finally {
      set({ status: "idle" });
    }
  }

  return {
    view: null,
    status: "idle",
    error: null,

    begin: async (params) => {
      // React's StrictMode runs the start effect twice in development.
      if (get().status !== "idle") return;
      set({ status: "loading", error: null });
      try {
        const session = params.get("session");
        let view: GameView | null = null;
        if (session) {
          view = await api.current(session).catch((error: unknown) => {
            if (error instanceof ApiError && error.status === 404) return null;
            throw error;
          });
        }
        if (!view) {
          const seed = params.get("seed");
          const start = params.get("start") || null;
          const cohort = params.get("cohort");
          // The service counts an untagged quest as a newcomer's.
          const tagged = cohort === "newcomer" || cohort === "team" ? cohort : rememberedCohort();
          view = await api.start(start, seed && /^\d+$/.test(seed) ? Number(seed) : null, start ? null : tagged);
        }
        remember(view.session);
        set({ view });
      } catch (error) {
        set({ error: message(error) });
      } finally {
        set({ status: "idle" });
      }
    },

    restart: async () => {
      if (get().status !== "idle") return;
      const url = new URL(window.location.href);
      url.searchParams.delete("session");
      window.history.replaceState(null, "", url);
      set({ view: null });
      await get().begin(url.searchParams);
    },

    answerDream: (text) => update((view) => view.phase === "dream" ? api.answerDream(view.session, text) : undefined),

    confirmGoal: (card) => update((view) => view.phase === "dream" ? api.confirmGoal(view.session, card) : undefined),

    pick: (option) =>
      update((view) => view.phase === "scene" && !view.arrival ? api.pick(view.session, view.index, option) : undefined),

    takeExit: async (exit) => {
      const changed = await update(
        (view) => view.phase === "scene" && !view.arrival ? api.takeExit(view.session, view.index, exit) : undefined,
        "travelling",
      );
      if (changed) window.scrollTo?.({ top: 0 });
      return changed;
    },

    answerArrival: (answer, rating) =>
      update(
        (view) => view.phase === "scene" && view.arrival ? api.answerArrival(view.session, view.index, answer, rating) : undefined,
        "working",
        true,
      ),

    submitSurvey: (ratings, comment) => update(
      (view) => view.survey === "pending" ? api.survey(view.session, ratings, comment) : undefined,
      "working",
      true,
    ),

    end: () => update((view) => api.end(view.session)),

    setTeam: (team) => {
      const cohort: Cohort = team ? "team" : "newcomer";
      return update(
        (view) => view.cohort
          ? api.setCohort(view.session, cohort).then((next) => {
            rememberCohort(cohort);
            return next;
          })
          : undefined,
        "working",
        true,
      );
    },
  };
});
