import type { ArrivalRating, Cohort, GameView, SurveyRatings } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call(path: string, init?: RequestInit): Promise<GameView> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body && typeof body === "object" && "detail" in body ? String(body.detail) : response.statusText;
    throw new ApiError(response.status, detail);
  }
  return body as GameView;
}

const post = (path: string, data: unknown) => call(path, { method: "POST", body: JSON.stringify(data) });
const sessionPath = (session: string) => `/api/sessions/${encodeURIComponent(session)}`;

export const api = {
  // The service tells the text prototype's sessions from the 3D game's by `client`.
  start: (start: string | null, seed: number | null, cohort: Cohort | null) =>
    post("/api/sessions", { start, seed, quest: start === null, client: "text", ...(cohort ? { cohort } : {}) }),
  current: (session: string) => call(sessionPath(session)),
  answerDream: (session: string, text: string) => post(`${sessionPath(session)}/dream`, { text }),
  confirmGoal: (session: string, card: string | null) => post(`${sessionPath(session)}/goal`, { card }),
  answerArrival: (session: string, scene: number, answer: string | null, rating: ArrivalRating | null) =>
    post(`${sessionPath(session)}/arrival`, { scene, answer, rating }),
  survey: (session: string, ratings: SurveyRatings, comment: string | null) =>
    post(`${sessionPath(session)}/survey`, { ...ratings, comment }),
  setCohort: (session: string, cohort: Cohort) => post(`${sessionPath(session)}/cohort`, { cohort }),
  end: (session: string) => post(`${sessionPath(session)}/end`, {}),
  pick: (session: string, scene: number, option: string) =>
    post(`${sessionPath(session)}/picks`, { scene, option }),
  takeExit: (session: string, scene: number, exit: string) =>
    post(`${sessionPath(session)}/exits`, { scene, exit }),
};
