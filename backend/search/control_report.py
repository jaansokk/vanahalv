"""Summarize tagged goal-quest logs without printing tales or player words.

A quest in the 3D game has no cohort, so the report leaves it out. Logs from before sessions named
their client may hold the 3D game's quests as newcomers'. ``search.mark_clients`` marks the ones it
can tell came from the text client, and ``--text-only`` keeps only those.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter
from collections.abc import Iterable
from functools import cache
from pathlib import Path
from statistics import median
from typing import Any

from scenes.creator import _default_run, create_scene
from scenes.source import RUNS_DIR
from search.control_metrics import choice_score, clopper_pearson, poisson_binomial_upper_tail
from search.control_walkers import POLICIES, walk
from search.engine import Store
from search.index_store import DB_PATH, check_run
from search.quest import EpisodeKey, scene_queries
from service.dream import CARDS, Goal
from service.game import SESSIONS_DIR, Game

COHORTS = ("newcomer", "team")
CLIENTS = ("text", "3d", "unknown")
RATINGS = ("yes", "partly", "no")
QUESTIONS = ("control", "understanding", "trust")
Event = dict[str, Any]
Choice = tuple[bool, float]


def cohort_of(events: list[Event]) -> str | None:
    """The session's cohort: the last retag from the sidebar, or the one it started with."""
    retags = [e["cohort"] for e in events if e["event"] == "cohort"]
    return retags[-1] if retags else events[0].get("cohort")


def client_of(events: list[Event]) -> str:
    """The client that played the session, as its start names it or ``search.mark_clients`` marked it."""
    named = events[0].get("client")
    if named:
        return named
    marks = [e["client"] for e in events if e["event"] == "client_mark"]
    return (marks[-1] if marks else None) or "unknown"


def kept(sessions: list[list[Event]], text_only: bool) -> list[list[Event]]:
    """The sessions the report counts: all of them, or with ``text_only`` those known to be the text client's."""
    return [events for events in sessions if client_of(events) == "text"] if text_only else sessions


def read_sessions(directory: Path) -> Iterable[list[Event]]:
    for path in sorted(directory.glob("*.jsonl")):
        # A player may be writing the next record while the report runs.
        contents = path.read_bytes()
        complete = contents[: contents.rfind(b"\n") + 1]
        try:
            events = [json.loads(line) for line in complete.split(b"\n") if line]
        except ValueError:
            raise ValueError(f"invalid JSON in session log {path.name}") from None
        if events and events[0]["event"] == "start" and cohort_of(events) in COHORTS:
            yield events


def _choices(events: list[Event]) -> list[tuple[int, Choice]]:
    offered = {e["index"]: e["pairs"] for e in events if e["event"] == "scene" and "pairs" in e}
    scores = []
    for e in events:
        if e["event"] != "commit" or e["index"] not in offered:
            continue
        result = choice_score(offered[e["index"]], e["options"], e["commit"]["exit"])
        if result is not None:
            scores.append((e["index"], result))
    return scores


def _rate(successes: int, trials: int) -> dict[str, Any]:
    return {
        "count": successes,
        "total": trials,
        "share": successes / trials if trials else None,
        "interval_95": clopper_pearson(successes, trials),
    }


def _choice_summary(choices: list[Choice]) -> dict[str, Any]:
    successes = sum(best for best, _ in choices)
    probabilities = [chance for _, chance in choices]
    return {
        **_rate(successes, len(choices)),
        "expected_share_by_chance": sum(probabilities) / len(choices) if choices else None,
    }


def _outcomes(results: list[tuple[bool, int]]) -> dict[str, Any]:
    jumps = [jumps for _, jumps in results]
    return {
        "goals_reached": _rate(sum(reached for reached, _ in results), len(results)),
        "jumps": {"per_walk": jumps, "median": median(jumps) if jumps else None},
    }


