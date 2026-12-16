"""Tests for the text client's service: sessions, picks, exits, redraws, prefetch and the log.

The run holds copies of the invented sample tale under several record IDs, so a session can play
three linked scenes. Scenes use the templates' defaults, or a fake model where a test counts calls.
"""

from __future__ import annotations

import copy
import json
import logging
import threading
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from functools import partial

import pytest
from fastapi.testclient import TestClient
from uvicorn.logging import AccessFormatter

from prototype.contract import scene_spec_errors
from scenes.source import load_source
from search.engine import Store, commit_for, query_from_commit, select
from search.index_store import build
from search.control_report import main as report_main
from search.control_report import read_sessions, report
from search.quest import Solver, goal_query
from service import __main__ as service_main
from service.app import create_app
from service.dream import CARDS
from service.game import Game, SessionOver, parse_start, scene_seed
from tests.test_index_store import forget_run
from tests.test_scenes import TEXT, Fake, bell_record, crumb_record

PLAYABLE = [f"mjp9999{n}" for n in range(1, 6)]
UNPLAYABLE = "mjp99990"


def tale(record_id: str) -> list[dict]:
    records = [crumb_record(), bell_record()]
    for record in records:
        record["record_id"] = record_id
    return records


def unplayable_tale() -> list[dict]:
    """The crumb without its choice or a placed quote: the engine can draw it, the scene creator can't play it."""
    record = crumb_record()
    record["record_id"] = UNPLAYABLE
    record["choices"] = []
    for action in record["actions"]:
        action.update(quote_valid=False, char_start=None, char_end=None)
    return [record]


def write_run(directory, tales: Iterable[list[dict]]):
    directory.mkdir(parents=True, exist_ok=True)
    for records in tales:
        lines = "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in records)
        (directory / f"{records[0]['record_id']}.records.jsonl").write_text(lines, encoding="utf-8")


def make_game(tmp_path, tales=None, model=None, prefetch=False) -> Game:
    run_dir = tmp_path / "runs" / "invented-run"
    write_run(run_dir, tales if tales is not None else [tale(r) for r in PLAYABLE])
    build(run_dir, tmp_path / "index.sqlite")
    return Game(
        Store.load(tmp_path / "index.sqlite"), run_dir, model,
        load=lambda d, r, e: load_source(d, r, e, text=TEXT, archive_ref="invented for the tests"),
        tale_text=lambda record_id: TEXT, cache_dir=tmp_path / "composed", sessions_dir=tmp_path / "sessions",
        prefetch=prefetch, clock=lambda: 0.0,
    )  # fmt: skip


def log_of(game: Game, session_id: str) -> list[dict]:
    path = game.session(session_id).log_path
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]


def first_open_exit(view: dict) -> str:
    """Pick the first option, and return the first exit it leaves open."""
    return view["open_exits"][0]


@pytest.fixture
def game(tmp_path):
    made = make_game(tmp_path)
    yield made
    made.close()


@pytest.fixture
def client(game):
    return TestClient(create_app(game, client_dist=game.cache_dir / "no-client"))


def play(client: TestClient, view: dict, expectation: str | None = "Another helper") -> dict:
    option = view["spec"]["interactions"][0]["options"][0]["id"]
    picked = client.post(f"/api/sessions/{view['session']}/picks", json={"scene": view["index"], "option": option})
    assert picked.status_code == 200, picked.text
    exit_id = first_open_exit(picked.json())
    taken = client.post(
        f"/api/sessions/{view['session']}/exits",
        json={"scene": view["index"], "exit": exit_id, "expectation": expectation},
    )
    assert taken.status_code == 200, taken.text
    return taken.json()


def test_an_episode_named_in_a_link_is_read_as_record_and_episode():
    assert parse_start("mjp02327.2") == ("mjp02327", 2)
    with pytest.raises(ValueError):
        parse_start("mjp02327")


