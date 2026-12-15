"""Estimate jumps to a goal from the engine's weighted pools and default scenes."""

from __future__ import annotations

import itertools
import json
import math
import random
from collections import defaultdict
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

import numpy as np

from search.engine import (
    Episode,
    Query,
    Store,
    best_per_tale,
    commit_for,
    pool_of,
    query_from_signals,
    score,
    selection_pool,
)

EpisodeKey = tuple[str, int]
Facets = tuple[tuple[str, str], ...]
Pool = tuple[tuple[EpisodeKey, float], ...]
ChoiceQuery = tuple[tuple[str, ...], str, Query]


@dataclass(frozen=True)
class Jump:
    options: tuple[str, ...]
    exit: str
    pool: Pool


Graph = dict[EpisodeKey, tuple[Jump, ...]]
GRAPH_VERSION = 1
START_MIN = 3
START_MAX = 5
# How close two readings must be to count as the same, and how far the solver iterates.
TOLERANCE = 1e-6
SOLVER_TOLERANCE = 1e-9


def goal_query(facets: Facets) -> Query:
    """Bind the goal's role and action just as the engine binds them in an exit."""
    return query_from_signals([{"kind": "exit", "facets": [{"facet": name, "value": v} for name, v in facets]}])


def scene_queries(spec: dict[str, Any]) -> Iterator[ChoiceQuery]:
    """Every combination of options and an exit those options open, with its engine query."""
    interactions = [[option["id"] for option in interaction["options"]] for interaction in spec["interactions"]]
    for picks in itertools.product(*interactions):
        for exit_ in spec["exits"]:
            if exit_["opened_by"] and not set(exit_["opened_by"]).intersection(picks):
                continue
            commit = commit_for(spec, picks, exit_["id"])
            yield picks, exit_["id"], query_from_signals(commit["signals"])


def build_graph(store: Store, queries: dict[EpisodeKey, tuple[ChoiceQuery, ...]]) -> Graph:
    """Use the same per-tale ranking and draw tickets as live selection, excluding only the source tale."""
    graph: dict[EpisodeKey, list[Jump]] = {key: [] for key in queries}
    pairs_by_query: dict[Query, list[tuple[EpisodeKey, tuple[str, ...], str]]] = defaultdict(list)
    for key, pairs in queries.items():
        for options, exit_id, query in pairs:
            pairs_by_query[query].append((key, options, exit_id))
    for query, pairs in pairs_by_query.items():
        ranked = best_per_tale(score(episode, query) for episode in store.episodes)
        pools: dict[str, Pool] = {}
        for key, options, exit_id in pairs:
            if key[0] not in pools:
                others = [candidate for candidate in ranked if candidate.episode.record_id != key[0]]
                pools[key[0]] = (
                    tuple((candidate.episode.key, candidate.tickets) for candidate in pool_of(others)) if others else ()
                )
            graph[key].append(Jump(options, exit_id, pools[key[0]]))
    return {key: tuple(pairs) for key, pairs in graph.items()}


def cached_graph(path: Path, build: Callable[[], Graph]) -> Graph:
    """Keep weights and episode IDs only, and publish the cache atomically for other processes."""
    try:
        entries = json.loads(path.read_text(encoding="utf-8"))
        return {
            (record, episode): tuple(
                Jump(tuple(options), exit_id, tuple(((dest, index), tickets) for dest, index, tickets in pool))
                for options, exit_id, pool in pairs
            )
            for record, episode, pairs in entries
        }
    except (OSError, ValueError, TypeError):
        graph = build()
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            entries = [
                [
                    record,
                    episode,
                    [
                        [jump.options, jump.exit, [[dest, index, tickets] for (dest, index), tickets in jump.pool]]
                        for jump in pairs
                    ],
                ]
                for (record, episode), pairs in graph.items()
            ]
            json.dump(entries, handle, separators=(",", ":"))
            handle.close()
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    return graph


