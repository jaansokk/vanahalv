import re
from typing import Any

import pytest
from jsonschema import Draft202012Validator

from annotation.prompt import user_prompt
from annotation.schema import ACTIONS, ROLES, build_schema


def _objects(schema: Any):
    if isinstance(schema, dict):
        if schema.get("type") == "object":
            yield schema
        for value in schema.values():
            yield from _objects(value)
    elif isinstance(schema, list):
        for value in schema:
            yield from _objects(value)


def test_schema_is_a_valid_json_schema():
    Draft202012Validator.check_schema(build_schema())


def test_schema_fits_openai_strict_mode():
    for obj in _objects(build_schema()):
        assert obj["additionalProperties"] is False
        assert sorted(obj["required"]) == sorted(obj["properties"])


def test_vocabularies():
    assert 28 <= len(ACTIONS) <= 34
    assert "other" in ACTIONS and "other" in ROLES
    assert {"antagonist", "helper", "donor", "victim", "hero", "false_hero", "trickster", "obstructor"} <= set(ROLES)


def test_sample_reading_is_valid(reading):
    assert list(Draft202012Validator(build_schema()).iter_errors(reading)) == []


def test_prompt_lists_vocabulary_and_adds_gloss_only_when_given():
    plain = user_prompt("Elli üts tütrik.")
    assert all(f"- {name}:" in plain for name in ACTIONS)
    assert "<estonian_gloss>" not in plain
    glossed = user_prompt("Elli üts tütrik.", gloss_et="Elas üks tüdruk.")
    assert "<estonian_gloss>\nElas üks tüdruk.\n</estonian_gloss>" in glossed
    assert glossed.startswith(plain.rstrip("\n").rsplit("</seto_text>", 1)[0])


def test_prompt_versions_differ_only_in_hook_instructions():
    v0 = user_prompt("Elli üts tütrik.", version="v0")
    v1 = user_prompt("Elli üts tütrik.", version="v1")
    assert v0 != v1
    assert v0.split("Hooks\n")[0] == v1.split("Hooks\n")[0]
    assert v0.split("Do not use any tools.")[1] == v1.split("Do not use any tools.")[1]
    assert "narrative pattern" in v1 and "narrative pattern" not in v0


def test_v1_hook_examples_avoid_the_test_tales_cast():
    hooks = user_prompt("x", version="v1").split("Hooks\n")[1].split("Do not use any tools.")[0].lower()
    assert not any(word in hooks for word in ("bear", "mouse", "ram", "bell", "dragon", "stepmother", "devil"))


def test_schema_v1_fits_strict_mode_and_adds_scene_fields():
    from annotation.schema import build_schema

    v1 = build_schema("v1")
    Draft202012Validator.check_schema(v1)
    for obj in _objects(v1):
        assert obj["additionalProperties"] is False
        assert sorted(obj["required"]) == sorted(obj["properties"])
    episode = v1["properties"]["episodes"]["items"]["properties"]
    assert {"setting", "mechanic", "choices", "items"} <= set(episode) and "magic_objects" not in episode
    assert "rival" in episode["roles"]["items"]["properties"]["role"]["enum"]
    assert (
        "rival"
        not in build_schema("v0")["properties"]["episodes"]["items"]["properties"]["roles"]["items"]["properties"][
            "role"
        ]["enum"]
    )


def test_prompt_v2_lists_the_new_vocabularies_and_old_prompts_keep_schema_v0():
    from annotation.schema import ITEM_FUNCTIONS, MECHANICS, SETTINGS

    v2 = user_prompt("x", version="v2")
    assert "(schema v1)" in v2 and "- rival:" in v2
    assert all(f"- {name}:" in v2 for name in [*SETTINGS, *MECHANICS, *ITEM_FUNCTIONS])
    for version in ("v0", "v1"):
        old = user_prompt("x", version=version)
        assert "(schema v0)" in old and "rival" not in old


@pytest.mark.parametrize("version", ["v2", "v3", "v4"])
def test_v2_and_v3_examples_avoid_the_test_tales_cast_and_objects(version):
    instructions = user_prompt("x", version=version).split("<seto_text>")[0].lower()
    quoted = re.findall(r'"([^"]+)"', instructions)
    listed = re.findall(r"such as ([^.\n]+)", instructions)
    examples = " ".join(quoted + listed)
    forbidden = ["bear", "mouse", "ram", "bell", "dragon", "stepmother", "devil", "ring", "comb", "egg", "shoe"]
    forbidden += ["illos", "sack", "tub", "beads", "basket", "wood", "chest"]
    forbidden += ["hut", "hell", "copper", "silver", "gold", "sea", "underground"]
    assert not [w for w in forbidden if re.search(rf"\b{w}\b", examples)]


def test_schema_v2_has_one_nullable_choice_without_other():
    from annotation.schema import build_schema

    v2 = build_schema("v2")
    Draft202012Validator.check_schema(v2)
    episode = v2["properties"]["episodes"]["items"]["properties"]
    assert "choice" in episode and "choices" not in episode
    choice, null = episode["choice"]["anyOf"]
    assert null == {"type": "null"}
    assert "other" not in choice["properties"]["chosen_action"]["enum"]
    assert {"container", "clothing", "material"} <= set(episode["items"]["items"]["properties"]["function"]["enum"])
    for obj in _objects(v2):
        assert obj["additionalProperties"] is False
        assert sorted(obj["required"]) == sorted(obj["properties"])


def test_prompt_v3_differs_from_v2_in_choices_settings_and_functions():
    v2 = user_prompt("x", version="v2")
    v3 = user_prompt("x", version="v3")
    assert "(schema v2)" in v3 and "Most episodes have none" in v3 and "- container:" in v3
    assert "otherworldly antagonist" in v3 and "otherworldly antagonist" not in v2
    assert v2.split("Episodes\n")[0].replace("schema v1", "") == v3.split("Episodes\n")[0].replace("schema v2", "")


def test_schema_v3_adds_a_required_place_and_keeps_v2_otherwise():
    v2, v3 = build_schema("v2"), build_schema("v3")
    Draft202012Validator.check_schema(v3)
    episode = v3["properties"]["episodes"]["items"]["properties"]
    assert episode["place_en"]["type"] == "string"
    assert "place_en" in v3["properties"]["episodes"]["items"]["required"]
    del episode["place_en"]
    v3["properties"]["episodes"]["items"]["required"].remove("place_en")
    assert v3["properties"]["episodes"] == v2["properties"]["episodes"]
    for obj in _objects(build_schema("v3")):
        assert obj["additionalProperties"] is False
        assert sorted(obj["required"]) == sorted(obj["properties"])


def test_prompt_v4_is_v3_with_a_place():
    v3 = user_prompt("x", version="v3")
    v4 = user_prompt("x", version="v4")
    assert "(schema v3)" in v4 and "- place_en:" in v4 and "place_en" not in v3
    place = v4[v4.index("- place_en:") : v4.index("- mechanic:")]
    assert v4.replace(place, "").replace("schema v3", "schema v2") == v3
