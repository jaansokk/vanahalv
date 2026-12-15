"""Tests for the selection engine.

Most tests build a small store of episodes over the invented sample tale. The test path, at the
end, runs on the real store and the hand-written bell scene, and is skipped where they are missing.
"""

import copy
import json
from collections import Counter, defaultdict

import pytest

from annotation.corpus import CORPUS_DIR, REPO_ROOT
from prototype.contract import EXAMPLES_DIR, LOCAL_DIR, scene_spec_errors, signal_errors
from search import engine
from search.engine import (
    Store,
    commit_for,
    exit_coverage,
    query_from_commit,
    query_from_signals,
    score,
    select,
)
from search.index_store import DB_PATH, build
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
OLD_MAN = {
    "id": "c4",
    "seto_name": "vanami",
    "gloss_en": "an old man",
    "type_en": "man",
    "kind": "human",
    "role": "other",
}

CRUMB_EXIT = (("action", "kindness"), ("item_function", "food"), ("role", "helper"))
BELL_EXIT = (("item_function", "decoy"), ("action", "substitution"))


def act(agent, action, patient=None, fragment=None, said=None):
    """An action record, quoting ``fragment`` of the sample tale. ``said`` is the model's quote string, if it differs."""
    start = TEXT.index(fragment) if fragment else None
    return {
        "agent": agent,
        "action": action,
        "patient": patient,
        "object_en": None,
        "quote": said or fragment or "not found",
        "quote_valid": fragment is not None,
        "char_start": start,
        "char_end": start + len(fragment) if fragment else None,
    }


def item(seto_name, function, gloss_en):
    return {"seto_name": seto_name, "gloss_en": gloss_en, "function": function, "magic": False}


def hook(actions, roles):
    return {"text": "A hook.", "actions": list(actions), "roles": list(roles), "object_en": None}


def with_role(character, role):
    return {**character, "role": role}


def record(record_id, episode, span, *, mechanic="exchange", cast=(GIRL, MOUSE), actions=(), items=(), hooks=(),
           setting="house", placed=True):  # fmt: skip
    return {
        "record_id": record_id,
        "episode": episode,
        "schema_version": "v3",
        "page": 11,
        "char_start": span[0] if placed else None,
        "char_end": span[1] if placed else None,
        "setting": setting,
        "place_en": "a hut",
        "mechanic": mechanic,
        "start_quote": TEXT[span[0] : span[0] + 10],
        "translation_en": "An invented reading.",
        "summary_en": "An invented summary.",
        "threat_en": None,
        "outcome_en": "An invented outcome.",
        "characters": [dict(character) for character in cast],
        "actions": list(actions),
        "choices": [],
        "items": list(items),
        "hooks": list(hooks),
    }


def crumb(record_id, episode=1, *, extra_actions=(), **kwargs):
    """The girl gives the mouse bread: kindness, food and a helper who receives the kindness."""
    actions = [act("c1", "kindness", "c2", "Tütrik and' hiirele leibä"), *extra_actions]
    return record(record_id, episode, BREAD, actions=actions, items=[item("leibä", "food", "bread")], **kwargs)


def bell(record_id, episode=2, **kwargs):
    """The mouse rings the bell in the girl's place. Its quote runs over a page marker the model left out."""
    substitution = act(
        "c2", "substitution", "c1", "Hiir helist´ kellä [13] ja' kahr", said="Hiir helist´ kellä ja' kahr"
    )
    kwargs.setdefault("cast", (GIRL, MOUSE, BEAR))
    return record(
        record_id, episode, BELL, mechanic="hide", actions=[substitution], items=[item("kellä", "decoy", "bell")],
        **kwargs,
    )  # fmt: skip


def make_store(tmp_path, records):
    run_dir = tmp_path / "run"
    run_dir.mkdir(exist_ok=True)
    by_tale = defaultdict(list)
    for each in records:
        by_tale[each["record_id"]].append(each)
    for record_id, episodes in by_tale.items():
        lines = "".join(json.dumps(episode, ensure_ascii=False) + "\n" for episode in episodes)
        (run_dir / f"{record_id}.records.jsonl").write_text(lines, encoding="utf-8")
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    return Store.load(db)


def exit_query(exit_facets, earlier=()):
    def facets(pairs):
        return [{"facet": facet, "value": value} for facet, value in pairs]

    signals = [{"kind": "choice", "facets": facets(earlier)}] if earlier else []
    return query_from_signals([*signals, {"kind": "exit", "facets": facets(exit_facets)}])


