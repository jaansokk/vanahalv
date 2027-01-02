import { describe, expect, it } from "vitest";
import { ASK_AGAIN_MS, DRAFT_KEY, SENT_KEY, createNotes, type NoteAbout } from "./notes";

const ABOUT: NoteAbout = { from: "ending", level: "a-level", ending: "an-end", checkpoint: null };
const says = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** The notes of a page whose service gives these answers in turn, and then none. */
function page(...answers: (Response | Error)[]) {
  return pageWith(new Map<string, string>(), ...answers);
}

function pageWith(held: Map<string, string>, ...answers: (Response | Error)[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let time = 0;
  let ids = 0;
  const notes = createNotes({
    fetch: async (url, init) => {
      calls.push({ url, init });
      const next = answers.shift() ?? new Error("out of reach");
      if (next instanceof Error) throw next;
      return next;
    },
    url: "/api/notes",
    build: "abc1234",
    randomId: () => `id-${++ids}`,
    at: () => time,
    store: () => ({ getItem: (k) => held.get(k) ?? null, setItem: (k, v) => void held.set(k, v), removeItem: (k) => void held.delete(k) }),
  });
  return { notes, calls, later: (ms: number) => (time += ms), body: (i: number) => JSON.parse(String(calls[i]!.init!.body)) as Record<string, unknown> };
}

describe("whether notes are taken", () => {
  it("is asked without telling the service anything, and told to whoever follows it", async () => {
    const { notes, calls } = page(says({ on: true, version: 1, days: 365 }));
    let told = 0;
    notes.subscribe(() => told++);
    expect(notes.taken).toBe(false);
    await notes.ask();
    expect([notes.taken, told]).toEqual([true, 1]);
    expect([calls[0]!.url, calls[0]!.init?.method, calls[0]!.init?.body]).toEqual(["/api/notes", undefined, undefined]);
    await notes.ask();
    expect(calls).toHaveLength(1);
  });

  it("is no where the service is switched off, out of reach, newer or not there, and is asked again later", async () => {
    for (const answer of [says({ detail: "Not Found" }, 404), new Error("offline"), says({ on: true, version: 2 }), new Response("<!doctype html>")]) {
      const { notes, calls, later } = page(answer, says({ on: true, version: 1 }));
      await notes.ask();
      expect(notes.taken).toBe(false);
      await notes.ask();
      expect(calls).toHaveLength(1);
      later(ASK_AGAIN_MS);
      await notes.ask();
      expect(notes.taken).toBe(true);
    }
  });
});

describe("a note", () => {
  it("goes with where the player was, the language and the version, and nothing else", async () => {
    const { notes, body } = page(says({ result: "ok" }));
    notes.draft = "  The bench!\n";
    expect(await notes.send(ABOUT, "et")).toBe(true);
    expect(body(0)).toEqual({ version: 1, id: "id-1", words: "The bench!", from: "ending", level: "a-level", ending: "an-end", checkpoint: null, language: "et", build: "abc1234" });
    expect(notes.draft).toBe("");
  });

  it("stays with the player until the service has it, and is the same one as it is sent again", async () => {
    const { notes, body } = page(new Error("offline"), says({ detail: "full" }, 503), new Response("<!doctype html>"), says({ result: "copy" }));
    notes.draft = "Six of them.";
    for (let i = 0; i < 3; i++) {
      expect(await notes.send(ABOUT, "en")).toBe(false);
      expect(notes.draft).toBe("Six of them.");
    }
    expect(await notes.send(ABOUT, "en")).toBe(true);
    expect([0, 1, 2, 3].map((i) => body(i).id)).toEqual(["id-1", "id-1", "id-1", "id-1"]);
  });

  it("is another one once its words have changed, or the service would take it for a copy", async () => {
    const { notes, body } = page(new Error("no answer"), says({ result: "ok" }));
    notes.draft = "Six";
    await notes.send(ABOUT, "en");
    notes.draft = "Six of them";
    await notes.send(ABOUT, "en");
    expect([body(0).id, body(1).id]).toEqual(["id-1", "id-2"]);
  });

  it("isn't sent without a word", async () => {
    const { notes, calls } = page(says({ result: "ok" }));
    notes.draft = " \n ";
    expect(await notes.send(ABOUT, "en")).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("waits on the next page too until it is sent, and then is nowhere", async () => {
    const held = new Map<string, string>();
    pageWith(held).notes.draft = "Six of them.";
    const { notes } = pageWith(held, says({ result: "ok" }));
    expect(notes.draft).toBe("Six of them.");
    await notes.send(ABOUT, "en");
    expect(held.size).toBe(0);
  });

  it("is the same one on the next page too, where its answer got lost", async () => {
    const held = new Map<string, string>();
    const first = pageWith(held, new Error("no answer"));
    first.notes.draft = "Six of them.";
    await first.notes.send(ABOUT, "en");
    const second = pageWith(held, says({ result: "copy" }));
    await second.notes.send({ ...ABOUT, from: "menu" }, "en");
    expect([second.body(0).words, second.body(0).id]).toEqual(["Six of them.", first.body(0).id]);
    expect(held.size).toBe(0);
  });

  it("gets an ID of its own where the one that was kept can't be read", async () => {
    for (const kept of ["{", "null", '{"words":"Six"}', '"Six"']) {
      const { notes, body } = pageWith(new Map([[DRAFT_KEY, "Six"], [SENT_KEY, kept]]), says({ result: "ok" }));
      expect(await notes.send(ABOUT, "en")).toBe(true);
      expect(body(0).id).toBe("id-1");
    }
  });

  it("can be written where the browser keeps nothing", async () => {
    const store = () => {
      throw new Error("no storage here");
    };
    const notes = createNotes({ fetch: async () => says({ result: "ok" }), url: "/api/notes", build: "dev", randomId: () => "id", at: () => 0, store });
    notes.draft = "Six";
    expect([notes.draft, await notes.send(ABOUT, "en")]).toEqual(["Six", true]);
  });

  it("leaves what was written while it was on its way", async () => {
    const { notes } = page(says({ result: "ok" }));
    notes.draft = "One";
    const sent = notes.send(ABOUT, "en");
    notes.draft = "One and another";
    expect(await sent).toBe(true);
    expect(notes.draft).toBe("One and another");
  });
});

describe("how a note fares", () => {
  it("is known to a form opened while it is on its way, which says it", async () => {
    for (const [answer, state, gone, draft] of [
      [says({ result: "ok" }), "writing", 1, ""],
      [new Error("offline"), "failed", 0, "Six"],
    ] as const) {
      const { notes } = page(answer);
      const close = notes.attend();
      notes.draft = "Six";
      const sent = notes.send(ABOUT, "en");
      close();
      expect(notes.state).toBe("sending");
      notes.attend();
      await sent;
      expect([notes.state, notes.gone, notes.draft, notes.news]).toEqual([state, gone, draft, null]);
    }
  });

  it("is news where no form is open any more, until somebody has heard it or opens the form", async () => {
    for (const [answer, news] of [
      [() => says({ result: "ok" }), "sent"],
      [() => says({}, 503), "failed"],
    ] as const)
      for (const heard of [true, false]) {
        const { notes } = page(answer());
        let told = 0;
        notes.subscribe(() => told++);
        notes.draft = "Six";
        const close = notes.attend();
        const sent = notes.send(ABOUT, "en");
        close();
        await sent;
        expect([notes.news, told]).toEqual([news, 2]);
        if (heard) notes.heard();
        else notes.attend();
        expect([notes.news, told]).toEqual([null, 3]);
      }
  });

  it("is one sending, however often Send is pressed", async () => {
    const { notes, calls } = page(says({ result: "ok" }));
    notes.draft = "Six";
    expect(await Promise.all([notes.send(ABOUT, "en"), notes.send(ABOUT, "en")])).toEqual([true, true]);
    expect(calls).toHaveLength(1);
  });
});
