"""Play sessions for the text client, including the dream and the walk toward a goal.

A ``Game`` holds the episode index store, the
annotation run and the composer model, and runs any number of sessions at once. A session:

1. **Opens in the dream** (``service.dream``). The player answers in their own words or takes a goal
   card, and confirms a goal. A seeded draw picks the first episode three to five expected jumps
   from the goal, on the jump graph of ``search.quest``. A link that names an episode, such as
   ``mjp02327.2``, skips the dream for debugging, and has no goal. The first scene has no ``why``.
2. **Records picks.** Each scene is followed by ``search.signals.SceneSession``, which counts retries
   and dwell time, and lists the exits the picks have opened. Exits open only after a pick.
3. **Commits at an exit.** The commit becomes the engine's query. The engine draws the next episode
   from the tales not yet played, with the seed this scene was given when it was shown, so the draw
   can be replayed. A quest draws only from episodes with a valid default scene. The scene creator
   makes the scene and the engine's ``why`` is attached to it.
4. **Reads the meter** at each scene of a quest: the expected jumps to the goal, from the exits the
   scene offers, the best chance of reaching the goal on the next jump, and whether the last jump
   brought the player closer. The player sees it from the second scene on.
5. **Ends the walk.** The player can give up at any point. The first matching tale or the jump cap
   also ends the walk. A question about the final tale comes before the three end ratings.

Sessions are kept in memory. One that no call has named for a while is dropped, and when as many as
``service.limits`` allows are open, a new one is refused.

Several players can play at once. Each goal's distances are solved once and shared, and solving one
holds up neither other goals nor other sessions' draws.

Decided by Jaan on 1 December 2026:

- **Prefetch.** Composing a scene takes about five seconds, so as soon as a scene is shown the
  service works out the draw behind every pick and open exit and composes those scenes in the
  background. A scene's seed is fixed when it is shown, so the prefetched draw is the one the player
  gets. Telemetry has no weight in the engine, so it doesn't change the draw. A scene still being
  composed is waited for rather than composed twice.
- **Unplayable draws.** Until there is one eligibility check for the engine and the scene creator,
  a draw the scene creator can't play is left out: its tale joins the excluded tales, and the engine
  draws again with the next seed. Each rejected draw is logged.

Every step is written to a JSON Lines log per session in ``prototype/local/sessions/``, which git
ignores since the scene specs quote the tales and the player's words: the session's start, the
dream's turns, the goal and its start, each scene shown with its meter and the expected distance
and chance behind each pair of options and an exit, each pick, each commit, each selection with its
pool, seed and rejected draws, the ending, the final-tale question and answer, and the end ratings.
The start names the client that asked for the session, ``text`` or ``3d``, or none for a page from
before clients said. The 3D game also says which time of day its walk starts in, the player's
own, which it worked out in the browser: with the seed, it replays the times of day the walk
moved through. Every quest in the text client is tagged with a cohort, newcomer unless
the link or the sidebar says team, and the Control check reads those tags. A retag from the sidebar
is logged as its own event. A quest in the 3D game belongs to no cohort, so the
team's own plays there don't count as newcomers'.
"""

from __future__ import annotations

import json
import math
import random
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from concurrent.futures import Future, ThreadPoolExecutor
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from prototype.contract import LOCAL_DIR
from scenes.composer import ChatModel
from scenes.creator import CACHE_DIR, Creation, attach_why, cache_path, cached_scene, create_scene
from scenes.source import Source, Unplayable, load_source
from scenes.validator import DEFAULTS_VERSION
from search.engine import Query, Selection, Store, TaleText, corpus_text, select
from search.quest import (
    GRAPH_VERSION,
    START_MAX,
    TOLERANCE,
    EpisodeKey,
    Facets,
    Graph,
    Solver,
    build_graph,
    cached_graph,
    choose_start,
    goal_query,
    match_goal,
    scene_distance,
    scene_queries,
    start_keys,
)
from search.signals import SceneSession, thread_card
from service.dream import CARDS, Dream, Goal
from service.limits import DEFAULT_LIMITS, HOUR, Limits, Resting

SESSIONS_DIR = LOCAL_DIR / "sessions"

# How many draws in a row may be unplayable before the service gives up on an exit.
MAX_REDRAWS = 25

