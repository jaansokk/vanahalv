import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import example from "../../prototype/examples/decoy-invented.scene.json";
import App from "./App";
import { useGame } from "./store";
import type { DreamView, Goal, SceneSpec, SceneView } from "./types";

// The committed example scene uses the tests' invented tale, not the corpus.
const spec = example as unknown as SceneSpec;

function view(overrides: Partial<SceneView> = {}): SceneView {
  return {
    phase: "scene",
    session: "s1",
    seed: 3,
    index: 0,
    played: ["mjp99999.2"],
    spec: { ...spec, why: null },
    thread_card: null,
    made: { outcome: "fallback", repairs: [], error: null },
    picks: [],
    open_exits: [],
    over: null,
    goal: null,
    meter: null,
    arrival: null,
    ...overrides,
  };
}

const kindness: Goal = {
  label: "Kindness comes back to you",
  card: "kindness",
  facets: [{ facet: "action", value: "kindness" }, { facet: "role", value: "helper" }],
};

function dream(overrides: Partial<DreamView["dream"]> = {}): DreamView {
  return {
    phase: "dream",
    session: "s1",
    seed: 3,
    over: null,
    dream: {
      cards: [kindness],
      opening: "When someone is in trouble, what matters most?",
      turns: [],
      proposal: null,
      reply: "When someone is in trouble, what matters most?",
      free_text: true,
      ...overrides,
    },
  };
}

type Handler = (url: string, body: Record<string, unknown> | null) => { status?: number; json: unknown };

function serve(handler: Handler) {
  const calls: { url: string; body: Record<string, unknown> | null }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      calls.push({ url, body });
      const { status = 200, json } = handler(url, body);
      return new Response(JSON.stringify(json), { status });
    }),
  );
  return calls;
}