def keys(candidates):
    return {candidate.episode.key for candidate in candidates}


def invented_text(record_id):
    return TEXT


@pytest.fixture
def scene():
    return json.loads((EXAMPLES_DIR / "decoy-invented.scene.json").read_text(encoding="utf-8"))


@pytest.fixture
def commit():
    return json.loads((EXAMPLES_DIR / "decoy-invented.signals.json").read_text(encoding="utf-8"))


def test_the_sample_spans_match_the_example_scene(scene):
    assert BELL == (scene["episode"]["char_start"], scene["episode"]["char_end"])


# The query


def test_exit_facets_lead_and_one_signal_binds_its_role_to_its_actions(commit, scene):
    query = query_from_commit(commit, scene)
    assert [(term.facet, term.value, term.weight, term.source) for term in query.terms] == [
        ("action", "kindness", 3.0, "exit"),
        ("item_function", "food", 3.0, "exit"),
        ("role", "helper", 3.0, "exit"),
        ("action", "substitution", 1.0, "choice"),
        ("action", "gift", 1.0, "item"),
        ("item_function", "decoy", 1.0, "item"),
    ]
    assert query.bindings == {("helper", "kindness")}


def test_a_facet_value_counts_once_at_its_highest_weight():
    query = exit_query([("action", "substitution")], earlier=[("action", "substitution"), ("setting", "yard")])
    assert [(term.value, term.weight, term.source) for term in query.terms] == [
        ("substitution", 3.0, "exit"),
        ("yard", 1.0, "choice"),
    ]


def test_an_invalid_commit_is_refused(commit, scene):
    commit["signals"] = commit["signals"][:-1]
    with pytest.raises(ValueError, match="invalid commit"):
        query_from_commit(commit, scene)


def test_commit_for_builds_what_a_client_would_send(scene, commit):
    built = commit_for(scene, ["give-bell"], "follow-crumb")
    assert signal_errors(built, scene) == []
    assert query_from_commit(built, scene) == query_from_commit(commit, scene)
    with pytest.raises(ValueError, match="no exit"):
        commit_for(scene, ["give-bell"], "nowhere")


# Choosing


def test_the_same_query_and_seed_give_the_same_episode(tmp_path):
    store = make_store(tmp_path, [crumb(f"mjp9000{n}") for n in range(1, 6)])
    query = exit_query(CRUMB_EXIT)
    assert select(query, store, seed=3).chosen.episode.key == select(query, store, seed=3).chosen.episode.key
    assert len({select(query, store, seed=seed).chosen.episode.record_id for seed in range(30)}) > 1


def test_a_selection_without_a_seed_draws_and_records_one(tmp_path):
    store = make_store(tmp_path, [crumb("mjp90001"), crumb("mjp90002")])
    selection = select(exit_query(CRUMB_EXIT), store)
    again = select(exit_query(CRUMB_EXIT), store, seed=selection.seed)
    assert again.chosen.episode.key == selection.chosen.episode.key


def test_the_exit_sets_the_pool_and_earlier_signals_add_tickets(tmp_path):
    earlier = [
        ("action", "substitution"), ("action", "hiding"), ("item_function", "decoy"), ("setting", "yard"),
        ("mechanic", "hide"),
    ]  # fmt: skip
    no_helper = crumb(
        "mjp90003", cast=(GIRL, with_role(MOUSE, "other")), mechanic="hide", setting="yard",
        extra_actions=[act("c2", "substitution", "c1"), act("c1", "hiding")],
    )  # fmt: skip
    no_helper["items"].append(item("kellä", "decoy", "bell"))
    store = make_store(
        tmp_path, [crumb("mjp90001"), crumb("mjp90002", extra_actions=[act("c2", "substitution", "c1")]), no_helper]
    )
    query = exit_query(CRUMB_EXIT, earlier)
    selection = select(query, store, seed=0)
    assert keys(selection.pool) == {("mjp90001", 1), ("mjp90002", 1)}
    assert {c.episode.record_id: c.tickets for c in selection.pool} == {"mjp90001": 1.0, "mjp90002": 2.0}
    left_out = score(store.episodes[2], query)
    assert left_out.score > max(candidate.score for candidate in selection.pool)


def test_the_draw_follows_the_tickets(tmp_path):
    store = make_store(
        tmp_path, [crumb("mjp90001"), crumb("mjp90002", extra_actions=[act("c2", "substitution", "c1")])]
    )
    query = exit_query(CRUMB_EXIT, earlier=[("action", "substitution")])
    drawn = Counter(select(query, store, seed=seed).chosen.episode.record_id for seed in range(3000))
    assert 1.7 < drawn["mjp90002"] / drawn["mjp90001"] < 2.3


