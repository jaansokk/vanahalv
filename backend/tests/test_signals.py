"""Tests for player signals. They use the invented bell scene in prototype/examples/."""

import copy
import json
from datetime import UTC, datetime, timedelta, timezone

import pytest

from prototype.contract import EXAMPLES_DIR, signal_errors
from search.engine import commit_for
from search.signals import TELEMETRY_NOTE, SceneSession, thread_card

AT = datetime(2026, 11, 30, 18, 0, 0, tzinfo=UTC)


class Clock:
    def __init__(self) -> None:
        self.now = 100.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def scene() -> dict:
    return json.loads((EXAMPLES_DIR / "decoy-invented.scene.json").read_text(encoding="utf-8"))


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def session(scene, clock) -> SceneSession:
    return SceneSession(scene, "test-session", clock=clock)


def kinds(commit):
    return [signal["kind"] for signal in commit["signals"]]


def two_interaction_scene(scene: dict) -> dict:
    """The example scene with a second interaction, and an exit that is always open."""
    scene = copy.deepcopy(scene)
    second = copy.deepcopy(scene["interactions"][0])
    second["id"] = "crumb"
    for option, new_id in zip(second["options"], ("share-crumb", "keep-crumb")):
        option["id"] = new_id
    scene["interactions"].append(second)
    scene["exits"].append({**copy.deepcopy(scene["exits"][2]), "id": "walk-on", "opened_by": []})
    return scene


def test_every_option_emits_signals_the_contract_accepts_in_every_exit(scene, clock):
    scene = two_interaction_scene(scene)
    for interaction in scene["interactions"]:
        for option in interaction["options"]:
            probe = SceneSession(scene, "s", clock=clock)
            probe.pick(option["id"])
            for exit_ in probe.open_exits():
                session = SceneSession(scene, "s", clock=clock)
                session.pick(option["id"])
                assert signal_errors(session.commit(exit_["id"], at=AT), scene) == []


def test_picks_across_interactions_keep_their_order(scene, clock):
    session = SceneSession(two_interaction_scene(scene), "s", clock=clock)
    session.pick("share-crumb")
    session.pick("give-bell")
    commit = session.commit("follow-bell", at=AT)
    assert [s["option"] for s in commit["signals"] if "option" in s] == ["share-crumb"] * 2 + ["give-bell"] * 2
    assert session.retries == 0


def test_the_time_is_converted_to_utc_and_needs_a_zone(session):
    session.pick("give-bell")
    with pytest.raises(ValueError, match="time zone"):
        session.commit("follow-bell", at=datetime(2026, 11, 30, 18, 0))
    local = datetime(2026, 11, 30, 18, 0, tzinfo=timezone(timedelta(hours=2)))
    assert session.commit("follow-bell", at=local)["at"] == "2026-11-30T16:00:00Z"


def test_the_scene_ends_at_its_exit(session):
    session.pick("give-bell")
    session.commit("follow-bell", at=AT)
    with pytest.raises(ValueError, match="has ended"):
        session.pick("keep-bell")
    with pytest.raises(ValueError, match="has ended"):
        session.commit("follow-crumb", at=AT)


def test_exits_open_only_after_the_option_that_opens_them(session):
    assert session.open_exits() == []
    session.pick("give-bell")
    assert [exit_["id"] for exit_ in session.open_exits()] == ["follow-bell", "follow-crumb"]
    session.pick("keep-bell")
    assert [exit_["id"] for exit_ in session.open_exits()] == ["face-bear"]


def test_a_closed_or_unknown_exit_is_refused(session):
    with pytest.raises(ValueError, match="not open yet"):
        session.commit("follow-crumb")
    session.pick("give-bell")
    with pytest.raises(ValueError, match="not in the scene"):
        session.commit("fly-away")


def test_an_unknown_option_is_refused(session):
    with pytest.raises(ValueError, match="no option 'ring-twice'"):
        session.pick("ring-twice")


def test_an_invalid_scene_spec_is_refused(scene):
    scene["player"] = "nobody"
    with pytest.raises(ValueError, match="invalid scene spec"):
        SceneSession(scene, "s")


def test_the_commit_holds_picked_signals_then_telemetry_then_the_exit(session, clock, scene):
    session.pick("give-bell")
    clock.now += 14.46
    commit = session.commit("follow-crumb", expectation="A kindness repaid.", at=AT)
    assert kinds(commit) == ["choice", "item", "telemetry", "telemetry", "exit"]
    give_bell = scene["interactions"][0]["options"][0]
    assert [{k: s[k] for k in ("kind", "facets", "about")} for s in commit["signals"][:2]] == give_bell["signals"]
    assert all(s["interaction"] == "bell" and s["option"] == "give-bell" for s in commit["signals"][:2])
    assert commit["signals"][2] == {"kind": "telemetry", "metric": "dwell_seconds", "value": 14.5, "about": None}
    assert commit["signals"][3] == {"kind": "telemetry", "metric": "retries", "value": 0, "about": None}
    assert commit["signals"][-1]["facets"] == scene["exits"][1]["facets"]
    assert commit["at"] == "2026-11-30T18:00:00Z"
    assert commit["expectation"] == {"text": "A kindness repaid."}
    assert commit["session"] == "test-session" and commit["scene"] == scene["id"]


def test_a_changed_pick_counts_as_a_retry_and_only_the_last_pick_emits(session):
    session.pick("keep-bell")
    session.pick("keep-bell")
    assert session.retries == 0
    session.pick("give-bell")
    assert session.retries == 1
    session.pick("keep-bell")
    session.pick("give-bell")
    assert session.retries == 3
    assert session.picks == ["give-bell"]
    commit = session.commit("follow-bell", at=AT)
    assert {s["option"] for s in commit["signals"] if "option" in s} == {"give-bell"}
    assert commit["signals"][3]["value"] == 3


@pytest.mark.parametrize("expectation", [None, "", "   "])
def test_no_expectation_gives_null(session, expectation):
    session.pick("give-bell")
    assert session.commit("follow-bell", expectation=expectation, at=AT)["expectation"] is None


def test_the_commit_is_engine_commit_for_plus_telemetry(session, scene):
    session.pick("give-bell")
    commit = session.commit("follow-bell", at=AT)
    expected = commit_for(scene, ["give-bell"], "follow-bell", session="test-session", at="2026-11-30T18:00:00Z")
    assert [s for s in commit["signals"] if s["kind"] != "telemetry"] == expected["signals"]


def test_the_engine_accepts_the_commit_and_the_exit_leads(session):
    session.pick("give-bell")
    commit = session.commit("follow-crumb", at=AT)
    query = session.query(commit)
    leading = {(term.facet, term.value) for term in query.terms if term.leads}
    assert leading == {("action", "kindness"), ("item_function", "food"), ("role", "helper")}
    assert query.bindings == {("helper", "kindness")}


def test_the_thread_card_names_the_exit_first_then_what_the_player_did(session):
    session.pick("give-bell")
    card = thread_card(session.query(session.commit("follow-crumb", at=AT)))
    assert card.startswith("Following: kindness (action), food (item) and helper (role).")
    assert "Also from what you did: substitution (action), gift (action) and decoy (item)." in card
    assert card.endswith(TELEMETRY_NOTE)


def test_the_thread_card_without_earlier_signals(scene, clock):
    scene = copy.deepcopy(scene)
    scene["exits"][2]["opened_by"] = []
    session = SceneSession(scene, "s", clock=clock)
    card = thread_card(session.query(session.commit("face-bear", at=AT)))
    assert card == f"Following: antagonist (role) and attack (action). {TELEMETRY_NOTE}"