def report(sessions: list[list[Event]], game: Game | None, *, text_only: bool = False) -> dict[str, Any]:
    """Use only fixed labels, counts and published run configuration in the report.

    With ``text_only``, leave out every session not known to come from the text client.
    """
    tagged = len(sessions)
    sessions = kept(sessions, text_only)

    @cache
    def queries(key: EpisodeKey):
        assert game is not None
        source = game.load(game.run_dir, *key)
        return {(options, exit_id): query for options, exit_id, query in scene_queries(create_scene(source, None).spec)}

    groups = [card.card for card in CARDS] + ["conversation"]
    cohorts = {}
    for cohort in COHORTS:
        logs = [events for events in sessions if cohort_of(events) == cohort]
        scores = [_choices(events) for events in logs]
        choices = [choice for player in scores for _, choice in player]
        arrivals = Counter(e.get("rating") for events in logs for e in events if e["event"] == "arrival_answer")
        answers: dict[str, list[int]] = {question: [] for question in QUESTIONS}
        turns = []
        outcomes = {group: {policy: [] for policy in ("players", *POLICIES)} for group in groups}
        confirmed_goals = 0
        for events in logs:
            for e in events:
                if e["event"] == "survey_rating":
                    answers[e["question"]].append(e["rating"])
            turns.append(sum(e["event"] == "dream_turn" for e in events))
            goal_event = next((e for e in events if e["event"] == "goal"), None)
            if goal_event is None:
                continue
            confirmed_goals += 1
            assert game is not None
            started = events[0]
            if (started["store_digest"], started["annotation_run"]) != (game.store.digest, game.run_dir.name):
                raise ValueError("a tagged session uses a different index or annotation run")
            goal_data = goal_event["goal"]
            group = goal_data["card"] or "conversation"
            goal = Goal(tuple((facet["facet"], facet["value"]) for facet in goal_data["facets"]), "")
            graph, store = game.quest_store()
            distances = game.goal_distances(goal)
            start = (goal_event["start"][0], goal_event["start"][1])
            cap = goal_event["cap"]
            scenes = [e for e in events if e["event"] == "scene"]
            reached = any(e.get("ideal_distance") == 0 for e in scenes)
            outcomes[group]["players"].append((reached, max((e["index"] for e in scenes), default=0)))
            for policy in POLICIES:
                outcomes[group][policy].append(
                    walk(policy, graph, store, queries, distances, start, started["seed"], cap)
                )

        clients = Counter(client_of(events) for events in logs)
        cohorts[cohort] = {
            "sessions": len(logs),
            "clients": {client: clients[client] for client in CLIENTS},
            "ended": sum(any(e["event"] == "over" for e in events) for events in logs),
            "confirmed_goals": confirmed_goals,
            "conversation_goals": len(outcomes["conversation"]["players"]),
            "conversation_turn_histogram": dict(sorted(Counter(turns).items())),
            "best_choices": {
                **_choice_summary(choices),
                "poisson_binomial_upper_p": poisson_binomial_upper_tail(
                    [chance for _, chance in choices], sum(best for best, _ in choices)
                ),
                "by_player": [_choice_summary([choice for _, choice in player]) for player in scores],
                "first_two_jumps": _choice_summary(
                    [choice for player in scores for index, choice in player if index < 2]
                ),
                "later_jumps": _choice_summary([choice for player in scores for index, choice in player if index >= 2]),
            },
            "by_goal": {
                group: {policy: _outcomes(results) for policy, results in policies.items()}
                for group, policies in outcomes.items()
            },
            "arrival_answers": {rating: arrivals[rating] for rating in RATINGS},
            "end_answers": {
                question: {"count": len(values), "median": median(values) if values else None}
                for question, values in answers.items()
            },
        }

    return {
        "method": {
            "steering": "Actual option-exit pairs scored by their logged expected distance, including ties. "
            "Chance chooses an option, then one exit it opens, uniformly. Only scorable commits count.",
            "inference": "One-sided exact Poisson–binomial test and Clopper–Pearson 95% intervals. "
            "Repeated jumps from the same player may be dependent. Early and later jumps are descriptive.",
            "completion": "First indexed goal match among scenes shown, including at the cap. "
            "All sessions with a confirmed goal count, including walks without a recorded end.",
            "walkers": "Default scenes on the same store, goal, start, seed and cap. "
            "Each walk stops on its first match and leaves out previously visited tales.",
            "clients": "A quest in the 3D game has no cohort. A session's client is the one its start names, "
            "or the one search.mark_clients marked; unknown when either client could have played it.",
        },
        "text_only": text_only,
        "left_out": tagged - len(sessions),
        "store_digests": sorted({events[0]["store_digest"] for events in sessions}),
        "composers": sorted({events[0]["composer"] for events in sessions}),
        "cohorts": cohorts,
    }


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sessions", type=Path, default=SESSIONS_DIR)
    parser.add_argument("--index", type=Path, default=DB_PATH)
    parser.add_argument("--run", help=f"annotation run name under {RUNS_DIR}")
    parser.add_argument(
        "--text-only",
        action="store_true",
        help="leave out sessions not known to come from the text client (see search.mark_clients)",
    )
    args = parser.parse_args(argv)
    if not args.sessions.is_dir():
        parser.error("the session log directory does not exist")
    game = None
    try:
        sessions = list(read_sessions(args.sessions))
        # Only the sessions the report keeps need the index, so a left-out goal doesn't ask for it.
        if any(e["event"] == "goal" for events in kept(sessions, args.text_only) for e in events):
            run = RUNS_DIR / args.run if args.run else _default_run()
            check_run(args.index, run)
            game = Game(Store.load(args.index), run, None, prefetch=False)
        result = report(sessions, game, text_only=args.text_only)
    except (FileNotFoundError, ValueError) as error:
        parser.error(str(error))
    finally:
        if game is not None:
            game.close()
    print(json.dumps(result, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
