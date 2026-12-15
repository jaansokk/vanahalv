"""Tests for the scene creator: the plan code makes, the template's defaults, the validator's repairs and the composer's client.

Most tests use two episodes over the invented sample tale: the girl feeds the mouse (an exchange
with a recorded choice), and the mouse rings the bell in the girl's place (a decoy without one).
The last test runs on the real run and corpus, and is skipped where they are missing.
"""

from __future__ import annotations

import io
import json
import urllib.error
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path

import pytest

from annotation.corpus import CORPUS_DIR
from prototype.contract import EXAMPLES_DIR, scene_spec_errors
from scenes import creator, validator
from scenes.composer import (
    PROMPT_VERSION,
    ComposerConfig,
    ComposerError,
    OpenAICompatible,
    Reply,
    brief,
    messages,
    output_schema,
    read_dotenv,
)
from scenes.creator import attach_why, cache_path, cached_scene, create_scene, report, sample_episodes
from scenes.source import ALTERNATIVES, RUNS_DIR, Unplayable, clean_archive_ref, load_source
from scenes.validator import DEFAULTS_VERSION, Vocabulary, plan_scene, spec_problems
from search.signals import SceneSession
from tests.conftest import SAMPLE_TEXT

TEXT = SAMPLE_TEXT
BREAD = (TEXT.index("Elli"), TEXT.index("\n\nSis"))
BELL = (TEXT.index("Sis tull"), len(TEXT.rstrip("\n")))

GIRL = {"id": "c1", "seto_name": "tütrik", "gloss_en": "the girl", "type_en": "girl", "kind": "human", "role": "hero"}
MOUSE = {
    "id": "c2",
    "seto_name": "hiir",
    "gloss_en": "the mouse",
    "type_en": "mouse",
    "kind": "animal",
    "role": "helper",
}
BEAR = {
    "id": "c3",
    "seto_name": "kahr",
    "gloss_en": "the bear",
    "type_en": "bear",
    "kind": "animal",
    "role": "antagonist",
}


def act(agent, action, patient, fragment, object_en=None):
    start = TEXT.index(fragment)
    return {
        "agent": agent, "action": action, "patient": patient, "object_en": object_en, "quote": fragment,
        "quote_valid": True, "char_start": start, "char_end": start + len(fragment),
    }  # fmt: skip


def record(episode, span, *, mechanic, cast, actions, items, choices=(), threat=None):
    return {
        "record_id": "mjp99999", "schema_version": "v3", "episode": episode, "char_start": span[0],
        "char_end": span[1], "page": 11 + episode, "start_quote": TEXT[span[0] : span[0] + 10],
        "translation_en": "An invented reading of the girl, the mouse, the bread and the bell.",
        "summary_en": "An invented summary.", "characters": [dict(c) for c in cast], "actions": list(actions),
        "threat_en": threat, "outcome_en": "The mouse rings the bell, and the bear cannot catch the girl.",
        "hooks": [], "setting": "house", "place_en": "a girl's hut by the field", "mechanic": mechanic,
        "choices": list(choices), "items": list(items),
    }  # fmt: skip


SHARING = {
    "chooser": "c1", "situation_en": "A mouse asks the girl for bread.", "chosen_action": "kindness",
    "chosen_en": "Share the bread.", "quote": "Tütrik and' hiirele leibä", "alternative_action": "refusal",
    "alternative_en": "Refuse the mouse.", "alternative_in_tale": False, "quote_valid": True,
    "char_start": TEXT.index("Tütrik and'"), "char_end": TEXT.index("Tütrik and'") + len("Tütrik and' hiirele leibä"),
}  # fmt: skip


def crumb_record(cast=(GIRL, MOUSE)):
    return record(
        1, BREAD, mechanic="exchange", cast=list(cast),
        actions=[act("c1", "kindness", "c2", "Tütrik and' hiirele leibä", "bread")],
        items=[{"seto_name": "leibä", "gloss_en": "bread", "function": "food", "magic": False}], choices=[SHARING],
    )  # fmt: skip


