"""Model-free comparison walks on the goal quest's default scenes."""

from __future__ import annotations

import math
import random
from collections.abc import Callable, Mapping
from typing import Literal

from search.engine import Query, Store, select
from search.quest import EpisodeKey, Graph, Jump, expected_distance
from service.game import scene_seed

Policy = Literal["random_choices", "random_tales", "best_choices"]
POLICIES: tuple[Policy, ...] = ("random_choices", "random_tales", "best_choices")
SceneQueries = Callable[[EpisodeKey], Mapping[tuple[tuple[str, ...], str], Query]]


def _choose_jump(
    jumps: tuple[Jump, ...], policy: Policy, distances: dict[EpisodeKey, float], rng: random.Random
) -> Jump:
    if policy == "best_choices":

        def distance(jump: Jump) -> float:
            value = expected_distance(jump.pool, distances)
            return math.inf if value is None else value

        return min(jumps, key=distance)

    options: dict[tuple[str, ...], list[Jump]] = {}
    for jump in jumps:
        options.setdefault(jump.options, []).append(jump)
    return rng.choice(rng.choice(list(options.values())))


def walk(
    policy: Policy,
    graph: Graph,
    store: Store,
    queries: SceneQueries,
    distances: dict[EpisodeKey, float],
    start: EpisodeKey,
    seed: int,
    cap: int,
) -> tuple[bool, int]:
    """Return whether the goal was reached and how many jumps landed, up to the cap."""
    current = start
    played = {start[0]}
    for index in range(cap):
        if distances.get(current) == 0:
            return True, index
        rng = random.Random(f"{seed}:{index}:{policy}")
        if policy == "random_tales":
            unseen = sorted(key for key in graph if key[0] not in played)
            if not unseen:
                return False, index
            current = rng.choice(unseen)
        else:
            jumps = graph[current]
            if not jumps:
                return False, index
            jump = _choose_jump(jumps, policy, distances, rng)
            query = queries(current)[jump.options, jump.exit]
            try:
                current = select(query, store, seed=scene_seed(seed, index), played=played).chosen.episode.key
            except LookupError:
                return False, index
        played.add(current[0])
    return distances.get(current) == 0, cap
