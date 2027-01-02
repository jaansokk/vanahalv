// A note from a player to the game's makers: what goes along with the words, and how they are sent to
// the service that keeps them. Nothing is sent before the player presses Send. Until the service has
// taken the words they stay here, so that none is lost without the player being told. It has nothing to
// do with what is recorded of play (../analytics), and carries none of its IDs. See
// ../../../_specs/notes.md. Pure but for the fetch and the storage it is given, so it can be tested.

import { MODES, type ModeId } from "../language/modes";
import type { Id } from "../level/contract";

/** The version of what is sent, which the service checks. */
export const NOTES_VERSION = 1;
/** The most the service takes, in characters. */
export const MOST = 2000;
/** Where the words not sent yet are kept, until the tab is closed: going from a level to the camp loads the page anew. */
export const DRAFT_KEY = "vanahalv:note";
/** Where the last words sent are kept with their ID until the service has them, for as long as the draft. */
export const SENT_KEY = "vanahalv:note:sent";
/** How long an answer may take, in milliseconds. */
export const WAIT_MS = 15_000;
/** How soon the service is asked anew whether it takes notes, after it has said no or nothing, in milliseconds. */
export const ASK_AGAIN_MS = 30_000;

/** Where the player was as the form was opened. */
export interface NoteAbout {
  /** Opened from a tale's ending, from the whole tale, or from the menu. */
  from: "ending" | "tale" | "menu";
  /** The level, or null at the camp. */
  level: Id | null;
  /** The ending reached, or null. */
  ending: Id | null;
  /** The checkpoint in a level under way, or null. */
  checkpoint: Id | null;
}

export interface Notes {
  /** Whether the service has said that it takes notes. Until it does, nothing in the game leads to the form. */
  readonly taken: boolean;
  /** The words not sent yet, which the form opens with. */
  draft: string;
  /** Whether the draft is being written, is on its way, or didn't get there. It outlives the form, which the player can close meanwhile. */
  readonly state: "writing" | "sending" | "failed";
  /** How many notes the service has taken since the page was loaded. */
  readonly gone: number;
  /** How a note fared whose answer came while no form was open to say so, until somebody has `heard`. */
  readonly news: "sent" | "failed" | null;
  heard(): void;
  /** A form says how its note fares for as long as it is open, until it calls what this returns. */
  attend(): () => void;
  /** Asks the service whether it takes notes, unless it has said so or was asked a moment ago. Tells it nothing. */
  ask(): Promise<void>;
  /** Sends the draft, and says whether the service has it. If not, the draft stays. */
  send(about: NoteAbout, mode: ModeId): Promise<boolean>;
  subscribe(listener: () => void): () => void;
}

export interface NotesParts {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  url: string;
  build: string;
  randomId: () => string;
  /** A clock that only goes forward, in milliseconds. */
  at: () => number;
  /** Where the words not sent yet are kept. It may refuse, or not be there. */
  store: () => Pick<Storage, "getItem" | "setItem" | "removeItem">;
}

/** What was last sent, from the storage, where it can hold anything. */
function sentFrom(kept: string | null): { words: string; id: string } | null {
  try {
    const { words, id } = JSON.parse(kept ?? "null") as { words?: unknown; id?: unknown };
    return typeof words === "string" && typeof id === "string" ? { words, id } : null;
  } catch {
    return null;
  }
}

export function createNotes({ fetch, url, build, randomId, at, store }: NotesParts): Notes {
  const listeners = new Set<() => void>();
  let taken = false;
  let asked = -Infinity;
  const tell = () => listeners.forEach((l) => l());
  const read = (key: string): string | null => {
    try {
      return store().getItem(key);
    } catch {
      // No storage here: the words stay for as long as the page does.
      return null;
    }
  };
  const keep = (key: string, value: string | null) => {
    try {
      if (value === null) store().removeItem(key);
      else store().setItem(key, value);
    } catch {
      // As above.
    }
  };
  /** The last words sent, and the random name they went under. The same words keep it, on the next page too, so that a note whose answer got lost is kept once. Others get a new one, or the service would take them for a copy. */
  let sent = sentFrom(read(SENT_KEY));
  let draft = read(DRAFT_KEY) ?? "";
  let state: Notes["state"] = "writing";
  let going: Promise<boolean> | null = null;
  let gone = 0;
  let news: Notes["news"] = null;
  let forms = 0;
  /** Asks the service to keep these words, and says whether it has them. */
  const post = async (words: string, id: string, about: NoteAbout, mode: ModeId): Promise<boolean> => {
    const note = { version: NOTES_VERSION, id, words, ...about, language: MODES[mode].reading ?? "et", build };
    try {
      // It goes on where the player leads the page elsewhere meanwhile, as from a level to the camp.
      const answer = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(note), keepalive: true, signal: AbortSignal.timeout(WAIT_MS) });
      if (!answer.ok) return false;
      // Another server's page can answer 200 too, as where the service has gone.
      const { result } = (await answer.json()) as { result?: unknown };
      return result === "ok" || result === "copy";
    } catch {
      return false;
    }
  };
  const notes: Notes = {
    get draft() {
      return draft;
    },
    set draft(words) {
      draft = words;
      keep(DRAFT_KEY, words === "" ? null : words);
    },
    get state() {
      return state;
    },
    get gone() {
      return gone;
    },
    get news() {
      return news;
    },
    heard() {
      if (news === null) return;
      news = null;
      tell();
    },
    attend() {
      forms++;
      notes.heard();
      return () => void forms--;
    },
    get taken() {
      return taken;
    },
    async ask() {
      if (taken || at() - asked < ASK_AGAIN_MS) return;
      asked = at();
      try {
        const answer = await fetch(url, { signal: AbortSignal.timeout(WAIT_MS) });
        const said = answer.ok ? ((await answer.json()) as { on?: unknown; version?: unknown }) : null;
        if (said?.on !== true || said.version !== NOTES_VERSION) return;
        taken = true;
        tell();
      } catch {
        // Out of reach: the game goes on without it.
      }
    },
    send(about, mode) {
      const words = draft.trim();
      if (going) return going;
      if (words === "") return Promise.resolve(false);
      if (sent?.words !== words) sent = { words, id: randomId() };
      keep(SENT_KEY, JSON.stringify(sent));
      state = "sending";
      news = null;
      going = post(words, sent.id, about, mode).then((taken) => {
        going = null;
        state = taken ? "writing" : "failed";
        if (taken) {
          gone++;
          sent = null;
          keep(SENT_KEY, null);
          // What was written meanwhile stays.
          if (draft.trim() === words) notes.draft = "";
        }
        if (forms === 0) news = taken ? "sent" : "failed";
        tell();
        return taken;
      });
      tell();
      return going;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return notes;
}