def bell_record(actions=None):
    return record(
        2, BELL, mechanic="hide", cast=[{**GIRL, "role": "victim"}, MOUSE, BEAR],
        actions=actions if actions is not None else [
            act("c3", "test", "c1", "käsk´ kellä helistä'", "the bell"),
            act("c2", "substitution", "c1", "Hiir helist´ kellä [13] ja' kahr", "the bell"),
        ],
        items=[{"seto_name": "kellä", "gloss_en": "bell", "function": "decoy", "magic": False}],
        threat="The bear will catch the girl.",
    )  # fmt: skip


@pytest.fixture
def run_dir(tmp_path):
    directory = tmp_path / "runs" / "invented-run"
    directory.mkdir(parents=True)
    write_run(directory, [crumb_record(), bell_record()])
    return directory


def write_run(directory: Path, records):
    lines = "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in records)
    (directory / "mjp99999.records.jsonl").write_text(lines, encoding="utf-8")


def load(run_dir, record_id="mjp99999", episode=2):
    return load_source(run_dir, record_id, episode, text=TEXT, archive_ref="invented for the tests")


class Fake:
    """A chat model that answers with a fixed reply, a reply built from the request, or an error."""

    name = "fake-model"

    def __init__(self, reply: str | Callable[[list, dict], str] | Exception):
        self.reply = reply
        self.calls: list[tuple[list, dict]] = []

    def complete(self, messages, schema):
        self.calls.append((messages, schema))
        if isinstance(self.reply, Exception):
            raise self.reply
        content = self.reply if isinstance(self.reply, str) else self.reply(messages, schema)
        return Reply(content, {"total_tokens": 100})


def candidate_ids(plan):
    return {(c.subject[1], c.facet, c.value): c.id for candidates in plan.candidates.values() for c in candidates}


def good_reply(plan, **changes):
    ids = candidate_ids(plan)
    reply = {
        "slots": {"protected": "c1", "bearer": "c2", "decoy": "i1", "attacker": "c3"},
        "prompt_en": "The bear wants the bell rung, and the girl is afraid of him.",
        "recorded": {"label_en": "Ring the bell in her place.", "outcome_en": "The bear cannot catch the girl."},
        "alternative": {"action": "refusal", "label_en": "Leave the bell alone", "outcome_en": "She rings it herself."},
        "exits": [
            {
                "follows": "i1", "facets": [ids["i1", "item_function", "decoy"], ids["i1", "action", "substitution"]],
                "opened_by": ["recorded"],
            },
            {
                "follows": "c1", "facets": [ids["c1", "action", "kindness"], ids["c1", "item_function", "food"]],
                "opened_by": ["alternative"],
            },
        ],
    }  # fmt: skip
    reply.update(changes)
    return json.dumps(reply)


# What code decides


def test_a_recorded_choice_sets_the_core_and_its_quote(run_dir):
    core = load(run_dir, episode=1).core()
    assert (core.player, core.action, core.alternative, core.alternatives) == (
        "c1",
        "kindness",
        "refusal",
        ("refusal",),
    )
    assert TEXT[core.span[0] : core.span[1]] == "Tütrik and' hiirele leibä"
    assert core.counterpart == "c2"


def test_without_a_choice_the_templates_core_action_sets_it(run_dir):
    source = load(run_dir)
    assert source.template == "decoy"
    core = source.core()
    assert (core.player, core.action, core.alternative) == ("c2", "substitution", None)
    assert core.alternatives == ALTERNATIVES["substitution"]
    assert core.counterpart == "c1"


def test_an_episode_without_a_placed_choice_or_core_action_is_unplayable(run_dir):
    write_run(run_dir, [crumb_record(), bell_record([act("c3", "test", "c1", "käsk´ kellä helistä'")])])
    with pytest.raises(Unplayable, match="no placed choice or decoy core action"):
        load(run_dir).core()


def test_exit_candidates_carry_facets_from_earlier_episodes(run_dir):
    candidates = load(run_dir).candidates(player="c1")
    assert ("character", "c1") not in candidates
    mouse = {(c.facet, c.value): c.from_episode for c in candidates["character", "c2"]}
    assert mouse["action", "kindness"] == 1
    assert mouse["item_function", "food"] == 1
    assert mouse["role", "helper"] == 2
    assert mouse["action", "substitution"] == 2
    bell = {(c.facet, c.value) for c in candidates["item", "i1"]}
    assert bell == {("item_function", "decoy"), ("action", "test"), ("action", "substitution")}


# The template's defaults


