"""Schemas for the model's reading of one tale.

Schema v0 holds the cast, and per episode the translation, roles, actions, threat, magic
objects, outcome and hooks. Schema v1, from 30 November 2026, adds what a playable scene
needs: the setting, the scene mechanic, choice points, the items an episode turns on (magic
objects become items marked magic), a casting type per character, a rival role, and hooks
with facets. Schema v2 has one choice or none per episode, more item functions and a
wider underworld. Schema v3 adds a free-text place per episode, for the scene's visuals.
Prompts v0 and v1 use schema v0, and prompts v2, v3 and v4 use schemas v1, v2 and v3.

The model returns the cast and the episodes, with verbatim Seto quotes. Code adds the
record ID, character offsets and page numbers afterwards (see ``validate.py``), because
models count characters badly.

The schema keeps to the subset of JSON Schema that OpenAI's strict structured outputs
accept: every property is required, nullable values use a type list, and objects close
with ``additionalProperties: false``. Counts such as "two to four hooks" are checked in
``validate.py`` instead.

The action vocabulary, the rival role and the lists of settings, item functions and
mechanics are model proposals, drafted by Claude. Kaisa has not reviewed them. Freeze them
only with her sign-off.
"""

from __future__ import annotations

import json
from typing import Any

SCHEMA_VERSIONS = ("v0", "v1", "v2", "v3")
SCHEMA_VERSION = SCHEMA_VERSIONS[-1]

KINDS: tuple[str, ...] = ("human", "animal", "supernatural")

ROLES: dict[str, str] = {
    "hero": "the character whose quest or trouble the episode follows",
    "antagonist": "harms or threatens the hero or another character",
    "victim": "suffers harm, abduction or a threat",
    "helper": "helps another character, unasked or in return for kindness",
    "donor": "tests a character and gives or withholds a gift or a magic object",
    "false_hero": "claims another's deed or place",
    "trickster": "wins by cunning or deception",
    "obstructor": "blocks or delays a character without being the main threat",
    "other": "present but none of the above",
}

# Schema v1 adds the rival, so that a sibling or counterpart who fails where the hero
# succeeds is not "the hero" of the episodes that follow them.
ROLES_V1: dict[str, str] = {
    **{k: v for k, v in ROLES.items() if k != "other"},
    "rival": "a sibling, stepsibling or counterpart who competes with or is contrasted with the hero",
    "other": ROLES["other"],
}

ACTIONS: dict[str, str] = {
    "request": "asks for help, a service or a thing",
    "test": "sets a task, a question or a trial",
    "kindness": "treats someone well, shares or helps without being bound to",
    "refusal": "refuses a request, a task or an offer",
    "mistreatment": "abuses, insults, overworks or neglects someone",
    "gift": "gives an object, an ability or knowledge",
    "reward": "gives something in return for a deed",
    "punishment": "inflicts a penalty for a deed",
    "bargain": "makes a deal or an exchange",
    "advice": "tells someone what to do, or warns them",
    "prohibition": "forbids an action",
    "violation": "breaks a prohibition or a promise",
    "deception": "lies to or tricks someone",
    "disguise": "hides their own identity or appearance",
    "substitution": "puts someone or something in another's place",
    "transformation": "changes shape, or changes another's shape",
    "theft": "takes something by stealth",
    "abduction": "carries someone off",
    "capture": "seizes, traps or imprisons someone",
    "threat": "threatens harm",
    "attack": "fights or tries to harm someone",
    "killing": "kills someone",
    "devouring": "eats or tries to eat someone",
    "hiding": "hides someone or something, or hides themselves",
    "chase": "pursues someone",
    "escape": "flees or gets free",
    "rescue": "frees or saves someone",
    "revival": "brings someone back to life, or heals them",
    "exposure": "reveals a deception or a hidden identity",
    "marriage": "marries or promises to marry someone",
    "departure": "leaves home or sets out",
    "return": "comes back home",
    "other": "none of the above; name the action in object_en",
}


SETTINGS: dict[str, str] = {
    "house": "inside a house, hut or room, with its oven and stove",
    "yard": "the farmyard, barn, cattle shed or garden",
    "sauna": "the sauna",
    "village": "a village street, or between houses",
    "road": "a road or path between places",
    "field": "fields, meadows or pasture",
    "forest": "the forest",
    "water": "a river, lake, well or shore",
    "sea": "the sea or a sea journey",
    "castle": "a royal court, castle or town",
    "underworld": "below the earth: a pit, a cave or a world below",
    "sky": "above the earth: a world reached by climbing or flying",
    "other": "none of the above",
}