def test_a_bound_role_needs_one_action_or_hook_that_carries_both(tmp_path):
    to_someone_else = record(
        "mjp90011", 1, BREAD, cast=(GIRL, MOUSE, OLD_MAN),
        actions=[act("c1", "kindness", "c4", "Tütrik and' hiirele leibä")], items=[item("leibä", "food", "bread")],
    )  # fmt: skip
    with_a_hook = copy.deepcopy(to_someone_else) | {"record_id": "mjp90012", "hooks": [hook(["kindness"], ["helper"])]}
    store = make_store(tmp_path, [to_someone_else, with_a_hook, crumb("mjp90013")])
    query = exit_query(CRUMB_EXIT)
    helper = next(term for term in query.terms if term.value == "helper")
    plain, hooked, carried = store.episodes
    assert not plain.matches(helper)
    assert score(plain, query).exit_score == 6.0
    hooked_evidence = hooked.evidence(helper)
    assert (hooked_evidence.field, hooked_evidence.span, hooked_evidence.word) == ("hooks", None, None)
    assert hooked_evidence.note_en == "in a hook: A hook"
    evidence = carried.evidence(helper)
    assert (evidence.field, evidence.note_en) == ("actions", "the mouse, who receives the kindness")
    assert keys(select(query, store, seed=0).pool) == {("mjp90012", 1), ("mjp90013", 1)}


def signal(kind, *pairs):
    return {"kind": kind, "facets": [{"facet": facet, "value": value} for facet, value in pairs]}


def test_an_earlier_signal_cannot_loosen_the_exits_binding(tmp_path):
    """The helper substitutes, but the kindness goes to someone else: the exit's helper must not count."""
    helper_elsewhere = record(
        "mjp90011", 1, BREAD, cast=(GIRL, MOUSE, OLD_MAN),
        actions=[act("c1", "kindness", "c4", "Tütrik and' hiirele leibä"), act("c2", "substitution", "c1")],
        items=[item("leibä", "food", "bread")],
    )  # fmt: skip
    store = make_store(tmp_path, [helper_elsewhere, crumb("mjp90012")])
    query = query_from_signals(
        [signal("character", ("action", "substitution"), ("role", "helper")), signal("exit", *CRUMB_EXIT)]
    )
    helper = next(term for term in query.terms if term.value == "helper")
    assert (helper.source, helper.bound_actions) == ("exit", {"kindness"})
    assert not store.episodes[0].matches(helper)
    assert keys(select(query, store, seed=0).pool) == {("mjp90012", 1)}


def test_an_earlier_signal_cannot_tighten_the_exits_free_role(tmp_path):
    """The exit follows the helper alone, so an earlier refusal of the helper doesn't bind it."""
    silent_mouse = record("mjp90011", 1, BREAD, actions=[act("c1", "kindness", None, "Tütrik and' hiirele leibä")])
    store = make_store(tmp_path, [silent_mouse])
    query = query_from_signals(
        [signal("character", ("action", "refusal"), ("role", "helper")), signal("exit", ("role", "helper"))]
    )
    (helper, refusal) = query.terms
    assert (helper.source, helper.bound_actions, refusal.value) == ("exit", frozenset(), "refusal")
    assert store.episodes[0].matches(helper)


def test_a_role_from_earlier_signals_alone_is_bound_by_them(tmp_path):
    query = query_from_signals(
        [
            signal("character", ("action", "refusal"), ("role", "helper")),
            signal("character", ("action", "mistreatment"), ("role", "helper")),
            signal("exit", ("action", "kindness")),
        ]
    )
    helper = next(term for term in query.terms if term.value == "helper")
    assert (helper.source, helper.weight, helper.bound_actions) == ("character", 1.0, {"refusal", "mistreatment"})
    assert query.bindings == {("helper", "refusal"), ("helper", "mistreatment")}


def test_a_role_without_an_action_in_its_signal_counts_by_plain_overlap(tmp_path):
    silent_mouse = record("mjp90011", 1, BREAD, actions=[act("c1", "kindness", None, "Tütrik and' hiirele leibä")])
    store = make_store(tmp_path, [silent_mouse, crumb("mjp90012")])
    query = exit_query([("role", "helper")])
    helper = query.terms[0]
    silent, carried = store.episodes
    assert (silent.evidence(helper).field, silent.evidence(helper).span) == ("roles", None)
    assert carried.evidence(helper).span is not None