def test_the_defaults_give_a_valid_spec_for_each_episode(run_dir):
    for episode in (1, 2):
        source = load(run_dir, episode=episode)
        creation = create_scene(source, None, created="2026-11-30T20:00:00Z")
        assert creation.outcome == "fallback"
        assert creation.spec["provenance"]["composer"] is None
        assert spec_problems(creation.spec, source) == []


def test_the_defaults_open_distinct_exit_sets_after_their_options(run_dir):
    for episode in (1, 2):
        spec = create_scene(load(run_dir, episode=episode), None).spec
        recorded, alternative = spec["interactions"][0]["options"]
        scene = SceneSession(spec, "defaults")
        assert scene.open_exits() == []
        scene.pick(recorded["id"])
        recorded_exits = scene.open_exits()
        scene.pick(alternative["id"])
        alternative_exits = scene.open_exits()
        assert recorded_exits and alternative_exits
        assert {exit_["id"] for exit_ in recorded_exits}.isdisjoint(exit_["id"] for exit_ in alternative_exits)

        if episode == 2:
            assert any(exit_["follows"] == {"item": "i1"} for exit_ in recorded_exits)
            assert all(
                any(facet["value"] == "substitution" for facet in exit_["facets"])
                for exit_ in recorded_exits
            )
            assert all(
                all(facet["value"] != "substitution" for facet in exit_["facets"])
                for exit_ in alternative_exits
            )


def test_defaults_find_a_second_query_if_the_first_subject_can_use_another(run_dir):
    plan = plan_scene(load(run_dir, episode=1))
    mouse, bread = ("character", "c2"), ("item", "i1")
    role, action, function = plan.candidates[mouse]
    # The first available query for the mouse is the bread's only query.
    shared = replace(role, subject=bread)
    candidates = {mouse: [role, action, function], bread: [shared, replace(action, subject=bread)]}
    exits = validator.default_filling(replace(plan, candidates=candidates)).exits
    assert [exit_.subject for exit_ in exits] == [mouse, bread]
    assert exits[0].key != exits[1].key


def test_a_scene_with_one_exit_opens_it_after_either_option(run_dir):
    crumb = crumb_record()
    crumb["items"] = []
    write_run(run_dir, [crumb])
    source = load(run_dir, episode=1)
    spec = create_scene(source, None).spec
    recorded, alternative = spec["interactions"][0]["options"]
    assert len(spec["exits"]) == 1
    assert spec["exits"][0]["opened_by"] == [recorded["id"], alternative["id"]]
    scene = SceneSession(spec, "defaults")
    assert scene.open_exits() == []
    for option in (recorded, alternative):
        scene.pick(option["id"])
        assert scene.open_exits() == spec["exits"]

    plan = plan_scene(source)
    subject = ("character", "c2")
    [exit_] = validator._repair_exits(
        [{"follows": subject[1], "facets": [c.id for c in plan.candidates[subject]], "opened_by": ["recorded"]}],
        plan,
        validator.default_filling(plan).exits,
        [],
    )
    assert exit_.opened_by == ["recorded", "alternative"]


def test_the_decoy_defaults_protect_the_victim_whoever_the_record_makes_the_agent(run_dir):
    spec = create_scene(load(run_dir), None).spec
    assert spec["player"] == "c2"
    assert spec["slots"] == {"protected": "c1", "bearer": "c2", "decoy": "i1", "attacker": "c3"}
    assert spec["interactions"][0]["with"] == {"character": "c1"}
    bell_exit = next(exit_ for exit_ in spec["exits"] if exit_["follows"] == {"item": "i1"})
    assert {f["value"] for f in bell_exit["facets"]} == {"decoy", "substitution"}


def test_options_emit_signals_in_the_index_vocabulary_and_only_the_recorded_one_quotes(run_dir):
    spec = create_scene(load(run_dir, episode=1), None).spec
    recorded, alternative = spec["interactions"][0]["options"]
    assert recorded["as_recorded"] and recorded["quote"]["text"] == "Tütrik and' hiirele leibä"
    assert alternative["quote"] is None
    assert [s["kind"] for s in recorded["signals"]] == ["choice", "item", "character"]
    assert recorded["signals"][1]["facets"] == [
        {"facet": "action", "value": "kindness"},
        {"facet": "item_function", "value": "food"},
    ]
    assert alternative["signals"][2]["facets"] == [
        {"facet": "action", "value": "refusal"},
        {"facet": "role", "value": "helper"},
    ]