MECHANICS: dict[str, str] = {
    "exchange": "a meeting where something is asked, given, shared, traded or refused",
    "hide": "hiding, a decoy or a substitution to escape notice or an attack",
    "chase": "flight and pursuit",
    "task": "a task, test or fight to be done with an object or a skill",
    "parley": "talk, a bargain or a trick in dialogue",
    "narrated": "none of these: the episode passes as narration",
}

ITEM_FUNCTIONS: dict[str, str] = {
    "decoy": "draws attention or an attack away from someone",
    "token": "proves an identity, a deed or a promise",
    "tool": "is used to do a task",
    "weapon": "is used to fight or kill",
    "food": "is eaten, cooked, shared or refused",
    "gift": "is given as a gift or a reward",
    "treasure": "is sought, won or stolen for its value",
    "trace": "betrays a deed, such as a stain",
    "obstacle": "is thrown or used to block a pursuer",
    "disguise": "hides an identity or changes a shape, such as a skin or clothes",
    "other": "none of the above",
}


# Schema v2, from 30 November 2026: the underworld explicitly includes an antagonist's
# otherworldly home, and items gain functions that v1 runs left as "other".
SETTINGS_V2: dict[str, str] = {
    **SETTINGS,
    "underworld": "below the earth, such as a pit or a cave, or the home of an otherworldly antagonist",
}

ITEM_FUNCTIONS_V2: dict[str, str] = {
    **{k: v for k, v in ITEM_FUNCTIONS.items() if k != "other"},
    "container": "holds, carries or hides someone or something, such as a jar, a box or a bag",
    "clothing": "is worn, given or changed without hiding an identity, such as a cloak or a belt",
    "material": "is what a task is done with or on, such as wool to spin or flax to sort",
    "other": ITEM_FUNCTIONS["other"],
}


# Schema v3, from 30 November 2026: the scene's visuals need the particular place, such as
# which underworld an episode is set in, which the closed list of settings cannot say.
PLACE_DESCRIPTION = "The particular place, in a few English words, as the text describes it."


def roles_for(version: str) -> dict[str, str]:
    return ROLES_V1 if version != "v0" else ROLES


def _nullable(type_name: str) -> dict[str, Any]:
    return {"type": [type_name, "null"]}


def _object(properties: dict[str, Any], description: str | None = None) -> dict[str, Any]:
    schema: dict[str, Any] = {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }
    if description:
        schema["description"] = description
    return schema


def build_schema(version: str = "v0") -> dict[str, Any]:
    """Return the JSON Schema for one tale's reading, in the given schema version."""
    if version in ("v1", "v2", "v3"):
        return _build_v1(version)
    return _build_v0()


def _build_v0() -> dict[str, Any]:
    character = _object(
        {
            "id": {"type": "string", "description": "Short ID used in this tale only, such as c1."},
            "seto_name": {
                "type": "string",
                "description": "The name or noun as written in the text, in one attested form.",
            },
            "gloss_en": {"type": "string", "description": "English gloss, such as 'little mouse'."},
            "kind": {"type": "string", "enum": list(KINDS)},
        }
    )
    role = _object(
        {
            "character": {"type": "string", "description": "A character ID."},
            "role": {"type": "string", "enum": list(ROLES)},
        }
    )
    action = _object(
        {
            "agent": {"type": "string", "description": "The character ID of who acts."},
            "action": {"type": "string", "enum": list(ACTIONS)},
            "patient": {
                **_nullable("string"),
                "description": "The character ID of whom the action affects, or null.",
            },
            "object_en": {
                **_nullable("string"),
                "description": "The thing involved, in English, such as 'the bell', or null.",
            },
            "quote": {
                "type": "string",
                "description": "Verbatim Seto words from this episode that state the action.",
            },
        }
    )
    magic_object = _object(
        {
            "seto_name": {"type": "string", "description": "As written in the text."},
            "gloss_en": {"type": "string"},
        }
    )
    episode = _object(
        {
            "start_quote": {
                "type": "string",
                "description": "The first five to ten words of the episode, verbatim.",
            },
            "translation_en": {"type": "string", "description": "Full English translation."},
            "summary_en": {"type": "string", "description": "Two or three sentences."},
            "roles": {"type": "array", "items": role},
            "actions": {"type": "array", "items": action},
            "threat_en": _nullable("string"),
            "magic_objects": {"type": "array", "items": magic_object},
            "outcome_en": {"type": "string"},
            "hooks": {"type": "array", "items": {"type": "string"}},
        }
    )
    return _object(
        {
            "characters": {"type": "array", "items": character},
            "episodes": {"type": "array", "items": episode},
        },
        description="Reading of one Seto tale, schema v0.",
    )


