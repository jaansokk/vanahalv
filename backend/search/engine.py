"""The selection engine: choose the next episode from the signals committed at an exit.

The engine reads the episode index store
(``search/index_store.py``). Given a commit of signals (``prototype/schemas/signals.v1.schema.json``):

1. **Query.** It weights the signals into a query. Exit facets weigh 3, and the facets of choice,
   item and character signals weigh 1. A facet value counts once, at its highest weight. When one
   signal carries both a role and an action, such as the crumb exit's helper and kindness, the
   query binds them. Only the signals that gave a role its weight bind it, so an earlier choice
   can't loosen or tighten what the exit asks for.
2. **Filters.** Only episodes the prototype can play count: those with a template and a place in
   the text, from tales not yet played in the session.
3. **Score.** Each episode scores the weighted overlap of the query's facet values with its own.
   A bound role counts only where one action of the episode, as agent or patient, or one hook
   carries the role with one of its bound actions. The action still counts on its own. Each tale
   keeps its best episode, the earliest one on a tie.
4. **Pool.** The pool is the tales that match the most exit facets, so the next episode carries
   every facet of the exit whenever any unplayed tale does.
5. **Draw.** A random generator seeded with a logged seed draws one from the pool. Each episode
   has one ticket, plus one for each weight of the earlier signals' facets it matches, so earlier
   choices tilt the odds.
6. **Explanation.** For the chosen episode it gives each facet that matched, the field of the
   episode that matched it, and its Seto quote, cut from the tale at the record's offsets, in the
   shape of the scene spec's ``why``. A facet that only a hook carries has no quote, since hooks
   are English lines: the match comes from what the episode means, and the quote follows it.

No language model chooses, so every choice traces back to the signals. Jaan decided the pool,
the relation rule and the place of hooks on 30 November 2026. They may change once the game has been played. Telemetry has no influence yet.

The same query and seed give the same episode on the same store. The store grows as the
annotation run adds tales, so each selection records the store's digest.

    uv run python -m search.engine select --scene SCENE.json --option give-bell --exit follow-crumb [--seed 7]
    uv run python -m search.engine select --commit COMMIT.json [--scene SCENE.json] [--played mjp02327]
    uv run python -m search.engine coverage
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import sqlite3
import statistics
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any

from annotation.corpus import load_tale
from prototype.contract import signal_errors
from search.index_store import DB_PATH

SOURCE_WEIGHTS: dict[str, float] = {"exit": 3.0, "choice": 1.0, "item": 1.0, "character": 1.0}

TaleText = Callable[[str], str]


def corpus_text(record_id: str) -> str:
    """A tale's text from the local corpus, as the record's offsets count it."""
    return load_tale(record_id).text


@dataclass(frozen=True)
class Term:
    """One facet value of a query, with its weight and the kind of signal that gave that weight.

    For a role, ``bound`` holds the actions of each signal that gave the role its weight, one set
    per signal. Only those signals bind the role, so an earlier choice can't loosen or tighten
    what the exit asks for.
    """

    facet: str
    value: str
    weight: float
    source: str
    bound: tuple[frozenset[str], ...] = ()

    @property
    def leads(self) -> bool:
        """Whether the term comes from the exit, which decides the pool."""
        return self.source == "exit"

    @property
    def bound_actions(self) -> frozenset[str]:
        """The actions a role must share one action or hook with, or none if any of its signals leaves it free."""
        if self.facet != "role" or not self.bound or not all(self.bound):
            return frozenset()
        return frozenset().union(*self.bound)


@dataclass(frozen=True)
class Query:
    """A weighted set of facet values."""

    terms: tuple[Term, ...]

    @property
    def bindings(self) -> frozenset[tuple[str, str]]:
        """The (role, action) pairs that bind the query's roles."""
        return frozenset((term.value, action) for term in self.terms for action in term.bound_actions)