# The composer's output


def test_a_good_reply_is_kept_as_it_is(run_dir):
    source = load(run_dir)
    model = Fake(lambda messages, schema: good_reply(plan_scene(source)))
    creation = create_scene(source, model)
    assert (creation.outcome, creation.repairs) == ("composed", [])
    spec = creation.spec
    assert spec["provenance"]["composer"] == {"model": "fake-model", "prompt_version": PROMPT_VERSION}
    assert spec["interactions"][0]["options"][0]["label_en"] == "Ring the bell in her place"
    crumb = spec["exits"][1]
    assert crumb["follows"] == {"character": "c1"}
    assert crumb["facets"] == [
        {"facet": "action", "value": "kindness", "from_episode": 1},
        {"facet": "item_function", "value": "food", "from_episode": 1},
    ]
    assert spec["exits"][0]["opened_by"] == ["opt-substitution"]
    assert crumb["opened_by"] == ["opt-refusal"]
    assert scene_spec_errors(spec) == []


def test_off_list_ids_and_seto_words_are_repaired(run_dir):
    source = load(run_dir)
    plan = plan_scene(source)
    ids = candidate_ids(plan)
    reply = good_reply(
        plan,
        slots={"protected": "c1", "bearer": "c2", "decoy": "i1", "attacker": "c9"},
        prompt_en="",
        alternative={"action": "marriage", "label_en": "Marry the bear", "outcome_en": "A wedding."},
        exits=[
            {"follows": "c3", "facets": [ids["c3", "role", "antagonist"], "c3.99"], "label_en": "Follow kahr",
             "opened_by": []},
            {"follows": "c1", "facets": [ids["c1", "action", "kindness"], ids["c1", "item_function", "food"]],
             "label_en": "Follow the girl back to the bread", "opened_by": ["recorded"]},
        ],
    )  # fmt: skip
    creation = create_scene(source, Fake(reply))
    assert creation.outcome == "repaired"
    text = "\n".join(creation.repairs)
    assert "slots: attacker is not a character" in text
    assert "prompt_en: empty" in text
    assert "alternative/action: 'marriage' is not on the list" in text
    assert "exits/0: facets ['c3.99'] are not candidates" in text
    assert "exits: 1 usable; added 1 by rule" in text
    spec = creation.spec
    assert spec["slots"]["attacker"] == "c3"
    alternative = spec["interactions"][0]["options"][1]
    assert (alternative["id"], alternative["label_en"]) == ("opt-refusal", "Refuse")
    assert alternative["outcome_en"] == "The tale does not tell what would follow."
    assert all("kahr" not in exit_["label_en"] for exit_ in spec["exits"])
    assert spec_problems(spec, source) == []


def test_shared_exit_uses_a_neutral_label_and_keeps_its_gates(run_dir):
    source = load(run_dir)
    plan = plan_scene(source)
    exits = json.loads(good_reply(plan))["exits"]
    exits[0].update(label_en="Follow the bell you rang", opened_by=["recorded", "alternative"])
    creation = create_scene(source, Fake(good_reply(plan, exits=exits)))
    assert creation.repairs == []
    assert creation.spec["exits"][0]["label_en"] == "Follow the bell"
    assert creation.spec["exits"][0]["opened_by"] == ["opt-substitution", "opt-refusal"]
    assert creation.spec["exits"][1]["opened_by"] == ["opt-refusal"]


@pytest.mark.parametrize("opened_by", [[], ["recorded", "alternative"]])
def test_identical_exit_sets_are_split_and_no_exit_is_open_at_first(run_dir, opened_by):
    source = load(run_dir)
    plan = plan_scene(source)
    exits = json.loads(good_reply(plan))["exits"]
    for exit_ in exits:
        exit_["opened_by"] = opened_by
    creation = create_scene(source, Fake(good_reply(plan, exits=exits)))
    assert [exit_["opened_by"] for exit_ in creation.spec["exits"]] == [["opt-substitution"], ["opt-refusal"]]
    assert SceneSession(creation.spec, "repaired").open_exits() == []