def test_a_player_plays_three_linked_scenes_from_a_link(client, game):
    view = client.post("/api/sessions", json={"start": "mjp99991.1", "seed": 3}).json()
    assert view["index"] == 0 and view["spec"]["why"] is None and view["thread_card"] is None
    views = [view]
    for _ in range(2):
        views.append(play(client, views[-1]))
    tales = [v["spec"]["episode"]["record_id"] for v in views]
    assert len(set(tales)) == 3, "each scene comes from a tale not yet played"
    for later in views[1:]:
        assert not scene_spec_errors(later["spec"])
        assert later["spec"]["why"]["text_en"]
        assert later["thread_card"].startswith("Following:")
    assert views[-1]["played"] == [f"{t}.{v['spec']['episode']['episode']}" for t, v in zip(tales, views, strict=True)]


def test_the_log_holds_each_commit_with_its_signals_and_expectation(client, game):
    view = client.post("/api/sessions", json={"start": "mjp99991.1", "seed": 3}).json()
    play(client, view, expectation="  the mouse again  ")
    play(client, client.get(f"/api/sessions/{view['session']}").json(), expectation="")
    events = log_of(game, view["session"])
    assert [e["event"] for e in events] == [
        "start", "scene", "pick", "commit", "selection", "scene", "pick", "commit", "selection", "scene",
    ]  # fmt: skip
    commits = [e["commit"] for e in events if e["event"] == "commit"]
    assert commits[0]["expectation"] == {"text": "the mouse again"}
    assert commits[1]["expectation"] is None
    for commit in commits:
        kinds = [signal["kind"] for signal in commit["signals"]]
        assert kinds[-1] == "exit" and kinds.count("telemetry") == 2 and "choice" in kinds
    selection = next(e for e in events if e["event"] == "selection")
    assert selection["selection"]["seed"] == scene_seed(3, 0)
    assert selection["rejected"] == []


def test_the_same_seed_and_picks_replay_the_same_scenes(tmp_path):
    def run(directory):
        game = make_game(directory)
        client = TestClient(create_app(game, client_dist=directory / "no-client"))
        view = client.post("/api/sessions", json={"seed": 11}).json()
        views = [view, play(client, view)]
        game.close()
        return [v["spec"]["id"] for v in views]

    assert run(tmp_path / "a") == run(tmp_path / "b")


def test_a_stale_scene_or_a_closed_exit_is_refused(client):
    view = client.post("/api/sessions", json={"start": "mjp99991.1", "seed": 3}).json()
    session, closed = (
        view["session"],
        [e["id"] for e in view["spec"]["exits"] if e["opened_by"] and e["id"] not in view["open_exits"]],
    )
    if closed:
        refused = client.post(f"/api/sessions/{session}/exits", json={"scene": 0, "exit": closed[0]})
        assert refused.status_code == 409
    play(client, view)
    stale = client.post(f"/api/sessions/{session}/picks", json={"scene": 0, "option": "anything"})
    assert stale.status_code == 409
    assert client.get("/api/sessions/nope").status_code == 404


def test_an_unknown_start_is_refused(client):
    assert client.post("/api/sessions", json={"start": "mjp00001.1"}).status_code == 422


def test_an_unplayable_draw_is_left_out_and_drawn_again(tmp_path):
    game = make_game(tmp_path, tales=[tale(PLAYABLE[0]), tale(PLAYABLE[1]), unplayable_tale()])
    session = game.start("mjp99991.1", seed=0)
    shown = session.current
    option = shown.spec["interactions"][0]["options"][0]["id"]
    exit_id = next(e["id"] for e in shown.spec["exits"] if not e["opened_by"] or option in e["opened_by"])
    query = query_from_commit(commit_for(shown.spec, [option], exit_id), shown.spec)
    picks_unplayable = select(query, game.store, seed=shown.seed, played={PLAYABLE[0]}).chosen.episode.record_id
    draw = game.draw(query, shown.seed, {PLAYABLE[0]})
    assert draw.selection.chosen.episode.record_id == PLAYABLE[1]
    if picks_unplayable == UNPLAYABLE:
        assert [r["record_id"] for r in draw.rejected] == [UNPLAYABLE]
        assert draw.selection.seed == shown.seed + 1
    # Whatever the seed, the unplayable tale never reaches a player.
    for seed in range(30):
        assert game.draw(query, seed, {PLAYABLE[0]}).selection.chosen.episode.record_id != UNPLAYABLE
    assert any(game.draw(query, seed, {PLAYABLE[0]}).rejected for seed in range(30)), (
        "the engine draws the unplayable tale for some seed"
    )
    game.close()