def query_from_signals(signals: Iterable[dict[str, Any]]) -> Query:
    """Weight signals into a query, the exit's facets first. Telemetry carries no facets, so it adds nothing yet."""
    terms: dict[tuple[str, str], Term] = {}
    weighted = [signal for signal in signals if signal["kind"] in SOURCE_WEIGHTS]
    for signal in sorted(weighted, key=lambda signal: -SOURCE_WEIGHTS[signal["kind"]]):
        weight = SOURCE_WEIGHTS[signal["kind"]]
        pairs = [(facet["facet"], facet["value"]) for facet in signal["facets"]]
        actions = frozenset(value for facet, value in pairs if facet == "action")
        for key in pairs:
            bound = (actions,) if key[0] == "role" else ()
            current = terms.get(key)
            if current is None:
                terms[key] = Term(*key, weight, signal["kind"], bound)
            elif current.weight == weight and bound:
                terms[key] = replace(current, bound=current.bound + bound)
    return Query(tuple(terms.values()))


def query_from_commit(commit: dict[str, Any], spec: dict[str, Any] | None = None) -> Query:
    """Check a commit, against its scene spec when given, and weight its signals into a query."""
    errors = signal_errors(commit, spec)
    if errors:
        raise ValueError("invalid commit: " + "; ".join(errors))
    return query_from_signals(commit["signals"])


def commit_for(
    spec: dict[str, Any], options: Sequence[str], exit_id: str, session: str = "engine", at: str | None = None
) -> dict[str, Any]:
    """Build the commit a client would send after picking ``options`` and taking ``exit_id``.

    For tests and the command line. ``search.signals.SceneSession`` builds a client's commits on
    top of it, with telemetry and the player's expectation.
    """
    signals: list[dict[str, Any]] = []
    for option_id in options:
        found = [
            (interaction, option)
            for interaction in spec["interactions"]
            for option in interaction["options"]
            if option["id"] == option_id
        ]
        if not found:
            raise ValueError(f"no option {option_id!r} in scene {spec['id']!r}")
        interaction, option = found[0]
        signals += [{**signal, "interaction": interaction["id"], "option": option_id} for signal in option["signals"]]
    exits = {exit_["id"]: exit_ for exit_ in spec["exits"]}
    if exit_id not in exits:
        raise ValueError(f"no exit {exit_id!r} in scene {spec['id']!r}")
    signals.append({"kind": "exit", "exit": exit_id, "facets": exits[exit_id]["facets"]})
    return {
        "version": "v1",
        "session": session,
        "scene": spec["id"],
        "exit": exit_id,
        "at": at or "2026-11-30T00:00:00Z",
        "signals": signals,
        "expectation": None,
    }


def _hook_note(hook: dict[str, Any]) -> str:
    """A hook's English line, to stand in the why line where the episode has no Seto quote for a facet."""
    return f"in a hook: {hook['text'].rstrip('.')}"


@dataclass(frozen=True)
class Evidence:
    """Where an episode shows a facet value: the field, a Seto span or word, and an English note."""

    field: str
    span: tuple[int, int] | None
    word: str | None
    note_en: str


