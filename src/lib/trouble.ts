// What the player sees when the service can't do what they asked: a plain message, and what they
// can do next, try again or dream again. Pure, so it can be tested. The request, its status and the
// service's own words go to the console, never to the player.

/**
 * Why a call came back without an answer to play:
 * - `lost`: the service no longer knows the session, left for hours or from before it restarted, so
 *   the walk can't go on;
 * - `unreachable`: no answer came, or the site couldn't reach the service;
 * - `resting`: the service takes no more of these calls for now, from this player or from anyone;
 * - `failed`: the service refused the call, and the walk is still where it was.
 */
export type TroubleKind = "lost" | "unreachable" | "resting" | "failed";

/** The calls a quest makes after it starts: the goal in the dream, picks and exits in a scene, and
 * the answer about the final tale on the ending. */
export type Call = "goal" | "pick" | "exit" | "arrive";

/**
 * What an answer's status says on its own. The service answers a session it doesn't know with 404,
 * and a call past its limits with 429, and the site's proxy answers 502 to 504 while the service is
 * down. Anything else means asking the service where the walk stands, so it gives `null`.
 */
export function troubleOfStatus(status: number): TroubleKind | null {
  if (status === 404) return "lost";
  if (status === 429) return "resting";
  if (status === 502 || status === 503 || status === 504) return "unreachable";
  return null;
}

/** Where a quest stands: in the dream, in a scene, or at its end. */
export interface Standing {
  phase: "dream" | "scene" | "over";
  /** The scene's index, or on the ending the final scene's. */
  index?: number | null;
  /** On the ending, whether the question about the final tale is still open. */
  asking?: boolean;
}

/**
 * Whether the service's view of a quest, `now`, has moved on from where a call was made. A walk
 * that ended at an exit, as when it runs out of tales, has. So has a walk where a call took hold
 * but its answer was lost on the way: when the player sends it again, the service refuses it, and
 * the walk goes on from the service's view.
 */
export function movedOn(now: Standing, from: Standing): boolean {
  return now.phase !== from.phase || (now.index ?? null) !== (from.index ?? null) || Boolean(now.asking) !== Boolean(from.asking);
}

export interface TroubleText {
  message: string;
  /** Offer to send the call again. */
  retry: boolean;
  /** Offer to dream again. The ending has a button of its own, so it doesn't need this one. */
  dreamAgain: boolean;
}

export const UNREACHABLE = "The tales can’t be reached right now.";

/** The seconds an answer's `Retry-After` asks for, or null when it gives none, or a date. */
export function waitOf(retryAfter: string | null): number | null {
  return retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) : null;
}

/** That the tales are resting, and when to come back, worded as the service words it for the text client. */
function resting(wait: number | null): string {
  if (wait === null) return "The tales are resting. Come back a little later.";
  const minutes = Math.ceil(wait / 60);
  const hours = Math.ceil(minutes / 60);
  let when = `in about ${hours} hours`;
  if (minutes <= 1) when = "in a minute";
  else if (minutes < 60) when = `in about ${minutes} minutes`;
  else if (hours === 1) when = "in about an hour";
  return `The tales are resting. Come back ${when}.`;
}

/** What the dream says when a quest couldn't start. `wait` is how many seconds the service asked for. */
export function startText(kind: TroubleKind, wait: number | null = null): string {
  return kind === "resting" ? resting(wait) : UNREACHABLE;
}

const FAILED: Record<Call, string> = {
  goal: "The first tale couldn’t be opened.",
  pick: "That choice didn’t go through.",
  exit: "The next tale couldn’t be opened.",
  arrive: "Your answer couldn’t be kept.",
};

/**
 * The plain message for a call's trouble, and what it offers: try again, dream again, or both.
 * `wait` is how many seconds a service that is resting asked for.
 */
export function troubleText(kind: TroubleKind, call: Call, wait: number | null = null): TroubleText {
  const onEnding = call === "arrive";
  if (kind === "lost") {
    return {
      message: `This walk was left too long, or the game was restarted, so ${onEnding ? "your answer couldn’t be kept" : "it can’t go on"}.`,
      retry: false,
      dreamAgain: !onEnding,
    };
  }
  const message = kind === "failed" ? FAILED[call] : startText(kind, wait);
  return { message, retry: true, dreamAgain: !onEnding };
}
