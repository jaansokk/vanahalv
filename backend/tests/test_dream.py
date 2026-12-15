"""The dream checks the model's facet guesses and never sends an episode to the model."""

from __future__ import annotations

import json

import pytest

from scenes.composer import ComposerError, Reply
from service.dream import CARDS, CARDS_ONLY, OPENING, REPLY_SCHEMA, TURN_SCHEMA, Dream, Goal


class Model:
    name = "dream-test"

    def __init__(self, *answers):
        self.answers = iter(answers)
        self.calls = []

    def complete(self, messages, schema):
        self.calls.append((messages[0]["content"], json.loads(messages[1]["content"]), schema))
        answer = next(self.answers)
        if isinstance(answer, Exception):
            raise answer
        return Reply(json.dumps(answer))


def test_dream_accepts_only_index_values_and_awaits_confirmation():
    model = Model(
        {
            "heard": {"action": "kindness", "role": "helper", "setting": "moon", "creature": "dragon"},
            "unmapped": [],
            "reply": "You value kindness when someone needs it. Is that what you seek?",
        }
    )
    dream = Dream(CARDS, model)
    assert dream.reply == OPENING
    assert dream.free_text
    with pytest.raises(ValueError, match="no goal"):
        dream.confirm()

    def can_start(goal: Goal) -> bool:
        assert goal.facets == (("action", "kindness"), ("role", "helper"))
        return True

    turn = dream.answer("  Being nice to strangers  ", can_start)
    assert turn.text == "Being nice to strangers"
    # The opening question stays in the view, so the player's first answer keeps its question.
    assert dream.view()["opening"] == OPENING and dream.reply != OPENING
    assert dream.confirm() == Goal(turn.heard, "kindness, helper")
    assert dream.view()["proposal"]["facets"] == [
        {"facet": "action", "value": "kindness"},
        {"facet": "role", "value": "helper"},
    ]
    instructions, message, schema = model.calls[0]
    assert message == {
        "player": turn.text,
        "turns": [],
        "cards": [card.view() for card in CARDS],
        "turns_left_after_this": 2,
    }
    assert schema == TURN_SCHEMA
    assert "treats someone well, shares or helps without being bound to" in instructions


def test_dream_steers_toward_a_reachable_subset_and_accepts_a_correction():
    model = Model(
        {
            "heard": {"action": "kindness", "role": "helper", "item_function": "food"},
            "unmapped": ["dragon"],
            "reply": "You want a story with a helpful dragon sharing food.",
        },
        {"reply": "Could we follow an act of kindness by a helper?"},
        {"heard": {"action": "rescue", "role": "victim"}, "unmapped": [], "reply": "Someone who needs saving."},
    )
    dream = Dream(CARDS, model)

    def can_start(goal: Goal) -> bool:
        return goal.facets in (CARDS[0].facets[:2], CARDS[2].facets)

    first = dream.answer("A dragon who gives bread to someone in trouble", can_start)
    assert first.reply == "Could we follow an act of kindness by a helper?"
    assert first.unmapped == ("dragon",)
    assert dream.confirm().facets == CARDS[0].facets[:2]
    _, steer, schema = model.calls[1]
    assert schema == REPLY_SCHEMA
    assert steer["verified_goal"] == dream.proposal.view()

    second = dream.answer("Saving someone is the important part", can_start)
    assert second.reply == "Someone who needs saving."
    assert dream.confirm().facets == CARDS[2].facets
    assert dream.confirm().card is None
    assert model.calls[2][1]["turns"] == [first.view()]


def test_dream_offers_cards_after_three_turns_without_a_reachable_goal():
    model = Model(
        {"heard": ["dragon"], "unmapped": [True, " "], "reply": "The dragon awaits."},
        ComposerError("connection lost"),
        {"heard": {"action": "transformation"}, "unmapped": [], "reply": "A shape changes."},
        {"reply": "The cards may have something of what you seek."},
    )
    dream = Dream(CARDS, model)
    for words in ["A dragon", "A blue dragon", "A dragon that changes shape"]:
        assert not dream.answer(words, lambda goal: False).proposal
    assert dream.reply == "The cards may have something of what you seek."
    assert not dream.free_text
    with pytest.raises(ValueError, match="three turns"):
        dream.answer("Another answer", lambda goal: False)
    assert dream.confirm("wit") == CARDS[1]


def test_cards_are_available_without_a_model_and_arrival_still_works():
    dream = Dream(CARDS[1:2], None)
    assert dream.reply == dream.view()["opening"] == CARDS_ONLY
    assert not dream.free_text
    with pytest.raises(ValueError, match="unavailable"):
        dream.answer("Help someone", lambda goal: True)
    with pytest.raises(ValueError, match="available"):
        dream.confirm("kindness")
    assert dream.arrive(dream.confirm("wit")) == (
        "You came looking for “Wit beats strength”. Was this the story you were looking for?"
    )


def test_arrival_uses_confirmed_goal_and_opening_words_then_has_a_fallback():
    model = Model(
        {"heard": {"action": "rescue", "role": "victim"}, "unmapped": [], "reply": "A life worth saving."},
        {"reply": "You hoped to find someone brave enough to help. Did you find them?"},
        ComposerError("refused"),
    )
    dream = Dream(CARDS, model)
    dream.answer("Someone brave enough to help", lambda goal: goal.facets == CARDS[2].facets)
    goal = dream.confirm()
    assert dream.arrive(goal) == "You hoped to find someone brave enough to help. Did you find them?"
    assert model.calls[1][1] == {"goal": goal.view(), "opening_words": "Someone brave enough to help"}
    assert dream.arrive(goal).endswith("Was this the story you were looking for?")