def test_a_session_is_over_when_no_tale_is_left(tmp_path):
    game = make_game(tmp_path, tales=[tale(PLAYABLE[0])])
    client = TestClient(create_app(game, client_dist=tmp_path / "no-client"))
    view = client.post("/api/sessions", json={"start": "mjp99991.1", "seed": 3}).json()
    option = view["spec"]["interactions"][0]["options"][0]["id"]
    picked = client.post(f"/api/sessions/{view['session']}/picks", json={"scene": 0, "option": option}).json()
    taken = client.post(f"/api/sessions/{view['session']}/exits", json={"scene": 0, "exit": picked["open_exits"][0]})
    assert taken.status_code == 409 and "over" in taken.json()["detail"]
    assert client.get(f"/api/sessions/{view['session']}").json()["over"]
    assert log_of(game, view["session"])[-1]["event"] == "over"
    with pytest.raises(SessionOver):
        game.pick(view["session"], 0, option)
    game.close()


def test_prefetch_composes_the_scenes_behind_each_exit_once(tmp_path):
    model = Fake("not a JSON object")  # every scene falls back to its defaults, after one call
    game = make_game(tmp_path, model=model, prefetch=False)
    session = game.start("mjp99991.1", seed=3)
    calls_at_start = len(model.calls)
    game.prefetching = True  # prefetch here rather than in the background of start, so the test can wait for it
    for future in game.prefetch(session, session.current):
        future.result()
    prefetched = len(model.calls)
    assert prefetched > calls_at_start, "the scenes behind the exits were composed in the background"
    game.prefetching = False  # so only the arrival itself could call the model
    shown = session.current
    for option in shown.spec["interactions"][0]["options"]:
        game.pick(session.id, 0, option["id"])
    exit_id = [e["id"] for e in shown.scene.open_exits()][0]
    arrived = game.take_exit(session.id, 0, exit_id)
    assert arrived.made["outcome"] == "fallback"
    assert len(model.calls) == prefetched, "the scene behind the exit came from the prefetch"
    game.close()


def test_a_scene_being_composed_is_waited_for_rather_than_composed_again(tmp_path):
    import threading

    started, release = threading.Event(), threading.Event()

    class Slow(Fake):
        def complete(self, messages, schema):
            started.set()
            release.wait(5)
            return super().complete(messages, schema)

    model = Slow("not a JSON object")
    game = make_game(tmp_path, model=model)
    source = game.load(game.run_dir, PLAYABLE[0], 1)
    first = game._executor.submit(game.compose, source)
    assert started.wait(5)
    second = game._executor.submit(game.compose, source)
    release.set()
    assert first.result(5).spec == second.result(5).spec
    assert len(model.calls) == 1
    game.close()


def test_the_view_keeps_the_scene_spec_unchanged(client):
    view = client.post("/api/sessions", json={"start": "mjp99991.1", "seed": 3}).json()
    spec = copy.deepcopy(view["spec"])
    again = client.get(f"/api/sessions/{view['session']}").json()
    assert again["spec"] == spec and again["picks"] == []