def test_filters_keep_the_best_playable_episode_of_each_unplayed_tale(tmp_path):
    store = make_store(
        tmp_path,
        [
            bell("mjp90001", 1),
            crumb("mjp90001", 2),
            crumb("mjp90002", mechanic="narrated"),
            crumb("mjp90003", placed=False),
            crumb("mjp90004"),
            crumb("mjp90005", 1),
            crumb("mjp90005", 2),
        ],
    )
    selection = select(exit_query(CRUMB_EXIT), store, seed=0, played=["mjp90004"])
    assert selection.tales_considered == 2
    assert keys(selection.pool) == {("mjp90001", 2), ("mjp90005", 1)}


def test_no_unplayed_tale_left_is_an_error(tmp_path):
    store = make_store(tmp_path, [crumb("mjp90001")])
    with pytest.raises(LookupError):
        select(exit_query(CRUMB_EXIT), store, played=["mjp90001"])


def test_when_no_tale_matches_the_exit_the_pool_is_every_tale(tmp_path):
    store = make_store(tmp_path, [crumb("mjp90001"), crumb("mjp90002")])
    selection = select(exit_query([("role", "antagonist")]), store, seed=0)
    assert len(selection.pool) == 2
    assert selection.why(invented_text)["text_en"] == (
        "No unplayed tale has any of the exit's facets (antagonist), so all of them were in the draw."
    )


# The explanation


def test_why_fits_the_scene_spec_and_cuts_its_quotes_from_the_tale(tmp_path, scene):
    store = make_store(tmp_path, [bell("mjp90021")])
    query = query_from_commit(commit_for(scene, ["give-bell"], "follow-bell"), scene)
    selection = select(query, store, seed=5, played=[scene["episode"]["record_id"]])
    why = selection.why(invented_text)

    assert scene_spec_errors({**copy.deepcopy(scene), "why": why}) == []
    assert why["seed"] == 5 and why["telemetry"] == []
    matches = {match["facet"]["value"]: match for match in why["matches"]}
    assert {value: match["field"] for value, match in matches.items()} == {"decoy": "items", "substitution": "actions"}
    substitution = matches["substitution"]["quote"]
    assert substitution["text"] == TEXT[substitution["char_start"] : substitution["char_end"]]
    assert "[13]" in substitution["text"]
    assert matches["decoy"]["quote"]["text"] == "kellä"
    assert why["text_en"] == "Follows the exit's decoy (bell) and substitution (the mouse → the girl)."


def test_an_item_whose_word_is_in_the_passage_gives_the_quote_and_gloss(tmp_path):
    """The first food item's word isn't in the passage, so the bread, which is, stands for the function."""
    milk_then_bread = crumb("mjp90001")
    milk_then_bread["items"].insert(0, item("piim", "food", "milk"))
    store = make_store(tmp_path, [milk_then_bread])
    selection = select(exit_query([("item_function", "food")]), store, seed=0)
    (food,) = selection.why(invented_text)["matches"]
    assert food["quote"]["text"] == "leibä"
    assert selection.why(invented_text)["text_en"] == "Follows the exit's food (bread)."
    assert store.episodes[0].evidence(selection.query.terms[0]).word == "piim"


def test_why_says_what_the_exit_lacks_and_what_else_matched(tmp_path):
    store = make_store(tmp_path, [crumb("mjp90001", cast=(GIRL, with_role(MOUSE, "other")), setting="yard")])
    selection = select(exit_query(CRUMB_EXIT, earlier=[("setting", "yard")]), store, seed=0)
    assert selection.why(invented_text)["text_en"] == (
        "Follows the exit's kindness (the girl → the mouse) and food (bread). "
        "No unplayed tale has all of the exit's facets: this one lacks helper. "
        "Also matches what you did: yard."
    )


def test_the_log_entry_holds_the_query_pool_seed_and_store(tmp_path):
    store = make_store(tmp_path, [crumb("mjp90001")])
    entry = select(exit_query(CRUMB_EXIT), store, seed=9).to_dict()
    assert entry["seed"] == 9 and entry["store_digest"] == store.digest
    assert entry["bindings"] == [["helper", "kindness"]]
    assert entry["pool"] == [
        {"record_id": "mjp90001", "episode": 1, "template": "exchange", "exit_score": 9.0, "score": 9.0, "tickets": 1.0}
    ]
    assert "Tütrik" not in json.dumps(entry, ensure_ascii=False)