@dataclass(frozen=True)
class Solver:
    """The graph as flat arrays, built once, so that solving a goal takes a fraction of a second.

    Pair ``p`` leaves node ``owner[p]`` and draws ``dests[pair_start[p]:pair_start[p + 1]]`` with the
    matching ``chances``. Pairs are grouped by node: ``nodes[n]`` owns the pairs from ``node_start[n]``.
    Empty pools, and pools that draw outside the graph, can't be taken and are left out.
    """

    keys: tuple[EpisodeKey, ...]
    pair_start: np.ndarray
    nodes: np.ndarray
    node_start: np.ndarray
    dests: np.ndarray
    chances: np.ndarray

    @classmethod
    def of(cls, graph: Graph) -> Solver:
        keys = tuple(graph)
        index = {key: position for position, key in enumerate(keys)}
        pair_start: list[int] = []
        owner: list[int] = []
        dests: list[int] = []
        chances: list[float] = []
        for key, jumps in graph.items():
            for jump in jumps:
                total = sum(tickets for _, tickets in jump.pool)
                if total <= 0 or any(dest not in index for dest, _ in jump.pool):
                    continue
                pair_start.append(len(dests))
                owner.append(index[key])
                dests += [index[dest] for dest, _ in jump.pool]
                chances += [tickets / total for _, tickets in jump.pool]
        owners = np.array(owner, dtype=np.intp)
        first = np.flatnonzero(np.r_[True, owners[1:] != owners[:-1]]) if len(owners) else owners
        return cls(
            keys,
            np.array(pair_start, dtype=np.intp),
            owners[first],
            first,
            np.array(dests, dtype=np.intp),
            np.array(chances, dtype=float),
        )

    def _per_node(self, per_pair: np.ndarray, reduce: np.ufunc, empty: Any) -> np.ndarray:
        """Reduce a value per pair to one per node, with ``empty`` for nodes without pairs."""
        result = np.full(len(self.keys), empty, dtype=per_pair.dtype)
        if len(self.nodes):
            result[self.nodes] = reduce.reduceat(per_pair, self.node_start)
        return result

    def _per_pair(self, per_entry: np.ndarray, reduce: np.ufunc) -> np.ndarray:
        if not len(self.pair_start):
            return per_entry[:0]
        return reduce.reduceat(per_entry, self.pair_start)

    def _winning(self, target: np.ndarray) -> np.ndarray:
        """Find states with a policy that reaches a target with probability one.

        A pair is usable only if all its destinations remain possible winning states. Walk those
        pairs backwards from the goals, then repeat when removing states invalidates another pair.
        """
        live = np.ones(len(self.keys), dtype=bool)
        while True:
            usable = self._per_pair(live[self.dests], np.logical_and)
            reached = target.copy()
            while True:
                hits = usable & self._per_pair(reached[self.dests], np.logical_or)
                grown = reached | (live & self._per_node(hits, np.logical_or, False))
                if np.array_equal(grown, reached):
                    break
                reached = grown
            if np.array_equal(reached, live):
                return live
            live = reached

    def distances(self, targets: set[EpisodeKey]) -> dict[EpisodeKey, float]:
        """Minimum expected jumps under the best policy. Missing entries have infinite distance."""
        target = np.zeros(len(self.keys), dtype=bool)
        target[[position for position, key in enumerate(self.keys) if key in targets]] = True
        if not target.any():
            return {}
        live = self._winning(target)
        usable = self._per_pair(live[self.dests], np.logical_and)
        free = live & ~target
        values = np.zeros(len(self.keys))
        # A finite almost-sure winning policy makes these monotone iterations converge from zero.
        while free.any():
            per_pair = self._per_pair(values[self.dests] * self.chances, np.add)
            best = self._per_node(np.where(usable, per_pair, np.inf), np.minimum, np.inf)
            updated = np.where(free, 1 + best, 0.0)
            change = float(np.max(np.abs(updated - values)))
            values = updated
            if change <= SOLVER_TOLERANCE:
                break
        return {self.keys[i]: float(values[i]) for i in np.flatnonzero(live)}


def distances_to(graph: Graph, targets: set[EpisodeKey]) -> dict[EpisodeKey, float]:
    """Minimum expected jumps under the best policy. Missing entries have infinite distance."""
    return Solver.of(graph).distances(targets)


def start_keys(distances: dict[EpisodeKey, float]) -> list[EpisodeKey]:
    return sorted(key for key, value in distances.items() if START_MIN - TOLERANCE <= value <= START_MAX + TOLERANCE)


def choose_start(distances: dict[EpisodeKey, float], seed: int) -> EpisodeKey:
    choices = start_keys(distances)
    if not choices:
        raise LookupError("This goal has no start three to five jumps away.")
    return random.Random(seed).choice(choices)


def expected_distance(pool: Pool, distances: dict[EpisodeKey, float]) -> float | None:
    """Ticket-weighted mean, or no finite estimate if a draw can strand the player."""
    if not pool or any(key not in distances for key, _ in pool):
        return None
    return sum(distances[key] * tickets for key, tickets in pool) / sum(tickets for _, tickets in pool)


def goal_chance(pool: Pool, distances: dict[EpisodeKey, float]) -> float | None:
    """The share of the pool's draw tickets that land on an episode fitting the goal."""
    total = sum(tickets for _, tickets in pool)
    if total <= 0:
        return None
    return sum(tickets for key, tickets in pool if distances.get(key) == 0) / total


def _pool(query: Query, store: Store, played: Iterable[str]) -> Pool:
    try:
        _, candidates = selection_pool(query, store, played)
    except LookupError:
        return ()
    return tuple((candidate.episode.key, candidate.tickets) for candidate in candidates)


def scene_distance(
    spec: dict[str, Any],
    episode: Episode,
    store: Store,
    distances: dict[EpisodeKey, float],
    played: Iterable[str] = (),
) -> tuple[float | None, float | None, list[dict[str, Any]]]:
    """Read the meter from the scene's actual options, including the signals each one tilts the draw with.

    Returns the distance, the best chance of reaching the goal on the next jump, and both for each
    pair of options and an exit. The distance follows the graph, which leaves out only this tale. The
    chance is exact for the next draw: it leaves out every tale in ``played`` as well.
    """
    skip = {episode.record_id, *played}
    pairs = []
    for picks, exit_id, query in scene_queries(spec):
        graph_pool = _pool(query, store, [episode.record_id])
        draw_pool = graph_pool if skip == {episode.record_id} else _pool(query, store, skip)
        pairs.append(
            {
                "options": list(picks),
                "exit": exit_id,
                "expected_distance": expected_distance(graph_pool, distances),
                "chance": goal_chance(draw_pool, distances),
            }
        )
    chance = max((pair["chance"] for pair in pairs if pair["chance"] is not None), default=None)
    if distances.get(episode.key) == 0:
        return 0.0, chance, pairs
    best = min((pair["expected_distance"] for pair in pairs if pair["expected_distance"] is not None), default=math.inf)
    return (1 + best if math.isfinite(best) else None), chance, pairs


def match_goal(episode: Episode, query: Query, text: str) -> list[dict[str, Any]]:
    """Trace each goal facet the episode carries to its field and Seto quote when available."""
    matches = []
    for term in query.terms:
        if evidence := episode.evidence(term, text):
            matches.append(
                {
                    "facet": {"facet": term.facet, "value": term.value},
                    "field": evidence.field,
                    "quote": episode.quote(evidence, text),
                }
            )
    return matches