def test_the_composer_cannot_move_the_recorded_action_to_another_character(run_dir):
    write_run(run_dir, [crumb_record(cast=(GIRL, MOUSE, BEAR)), bell_record()])
    source = load(run_dir, episode=1)
    plan = plan_scene(source)
    assert (plan.partner, plan.fixed) == ("c2", {"giver": "c1", "receiver": "c2", "asked_item": "i1"})
    ids = candidate_ids(plan)
    reply = json.dumps(
        {
            "slots": {"giver": "c1", "receiver": "c3", "asked_item": None, "asked_en": "The bear asks for bread.",
                      "if_shared_en": "The bear eats.", "if_refused_en": "The bear growls."},
            "prompt_en": "The bear asks you for bread.",
            "recorded": {"label_en": "Share the bread", "outcome_en": "The bear eats."},
            "alternative": {"action": "refusal", "label_en": "Refuse", "outcome_en": "The bear growls."},
            "exits": [
                {"follows": "c2", "facets": [ids["c2", "role", "helper"], ids["c2", "action", "kindness"]],
                 "label_en": "Follow the mouse", "opened_by": []},
                {"follows": "i1", "facets": [ids["i1", "item_function", "food"], ids["i1", "action", "kindness"]],
                 "label_en": "Follow the bread", "opened_by": []},
            ],
        }
    )  # fmt: skip
    creation = create_scene(source, Fake(reply))
    assert "slots: receiver must be 'c2', as the recorded action has it; asked_item must be 'i1'" in creation.repairs[0]
    spec = creation.spec
    assert (spec["slots"]["receiver"], spec["slots"]["asked_item"]) == ("c2", "i1")
    recorded = spec["interactions"][0]["options"][0]
    assert spec["interactions"][0]["with"] == {"character": "c2"}
    assert recorded["signals"][-1] == {
        "kind": "character",
        "about": {"character": "c2"},
        "facets": [{"facet": "action", "value": "kindness"}, {"facet": "role", "value": "helper"}],
    }


def test_malformed_parts_are_repaired_not_raised(run_dir):
    source = load(run_dir)
    plan = plan_scene(source)
    ids = candidate_ids(plan)
    exits = [
        {"follows": "i1", "facets": 12, "label_en": "Follow the bell", "opened_by": "recorded"},
        {"follows": ["c3"], "facets": [ids["c3", "role", "antagonist"]], "label_en": 7, "opened_by": []},
    ]
    slots = {"protected": ["c1"], "bearer": "c2", "decoy": {"id": "i1"}, "attacker": "c3"}
    creation = create_scene(source, Fake(good_reply(plan, slots=slots, exits=exits, recorded=[1], alternative="no")))
    assert creation.outcome == "repaired"
    assert "slots: protected is not a character of the episode; decoy is not a decoy item" in creation.repairs[0]
    assert spec_problems(creation.spec, source) == []


def test_a_shape_the_checks_miss_falls_back_instead_of_failing(run_dir, monkeypatch):
    source = load(run_dir)

    def broken(data, plan, defaults):
        raise TypeError("'int' object is not iterable")

    monkeypatch.setattr(validator, "_repair", broken)
    creation = create_scene(source, Fake(good_reply(plan_scene(source))))
    assert creation.outcome == "fallback"
    assert "unexpected shape (TypeError" in (creation.error or "")


def test_an_item_takes_no_action_that_names_another_object(run_dir):
    actions = [
        act("c3", "test", "c1", "käsk´ kellä helistä'", "a shield"),
        act("c2", "substitution", "c1", "Hiir helist´ kellä [13] ja' kahr", None),
    ]
    write_run(run_dir, [crumb_record(), bell_record(actions)])
    bell = {(c.facet, c.value) for c in load(run_dir).candidates(player="c2")["item", "i1"]}
    assert bell == {("item_function", "decoy"), ("action", "substitution")}


def test_two_exits_that_commit_the_same_facets_are_one(run_dir):
    source = load(run_dir)
    plan = plan_scene(source)
    ids = candidate_ids(plan)
    same = [ids[subject, "action", "test"] for subject in ("c1", "i1")]
    exits = [
        {"follows": "c1", "facets": [same[0], ids["c1", "action", "substitution"]], "label_en": "Follow the girl",
         "opened_by": []},
        {"follows": "i1", "facets": [same[1], ids["i1", "action", "substitution"]], "label_en": "Follow the bell",
         "opened_by": []},
    ]  # fmt: skip
    creation = create_scene(source, Fake(good_reply(plan, exits=exits)))
    assert "exits/1: commits the same facets as an earlier exit; dropped" in creation.repairs
    keys = [frozenset((f["facet"], f["value"]) for f in exit_["facets"]) for exit_ in creation.spec["exits"]]
    assert len(keys) == len(set(keys)) == 2