Loader = Callable[[Path, str, int], Source]
Cohort = Literal["newcomer", "team"]
Client = Literal["text", "3d"]
# The 3D game's times of day, in the order they follow one another round the day.
TimeOfDay = Literal["early-morning", "sunrise", "daytime", "sunset", "evening", "night"]
ArrivalRating = Literal["yes", "partly", "no"]


def _stamp() -> str:
    return datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def scene_seed(session_seed: int, index: int) -> int:
    """The seed of the draw out of a session's scene ``index``, fixed when the scene is shown."""
    return random.Random(f"{session_seed}:{index}").randrange(2**31)


def parse_start(start: str) -> tuple[str, int]:
    """Read an episode named in a link, such as ``mjp02327.2``."""
    record_id, _, episode = start.strip().partition(".")
    if not record_id or not episode.isdigit():
        raise ValueError(f"name an episode as RECORD.EPISODE, such as mjp02327.2, not {start!r}")
    return record_id, int(episode)


class SessionOver(LookupError):
    """No playable episode is left for the exit the player took."""


@dataclass
class Draw:
    """The next scene behind an exit: the engine's selection, the source and the scene made from it."""

    selection: Selection
    source: Source
    creation: Creation
    rejected: list[dict[str, Any]]


@dataclass
class Shown:
    """A scene shown in a session, with the player's way through it."""

    index: int
    spec: dict[str, Any]
    seed: int
    scene: SceneSession
    card: str | None
    made: dict[str, Any]
    distance: float | None = None
    meter: dict[str, Any] | None = None
    arrival: str | None = None


@dataclass
class Session:
    id: str
    seed: int
    log_path: Path
    cohort: Cohort | None = None
    client: Client | None = None
    scenes: list[Shown] = field(default_factory=list)
    lock: threading.Lock = field(default_factory=threading.Lock)
    over: str | None = None
    dream: Dream | None = None
    goal: Goal | None = None
    distances: dict[EpisodeKey, float] = field(default_factory=dict)
    jump_cap: int | None = None
    survey: Literal["pending", "submitted"] | None = None
    # When a call last named the session, by the game's clock.
    last_call: float = 0.0

    @property
    def current(self) -> Shown:
        return self.scenes[-1]

    @property
    def played(self) -> set[str]:
        return {shown.spec["episode"]["record_id"] for shown in self.scenes}


