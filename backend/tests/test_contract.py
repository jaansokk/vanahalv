import copy
import json
import subprocess

import pytest
from jsonschema import Draft202012Validator

from annotation.schema import ACTIONS, ITEM_FUNCTIONS_V2, KINDS, MECHANICS, ROLES_V1, SETTINGS_V2
from prototype.contract import (
    EXAMPLES_DIR,
    LOCAL_DIR,
    PROTOTYPE_DIR,
    SCENE_SPEC_SCHEMA,
    SIGNALS_SCHEMA,
    load_schema,
    scene_spec_errors,
    signal_errors,
)
from tests.conftest import SAMPLE_TEXT

PROPP_ROLES = ("princess", "princess_father", "dispatcher")


def _example(name: str) -> dict:
    return json.loads((EXAMPLES_DIR / name).read_text(encoding="utf-8"))


@pytest.fixture
def scene() -> dict:
    return _example("decoy-invented.scene.json")


@pytest.fixture
def commit() -> dict:
    return _example("decoy-invented.signals.json")


@pytest.mark.parametrize("name", [SCENE_SPEC_SCHEMA, SIGNALS_SCHEMA])
def test_schemas_are_valid_json_schemas(name):
    Draft202012Validator.check_schema(load_schema(name))


def test_vocabularies_match_the_annotation_schema():
    defs = load_schema(SIGNALS_SCHEMA)["$defs"]
    assert defs["action"]["enum"] == list(ACTIONS)
    assert defs["setting"]["enum"] == list(SETTINGS_V2)
    assert defs["item_function"]["enum"] == list(ITEM_FUNCTIONS_V2)
    assert defs["mechanic"]["enum"] == list(MECHANICS)
    assert defs["kind"]["enum"] == list(KINDS)
    roles = defs["role"]["enum"]
    assert roles == [r for r in ROLES_V1 if r != "other"] + list(PROPP_ROLES) + ["other"]


def test_invented_examples_are_valid(scene, commit):
    assert scene_spec_errors(scene) == []
    assert signal_errors(commit) == []


def test_committed_examples_use_only_the_invented_tale(scene):
    assert scene["episode"]["record_id"] == "mjp99999"
    episode = scene["episode"]
    assert SAMPLE_TEXT[episode["char_start"] : episode["char_end"]] == episode["seto"]
    for path in EXAMPLES_DIR.glob("*.json"):
        assert "mjp99999" in path.read_text(encoding="utf-8")


def test_commit_matches_its_scene(scene, commit):
    exit_ = next(e for e in scene["exits"] if e["id"] == commit["exit"])
    assert commit["scene"] == scene["id"]
    assert commit["signals"][-1] == {"kind": "exit", "exit": exit_["id"], "facets": exit_["facets"]}


def test_local_folder_is_ignored_by_git():
    result = subprocess.run(
        ["git", "check-ignore", "-q", str(LOCAL_DIR / "scenes" / "any.scene.json")], check=False, cwd=PROTOTYPE_DIR
    )
    assert result.returncode == 0


def test_local_scene_specs_are_valid():
    paths = sorted(LOCAL_DIR.glob("**/*.scene.json"))
    if not paths:
        pytest.skip("no local scene specs; they quote the tales and stay out of git")
    for path in paths:
        assert scene_spec_errors(json.loads(path.read_text(encoding="utf-8"))) == [], path.name


def _signals(scene: dict, option: int = 0) -> list[dict]:
    return scene["interactions"][0]["options"][option]["signals"]


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda s: _signals(s)[0]["facets"].append({"facet": "action", "value": "decoy"}), "is not one of"),
        (lambda s: _signals(s)[0]["facets"].append({"facet": "colour", "value": "red"}), "is not one of"),
        (lambda s: _signals(s)[1].update(about=None), "not of type"),
        (lambda s: s["interactions"][0]["options"][0].update(signals=[]), "should be non-empty"),
        (lambda s: s["interactions"][0]["options"].pop(), "is too short"),
        (lambda s: s["exits"][0]["facets"][0].pop("from_episode"), "'from_episode' is a required property"),
        (lambda s: s["episode"]["translation"].update(by="machine"), "is not one of"),
        (lambda s: s.update(template="exchange"), "is a required property"),
        (lambda s: s["slots"].update(hider="c1"), "Additional properties"),
        (lambda s: s.update(template="chase"), "is not one of"),
        (lambda s: s["episode"].update(record_id="02327"), "does not match"),
    ],
)
def test_schema_rejects(scene, change, expected):
    change(scene)
    errors = scene_spec_errors(scene)
    assert any(expected in error for error in errors), errors


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda s: s["slots"].update(attacker="c9"), "slots/attacker: no character 'c9'"),
        (lambda s: s["slots"].update(decoy="c2"), "slots/decoy: no item 'c2'"),
        (lambda s: s.update(player="i1"), "player: no character 'i1'"),
        (lambda s: s["exits"][0].update(opened_by=["give-belt"]), "exits/0/opened_by: no option 'give-belt'"),
        (lambda s: s["exits"][0].update(follows={"item": "i2"}), "exits/0/follows: no item 'i2'"),
        (lambda s: s["exits"][1]["facets"][0].update(from_episode=3), "is later than this episode"),
        (lambda s: s["exits"][1].update(id="follow-bell"), "id 'follow-bell' is used more than once"),
        (lambda s: s["interactions"][0]["options"][0]["quote"].update(text="Hiir helist´ kella"), "differs"),
        (lambda s: s["interactions"][0]["options"][0]["quote"].update(char_start=0, char_end=4), "outside the episode"),
        (lambda s: s["why"]["matches"][0]["quote"].update(char_end=188), "differs"),
        (lambda s: s["episode"].update(seto=s["episode"]["seto"][:-1]), "length differs"),
    ],
)
def test_references_are_checked(scene, change, expected):
    change(scene)
    errors = scene_spec_errors(scene)
    assert any(expected in error for error in errors), errors


