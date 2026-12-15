"""Tests for the Control check's choice scores, exact tail and intervals."""

import pytest

from search.control_metrics import choice_score, clopper_pearson, poisson_binomial_upper_tail


def test_choice_probability_accounts_for_unequal_exit_counts_and_ties():
    pairs = [
        {"options": ["help"], "exit": "road", "expected_distance": 2.0},
        {"options": ["wait"], "exit": "road", "expected_distance": 2.0000005},
        {"options": ["wait"], "exit": "forest", "expected_distance": 3.0},
        {"options": ["wait"], "exit": "river", "expected_distance": None},
    ]
    # Help takes a best route half the time, and wait takes one a sixth of the time.
    assert choice_score(pairs, ("wait",), "road") == (True, pytest.approx(2 / 3))
    assert choice_score(pairs, ("wait",), "river") == (False, pytest.approx(2 / 3))
    assert choice_score(pairs, ("help",), "forest") is None


def test_choice_score_skips_a_scene_with_no_finite_distance():
    pairs = [{"options": ["help"], "exit": "road", "expected_distance": None}]
    assert choice_score(pairs, ("help",), "road") is None


def test_choice_score_uses_the_committed_options_regardless_of_pick_order():
    pairs = [{"options": ["help", "offer"], "exit": "road", "expected_distance": 2.0}]
    assert choice_score(pairs, ("offer", "help"), "road") == (True, 1.0)


def test_poisson_binomial_for_different_chances():
    chances = [0.2, 0.5, 0.8]
    assert poisson_binomial_upper_tail(chances, 0) == 1
    assert poisson_binomial_upper_tail(chances, 1) == pytest.approx(0.92)
    assert poisson_binomial_upper_tail(chances, 2) == pytest.approx(0.5)
    assert poisson_binomial_upper_tail(chances, 3) == pytest.approx(0.08)
    assert poisson_binomial_upper_tail([1, 0, 1], 3) == 0
    assert poisson_binomial_upper_tail([], 0) is None


def test_clopper_pearson_for_middle_boundary_and_empty_counts():
    boundary = 0.025 ** (1 / 8)
    assert clopper_pearson(0, 8) == pytest.approx((0, 1 - boundary))
    assert clopper_pearson(8, 8) == pytest.approx((boundary, 1))
    # For 1 of 2 the lower tail solves 1 - (1 - p)^2 = 0.025.
    assert clopper_pearson(1, 2) == pytest.approx((1 - 0.975**0.5, 0.975**0.5))
    assert clopper_pearson(0, 0) is None