def test_the_default_substitution_label_fits_the_players_place(run_dir):
    spec = create_scene(load(run_dir), None).spec
    assert spec["slots"]["bearer"] == spec["player"] == "c2"
    assert spec["interactions"][0]["options"][0]["label_en"] == "Take their place"


def test_an_option_that_would_leave_no_exit_open_gets_a_shared_exit(run_dir):
    source = load(run_dir)
    plan = plan_scene(source)
    exits = json.loads(good_reply(plan))["exits"]
    for exit_ in exits:
        exit_["opened_by"] = ["recorded"]
    creation = create_scene(source, Fake(good_reply(plan, exits=exits)))
    assert creation.repairs == ["exits/1/opened_by: set to recorded, alternative"]
    assert [exit_["opened_by"] for exit_ in creation.spec["exits"]] == [
        ["opt-substitution"], ["opt-substitution", "opt-refusal"]
    ]


@pytest.mark.parametrize("reply", ["not json", "[1, 2]", ComposerError("HTTP 500")])
def test_an_unusable_reply_or_an_api_error_falls_back_to_the_defaults(run_dir, reply):
    creation = create_scene(load(run_dir), Fake(reply))
    assert creation.outcome == "fallback"
    assert creation.error
    assert creation.spec["provenance"]["composer"] is None
    assert scene_spec_errors(creation.spec) == []


def test_the_vocabulary_tells_seto_from_the_records_english(run_dir):
    vocabulary = Vocabulary.of(load(run_dir))
    assert vocabulary.seto_words("The mouse and the girl wait for the bear.") == []
    assert vocabulary.seto_words("Hiir rings the bell for the tütrik") == ["Hiir", "tütrik"]
    assert vocabulary.seto_words("She said käsk´ once") == ["käsk"]
    assert vocabulary.seto_words("As the bear waits, ja the girl hides") == ["ja"]


# The composer's request


def test_the_brief_holds_no_seto_and_the_schema_closes_every_object(run_dir):
    source = load(run_dir)
    plan = plan_scene(source)
    sent = json.dumps(messages(plan, output_schema(plan)), ensure_ascii=False)
    for seto in ("tütrik", "hiir", "kahr", "kellä", "Hiir helist´"):
        assert seto not in sent
    assert brief(plan)["interaction"]["recorded_action"] == "substitution"
    assert brief(plan)["player"] == {"id": "c2", "gloss": "the mouse"}
    assert brief(plan)["fixed_slots"] == {"protected": "c1", "bearer": "c2"}
    slots = output_schema(plan)["properties"]["slots"]["properties"]
    assert (slots["protected"]["enum"], slots["bearer"]["enum"]) == (["c1"], ["c2"])
    assert slots["attacker"]["enum"] == ["c1", "c2", "c3"]

    def check(node):
        if isinstance(node, dict):
            if node.get("type") == "object":
                assert node["additionalProperties"] is False
                assert set(node["required"]) == set(node["properties"])
            if "enum" in node:
                assert node["enum"]
            for value in node.values():
                check(value)
        elif isinstance(node, list):
            for value in node:
                check(value)

    check(output_schema(plan))


def test_the_config_reads_the_environment_before_dotenv(tmp_path):
    dotenv = tmp_path / ".env"
    dotenv.write_text("# local\nCOMPOSER_MODEL=small-model\nexport OPENAI_API_KEY='sk-test'\n", encoding="utf-8")
    assert read_dotenv(dotenv) == {"COMPOSER_MODEL": "small-model", "OPENAI_API_KEY": "sk-test"}
    config = ComposerConfig.from_env({"COMPOSER_MODEL": "other-model"}, dotenv)
    assert (config.model, config.api_key, config.base_url) == ("other-model", "sk-test", "https://api.openai.com/v1")
    assert "sk-test" not in repr(config)
    with pytest.raises(ValueError, match="COMPOSER_MODEL"):
        ComposerConfig.from_env({"OPENAI_API_KEY": "k"}, None)
    with pytest.raises(ValueError, match="COMPOSER_RESPONSE_FORMAT"):
        ComposerConfig.from_env({"COMPOSER_MODEL": "m", "OPENAI_API_KEY": "k", "COMPOSER_RESPONSE_FORMAT": "xml"}, None)


