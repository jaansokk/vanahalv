"""Distance and weighted-pool tests for the goal quest's model-free graph."""

from __future__ import annotations

import pytest

from search.quest import Jump, cached_graph, choose_start, distances_to, expected_distance, goal_chance, start_keys

GOAL = ("mjp00001", 1)
FIRST = ("mjp00002", 1)
SECOND = ("mjp00003", 1)
THIRD = ("mjp00004", 1)
TRAP = ("mjp00005", 1)
RISKY = ("mjp00006", 1)


def jump(exit_id, *pool):
    return Jump(("option",), exit_id, pool)


def test_distance_accounts_for_tickets_retries_and_the_best_pair(tmp_path):
    graph = {
        GOAL: (),
        FIRST: (
            jump("slow", (THIRD, 1)),
            jump("fast", (SECOND, 1)),
            jump("risky", (GOAL, 1), (TRAP, 4)),
        ),
        SECOND: (jump("weighted", (GOAL, 2), (THIRD, 1)),),
        THIRD: (jump("back", (SECOND, 1)),),
        TRAP: (jump("stuck", (RISKY, 1)),),
        RISKY: (jump("gamble", (GOAL, 1), (TRAP, 1)),),
    }
    cache = tmp_path / "graph.json"
    assert cached_graph(cache, lambda: graph) == graph
    assert cached_graph(cache, lambda: pytest.fail("the graph was built again")) == graph

    distances = distances_to(graph, {GOAL})
    # SECOND succeeds two-thirds of the time and otherwise spends another jump returning.
    assert distances == pytest.approx({GOAL: 0, FIRST: 3, SECOND: 2, THIRD: 3, TRAP: 4, RISKY: 3})
    assert start_keys(distances) == [FIRST, THIRD, TRAP, RISKY]
    assert choose_start(distances, 7) == choose_start(distances, 7)


def test_a_positive_probability_of_getting_stuck_has_no_finite_distance():
    graph = {
        GOAL: (),
        FIRST: (jump("gamble", (GOAL, 4), (TRAP, 1)),),
        TRAP: (),
    }
    distances = distances_to(graph, {GOAL})
    assert distances == {GOAL: 0}
    assert expected_distance(graph[FIRST][0].pool, distances) is None
    with pytest.raises(LookupError, match="three to five"):
        choose_start(distances, 7)


def test_pools_that_draw_outside_the_graph_or_hold_no_tickets_cannot_be_taken():
    outside = ("mjp00009", 1)
    graph = {
        GOAL: (),
        FIRST: (jump("outside", (GOAL, 1), (outside, 1)), jump("empty"), jump("zero", (GOAL, 0))),
        # FIRST has no pair it can take, so a pair that may land there can't be taken either.
        SECOND: (
            jump("outside", (GOAL, 1), (outside, 1)),
            jump("via", (FIRST, 1), (GOAL, 9)),
            jump("retry", (GOAL, 1), (SECOND, 1)),
        ),
    }
    assert distances_to(graph, {GOAL}) == pytest.approx({GOAL: 0, SECOND: 2})
    assert distances_to(graph, {outside}) == {}


def test_the_chance_counts_the_tickets_that_land_on_the_goal():
    distances = {GOAL: 0, FIRST: 3, SECOND: 2}
    assert goal_chance(((GOAL, 1), (FIRST, 2), (SECOND, 1)), distances) == pytest.approx(0.25)
    assert goal_chance(((FIRST, 2), (TRAP, 1)), distances) == 0
    assert goal_chance((), distances) is None