def test_the_store_digest_changes_when_the_run_adds_a_tale(tmp_path):
    first = make_store(tmp_path, [crumb("mjp90001")])
    assert make_store(tmp_path, [crumb("mjp90001")]).digest == first.digest
    assert make_store(tmp_path, [crumb("mjp90002")]).digest != first.digest


def test_the_store_digest_changes_with_who_does_what_to_whom(tmp_path):
    """A changed patient changes matches without changing any facet value, so the digest must see it."""
    first = make_store(tmp_path, [crumb("mjp90001")])
    to_the_old_man = crumb("mjp90001", cast=(GIRL, MOUSE, OLD_MAN))
    first_again = make_store(tmp_path, [crumb("mjp90001", cast=(GIRL, MOUSE, OLD_MAN))])
    to_the_old_man["actions"][0]["patient"] = "c4"
    changed = make_store(tmp_path, [to_the_old_man])
    assert first_again.digest != first.digest
    assert changed.digest != first_again.digest
    query = exit_query(CRUMB_EXIT)
    assert score(first_again.episodes[0], query).exit_score != score(changed.episodes[0], query).exit_score


def test_the_store_digest_covers_unplayable_episodes(tmp_path):
    first = make_store(tmp_path, [crumb("mjp90001"), crumb("mjp90002", mechanic="narrated")])
    changed = make_store(tmp_path, [crumb("mjp90001"), crumb("mjp90002", mechanic="narrated", setting="yard")])
    assert len(first.episodes) == len(changed.episodes) == 1
    assert changed.digest != first.digest


# Coverage and the command line


def test_exit_coverage_counts_would_be_exits_with_a_match_in_another_tale(tmp_path):
    store = make_store(tmp_path, [crumb("mjp90001"), crumb("mjp90002"), bell("mjp90003")])
    report = exit_coverage(store)
    assert report["character"] == {"exits": 6, "with_a_match": 4 / 6, "with_5_or_more": 0.0, "median_pool": 1.0}
    assert report["item"] == {"exits": 3, "with_a_match": 2 / 3, "with_5_or_more": 0.0, "median_pool": 1}


def test_the_command_line_selects_for_a_scene_and_exit(tmp_path, monkeypatch, capsys, scene):
    make_store(tmp_path, [bell("mjp90021"), bell("mjp99999")])
    monkeypatch.setattr(engine, "corpus_text", invented_text)
    engine.main(
        [
            "select", "--scene", str(EXAMPLES_DIR / "decoy-invented.scene.json"), "--option", "give-bell",
            "--exit", "follow-bell", "--seed", "1", "--db", str(tmp_path / "index.sqlite"),
        ]
    )  # fmt: skip
    output = json.loads(capsys.readouterr().out)
    assert output["selection"]["chosen"] == {"record_id": "mjp90021", "episode": 2}
    assert output["why"]["seed"] == 1


# The test path, on the real store and the hand-written bell scene

REAL_STORE = REPO_ROOT / DB_PATH
BELL_SCENE = LOCAL_DIR / "scenes" / "mjp02327.2.decoy.scene.json"


@pytest.mark.skipif(
    not (REAL_STORE.is_file() and BELL_SCENE.is_file() and (CORPUS_DIR / "mjp02303.txt").is_file()),
    reason="needs the real store, the corpus and the bell scene, which stay out of git",
)
@pytest.mark.parametrize(
    ("exit_id", "expected", "facets"),
    [
        ("follow-bell", ("mjp02303", 3), {"decoy", "substitution"}),
        ("follow-crumb", ("mjp02303", 2), {"kindness", "food", "helper"}),
    ],
)
def test_the_bell_scene_exits_reach_mjp02303(exit_id, expected, facets):
    spec = json.loads(BELL_SCENE.read_text(encoding="utf-8"))
    query = query_from_commit(commit_for(spec, ["give-bell"], exit_id), spec)
    selection = select(query, Store.load(REAL_STORE), seed=0, played=[spec["episode"]["record_id"]])
    pool = {candidate.episode.key: candidate for candidate in selection.pool}
    assert expected in pool
    candidate = pool[expected]
    assert candidate.exit_score == sum(term.weight for term in query.terms if term.leads)

    why = selection.why(candidate=candidate)
    matches = {match["facet"]["value"]: match for match in why["matches"]}
    assert facets <= set(matches)
    text = engine.corpus_text(expected[0])
    for value in facets:
        quote = matches[value]["quote"]
        assert quote is not None, value
        assert text[quote["char_start"] : quote["char_end"]] == quote["text"]
    assert all(value.replace("_", " ") in why["text_en"] for value in facets)