@dataclass(frozen=True)
class Episode:
    """One playable episode of the store, with its facet values and its (role, action) pairs."""

    record_id: str
    episode: int
    template: str
    char_start: int
    char_end: int
    setting: str
    mechanic: str
    characters: dict[str, dict[str, Any]]
    actions: tuple[dict[str, Any], ...]
    choice: dict[str, Any] | None
    items: tuple[dict[str, Any], ...]
    hooks: tuple[dict[str, Any], ...]
    values: dict[str, frozenset[str]]
    pairs: frozenset[tuple[str, str]]

    @classmethod
    def from_row(cls, row: Sequence[Any]) -> Episode:
        record_id, episode, template, char_start, char_end, setting, mechanic = row[:7]
        characters = {character["id"]: character for character in json.loads(row[7])}
        actions = tuple(json.loads(row[8]))
        choice = json.loads(row[9]) if row[9] else None
        items = tuple(json.loads(row[10]))
        hooks = tuple(json.loads(row[11]))

        def roles_of(action: dict[str, Any]) -> set[str]:
            people = (action.get("agent"), action.get("patient"))
            return {characters[who]["role"] for who in people if who in characters}

        values = {
            "action": frozenset(
                {action["action"] for action in actions}
                | ({choice["chosen_action"]} if choice else set())
                | {action for hook in hooks for action in hook["actions"]}
            ),
            "role": frozenset(
                {character["role"] for character in characters.values()}
                | {role for hook in hooks for role in hook["roles"]}
            ),
            "item_function": frozenset(item["function"] for item in items),
            "setting": frozenset({setting}),
            "mechanic": frozenset({mechanic}),
        }
        pairs = {(role, action["action"]) for action in actions for role in roles_of(action)}
        pairs |= {(role, action) for hook in hooks for role in hook["roles"] for action in hook["actions"]}
        return cls(
            record_id, episode, template, char_start, char_end, setting, mechanic,
            characters, actions, choice, items, hooks, values, frozenset(pairs),
        )  # fmt: skip

    @property
    def key(self) -> tuple[str, int]:
        return self.record_id, self.episode

    def matches(self, term: Term) -> bool:
        """Whether the episode carries a term, with a bound role carried together with one of its actions."""
        if term.value not in self.values.get(term.facet, frozenset()):
            return False
        bound = term.bound_actions
        return not bound or any((term.value, action) in self.pairs for action in bound)

    def roles_of(self, action: dict[str, Any]) -> set[str]:
        people = (action.get("agent"), action.get("patient"))
        return {self.characters[who]["role"] for who in people if who in self.characters}

    def span_of(self, record: dict[str, Any]) -> tuple[int, int] | None:
        """The offsets of a quoted action or choice, if it was found in the tale and lies in this episode."""
        start, end = record.get("char_start"), record.get("char_end")
        if start is None or end is None or not self.char_start <= start < end <= self.char_end:
            return None
        return int(start), int(end)

    def gloss(self, character_id: str | None) -> str | None:
        character = self.characters.get(character_id) if character_id else None
        return character["gloss_en"] if character else None

    def describe(self, action: dict[str, Any]) -> str:
        agent, patient = self.gloss(action.get("agent")), self.gloss(action.get("patient"))
        if agent and patient:
            return f"{agent} → {patient}"
        if agent:
            return f"by {agent}"
        if patient:
            return f"to {patient}"
        return action.get("object_en") or ""

    def _part_in(self, action: dict[str, Any], role: str) -> str:
        """Who holds the role in an action, and whether they do it or receive it."""
        agent = action.get("agent")
        if agent in self.characters and self.characters[agent]["role"] == role:
            return f"{self.gloss(agent)}, who does the {action['action']}"
        return f"{self.gloss(action.get('patient'))}, who receives the {action['action']}"

    def evidence(self, term: Term, text: str | None = None) -> Evidence | None:
        """Where the episode shows a term, preferring fields with a Seto quote, or None if it doesn't.

        Given the tale's text, an item function is shown by the first item of that function whose
        Seto word is found in the episode, so a later item can supply the quote the first lacks.
        """
        if not self.matches(term):
            return None
        if term.facet == "action":
            return self._action_evidence(term.value)
        if term.facet == "role":
            return self._role_evidence(term.value, term.bound_actions)
        if term.facet == "item_function":
            items = [item for item in self.items if item["function"] == term.value]
            found = [
                item for item in items if text and text.find(item["seto_name"], self.char_start, self.char_end) >= 0
            ]
            item = (found or items)[0]
            return Evidence("items", None, item["seto_name"], item["gloss_en"])
        return Evidence(term.facet, None, None, "")

    def _action_evidence(self, value: str) -> Evidence:
        records = [action for action in self.actions if action["action"] == value]
        choice = self.choice if self.choice and self.choice["chosen_action"] == value else None
        for action in records:
            if span := self.span_of(action):
                return Evidence("actions", span, None, self.describe(action))
        if choice and (span := self.span_of(choice)):
            return Evidence("choice", span, None, choice["chosen_en"])
        if records:
            return Evidence("actions", None, None, self.describe(records[0]))
        if choice:
            return Evidence("choice", None, None, choice["chosen_en"])
        hook = next(hook for hook in self.hooks if value in hook["actions"])
        return Evidence("hooks", None, None, _hook_note(hook))

    def _role_evidence(self, role: str, bound: frozenset[str]) -> Evidence:
        involved = [action for action in self.actions if role in self.roles_of(action)]
        if bound:
            carrying = [action for action in involved if action["action"] in bound]
            for action in carrying:
                if span := self.span_of(action):
                    return Evidence("actions", span, None, self._part_in(action, role))
            if carrying:
                return Evidence("actions", None, None, self._part_in(carrying[0], role))
            hook = next(hook for hook in self.hooks if role in hook["roles"] and bound & set(hook["actions"]))
            return Evidence("hooks", None, None, _hook_note(hook))
        names = [character["gloss_en"] for character in self.characters.values() if character["role"] == role]
        if not names:
            hook = next(hook for hook in self.hooks if role in hook["roles"])
            return Evidence("hooks", None, None, _hook_note(hook))
        span = next((span for action in involved if (span := self.span_of(action))), None)
        return Evidence("roles", span, None, ", ".join(names))

    def quote(self, evidence: Evidence, text: str) -> dict[str, Any] | None:
        """The Seto quote for a piece of evidence, cut from the tale's text, or None if it has none."""
        if evidence.span:
            start, end = evidence.span
        elif evidence.word:
            start = text.find(evidence.word, self.char_start, self.char_end)
            if start < 0:
                return None
            end = start + len(evidence.word)
        else:
            return None
        return {"text": text[start:end], "char_start": start, "char_end": end}