class Game:
    """The store, the run and the composer, shared by every session."""

    def __init__(
        self,
        store: Store,
        run_dir: Path,
        model: ChatModel | None,
        *,
        load: Loader = load_source,
        tale_text: TaleText = corpus_text,
        cache_dir: Path = CACHE_DIR,
        sessions_dir: Path = SESSIONS_DIR,
        graph_dir: Path | None = None,
        workers: int = 6,
        prefetch: bool = True,
        clock: Callable[[], float] = time.monotonic,
        limits: Limits = DEFAULT_LIMITS,
    ) -> None:
        self.store = store
        self.run_dir = run_dir
        self.model = model
        self.load = load
        self.tale_text = tale_text
        self.cache_dir = cache_dir
        self.sessions_dir = sessions_dir
        self.graph_dir = graph_dir if graph_dir is not None else cache_dir.parent / "quest"
        self.prefetching = prefetch
        self.clock = clock
        self.limits = limits
        self.sessions: dict[str, Session] = {}
        # The sessions being opened, which aren't in the dictionary yet.
        self._opening = 0
        self._executor = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="prefetch")
        self._composing: dict[Path, Future[Creation]] = {}
        # Guards the sessions and the dictionaries of work under way. Held only briefly, never while working.
        self._lock = threading.Lock()
        # Loads the jump graph once. Sessions only wait for it before the graph is ready.
        self._quest_lock = threading.Lock()
        self._quest: tuple[Graph, Store, Solver] | None = None
        self._distances: dict[Facets, Future[dict[EpisodeKey, float]]] = {}

    @property
    def mode(self) -> str:
        return self.model.name if self.model else "defaults"

    def close(self) -> None:
        self._executor.shutdown(wait=False, cancel_futures=True)

    # Composing, once per scene

    def compose(self, source: Source) -> Creation:
        """The scene of an episode, waiting for a composition already under way. Raises Unplayable."""
        path = cache_path(source, self.mode, self.cache_dir)
        with self._lock:
            future = self._composing.get(path)
            if future is None:
                future = Future()
                self._composing[path] = future
                owner = True
            else:
                owner = False
        if not owner:
            return future.result()
        try:
            creation = cached_scene(source, self.model, cache_dir=self.cache_dir)
        except BaseException as error:
            future.set_exception(error)
            raise
        else:
            future.set_result(creation)
            return creation
        finally:
            with self._lock:
                self._composing.pop(path, None)

    def draw(self, query: Query, seed: int, played: set[str], *, quest: bool = False) -> Draw:
        """Select the next episode and make its scene, drawing again past unplayable episodes."""
        excluded = set(played)
        rejected: list[dict[str, Any]] = []
        store = self.quest_store()[1] if quest else self.store
        for attempt in range(MAX_REDRAWS):
            try:
                selection = select(query, store, seed=seed + attempt, played=excluded)
            except LookupError as error:
                raise SessionOver(str(error)) from error
            episode = selection.chosen.episode
            try:
                source = self.load(self.run_dir, episode.record_id, episode.episode)
                creation = self.compose(source)
            except Unplayable as error:
                rejected.append(
                    {"record_id": episode.record_id, "episode": episode.episode, "seed": seed + attempt,
                     "reason": str(error)}
                )  # fmt: skip
                excluded.add(episode.record_id)
                continue
            return Draw(selection, source, creation, rejected)
        raise SessionOver(f"{MAX_REDRAWS} draws in a row gave episodes the scene creator can't play")

    # Prefetch

    def prefetch(self, session: Session, shown: Shown) -> list[Future[Any]]:
        """Compose in the background the scene behind every combination of picks and open exit."""
        if not self.prefetching:
            return []
        played = session.played
        return [
            self._executor.submit(self._prefetch_one, query, shown.seed, played, session.goal is not None)
            for _, _, query in scene_queries(shown.spec)
        ]

    def _prefetch_one(self, query: Query, seed: int, played: set[str], quest: bool) -> None:
        try:
            self.draw(query, seed, played, quest=quest)
        except Exception:  # noqa: BLE001 - a failed prefetch is retried when the player takes the exit
            pass

    def _build_graph(self) -> Graph:
        queries = {}
        for episode in self.store.episodes:
            try:
                source = self.load(self.run_dir, *episode.key)
                default = create_scene(source, None)
            except Unplayable:
                continue
            queries[episode.key] = tuple(scene_queries(default.spec))
        store = Store(tuple(episode for episode in self.store.episodes if episode.key in queries), self.store.digest)
        return build_graph(store, queries)

    def _quest_state(self) -> tuple[Graph, Store, Solver]:
        quest = self._quest
        if quest is None:
            with self._quest_lock:
                if self._quest is None:
                    name = f"v{GRAPH_VERSION}.{DEFAULTS_VERSION}.{self.run_dir.name}.{self.store.digest}.json"
                    graph = cached_graph(self.graph_dir / name, self._build_graph)
                    store = Store(tuple(e for e in self.store.episodes if e.key in graph), self.store.digest)
                    self._quest = graph, store, Solver.of(graph)
                quest = self._quest
        return quest

    def quest_store(self) -> tuple[Graph, Store]:
        """Load the default-scene graph and the exact set of episodes that it can play."""
        graph, store, _ = self._quest_state()
        return graph, store

    def goal_distances(self, goal: Goal) -> dict[EpisodeKey, float]:
        """Solve each goal once. Other goals, and other sessions' draws, don't wait for it."""
        facets = tuple(sorted(goal.facets))
        with self._lock:
            future = self._distances.get(facets)
            owner = future is None
            if owner:
                future = self._distances[facets] = Future()
        if not owner:
            return future.result()
        try:
            _, store, solver = self._quest_state()
            query = goal_query(facets)
            targets = {episode.key for episode in store.episodes if all(episode.matches(t) for t in query.terms)}
            distances = solver.distances(targets)
        except BaseException as error:
            with self._lock:
                self._distances.pop(facets, None)
            future.set_exception(error)
            raise
        future.set_result(distances)
        return distances

    def warm_quest(self) -> None:
        """Load the graph and solve the cards before the first player arrives."""
        for card in CARDS:
            self.goal_distances(card)

    def _can_start(self, goal: Goal) -> bool:
        return bool(start_keys(self.goal_distances(goal)))

    def card_report(self) -> list[dict[str, Any]]:
        _, store = self.quest_store()
        rows = []
        for card in CARDS:
            distances = self.goal_distances(card)
            matches = [key for key, distance in distances.items() if distance == 0]
            starts = start_keys(distances)
            above_five = sum(distance > START_MAX + TOLERANCE for distance in distances.values())
            rows.append(
                {
                    "card": card.label,
                    "goal_episodes": len(matches),
                    "goal_tales": len({key[0] for key in matches}),
                    "above_zero_below_three": len(distances) - len(matches) - len(starts) - above_five,
                    "three_to_five": len(starts),
                    "above_five": above_five,
                    "no_finite_distance": len(store.episodes) - len(distances),
                    "farthest_finite": round(max(distances.values()), 2) if distances else None,
                }
            )
        return rows

    # Sessions

    def _log(self, session: Session, event: str, **data: Any) -> None:
        session.log_path.parent.mkdir(parents=True, exist_ok=True)
        line = json.dumps({"at": _stamp(), "session": session.id, "event": event, **data}, ensure_ascii=False)
        with session.log_path.open("a", encoding="utf-8") as handle:
            handle.write(line + "\n")

    def _show(self, session: Session, draw: Draw | None, source: Source, creation: Creation) -> Shown:
        spec = creation.spec
        card = None
        if draw is not None:
            why = draw.selection.why(self.tale_text)
            spec = attach_why(spec, why, source)
            card = thread_card(draw.selection.query)
        index = len(session.scenes)
        made = {"outcome": creation.outcome, "repairs": creation.repairs, "error": creation.error}
        shown = Shown(
            index, spec, scene_seed(session.seed, index), SceneSession(spec, session.id, clock=self.clock), card, made
        )
        quest_details = self._measure(session, shown, source) if session.goal else {}
        session.scenes.append(shown)
        self._log(
            session, "scene", index=index, seed=shown.seed, made=made, thread_card=card, spec=spec, **quest_details
        )
        if session.goal and shown.distance == 0:
            self._end(session, "goal_reached", "You reached a tale that fits your goal.")
        elif session.jump_cap is not None and index >= session.jump_cap:
            self._end(session, "out_of_jumps", "You’ve used all your jumps.")
        else:
            self.prefetch(session, shown)
        return shown

    def _measure(self, session: Session, shown: Shown, source: Source) -> dict[str, Any]:
        goal = session.goal
        assert goal is not None
        _, store = self.quest_store()
        key = (source.record_id, source.episode)
        episode = next(episode for episode in store.episodes if episode.key == key)
        # Every reading, the first included, comes from the exits this scene offers, so that closer
        # and further compare like with like. The log keeps the graph's ideal reading beside it.
        actual, chance, pairs = scene_distance(shown.spec, episode, store, session.distances, session.played)
        shown.distance = actual
        trend = None
        if session.scenes:
            previous = session.current.distance
            current = shown.distance
            if previous is None:
                trend = "same" if current is None else "closer"
            elif current is None:
                trend = "further"
            elif abs(current - previous) <= TOLERANCE:
                trend = "same"
            else:
                trend = "closer" if current < previous else "further"
        reading = {
            "distance": shown.distance,
            "chance": chance,
            "trend": trend,
            "matches": match_goal(episode, goal_query(goal.facets), source.text),
        }
        if session.scenes:
            shown.meter = reading
        return {"meter": reading, "ideal_distance": session.distances.get(key), "pairs": pairs}

    def _drop_idle(self) -> None:
        """Forget the sessions that no call has named for too long. Their logs stay. Call it with the lock held."""
        oldest = self.clock() - self.limits.idle_hours * HOUR
        for session in [s for s in self.sessions.values() if s.last_call <= oldest]:
            del self.sessions[session.id]

    @contextmanager
    def _place(self) -> Iterator[None]:
        """Keep a place in memory for a session while it is opened. Raises Resting when none is left."""
        with self._lock:
            self._drop_idle()
            if len(self.sessions) + self._opening >= self.limits.sessions_in_memory:
                now = self.clock()
                longest_idle = min((s.last_call for s in self.sessions.values()), default=now)
                raise Resting(longest_idle + self.limits.idle_hours * HOUR - now)
            self._opening += 1
        try:
            yield
        finally:
            with self._lock:
                self._opening -= 1

    def start(
        self,
        start: str | None = None,
        seed: int | None = None,
        *,
        quest: bool = False,
        cohort: Cohort | None = None,
        client: Client | None = None,
        time_of_day: TimeOfDay | None = None,
    ) -> Session:
        """Begin the dream, a named debug episode, or a seeded random scene for existing callers.

        ``client`` names who asked: the text client, the 3D game, or none, for a page from before
        clients said. A quest in the 3D game has no cohort. Any other quest counts as a newcomer's
        unless its cohort says otherwise. ``time_of_day`` is the time of day the 3D game's walk
        starts in, logged so that with the seed the walk's times of day can be replayed.

        Raises Resting when the service holds as many sessions as it may.
        """
        if quest and start:
            raise ValueError("the quest chooses its first episode from the goal")
        if cohort is not None and not quest:
            raise ValueError("a cohort session must start from a quest goal")
        if cohort is not None and client == "3d":
            raise ValueError("a session in the 3D game belongs to no cohort")
        if quest and cohort is None and client != "3d":
            cohort = "newcomer"
        with self._place():
            cards = tuple(card for card in CARDS if self._can_start(card)) if quest else ()
            named = None
            if start:
                # Made first, so that an episode that can't be played leaves no log behind.
                source = self.load(self.run_dir, *parse_start(start))
                named = source, self.compose(source)
            seed = random.SystemRandom().randrange(2**31) if seed is None else seed
            session_id = uuid.uuid4().hex[:12]
            stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
            session = Session(
                session_id, seed, self.sessions_dir / f"{stamp}.{session_id}.jsonl", cohort=cohort, client=client
            )
            self._log(
                session, "start", seed=seed, start=start, composer=self.mode, store_digest=self.store.digest,
                annotation_run=self.run_dir.name, cohort=cohort, client=client, time_of_day=time_of_day,
            )  # fmt: skip
            if quest:
                session.dream = Dream(cards, self.model)
                self._log(session, "dream", reply=session.dream.reply, cards=[card.view() for card in cards])
            elif named:
                self._show(session, None, *named)
            else:
                source, creation = self._random_start(session, seed)
                self._show(session, None, source, creation)
            with self._lock:
                session.last_call = self.clock()
                self.sessions[session.id] = session
            return session

    def _opening_dream(self, session: Session) -> Dream:
        if session.over:
            raise SessionOver(session.over)
        if session.dream is None or session.scenes:
            raise ValueError("the opening dream is no longer active")
        return session.dream

    def dream_answer(self, session_id: str, text: str) -> Session:
        session = self.session(session_id)
        with session.lock:
            turn = self._opening_dream(session).answer(text, self._can_start)
            self._log(session, "dream_turn", **turn.view())
        return session

    def confirm_goal(self, session_id: str, card: str | None) -> Session:
        session = self.session(session_id)
        with session.lock:
            goal = self._opening_dream(session).confirm(card)
            distances = self.goal_distances(goal)
            key = choose_start(distances, session.seed)
            source = self.load(self.run_dir, *key)
            creation = self.compose(source)
            session.goal, session.distances = goal, distances
            distance = distances[key]
            session.jump_cap = min(8, math.ceil(distance + 3))
            self._log(session, "goal", goal=goal.view(), start=list(key), distance=distance, cap=session.jump_cap)
            self._show(session, None, source, creation)
        return session

    def answer_arrival(
        self,
        session_id: str,
        index: int,
        answer: str | None,
        continue_playing: bool,
        rating: ArrivalRating | None = None,
    ) -> Session:
        """Record feedback about the last tale before showing the end questions."""
        session = self.session(session_id)
        with session.lock:
            shown = self._check_scene(session, index, allow_over=True)
            if not shown.arrival:
                raise ValueError("there is no arrival question to answer")
            if continue_playing:
                raise ValueError("this walk has ended")
            answer = (answer or "").strip() or None
            self._log(session, "arrival_answer", index=index, answer=answer, rating=rating)
            shown.arrival = None
        return session

    def submit_survey(self, session_id: str, ratings: dict[str, int], comment: str | None) -> Session:
        session = self.session(session_id)
        with session.lock:
            if session.survey == "submitted":
                return session
            if session.survey != "pending" or (session.scenes and session.current.arrival):
                raise ValueError("the end questions are not available yet")
            for question, rating in ratings.items():
                self._log(session, "survey_rating", question=question, rating=rating)
            if comment and (comment := comment.strip()):
                self._log(session, "survey_comment", comment=comment)
            session.survey = "submitted"
        return session

    def _end(self, session: Session, reason: str, message: str) -> None:
        session.over = message
        self._log(session, "over", index=session.current.index if session.scenes else None, reason=reason)
        if session.dream is not None:
            session.survey = "pending"
            if session.goal is not None:
                shown = session.current
                shown.arrival = (
                    session.dream.arrive(session.goal)
                    if reason == "goal_reached"
                    else "Was this the story you were looking for?"
                )
                self._log(session, "arrival", index=shown.index, question=shown.arrival)

    def set_cohort(self, session_id: str, cohort: Cohort) -> Session:
        """Retag a quest, for a team member who opened the game from an untagged link."""
        session = self.session(session_id)
        with session.lock:
            if session.dream is None:
                raise ValueError("only a quest belongs to a cohort")
            if session.client == "3d":
                raise ValueError("a session in the 3D game belongs to no cohort")
            if session.cohort != cohort:
                session.cohort = cohort
                self._log(session, "cohort", index=session.current.index if session.scenes else None, cohort=cohort)
        return session

    def give_up(self, session_id: str) -> Session:
        session = self.session(session_id)
        with session.lock:
            if not session.over:
                self._end(session, "gave_up", "You left the search.")
        return session

    def _random_start(self, session: Session, seed: int) -> tuple[Source, Creation]:
        episodes = sorted(self.store.episodes, key=lambda e: (e.record_id, e.episode))
        order = random.Random(seed).sample(episodes, k=len(episodes))
        for episode in order[:MAX_REDRAWS]:
            try:
                source = self.load(self.run_dir, episode.record_id, episode.episode)
                return source, self.compose(source)
            except Unplayable as error:
                self._log(session, "rejected", record_id=episode.record_id, episode=episode.episode, reason=str(error))
        raise SessionOver("no playable episode found to start from")

    def session(self, session_id: str) -> Session:
        with self._lock:
            self._drop_idle()
            session = self.sessions.get(session_id)
            if session is None:
                raise KeyError(f"no session {session_id!r}")
            session.last_call = self.clock()
            return session

    def _check_scene(self, session: Session, index: int, *, allow_over: bool = False) -> Shown:
        if session.over and not allow_over:
            raise SessionOver(session.over)
        if not session.scenes:
            raise ValueError("choose a goal before walking")
        if index != session.current.index:
            raise ValueError(f"scene {index} is not the current scene, {session.current.index}")
        return session.current

    def _walking_scene(self, session: Session, index: int) -> Shown:
        shown = self._check_scene(session, index)
        if shown.arrival:
            raise ValueError("answer the dream before walking on")
        return shown

    def pick(self, session_id: str, index: int, option_id: str) -> Shown:
        session = self.session(session_id)
        with session.lock:
            shown = self._walking_scene(session, index)
            shown.scene.pick(option_id)
            self._log(session, "pick", index=index, option=option_id, retries=shown.scene.retries)
            return shown

    def take_exit(self, session_id: str, index: int, exit_id: str, expectation: str | None = None) -> Shown:
        """Commit the scene at an exit, and show the next scene."""
        session = self.session(session_id)
        with session.lock:
            shown = self._walking_scene(session, index)
            commit = shown.scene.commit(exit_id, expectation if session.goal is None else None)
            self._log(session, "commit", index=index, options=shown.scene.picks, commit=commit)
            query = shown.scene.query(commit)
            try:
                draw = self.draw(query, shown.seed, session.played, quest=session.goal is not None)
            except Exception as error:  # the scene has ended at its exit, so the session can't go on without a draw
                reason = str(error) if isinstance(error, SessionOver) else f"{type(error).__name__}: {error}"
                message = (
                    "This session has run out of tales to follow."
                    if isinstance(error, SessionOver)
                    else "The next tale could not be opened."
                )
                self._end(session, reason, message)
                if isinstance(error, SessionOver):
                    raise
                raise SessionOver(session.over) from error
            self._log(
                session, "selection", index=index, selection=draw.selection.to_dict(), rejected=draw.rejected
            )  # fmt: skip
            return self._show(session, draw, draw.source, draw.creation)