def quest_game(tmp_path, monkeypatch) -> Game:
    """Two tales: the start, and one that fits the first card's goal."""
    first, target = PLAYABLE[:2]
    game = make_game(tmp_path, tales=[[tale(first)[1]], [tale(target)[0]]])
    # Isolate the service transition from the solver: the actual fixture only has two tales.
    distances = {(first, 2): 3.5, (target, 1): 0.0}
    monkeypatch.setattr(game, "goal_distances", lambda goal: distances if goal.facets == CARDS[0].facets else {})
    return game


def test_quest_start_gate_meter_arrival_and_log(tmp_path, monkeypatch):
    first = PLAYABLE[0]
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        dream = client.post("/api/sessions", json={"quest": True, "seed": 7, "cohort": "newcomer"}).json()
        path = f"/api/sessions/{dream['session']}"
        assert dream["phase"] == "dream" and not dream["dream"]["free_text"]
        assert [card["card"] for card in dream["dream"]["cards"]] == ["kindness"]
        assert client.get(path).json() == dream
        assert client.post(f"{path}/goal", json={"card": "wit"}).status_code == 409

        start = client.post(f"{path}/goal", json={"card": "kindness"}).json()
        assert start["phase"] == "scene" and start["played"] == [f"{first}.2"]
        assert start["meter"] is None
        assert start["walk"] == {"jumps": 0, "cap": 7}
        assert not start["open_exits"]
        assert (
            client.post(f"{path}/exits", json={"scene": 0, "exit": start["spec"]["exits"][0]["id"]}).status_code == 409
        )
        assert client.post(f"{path}/goal", json={"card": "kindness"}).status_code == 409

        arrived = play(client, start, expectation="ignored during a quest")
        assert arrived["meter"]["trend"] == "closer" and arrived["meter"]["distance"] == 0
        # Both tales are played, so no draw is left that could reach the goal.
        assert arrived["meter"]["chance"] is None
        assert {match["facet"]["value"] for match in arrived["meter"]["matches"]} == {"kindness", "helper", "food"}
        assert arrived["arrival"]["question"]
        assert arrived["walk"] == {"jumps": 1, "cap": 7}
        assert arrived["over"] and arrived["survey"] == "pending"
        assert client.get(path).json() == arrived
        option = arrived["spec"]["interactions"][0]["options"][0]["id"]
        assert client.post(f"{path}/picks", json={"scene": 1, "option": option}).status_code == 409
        survey = {"control": 5, "understanding": 4, "trust": 3, "comment": "  A test comment.  "}
        assert client.post(f"{path}/survey", json=survey).status_code == 409
        resolved = client.post(
            f"{path}/arrival",
            json={"scene": 1, "answer": "Yes, I found it.", "rating": "yes"},
        ).json()
        assert resolved["arrival"] is None and resolved["over"] == arrived["over"]
        assert client.post(f"{path}/survey", json={**survey, "trust": 6}).status_code == 422
        assert client.post(f"{path}/survey", json=survey).json()["survey"] == "submitted"
        assert client.post(f"{path}/survey", json=survey).json()["survey"] == "submitted"

    events = log_of(game, dream["session"])
    assert [event["event"] for event in events] == [
        "start",
        "dream",
        "goal",
        "scene",
        "pick",
        "commit",
        "selection",
        "scene",
        "over",
        "arrival",
        "arrival_answer",
        "survey_rating",
        "survey_rating",
        "survey_rating",
        "survey_comment",
    ]
    # The first scene's reading comes from its own exits, which all lead to the goal in this store.
    # The graph's ideal reading stays beside it, and the trend on arrival compares the actual ones.
    assert events[3]["ideal_distance"] == 3.5
    assert events[3]["meter"]["distance"] == 1 and events[3]["meter"]["chance"] == 1
    assert {pair["chance"] for pair in events[3]["pairs"]} <= {0, 1, None}
    assert max(pair["chance"] or 0 for pair in events[3]["pairs"]) == 1
    assert events[5]["commit"]["expectation"] is None
    assert events[7]["ideal_distance"] == 0
    assert events[0]["cohort"] == "newcomer"
    assert events[2]["cap"] == 7
    assert events[8]["reason"] == "goal_reached"
    assert events[10]["answer"] == "Yes, I found it." and events[10]["rating"] == "yes"
    assert [(e["question"], e["rating"]) for e in events[11:14]] == [("control", 5), ("understanding", 4), ("trust", 3)]
    assert events[14]["comment"] == "A test comment."
    game.close()