EPISODE_SQL = """
SELECT record_id, episode, template, char_start, char_end, setting, mechanic,
       characters, actions, choice, items, hooks
FROM episodes
ORDER BY record_id, episode
"""


@dataclass(frozen=True)
class Store:
    """The playable episodes of the index store, and a digest of the store they came from.

    The digest covers every field the engine reads, for every episode, playable or not: the
    template and offsets that decide playability, and the cast, actions, choice, items and hooks
    that decide matches and explanations. If it is unchanged, the same query and seed give the
    same episode. The tale texts are not hashed, since the corpus does not change.
    """

    episodes: tuple[Episode, ...]
    digest: str

    @classmethod
    def load(cls, db_path: Path = DB_PATH) -> Store:
        if not db_path.is_file():
            raise FileNotFoundError(f"no store at {db_path}; run: uv run python -m search.index_store build")
        connection = sqlite3.connect(db_path)
        try:
            rows = connection.execute(EPISODE_SQL).fetchall()
        finally:
            connection.close()
        digest = hashlib.sha256()
        for row in rows:
            digest.update(json.dumps(row, ensure_ascii=False).encode() + b"\n")
        playable = tuple(Episode.from_row(row) for row in rows if row[2] is not None and row[3] is not None)
        return cls(playable, digest.hexdigest()[:16])


@dataclass(frozen=True)
class Candidate:
    """An episode with the query terms it matched."""

    episode: Episode
    matched: tuple[Term, ...]

    @property
    def exit_score(self) -> float:
        return sum(term.weight for term in self.matched if term.leads)

    @property
    def score(self) -> float:
        return sum(term.weight for term in self.matched)

    @property
    def tickets(self) -> float:
        """One ticket, plus the weight of each earlier signal's facet the episode matches."""
        return 1 + self.score - self.exit_score


def score(episode: Episode, query: Query) -> Candidate:
    return Candidate(episode, tuple(term for term in query.terms if episode.matches(term)))


def best_per_tale(candidates: Iterable[Candidate]) -> list[Candidate]:
    """Keep each tale's best episode: the most exit facets, then the highest score, then the earliest."""
    best: dict[str, Candidate] = {}
    for candidate in candidates:
        current = best.get(candidate.episode.record_id)
        if current is None or (candidate.exit_score, candidate.score, -candidate.episode.episode) > (
            current.exit_score,
            current.score,
            -current.episode.episode,
        ):
            best[candidate.episode.record_id] = candidate
    return list(best.values())


def pool_of(candidates: Sequence[Candidate]) -> list[Candidate]:
    """The candidates that match the most exit facets, in draw order."""
    top = max(candidate.exit_score for candidate in candidates)
    pool = [candidate for candidate in candidates if candidate.exit_score == top]
    return sorted(pool, key=lambda c: (-c.score, c.episode.record_id, c.episode.episode))


def draw(pool: Sequence[Candidate], seed: int) -> Candidate:
    """Draw one candidate by its tickets, with a generator seeded by ``seed``."""
    point = random.Random(seed).random() * sum(candidate.tickets for candidate in pool)
    for candidate in pool:
        point -= candidate.tickets
        if point < 0:
            return candidate
    return pool[-1]


def _join(parts: Sequence[str]) -> str:
    return parts[0] if len(parts) == 1 else f"{', '.join(parts[:-1])} and {parts[-1]}"


def _label(term: Term, evidence: Evidence) -> str:
    value = term.value.replace("_", " ")
    return f"{value} ({evidence.note_en})" if evidence.note_en else value


