"""Shared fixtures. The sample tale is invented for the tests, not taken from the corpus."""

from __future__ import annotations

import copy

import pytest

from annotation.corpus import Tale

SAMPLE_TEXT = (
    "VANA TÜTRIK JA' HIIR.\n"
    "\n"
    "Elli üts tütrik ja' hiir. Hiir ütles: \"Ma' aita sinno.\" Tütrik and' "
    "hiirele leibä pag. 12. ja' hiir söi.\n"
    "\n"
    "Sis tull kahr ja' käsk´ kellä helistä'. Hiir helist´ kellä [13] ja' "
    "kahr ei saa' tütrikut kätte.\n"
)

SAMPLE_READING = {
    "characters": [
        {"id": "c1", "seto_name": "tütrik", "gloss_en": "girl", "kind": "human"},
        {"id": "c2", "seto_name": "hiir", "gloss_en": "mouse", "kind": "animal"},
        {"id": "c3", "seto_name": "kahr", "gloss_en": "bear", "kind": "animal"},
    ],
    "episodes": [
        {
            "start_quote": "Elli üts tütrik ja' hiir.",
            "translation_en": "There lived a girl and a mouse. ...",
            "summary_en": "A girl feeds a mouse. The mouse promises help.",
            "roles": [{"character": "c1", "role": "hero"}, {"character": "c2", "role": "helper"}],
            "actions": [
                {
                    "agent": "c1",
                    "action": "kindness",
                    "patient": "c2",
                    "object_en": "bread",
                    "quote": "Tütrik and' hiirele leibä ja' hiir söi",
                }
            ],
            "threat_en": None,
            "magic_objects": [],
            "outcome_en": "The mouse owes the girl a favour.",
            "hooks": ["A kindness to a small animal earns a helper.", "A helper promises aid."],
        },
        {
            "start_quote": "Sis tull kahr ja' käsk´ kellä helistä'.",
            "translation_en": "Then the bear came and ordered the bell rung. ...",
            "summary_en": "The bear sets a test. The mouse rings the bell in the girl's place.",
            "roles": [
                {"character": "c1", "role": "victim"},
                {"character": "c2", "role": "helper"},
                {"character": "c3", "role": "antagonist"},
            ],
            "actions": [
                {
                    "agent": "c3",
                    "action": "test",
                    "patient": "c1",
                    "object_en": "the bell",
                    "quote": "käsk´ kellä helistä'",
                },
                {
                    "agent": "c2",
                    "action": "substitution",
                    "patient": "c1",
                    "object_en": "the bell",
                    "quote": "Hiir helist´ kellä ja' kahr ei saa'",
                },
            ],
            "threat_en": "The bear will catch the girl.",
            "magic_objects": [],
            "outcome_en": "The bear cannot catch the girl.",
            "hooks": ["A helper takes the hero's place to draw danger away.", "A test by sound."],
        },
    ],
}


@pytest.fixture
def tale() -> Tale:
    return Tale("mjp99999", SAMPLE_TEXT, first_page=11)


@pytest.fixture
def reading() -> dict:
    return copy.deepcopy(SAMPLE_READING)


def to_v1(reading: dict) -> dict:
    """Turn the v0 sample into a schema v1 reading with scene fields."""
    v1 = copy.deepcopy(reading)
    for character in v1["characters"]:
        character["type_en"] = character["gloss_en"]
    for episode in v1["episodes"]:
        del episode["magic_objects"]
        episode["setting"] = "house"
        episode["mechanic"] = "exchange"
        episode["items"] = []
        episode["choices"] = []
        episode["hooks"] = [
            {"text": h, "actions": ["substitution"], "roles": ["helper"], "object_en": None} for h in episode["hooks"]
        ]
    first, second = v1["episodes"]
    first["choices"] = [
        {
            "chooser": "c1",
            "situation_en": "A mouse asks the girl for bread.",
            "chosen_action": "kindness",
            "chosen_en": "shares her bread",
            "quote": "Tütrik and' hiirele leibä",
            "alternative_action": "refusal",
            "alternative_en": "refuses the mouse",
            "alternative_in_tale": False,
        }
    ]
    second["items"] = [{"seto_name": "kellä", "gloss_en": "bell", "function": "decoy", "magic": False}]
    return v1


@pytest.fixture
def reading_v1(reading) -> dict:
    return to_v1(reading)


def to_v2(reading_v1: dict) -> dict:
    """Turn a schema v1 sample into schema v2: one choice or null per episode."""
    v2 = copy.deepcopy(reading_v1)
    for episode in v2["episodes"]:
        choices = episode.pop("choices")
        episode["choice"] = choices[0] if choices else None
    return v2


@pytest.fixture
def reading_v2(reading_v1) -> dict:
    return to_v2(reading_v1)


def to_v3(reading_v2: dict) -> dict:
    """Turn a schema v2 sample into schema v3, with a place per episode."""
    v3 = copy.deepcopy(reading_v2)
    places = iter(["a girl's hut by the field", "a girl's hut by the field, at night"])
    for episode in v3["episodes"]:
        episode["place_en"] = next(places)
    return v3


@pytest.fixture
def reading_v3(reading_v2) -> dict:
    return to_v3(reading_v2)
