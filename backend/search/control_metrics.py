"""Score steering choices and compute exact binomial summaries for the Control check."""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Sequence
from typing import TypedDict

from search.quest import TOLERANCE


class ChoicePair(TypedDict):
    options: list[str]
    exit: str
    expected_distance: float | None


def choice_score(pairs: Sequence[ChoicePair], options: Sequence[str], exit_id: str) -> tuple[bool, float] | None:
    """Return whether the committed pair was best and the chance of any best pair.

    Chance picks one offered option tuple uniformly, then one exit it opens uniformly.
    A pair with no finite estimate can still be drawn. Skip the scene if no pairs
    have a finite estimate or the committed pair is missing.
    """
    exits_by_options: dict[tuple[str, ...], dict[str, float | None]] = defaultdict(dict)
    for pair in pairs:
        exits_by_options[tuple(sorted(pair["options"]))][pair["exit"]] = pair["expected_distance"]

    committed_exits = exits_by_options.get(tuple(sorted(options)))
    if committed_exits is None or exit_id not in committed_exits:
        return None

    best = min(
        (
            distance
            for exits in exits_by_options.values()
            for distance in exits.values()
            if distance is not None and math.isfinite(distance)
        ),
        default=None,
    )
    if best is None:
        return None

    def is_best(distance: float | None) -> bool:
        return distance is not None and abs(distance - best) <= TOLERANCE

    chance = math.fsum(
        sum(is_best(distance) for distance in exits.values()) / len(exits) for exits in exits_by_options.values()
    ) / len(exits_by_options)
    return is_best(committed_exits[exit_id]), chance


def poisson_binomial_upper_tail(probabilities: Sequence[float], successes: int) -> float | None:
    """Return the exact one-sided probability of at least this many successes, or None for no trials."""
    if not 0 <= successes <= len(probabilities):
        raise ValueError("successes must be between zero and the number of trials")
    if any(not 0.0 <= probability <= 1.0 for probability in probabilities):
        raise ValueError("trial probabilities must be between zero and one")
    if not probabilities:
        return None
    if successes == 0:
        return 1.0

    # The final bucket keeps all the probability at or above the observed count.
    distribution = [1.0, *([0.0] * successes)]
    for trials, probability in enumerate(probabilities, start=1):
        distribution[successes] += distribution[successes - 1] * probability
        for count in range(min(trials, successes - 1), 0, -1):
            distribution[count] = distribution[count] * (1 - probability) + distribution[count - 1] * probability
        distribution[0] *= 1 - probability
    return min(1.0, distribution[successes])


def _binomial_lower_limit(successes: int, trials: int, tail: float) -> float:
    if successes == 0:
        return 0.0

    log_factorial = math.lgamma(trials + 1)
    terms = [
        (count, log_factorial - math.lgamma(count + 1) - math.lgamma(trials - count + 1))
        for count in range(successes, trials + 1)
    ]
    low, high = 0.0, 1.0
    # Invert the increasing upper tail; sum log-PMF terms to avoid overflowing
    # the binomial coefficients or prematurely underflowing their factors.
    for _ in range(54):
        midpoint = (low + high) / 2
        if midpoint in (low, high):
            break
        log_p = math.log(midpoint)
        log_failure = math.log1p(-midpoint)
        probability = math.fsum(
            math.exp(log_coefficient + count * log_p + (trials - count) * log_failure)
            for count, log_coefficient in terms
        )
        if probability < tail:
            low = midpoint
        else:
            high = midpoint
    return (low + high) / 2


def clopper_pearson(successes: int, trials: int, confidence: float = 0.95) -> tuple[float, float] | None:
    """Return the exact equal-tailed binomial interval, or None for no trials."""
    if not 0 <= successes <= trials:
        raise ValueError("successes must be between zero and the number of trials")
    if not 0.0 < confidence < 1.0:
        raise ValueError("confidence must be between zero and one")
    if trials == 0:
        return None
    tail = (1 - confidence) / 2
    return _binomial_lower_limit(successes, trials, tail), 1 - _binomial_lower_limit(trials - successes, trials, tail)