@dataclass(frozen=True)
class Selection:
    """The engine's choice, with everything needed to log, replay and explain it."""

    query: Query
    seed: int
    store_digest: str
    tales_considered: int
    pool: tuple[Candidate, ...]
    chosen: Candidate

    def why(self, tale_text: TaleText | None = None, candidate: Candidate | None = None) -> dict[str, Any]:
        """The scene spec's ``why`` for the chosen episode, or for another candidate of the pool.

        ``tale_text`` gives a tale's text by record ID, from the local corpus by default.
        """
        candidate = candidate or self.chosen
        text = (tale_text or corpus_text)(candidate.episode.record_id)
        return explain(candidate, self.query, self.seed, text)

    def to_dict(self) -> dict[str, Any]:
        """The selection for a session log, without tale text."""
        return {
            "seed": self.seed,
            "store_digest": self.store_digest,
            "weights": dict(SOURCE_WEIGHTS),
            "tales_considered": self.tales_considered,
            "query": _query_dict(self.query),
            "bindings": sorted(list(pair) for pair in self.query.bindings),
            "pool": [
                {
                    "record_id": candidate.episode.record_id,
                    "episode": candidate.episode.episode,
                    "template": candidate.episode.template,
                    "exit_score": candidate.exit_score,
                    "score": candidate.score,
                    "tickets": candidate.tickets,
                }
                for candidate in self.pool
            ],
            "chosen": {"record_id": self.chosen.episode.record_id, "episode": self.chosen.episode.episode},
        }


def _query_dict(query: Query) -> list[dict[str, Any]]:
    return [
        {"facet": {"facet": term.facet, "value": term.value}, "weight": term.weight, "from": term.source}
        for term in query.terms
    ]


def explain(candidate: Candidate, query: Query, seed: int, text: str) -> dict[str, Any]:
    """The scene spec's ``why`` for a candidate of the pool, with Seto quotes cut from its tale's text."""
    found = [(term, candidate.episode.evidence(term, text)) for term in candidate.matched]
    evidence = [(term, found_evidence) for term, found_evidence in found if found_evidence is not None]
    leading = [_label(term, item) for term, item in evidence if term.leads]
    earlier = [_label(term, item) for term, item in evidence if not term.leads]
    missing = [term.value.replace("_", " ") for term in query.terms if term.leads and term not in candidate.matched]
    lines = []
    if leading:
        lines.append(f"Follows the exit's {_join(leading)}.")
        if missing:
            lines.append(f"No unplayed tale has all of the exit's facets: this one lacks {_join(missing)}.")
    elif missing:
        lines.append(
            f"No unplayed tale has any of the exit's facets ({_join(missing)}), so all of them were in the draw."
        )
    if earlier:
        lines.append(f"{'Also matches' if leading else 'It matches'} what you did: {_join(earlier)}.")
    if not lines:
        lines.append("Nothing you did matches an unplayed tale, so all of them were in the draw.")
    return {
        "query": _query_dict(query),
        "matches": [
            {
                "facet": {"facet": term.facet, "value": term.value},
                "field": item.field,
                "quote": candidate.episode.quote(item, text),
            }
            for term, item in evidence
        ],
        "telemetry": [],
        "score": candidate.score,
        "seed": seed,
        "text_en": " ".join(lines),
    }


def selection_pool(query: Query, store: Store, played: Iterable[str] = ()) -> tuple[int, tuple[Candidate, ...]]:
    """Return the number of eligible tales and the weighted pool the engine draws from."""
    if not query.terms:
        raise ValueError("the query has no facets")
    skip = set(played)
    candidates = best_per_tale(score(episode, query) for episode in store.episodes if episode.record_id not in skip)
    if not candidates:
        raise LookupError("no playable episode is left in an unplayed tale")
    return len(candidates), tuple(pool_of(candidates))


def select(query: Query, store: Store, *, seed: int | None = None, played: Iterable[str] = ()) -> Selection:
    """Choose the next episode for a query from the tales not yet played."""
    seed = random.SystemRandom().randrange(2**31) if seed is None else seed
    count, pool = selection_pool(query, store, played)
    return Selection(query, seed, store.digest, count, pool, draw(pool, seed))