def test_first_scene_has_no_why(scene):
    scene["why"] = None
    assert scene_spec_errors(scene) == []


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda c: c["signals"].append({"kind": "telemetry", "metric": "heartbeat", "value": 1, "about": None}), ""),
        (lambda c: c["signals"].append({"kind": "telemetry", "metric": "retries", "value": -1, "about": None}), ""),
        (lambda c: c["signals"][1].pop("option"), ""),
        (lambda c: c["signals"][-1]["facets"][0].pop("from_episode"), ""),
        (lambda c: c.update(expectation={"text": ""}), ""),
        (lambda c: c.update(signals=[]), "should be non-empty"),
        (lambda c: c.pop("at"), "'at' is a required property"),
    ],
)
def test_signals_schema_rejects(commit, change, expected):
    change(commit)
    errors = signal_errors(commit)
    assert errors and any(expected in error for error in errors), errors


def test_commit_without_expectation_is_valid(commit):
    commit = copy.deepcopy(commit)
    commit["expectation"] = None
    assert signal_errors(commit) == []


def _option(scene: dict, option: int = 0) -> dict:
    return scene["interactions"][0]["options"][option]


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda s: s["exits"][0].update(follows=None), "exits/0/follows: None is not valid"),
        (lambda s: _option(s).update(quote=None), "is not of type 'object'"),
        (lambda s: _option(s, 1).update(quote=copy.deepcopy(_option(s)["quote"])), "is not of type 'null'"),
        (lambda s: _signals(s)[0].update(facets=[{"facet": "setting", "value": "forest"}]), "does not contain"),
        (lambda s: _signals(s)[1]["facets"].pop(), "does not contain"),
        (lambda s: _signals(s, 1)[1]["facets"].pop(), "does not contain"),
    ],
)
def test_schema_enforces_review_rules(scene, change, expected):
    change(scene)
    errors = scene_spec_errors(scene)
    assert any(expected in error for error in errors), errors


def test_integral_float_offsets_are_checked_without_crashing(scene):
    _option(scene)["quote"]["char_start"] = 169.0
    scene["episode"]["char_end"] = 225.0
    assert scene_spec_errors(scene) == []
    _option(scene)["quote"]["char_end"] = 188.0
    assert any("differs" in error for error in scene_spec_errors(scene))


def test_commit_is_valid_against_its_scene(scene, commit):
    assert signal_errors(commit, scene) == []


def _exit_signal(commit: dict) -> dict:
    return commit["signals"][-1]


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda c: c["signals"].pop(), "does not contain"),
        (lambda c: c["signals"].append(copy.deepcopy(_exit_signal(c))), "Too many items match"),
        (lambda c: c["signals"].insert(0, c["signals"].pop()), "the exit signal must come last"),
        (lambda c: _exit_signal(c).update(exit="follow-bell"), "the exit signal names 'follow-bell'"),
    ],
)
def test_commit_needs_one_final_exit_signal(commit, change, expected):
    change(commit)
    errors = signal_errors(commit)
    assert any(expected in error for error in errors), errors


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda c, s: c.update(scene="mjp99999.1.exchange"), "the commit is for"),
        (lambda c, s: c.update(exit="nowhere") or _exit_signal(c).update(exit="nowhere"), "no exit 'nowhere'"),
        (
            lambda c, s: c.update(exit="follow-bell") or _exit_signal(c).update(exit="follow-bell"),
            "facets differ from those of 'follow-bell'",
        ),
        (
            lambda c, s: (
                c.update(exit="face-bear") or _exit_signal(c).update(exit="face-bear", facets=s["exits"][2]["facets"])
            ),
            "no chosen option opens 'face-bear'",
        ),
        (lambda c, s: c["signals"][1].update(option="keep-bell"), "declares no such signal"),
        (lambda c, s: c["signals"][1].update(interaction="crumb"), "no option 'give-bell' in interaction 'crumb'"),
    ],
)
def test_commit_is_checked_against_its_scene(scene, commit, change, expected):
    change(commit, scene)
    errors = signal_errors(commit, scene)
    assert any(expected in error for error in errors), errors


def test_offsets_count_lf_line_endings(tmp_path):
    from annotation.corpus import read_text

    path = tmp_path / "mjp99998.txt"
    path.write_bytes("﻿Sis tull kahr.\r\nHiir helist´ kellä.\r\n".encode())
    text = read_text(path)
    assert "\r" not in text
    assert text[15:33] == "Hiir helist´ kellä"