def _build_v1(version: str = "v1") -> dict[str, Any]:
    """Schema v1, v2 or v3.

    v2 has one nullable choice without "other", and more item functions. v3 adds place_en.
    """
    later = version in ("v2", "v3")
    roles = list(ROLES_V1)
    choice_actions = [a for a in ACTIONS if a != "other"] if later else list(ACTIONS)
    functions = list(ITEM_FUNCTIONS_V2) if later else list(ITEM_FUNCTIONS)
    actions = list(ACTIONS)
    character = _object(
        {
            "id": {"type": "string", "description": "Short ID used in this tale only, such as c1."},
            "seto_name": {
                "type": "string",
                "description": "The noun or name alone, without adjectives, as first written in the text.",
            },
            "gloss_en": {"type": "string", "description": "English description, such as 'little mouse'."},
            "type_en": {"type": "string", "description": "A short generic noun for casting, such as 'mouse'."},
            "kind": {"type": "string", "enum": list(KINDS)},
        }
    )
    role = _object({"character": {"type": "string"}, "role": {"type": "string", "enum": roles}})
    action = _object(
        {
            "agent": {"type": "string", "description": "The character ID of who acts."},
            "action": {"type": "string", "enum": actions},
            "patient": {**_nullable("string"), "description": "The character ID of whom it affects, or null."},
            "object_en": {**_nullable("string"), "description": "The thing involved, in English, or null."},
            "quote": {"type": "string", "description": "Verbatim Seto words from this episode."},
        }
    )
    choice = _object(
        {
            "chooser": {"type": "string", "description": "The character ID of who chooses."},
            "situation_en": {"type": "string"},
            "chosen_action": {"type": "string", "enum": choice_actions},
            "chosen_en": {"type": "string"},
            "quote": {"type": "string", "description": "Verbatim Seto words from this episode showing the choice."},
            "alternative_action": {"type": "string", "enum": choice_actions},
            "alternative_en": {"type": "string"},
            "alternative_in_tale": {"type": "boolean", "description": "Whether the tale itself shows it."},
        }
    )
    item = _object(
        {
            "seto_name": {"type": "string", "description": "The noun alone, as written in the text."},
            "gloss_en": {"type": "string"},
            "function": {"type": "string", "enum": functions},
            "magic": {"type": "boolean"},
        }
    )
    hook = _object(
        {
            "text": {"type": "string", "description": "One move, in fewer than 12 words."},
            "actions": {"type": "array", "items": {"type": "string", "enum": actions}},
            "roles": {"type": "array", "items": {"type": "string", "enum": roles}},
            "object_en": {**_nullable("string"), "description": "The common object the hook names, or null."},
        }
    )
    episode = _object(
        {
            "start_quote": {"type": "string", "description": "The first five to ten words, verbatim."},
            "setting": {"type": "string", "enum": list(SETTINGS)},
            **({"place_en": {"type": "string", "description": PLACE_DESCRIPTION}} if version == "v3" else {}),
            "mechanic": {"type": "string", "enum": list(MECHANICS)},
            "translation_en": {"type": "string", "description": "Full English translation."},
            "summary_en": {"type": "string", "description": "Two or three sentences."},
            "roles": {"type": "array", "items": role},
            "actions": {"type": "array", "items": action},
            **(
                {"choice": {"anyOf": [choice, {"type": "null"}]}}
                if later
                else {"choices": {"type": "array", "items": choice}}
            ),
            "threat_en": _nullable("string"),
            "items": {"type": "array", "items": item},
            "outcome_en": {"type": "string"},
            "hooks": {"type": "array", "items": hook},
        }
    )
    return _object(
        {
            "characters": {"type": "array", "items": character},
            "episodes": {"type": "array", "items": episode},
        },
        description=f"Reading of one Seto tale, schema {version}.",
    )


if __name__ == "__main__":
    print(json.dumps(build_schema(SCHEMA_VERSION), indent=2, ensure_ascii=False))