beforeEach(() => {
  window.localStorage.clear();
  useGame.setState({ view: null, status: "idle", error: null });
  window.history.replaceState(null, "", "/?start=mjp99999.2&seed=3");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the text client", () => {
  it("shows the Seto passage, the English as a reading aid, the record and the cast", async () => {
    const calls = serve(() => ({ json: view() }));
    render(<App />);
    expect(await screen.findByText(/Sis tull kahr/)).toBeInTheDocument();
    expect(screen.getByText(/Reading aid · English by a language model, not reviewed/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "invented for the tests · Episode 2" })).toBeInTheDocument();
    expect(screen.getByText("p. 12")).toBeInTheDocument();
    expect(screen.queryByText(/mjp99999/)).not.toBeInTheDocument();
    expect(screen.getByText("you")).toBeInTheDocument();
    expect(calls[0]).toEqual({ url: "/api/sessions", body: { start: "mjp99999.2", seed: 3, quest: false, client: "text" } });
    expect(window.location.search).toContain("session=s1");
  });

  it("shows why a later scene matched, with its Seto quotes", async () => {
    serve(() => ({ json: view({ index: 1, spec, thread_card: "Following: decoy (item) and substitution (action)." }) }));
    render(<App />);
    const why = await screen.findByRole("complementary", { name: "Why this tale" });
    expect(within(why).getByText(/Following: decoy/)).toBeInTheDocument();
    expect(within(why).getByText(spec.why!.text_en)).toBeInTheDocument();
    expect(within(why).getByText("“Hiir helist´ kellä”")).toBeInTheDocument();
  });

  it("shows only the exits the current pick opens and takes one immediately", async () => {
    const user = userEvent.setup();
    const next = view({ index: 1, spec: { ...spec, id: "next" }, played: ["mjp99999.2", "mjp99998.3"] });
    const calls = serve((url, body) => {
      if (url.endsWith("/picks")) {
        const option = String(body!.option);
        const open = option === "give-bell" ? ["follow-bell", "follow-crumb"] : ["face-bear"];
        return { json: view({ picks: [option], open_exits: open }) };
      }
      if (url.endsWith("/exits")) return { json: next };
      return { json: view({ open_exits: ["follow-bell"] }) };
    });
    render(<App />);
    const give = await screen.findByRole("button", { name: "Give the mouse the bell" });
    expect(screen.queryByRole("heading", { name: "Ways on" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Follow the bell/ })).not.toBeInTheDocument();

    await user.click(give);
    expect(await screen.findByText(/the bear cannot catch you/)).toBeInTheDocument();
    expect(screen.getByText(/As the tale tells it/)).toBeInTheDocument();
    expect(calls.at(-1)).toEqual({ url: "/api/sessions/s1/picks", body: { scene: 0, option: "give-bell" } });

    expect(screen.getByRole("button", { name: /Follow the mouse to the bread/ })).toBeVisible();
    expect(screen.getByText("kindness (action) · from episode 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Face the bear alone/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Keep the bell and ring it yourself" }));
    const bear = await screen.findByRole("button", { name: /Face the bear alone/ });
    expect(screen.queryByRole("button", { name: /Follow the mouse to the bread/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/what do you expect to find there/)).not.toBeInTheDocument();
    await user.click(bear);

    await waitFor(() => expect(screen.getByText(/Scene 2 ·/)).toBeInTheDocument());
    expect(screen.queryByText(/mjp99999|mjp99998/)).not.toBeInTheDocument();
    expect(calls.at(-1)).toEqual({
      url: "/api/sessions/s1/exits",
      body: { scene: 0, exit: "face-bear" },
    });
  });

  it("says when the session has run out of tales", async () => {
    serve(() => ({ json: view({ over: "This session has run out of tales to follow." }) }));
    render(<App />);
    expect(await screen.findByText(/run out of tales/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Give the mouse the bell" })).toBeDisabled();
  });

  it("starts afresh when the service has forgotten the session", async () => {
    window.history.replaceState(null, "", "/?session=gone");
    const calls = serve((url) =>
      url.endsWith("/gone") ? { status: 404, json: { detail: "no session" } } : { json: dream() },
    );
    render(<App />);
    expect(await screen.findByText(/Elli sleeps/)).toBeInTheDocument();
    expect(calls.map((call) => call.url)).toEqual(["/api/sessions/gone", "/api/sessions"]);
    expect(calls[1]?.body).toEqual({ start: null, seed: null, quest: true, client: "text" });
  });

  it("offers a new session when the service has dropped the one being played", async () => {
    window.history.replaceState(null, "", "/");
    const user = userEvent.setup();
    const calls = serve((url) => (url.endsWith("/goal") ? { status: 404, json: { detail: "no session 's1'" } } : { json: dream() }));
    render(<App />);
    await user.click(await screen.findByRole("button", { name: kindness.label }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This session was left too long, or the game was restarted, so it can’t go on.");
    expect(screen.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New session" }));
    expect(await screen.findByRole("button", { name: kindness.label })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(calls.map((call) => call.url)).toEqual(["/api/sessions", "/api/sessions/s1/goal", "/api/sessions"]);
  });

  it("says the tales are resting and when to come back, at the start and during the dream", async () => {
    window.history.replaceState(null, "", "/");
    const user = userEvent.setup();
    const tales = "The tales are resting. Come back in about 20 minutes.";
    const words = "The dream is resting. Choose a goal below, or come back in about 40 minutes.";
    let full = true;
    serve((url) => {
      if (url.endsWith("/dream")) return { status: 429, json: { detail: words } };
      return full ? { status: 429, json: { detail: tales } } : { json: dream() };
    });
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(tales);
    expect(screen.queryByText(/Preparing your search/)).not.toBeInTheDocument();

    full = false;
    await user.click(screen.getByRole("button", { name: "New session" }));
    await user.type(await screen.findByLabelText("What are you looking for?"), "helping someone");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Answer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.getByRole("button", { name: kindness.label })).toBeEnabled();
  });

  it("lets a player correct the dream's readback and confirm a goal", async () => {
    window.history.replaceState(null, "", "/?seed=3");
    const user = userEvent.setup();
    const first = { text: "helping someone", reply: "Would you follow a kindness that comes back to you?" };
    const correction = { text: "more about kindness to a stranger", reply: "Then look for a kindness offered freely." };
    const proposal = { ...kindness, label: "A kindness offered freely", card: null };
    const calls = serve((url, body) => {
      if (url.endsWith("/dream")) {
        return body?.text === first.text
          ? { json: dream({ proposal: kindness, turns: [first], reply: first.reply }) }
          : { json: dream({ proposal, turns: [first, correction], reply: correction.reply }) };
      }
      if (url.endsWith("/goal")) return { json: view({ goal: proposal }) };
      return { json: dream() };
    });
    render(<App />);
    const dreamAnswer = await screen.findByLabelText("What are you looking for?");
    expect(dreamAnswer).toHaveAccessibleDescription(/Your words go to the model provider/);
    await user.type(dreamAnswer, first.text);
    await user.click(screen.getByRole("button", { name: "Answer" }));
    expect(await screen.findByText(first.reply)).toBeVisible();
    // The player's first answer keeps the question it answered.
    expect(screen.getByText("When someone is in trouble, what matters most?")).toBeVisible();

    await user.type(screen.getByLabelText("What would you change?"), correction.text);
    await user.click(screen.getByRole("button", { name: "Answer" }));
    expect(await screen.findByText(correction.reply)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Follow this goal" }));

    expect(await screen.findByText("Goal · A kindness offered freely")).toBeVisible();
    expect(screen.queryByRole("complementary", { name: "Goal distance" })).not.toBeInTheDocument();
    expect(calls.slice(1).map(({ body }) => body)).toEqual([{ text: first.text }, { text: correction.text }, { card: null }]);
  });

  it("plays a cohort quest and collects final-tale and end feedback in the collapsible sidebar", async () => {
    window.history.replaceState(null, "", "/?cohort=newcomer");
    const user = userEvent.setup();
    const question = "Was this the kindness you were looking for?";
    const picked = { picks: ["give-bell"], open_exits: ["follow-bell"] };
    const meter = { distance: 2, chance: 0.25, trend: "closer" as const, matches: [] };
    const arrived = view({
      index: 2,
      goal: kindness,
      meter: { ...meter, distance: 0, matches: spec.why!.matches },
      arrival: { question },
      walk: { jumps: 2, cap: 7 },
      over: "You reached a tale that fits your goal.",
      survey: "pending",
    });
    const calls = serve((url, body) => {
      if (url.endsWith("/goal")) return { json: view({ goal: kindness, walk: { jumps: 0, cap: 7 } }) };
      if (url.endsWith("/picks")) {
        const index = Number(body?.scene);
        return { json: view({ ...picked, index, goal: kindness, meter: index ? meter : null, walk: { jumps: index, cap: 7 } }) };
      }
      if (url.endsWith("/exits")) return Number(body?.scene) === 0
        ? { json: view({ index: 1, goal: kindness, meter, walk: { jumps: 1, cap: 7 } }) }
        : { json: arrived };
      if (url.endsWith("/arrival")) return { json: { ...arrived, arrival: null } };
      if (url.endsWith("/survey")) return { json: { ...arrived, arrival: null, survey: "submitted" } };
      return { json: dream({ free_text: false }) };
    });
    render(<App />);
    const goalCard = await screen.findByRole("button", { name: kindness.label });
    expect(calls[0]).toEqual({
      url: "/api/sessions", body: { start: null, seed: null, quest: true, client: "text", cohort: "newcomer" },
    });
    expect(screen.queryByText(/Your words go to the model provider/)).not.toBeInTheDocument();
    await user.click(goalCard);
    await user.click(await screen.findByRole("button", { name: "Give the mouse the bell" }));
    await user.click(await screen.findByRole("button", { name: /Follow the bell/ }));

    const distance = await screen.findByRole("complementary", { name: "Goal distance" });
    const progress = screen.getByRole("complementary", { name: "Quest progress" });
    const progressDetails = progress.querySelector("details")!;
    expect(within(progress).getByText("1 of 7 jumps used")).toBeVisible();
    await user.click(within(progress).getByText("Quest progress"));
    expect(progressDetails).not.toHaveAttribute("open");
    expect(within(distance).getByText("About 2 jumps away. This jump brought you closer.")).toBeVisible();
    expect(within(distance).getByText("Up to 25% chance of reaching it on the next jump.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Give the mouse the bell" }));
    await user.click(await screen.findByRole("button", { name: /Follow the bell/ }));

    const arrivalAnswer = await screen.findByLabelText(question);
    expect(arrivalAnswer).toHaveAccessibleDescription(/Your answer is kept in the game’s log/);
    await user.type(arrivalAnswer, "Yes, that was it.");
    const finalTale = screen.getByRole("complementary", { name: "Final tale" });
    await user.click(within(finalTale).getByRole("button", { name: "Yes" }));
    expect(screen.queryByRole("button", { name: "Give the mouse the bell" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Give up" })).not.toBeInTheDocument();
    const goalDistance = screen.getByRole("complementary", { name: "Goal distance" });
    expect(within(goalDistance).getByText("“Hiir helist´ kellä”")).toBeVisible();
    expect(within(goalDistance).queryByText(/chance of reaching it/)).not.toBeInTheDocument();
    await user.click(within(finalTale).getByRole("button", { name: "Continue" }));
    const survey = await screen.findByRole("complementary", { name: "End questions" });
    expect(calls.at(-1)).toEqual({
      url: "/api/sessions/s1/arrival",
      body: { scene: 2, answer: "Yes, that was it.", rating: "yes" },
    });
    for (const [question, rating] of [
      ["I felt I could steer which tale came next", "4"],
      ["I understood why each tale came next", "5"],
      ["I trust the game to follow my choices", "3"],
    ] as const) {
      const group = within(survey).getByRole("group", { name: question });
      await user.click(within(group).getByText(rating));
    }
    await user.type(within(survey).getByLabelText("Comment (optional)"), "Example comment");
    await user.click(within(survey).getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText("Thanks for your feedback.")).toBeVisible();
    expect(calls.at(-1)).toEqual({
      url: "/api/sessions/s1/survey", body: { control: 4, understanding: 5, trust: 3, comment: "Example comment" },
    });
  });

  it("lets a team member switch the quest to the team, and remembers it for the next quest", async () => {
    window.history.replaceState(null, "", "/");
    const user = userEvent.setup();
    const walking = view({ goal: kindness, walk: { jumps: 0, cap: 7 }, cohort: "newcomer" });
    const calls = serve((url, body) => {
      if (url.endsWith("/goal")) return { json: walking };
      if (url.endsWith("/cohort")) return { json: { ...walking, cohort: body?.cohort } };
      return { json: { ...dream({ free_text: false }), cohort: "newcomer" } };
    });
    const { unmount } = render(<App />);
    expect(calls[0]?.body).toEqual({ start: null, seed: null, quest: true, client: "text" });
    await user.click(await screen.findByRole("button", { name: kindness.label }));
    const team = await screen.findByRole("switch", { name: /I’m on the team/ });
    expect(team).not.toBeChecked();
    await user.click(team);
    await waitFor(() => expect(team).toBeChecked());
    expect(calls.at(-1)).toEqual({ url: "/api/sessions/s1/cohort", body: { cohort: "team" } });

    unmount();
    useGame.setState({ view: null, status: "idle", error: null });
    window.history.replaceState(null, "", "/");
    render(<App />);
    await screen.findByRole("button", { name: kindness.label });
    expect(calls.at(-1)).toEqual({ url: "/api/sessions", body: { start: null, seed: null, quest: true, client: "text", cohort: "team" } });
  });

  it("lets a player skip the final-tale answer after giving up", async () => {
    window.history.replaceState(null, "", "/?session=s1");
    const user = userEvent.setup();
    const meter = { distance: 0, chance: null, trend: "closer" as const, matches: [] };
    const walking = view({ index: 3, goal: kindness, meter, walk: { jumps: 3, cap: 8 } });
    const ended = { ...walking, arrival: { question: "Was this it?" }, over: "You left the search.", survey: "pending" };
    const calls = serve((url) => {
      if (url.endsWith("/end")) return { json: ended };
      if (url.endsWith("/arrival")) return { json: { ...ended, arrival: null } };
      return { json: walking };
    });
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Give up" }));
    await user.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByText("You left the search.")).toBeVisible();
    expect(await screen.findByRole("complementary", { name: "End questions" })).toBeVisible();
    expect(calls.at(-1)).toEqual({
      url: "/api/sessions/s1/arrival",
      body: { scene: 3, answer: null, rating: null },
    });
  });
});