def test_an_untagged_quest_counts_as_a_newcomer_and_can_skip_the_final_tale_question(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        dream = client.post("/api/sessions", json={"quest": True, "seed": 7}).json()
        assert dream["cohort"] == "newcomer"
        path = f"/api/sessions/{dream['session']}"
        client.post(f"{path}/goal", json={"card": "kindness"})
        arrived = client.post(f"{path}/end").json()
        assert arrived["arrival"]
        stopped = client.post(f"{path}/arrival", json={"scene": 0, "answer": "  "})
        assert stopped.json()["over"] == "You left the search."
        assert stopped.json()["survey"] == "pending"
    events = log_of(game, dream["session"])
    assert events[0]["cohort"] == "newcomer"
    assert events[-3]["reason"] == "gave_up"
    assert events[-1]["event"] == "arrival_answer" and events[-1]["answer"] is None
    game.close()


def test_control_report_matches_walkers_and_redacts_logs(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        for cohort in (None, "team", "newcomer"):
            dream = client.post("/api/sessions", json={"quest": True, "seed": 7, "cohort": cohort}).json()
            path = f"/api/sessions/{dream['session']}"
            start = client.post(f"{path}/goal", json={"card": "kindness"}).json()
            if cohort is None:
                # A team member who opened the bare link switches the sidebar to the team.
                assert client.post(f"{path}/cohort", json={"cohort": "team"}).json()["cohort"] == "team"
            if cohort == "newcomer":
                play(client, start)
                client.post(f"{path}/arrival", json={"scene": 1, "rating": "partly", "answer": "private words"})
                client.post(
                    f"{path}/survey", json={"control": 4, "understanding": 5, "trust": 3, "comment": "private note"}
                )
    result = report(list(read_sessions(game.sessions_dir)), game)
    newcomer = result["cohorts"]["newcomer"]
    assert list(result["cohorts"]) == ["newcomer", "team"]
    assert newcomer["sessions"] == 1 and result["cohorts"]["team"]["sessions"] == 2
    assert newcomer["best_choices"]["by_player"][0]["total"] == 1
    assert newcomer["arrival_answers"]["partly"] == 1
    assert newcomer["end_answers"]["understanding"] == {"count": 1, "median": 5}
    for outcome in newcomer["by_goal"]["kindness"].values():
        assert outcome["goals_reached"]["share"] == 1
        assert outcome["jumps"]["per_walk"] == [1]
    output = json.dumps(result)
    assert "private" not in output and "mjp9999" not in output and "invented for the tests" not in output
    game.close()


def test_the_sidebar_retags_a_quest_and_logs_each_change(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        assert client.post("/api/sessions", json={"quest": True, "cohort": "jury"}).status_code == 422
        dream = client.post("/api/sessions", json={"quest": True, "seed": 7}).json()
        path = f"/api/sessions/{dream['session']}"
        assert client.post(f"{path}/cohort", json={"cohort": "jury"}).status_code == 422
        assert client.post(f"{path}/cohort", json={"cohort": "team"}).json()["cohort"] == "team"
        client.post(f"{path}/goal", json={"card": "kindness"})
        client.post(f"{path}/end")
        # The choice can still change once the walk is over, and a repeat isn't logged again.
        assert client.post(f"{path}/cohort", json={"cohort": "newcomer"}).json()["cohort"] == "newcomer"
        assert client.post(f"{path}/cohort", json={"cohort": "newcomer"}).json()["cohort"] == "newcomer"
    retags = [(e["index"], e["cohort"]) for e in log_of(game, dream["session"]) if e["event"] == "cohort"]
    assert retags == [(None, "team"), (0, "newcomer")]
    game.close()


def test_a_quest_in_the_3d_game_names_its_client_and_belongs_to_no_cohort(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        refused = client.post("/api/sessions", json={"quest": True, "client": "3d", "cohort": "newcomer"})
        assert refused.status_code == 422
        assert client.post("/api/sessions", json={"quest": True, "client": "vr"}).status_code == 422
        dream = client.post("/api/sessions", json={"quest": True, "client": "3d"}).json()
        assert "cohort" not in dream
        path = f"/api/sessions/{dream['session']}"
        assert client.post(f"{path}/cohort", json={"cohort": "team"}).status_code == 409
        assert "cohort" not in client.post(f"{path}/goal", json={"card": "kindness"}).json()
        text = client.post("/api/sessions", json={"quest": True, "client": "text"}).json()
        assert text["cohort"] == "newcomer"
    started = log_of(game, dream["session"])[0]
    assert started["client"] == "3d" and started["cohort"] is None
    assert log_of(game, text["session"])[0]["client"] == "text"
    game.close()


def test_the_3d_game_logs_the_time_of_day_its_walk_starts_in_beside_the_seed(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        start = {"quest": True, "client": "3d", "time_of_day": "early-morning", "seed": 11}
        dream = client.post("/api/sessions", json=start).json()
        assert dream["seed"] == 11
        # Only the six times of day the game knows, never a clock time or a place.
        for refused in ("noon", "Night", "08:15", 6):
            body = {"quest": True, "client": "3d", "time_of_day": refused}
            assert client.post("/api/sessions", json=body).status_code == 422
        without = client.post("/api/sessions", json={"quest": True, "client": "text"}).json()
    started = log_of(game, dream["session"])[0]
    assert started["event"] == "start"
    assert (started["seed"], started["time_of_day"]) == (11, "early-morning")
    assert log_of(game, without["session"])[0]["time_of_day"] is None
    game.close()


def test_a_quest_from_a_page_that_names_no_client_still_counts_as_a_newcomer(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        dream = client.post("/api/sessions", json={"quest": True}).json()
        assert dream["cohort"] == "newcomer"
    started = log_of(game, dream["session"])[0]
    assert started["client"] is None and started["cohort"] == "newcomer"
    game.close()


def test_control_report_leaves_out_the_3d_game_and_can_keep_only_the_text_client(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        for request in ({"client": "text"}, {"client": "3d"}, {}, {"client": "text", "cohort": "team"}):
            dream = client.post("/api/sessions", json={"quest": True, "seed": 7, **request}).json()
            path = f"/api/sessions/{dream['session']}"
            play(client, client.post(f"{path}/goal", json={"card": "kindness"}).json())
    sessions = list(read_sessions(game.sessions_dir))
    assert len(sessions) == 3
    result = report(sessions, game)
    assert result["cohorts"]["newcomer"]["sessions"] == 2
    assert result["cohorts"]["newcomer"]["clients"] == {"text": 1, "3d": 0, "unknown": 1}
    assert result["cohorts"]["team"]["clients"] == {"text": 1, "3d": 0, "unknown": 0}
    assert not result["text_only"] and result["left_out"] == 0
    strict = report(sessions, game, text_only=True)
    assert strict["cohorts"]["newcomer"]["sessions"] == 1 and strict["cohorts"]["team"]["sessions"] == 1
    assert strict["cohorts"]["newcomer"]["best_choices"]["total"] == 1
    assert strict["text_only"] and strict["left_out"] == 1
    game.close()


def test_only_a_quest_has_a_cohort(client):
    view = client.post("/api/sessions", json={"start": "mjp99991.1", "seed": 3}).json()
    assert "cohort" not in view
    assert client.post(f"/api/sessions/{view['session']}/cohort", json={"cohort": "team"}).status_code == 409


@pytest.mark.parametrize("distance, cap, target_on_last_jump", [(3.2, 7, False), (5, 8, True)])
def test_jump_cap_and_goal_on_last_jump(tmp_path, monkeypatch, distance, cap, target_on_last_jump):
    records = [f"mjp{index:05}" for index in range(99980, 99980 + cap + 1)]
    game = make_game(tmp_path, tales=[[tale(record)[1]] for record in records])
    distances = {(record, 2): 10 for record in records}
    distances[records[0], 2] = distance
    monkeypatch.setattr(game, "goal_distances", lambda goal: distances if goal == CARDS[0] else {})
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        dream = client.post("/api/sessions", json={"quest": True, "seed": 7, "cohort": "team"}).json()
        path = f"/api/sessions/{dream['session']}"
        view = client.post(f"{path}/goal", json={"card": "kindness"}).json()
        for jump in range(cap):
            assert view["walk"] == {"jumps": jump, "cap": cap} and not view["over"]
            if target_on_last_jump and jump == cap - 1:
                # Designate the final unvisited episode as a goal just before it is drawn.
                remaining = set(records) - game.session(dream["session"]).played
                assert len(remaining) == 1
                distances[remaining.pop(), 2] = 0
            view = play(client, view)
        assert view["walk"] == {"jumps": cap, "cap": cap}
        assert view["over"] and view["arrival"] and view["survey"] == "pending"
    events = log_of(game, dream["session"])
    assert events[-2]["reason"] == ("goal_reached" if target_on_last_jump else "out_of_jumps")
    assert events[-2]["index"] == cap
    game.close()


def test_each_goal_is_solved_once_without_holding_up_other_goals_or_draws(tmp_path, monkeypatch):
    game = make_game(tmp_path)
    graph, store = game.quest_store()
    solving, release = threading.Event(), threading.Event()
    solved = []
    original = Solver.distances

    def slow(solver, targets):
        solved.append(frozenset(targets))
        if len(solved) == 1:
            solving.set()
            assert release.wait(5)
        return original(solver, targets)

    monkeypatch.setattr(Solver, "distances", slow)
    with ThreadPoolExecutor(max_workers=3) as pool:
        first = pool.submit(game.goal_distances, CARDS[0])
        assert solving.wait(5)
        again = pool.submit(game.goal_distances, CARDS[0])
        # While the first goal is being solved, another goal and a draw go ahead.
        assert pool.submit(game.goal_distances, CARDS[1]).result(timeout=5) is not None
        query = goal_query(CARDS[0].facets)
        assert game.draw(query, 7, set(), quest=True).source.record_id in {e.record_id for e in store.episodes}
        assert not first.done() and not again.done()
        release.set()
        assert first.result(timeout=5) is again.result(timeout=5)
    assert len(solved) == 2
    game.close()


def test_a_player_can_leave_the_opening_dream(client, game):
    dream = client.post("/api/sessions", json={"quest": True}).json()
    path = f"/api/sessions/{dream['session']}"
    ended = client.post(f"{path}/end", json={}).json()
    assert ended["phase"] == "dream" and ended["over"]
    assert client.post(f"{path}/goal", json={"card": "kindness"}).status_code == 409
    assert log_of(game, dream["session"])[-1]["reason"] == "gave_up"


# Starting the service


def start_service(tmp_path, monkeypatch, run: str, *options: str, served_with: dict | None = None) -> list:
    """Run the service's command on the index in ``tmp_path``, and return the apps it would have served.

    ``served_with`` takes the options it gives the server.
    """
    served: list = []
    game = partial(
        Game, load=lambda d, r, e: load_source(d, r, e, text=TEXT, archive_ref="invented for the tests"),
        tale_text=lambda record_id: TEXT, cache_dir=tmp_path / "composed", sessions_dir=tmp_path / "sessions",
    )  # fmt: skip
    monkeypatch.setattr(service_main, "RUNS_DIR", tmp_path / "runs")
    monkeypatch.setattr(service_main, "DB_PATH", tmp_path / "index.sqlite")
    monkeypatch.setattr(service_main, "Game", game)

    def serve(app, **kwargs) -> None:
        served.append(app)
        if served_with is not None:
            served_with.update(kwargs)

    monkeypatch.setattr(service_main.uvicorn, "run", serve)
    service_main.main(["--defaults", "--run", run, *options])
    return served


@pytest.fixture
def two_runs(tmp_path):
    """Two runs of the same tales, with the index built from run-a."""
    for name in ("run-a", "run-b"):
        write_run(tmp_path / "runs" / name, [tale(r) for r in PLAYABLE])
    build(tmp_path / "runs" / "run-a", tmp_path / "index.sqlite")


def test_the_service_starts_only_on_an_index_of_its_own_run(two_runs, tmp_path, monkeypatch, capsys):
    assert len(start_service(tmp_path, monkeypatch, "run-a")) == 1
    assert capsys.readouterr() == ("", "")
    with pytest.raises(SystemExit, match=r"run-a, not from the selected run run-b.* build --run run-b"):
        start_service(tmp_path, monkeypatch, "run-b")


def test_the_service_starts_with_its_limits_and_logs_no_address(two_runs, tmp_path, monkeypatch, capsys):
    options: dict = {}
    model = Fake("{}")
    monkeypatch.setattr(service_main, "_model", lambda defaults: model)
    monkeypatch.setattr(service_main, "CALLS_PATH", tmp_path / "model-calls.json")
    monkeypatch.setenv("LIMIT_MODEL_CALLS_PER_DAY", "0")
    monkeypatch.setenv("LIMIT_SESSIONS_PER_HOUR", "1")
    [app] = start_service(tmp_path, monkeypatch, "run-a", "--no-prefetch", served_with=options)
    assert "0 model calls made today, of 0" in capsys.readouterr().err
    client = TestClient(app)
    start = {"start": "mjp99991.1", "seed": 3}
    assert [client.post("/api/sessions", json=start).status_code for _ in range(2)] == [200, 429]
    assert not model.calls

    # Only the proxy on this host may name the visitor's address, which the access log leaves out.
    assert options["host"] == options["forwarded_allow_ips"] == "127.0.0.1" and options["proxy_headers"]
    call = ("203.0.113.7:0", "GET", "/api/health", "1.1", 200)
    record = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '%s - "%s %s HTTP/%s" %d', call, None)
    line = AccessFormatter(options["log_config"]["formatters"]["access"]["fmt"], use_colors=False).format(record)
    assert "GET /api/health" in line and "203.0.113.7" not in line

    monkeypatch.setenv("LIMIT_SESSIONS_PER_HOUR", "some")
    with pytest.raises(SystemExit, match="LIMIT_SESSIONS_PER_HOUR"):
        start_service(tmp_path, monkeypatch, "run-a")


def test_an_index_without_a_recorded_run_starts_with_a_warning_outside_the_report(
    two_runs, tmp_path, monkeypatch, capsys
):
    forget_run(tmp_path / "index.sqlite")
    assert len(start_service(tmp_path, monkeypatch, "run-b")) == 1
    assert "doesn't record its run" in capsys.readouterr().err
    start_service(tmp_path, monkeypatch, "run-b", "--goal-report")
    out, err = capsys.readouterr()
    assert json.loads(out)["episodes"] > 0 and "doesn't record its run" in err


def test_the_control_report_refuses_an_index_of_another_run(two_runs, tmp_path):
    logs = tmp_path / "logs"
    logs.mkdir()
    events = [{"event": "start", "cohort": "team"}, {"event": "goal"}]
    (logs / "a.jsonl").write_text("".join(json.dumps(e) + "\n" for e in events), encoding="utf-8")
    with pytest.raises(SystemExit, match="built from run run-a, not from the selected run run-b"):
        report_main(["--sessions", str(logs), "--index", str(tmp_path / "index.sqlite"), "--run", "run-b"])