class Response(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


def test_the_client_posts_a_strict_schema_and_reads_the_reply():
    sent = {}

    def opener(request, timeout):
        sent.update(url=request.full_url, headers=dict(request.header_items()), body=json.loads(request.data))
        answer = {"choices": [{"message": {"content": "{}"}}], "usage": {"total_tokens": 7}}
        return Response(json.dumps(answer).encode())

    config = ComposerConfig("small-model", "sk-test", "https://gateway.example/v1", reasoning_effort="low")
    reply = OpenAICompatible(config, opener).complete([{"role": "user", "content": "hi"}], {"type": "object"})
    assert reply == Reply("{}", {"total_tokens": 7})
    assert sent["url"] == "https://gateway.example/v1/chat/completions"
    assert sent["headers"]["Authorization"] == "Bearer sk-test"
    assert sent["body"]["response_format"]["json_schema"]["strict"] is True
    assert sent["body"]["reasoning_effort"] == "low"
    assert OpenAICompatible(config, opener).name == "small-model@low"
    assert OpenAICompatible(ComposerConfig("small-model", "k"), opener).name == "small-model"


def test_the_client_turns_http_errors_and_refusals_into_composer_errors():
    def failing(request, timeout):
        raise urllib.error.HTTPError(request.full_url, 429, "Too Many Requests", {}, io.BytesIO(b"slow down"))  # type: ignore[arg-type]

    config = ComposerConfig("m", "k")
    with pytest.raises(ComposerError, match="HTTP 429.*slow down"):
        OpenAICompatible(config, failing).complete([], {})

    def refusing(request, timeout):
        return Response(json.dumps({"choices": [{"message": {"content": None, "refusal": "no"}}]}).encode())

    with pytest.raises(ComposerError, match="refused"):
        OpenAICompatible(config, refusing).complete([], {})


# Caching, the why and the report


def test_a_cached_scene_is_reused_and_an_api_error_is_not_cached(run_dir, tmp_path):
    source = load(run_dir)
    cache = tmp_path / "cache"
    failing = Fake(ComposerError("timeout"))
    assert cached_scene(source, failing, cache_dir=cache).outcome == "fallback"
    assert not any(cache.glob("*.json")) if cache.exists() else True

    model = Fake(lambda messages, schema: good_reply(plan_scene(source)))
    first = cached_scene(source, model, cache_dir=cache)
    second = cached_scene(source, model, cache_dir=cache)
    assert len(model.calls) == 1
    assert first.spec == second.spec
    assert [p.name for p in cache.glob("*.json")] == [cache_path(source, "fake-model", cache).name]
    assert cache_path(source, "fake-model", cache).name.endswith(f".fake-model.{PROMPT_VERSION}.json")


def test_players_see_the_archive_reference_without_the_space_before_the_comma(run_dir, tmp_path):
    assert clean_archive_ref("S , 18221/5 (9)") == "S, 18221/5 (9)"
    assert clean_archive_ref("ERA II 61, 25/7 (3)") == "ERA II 61, 25/7 (3)"
    source = load_source(run_dir, "mjp99999", 2, text=TEXT, archive_ref="S , 18221/5 (9)")
    assert source.archive_ref == "S, 18221/5 (9)"
    assert create_scene(source, None).spec["episode"]["archive_ref"] == "S, 18221/5 (9)"

    # A scene cached with the reference as the metadata writes it is served with the clean one.
    cache = tmp_path / "cache"
    cached_scene(source, None, cache_dir=cache)
    path = cache_path(source, "defaults", cache)
    data = json.loads(path.read_text(encoding="utf-8"))
    data["spec"]["episode"]["archive_ref"] = "S , 18221/5 (9)"
    path.write_text(json.dumps(data), encoding="utf-8")
    assert cached_scene(source, None, cache_dir=cache).spec["episode"]["archive_ref"] == "S, 18221/5 (9)"


def test_another_run_or_a_changed_record_gets_its_own_cached_scene(run_dir, tmp_path):
    source = load(run_dir)
    other_run = tmp_path / "runs" / "other-run"
    other_run.mkdir()
    write_run(other_run, [crumb_record(), bell_record()])
    assert cache_path(load(other_run), "m") != cache_path(source, "m")
    changed = crumb_record()
    changed["translation_en"] = "A revised reading."
    write_run(run_dir, [changed, bell_record()])
    assert cache_path(load(run_dir), "m") != cache_path(source, "m")


def test_the_engines_why_is_attached_and_checked(run_dir):
    source = load(run_dir)
    spec = create_scene(source, None).spec
    example = json.loads((EXAMPLES_DIR / "decoy-invented.scene.json").read_text(encoding="utf-8"))
    assert attach_why(spec, example["why"], source)["why"] == example["why"]
    broken = json.loads(json.dumps(example["why"]))
    broken["matches"][0]["quote"]["text"] = "not the tale"
    with pytest.raises(ValueError, match="differs from the Seto passage"):
        attach_why(spec, broken, source)


def test_the_report_counts_outcomes_and_the_share_of_fallbacks(run_dir, tmp_path):
    episodes = sample_episodes(run_dir, 5, seed=0)
    assert sorted(episodes) == [("mjp99999", 1, "exchange"), ("mjp99999", 2, "decoy")]

    def loader(directory, record_id, episode):
        return load(directory, record_id, episode)

    log = tmp_path / "report.jsonl"
    result = report(run_dir, Fake("not json"), episodes, cache_dir=tmp_path / "cache", log_path=log, load=loader)
    assert result["outcomes"] == {"fallback": 2}
    assert result["fallback_share"] == 1.0
    assert result["tokens"] == {"total_tokens": 200}
    lines = log.read_text(encoding="utf-8").splitlines()
    assert json.loads(lines[0])["summary"]["episodes"] == 2
    assert all(json.loads(line)["error"] for line in lines[1:])


# The bell scene, on the real run and corpus

REAL_RUN = RUNS_DIR / "terra-medium-seto-v4"


@pytest.mark.skipif(
    not ((REAL_RUN / "mjp02327.records.jsonl").is_file() and (CORPUS_DIR / "mjp02327.txt").is_file()),
    reason="needs the annotation run and the corpus, which stay out of git",
)
def test_the_default_bell_scene_matches_the_hand_written_one():
    source = load_source(REAL_RUN, "mjp02327", 2)
    creation = create_scene(source, None)
    spec = creation.spec
    assert spec_problems(spec, source) == []
    assert spec["template"] == "decoy"
    assert spec["slots"] == {"protected": "c1", "bearer": "c4", "decoy": "i1", "attacker": "c3"}
    assert spec["interactions"][0]["options"][0]["quote"]["text"] == "Tütrik ka' köüt kellä hiere kaala"
    bell_exit = next(exit_ for exit_ in spec["exits"] if exit_["follows"] == {"item": "i1"})
    assert {(f["facet"], f["value"]) for f in bell_exit["facets"]} == {
        ("item_function", "decoy"),
        ("action", "substitution"),
    }
    mouse = {(c.facet, c.value): c.from_episode for c in source.candidates("c1")["character", "c4"]}
    assert mouse["action", "kindness"] == 1 and mouse["item_function", "food"] == 1


def test_the_command_line_composes_with_the_defaults(run_dir, monkeypatch, capsys, tmp_path):
    monkeypatch.setattr(creator, "RUNS_DIR", run_dir.parent)
    monkeypatch.setattr(creator, "CACHE_DIR", tmp_path / "cache")
    monkeypatch.setattr(creator, "load_source", lambda d, r, e: load(d, r, e))
    creator.main(["--run", run_dir.name, "--defaults", "compose", "mjp99999", "2"])
    output = json.loads(capsys.readouterr().out)
    assert output["outcome"] == "fallback"
    assert Path(output["path"]).name == cache_path(load(run_dir), "defaults").name
    assert Path(output["path"]).name.startswith("mjp99999.2.decoy.invented-run.")
    assert Path(output["path"]).name.endswith(f".{DEFAULTS_VERSION}.json")
    assert Path(output["path"]).is_file()