def would_be_exits(episode: Episode) -> set[tuple[str, tuple[tuple[str, str], ...]]]:
    """Exits a scene of this episode could offer, for the coverage proxy, as (shape, facets).

    A character exit pairs an action with the role of its agent or patient, as the crumb exit
    does. An item exit pairs an item's function with an action of the episode, as the bell exit
    does. The records don't link items to actions, so every pair counts. Values of ``other``
    are left out.
    """
    exits: set[tuple[str, tuple[tuple[str, str], ...]]] = set()
    actions = {action["action"] for action in episode.actions} - {"other"}
    for action in episode.actions:
        if action["action"] == "other":
            continue
        for role in episode.roles_of(action) - {"other"}:
            exits.add(("character", (("action", action["action"]), ("role", role))))
    for function in {item["function"] for item in episode.items} - {"other"}:
        exits |= {("item", (("item_function", function), ("action", action))) for action in actions}
    return exits


def exit_coverage(store: Store) -> dict[str, Any]:
    """How often a would-be exit of a playable episode finds a full match in another tale."""
    by_exit: dict[tuple[str, tuple[tuple[str, str], ...]], list[str]] = defaultdict(list)
    for episode in store.episodes:
        for exit_ in would_be_exits(episode):
            by_exit[exit_].append(episode.record_id)
    pools: dict[str, list[int]] = defaultdict(list)
    for (shape, facets), sources in by_exit.items():
        query = query_from_signals([{"kind": "exit", "facets": [{"facet": f, "value": v} for f, v in facets]}])
        tales = {episode.record_id for episode in store.episodes if all(episode.matches(term) for term in query.terms)}
        pools[shape] += [len(tales - {source}) for source in sources]
    report: dict[str, Any] = {
        "playable_episodes": len(store.episodes),
        "tales": len({episode.record_id for episode in store.episodes}),
    }
    for shape in ("character", "item"):
        sizes = pools[shape]
        report[shape] = {
            "exits": len(sizes),
            "with_a_match": sum(size > 0 for size in sizes) / len(sizes) if sizes else 0.0,
            "with_5_or_more": sum(size >= 5 for size in sizes) / len(sizes) if sizes else 0.0,
            "median_pool": statistics.median(sizes) if sizes else 0,
        }
    return report


def _print_coverage(report: dict[str, Any]) -> None:
    print(f"playable episodes {report['playable_episodes']} in {report['tales']} tales")
    print("would-be exits with a full match in another tale:")
    for shape in ("character", "item"):
        row = report[shape]
        print(
            f"  {shape:<10} {row['exits']:>6} exits  {row['with_a_match']:6.1%} with a match  "
            f"{row['with_5_or_more']:6.1%} with 5 or more tales  median pool {row['median_pool']:g}"
        )


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="The selection engine of the selection prototype.")
    sub = parser.add_subparsers(dest="command", required=True)
    select_parser = sub.add_parser("select", help="choose the next episode for a commit, and explain it")
    select_parser.add_argument("--commit", type=Path, help="a commit of signals, as signals.v1.schema.json defines")
    select_parser.add_argument("--scene", type=Path, help="the scene spec the commit was made in")
    select_parser.add_argument("--option", action="append", default=[], help="without --commit: an option picked")
    select_parser.add_argument("--exit", help="without --commit: the exit taken")
    select_parser.add_argument("--played", nargs="*", default=[], help="record IDs already played")
    select_parser.add_argument("--seed", type=int)
    select_parser.add_argument("--db", type=Path, default=DB_PATH)
    coverage_parser = sub.add_parser("coverage", help="how often a would-be exit finds a match in another tale")
    coverage_parser.add_argument("--db", type=Path, default=DB_PATH)
    args = parser.parse_args(argv)

    store = Store.load(args.db)
    if args.command == "coverage":
        _print_coverage(exit_coverage(store))
        return
    spec = json.loads(args.scene.read_text(encoding="utf-8")) if args.scene else None
    if args.commit:
        commit = json.loads(args.commit.read_text(encoding="utf-8"))
    elif spec and args.exit:
        commit = commit_for(spec, args.option, args.exit)
    else:
        parser.error("pass --commit, or --scene with --exit")
    played = [*args.played, *([spec["episode"]["record_id"]] if spec else [])]
    selection = select(query_from_commit(commit, spec), store, seed=args.seed, played=played)
    print(json.dumps({"selection": selection.to_dict(), "why": selection.why()}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
