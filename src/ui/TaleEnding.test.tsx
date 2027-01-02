// How a tale ends, and the form for a note, as React renders them.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Words } from "../lib/language/text";
import type { Notes } from "../lib/notes/notes";
import { Menu } from "./Menu";
import { NoteDialog } from "./NoteForm";
import { TaleEnding } from "./TaleEnding";

const taker = vi.hoisted(() => ({ notes: null as Notes | null }));
vi.mock("../notes", () => ({ useNotes: () => taker.notes }));
vi.mock("./overlay", () => ({ useOverlay: () => {} }));
vi.stubGlobal("document", { activeElement: null });

const none = () => {};
const says = (text: string): Words => [{ text, lang: "en", fallback: false }];
const NOTES: Notes = { taken: true, draft: "", state: "writing", gone: 0, news: null, heard: none, attend: () => none, ask: async () => {}, send: async () => true, subscribe: () => none };
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const ending = (more: Partial<Parameters<typeof TaleEnding>[0]> = {}) =>
  renderToStaticMarkup(<TaleEnding level="mjp01100" ending="home" title={says("The keyhole")} closing={says("They came home.")} language="en" quotes="both" onReplay={none} {...more} />);

describe("how a tale ends", () => {
  it("offers the whole tale and a replay, and the camp only in a dream", () => {
    expect(words(ending())).toBe("The keyhole They came home. Read the full tale Replay the tale");
    expect(words(ending({ onCamp: none }))).toBe("The keyhole They came home. Read the full tale Replay the tale Back to the camp");
  });

  it("has no tale to read after a level that isn't made from one", () => {
    expect(words(ending({ level: "practice-yard" }))).toBe("The keyhole They came home. Replay the tale");
  });

  it("asks for a note only while somebody takes one", () => {
    taker.notes = NOTES;
    expect(words(ending())).toContain("What stood out while you played? Leave a note");
    taker.notes = null;
    expect(words(ending())).not.toContain("note");
  });
});

describe("the form for a note", () => {
  const form = (language: "en" | "et", draft = "") => renderToStaticMarkup(<NoteDialog notes={{ ...NOTES, draft }} about={{ from: "ending", level: null, ending: null, checkpoint: null }} language={language} onSent={none} onCancel={none} />);

  it("says what goes along and for how long it is kept, before anything is sent", () => {
    expect(words(form("en"))).toMatch(/We keep it for one year.*Cancel Send$/);
    expect(words(form("et"))).toMatch(/ühe aasta.*Loobu Saada$/);
    expect(form("en")).toMatch(/<textarea[^>]*maxLength="2000"/i);
  });

  it("sends nothing empty, and opens with the words that weren't sent", () => {
    expect(form("en")).toMatch(/<button type="submit"[^>]*disabled/);
    expect(form("en", "Six")).toMatch(/>Six<\/textarea>/);
    expect(form("en", "Six")).not.toMatch(/<button type="submit"[^>]*disabled/);
  });
});

describe("the menu", () => {
  const list = (about: boolean) =>
    renderToStaticMarkup(
      <Menu view="list" dev={false} leave={null} fullscreen={null} language="en" onLanguage={none} onView={none} onResume={none} onFullscreen={none} onLeave={none} restoreFocus={false} noteAbout={about ? { level: null, ending: null, checkpoint: null } : undefined} />,
    );
  it("leads to the form while somebody takes notes, and never in the walk", () => {
    expect(list(true)).not.toContain('data-item="note"');
    taker.notes = NOTES;
    expect(list(true)).toContain('data-item="note"');
    expect(list(false)).not.toContain('data-item="note"');
    taker.notes = null;
  });
});
