"""Tests for the service's limits: the daily cap on model calls, each visitor's limits and the sessions in memory."""

from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from scenes.composer import ComposerError
from scenes.validator import plan_scene
from service.app import MAX_BODY_BYTES, create_app
from service.dream import CARDS, CARDS_ONLY, HEARD_ENOUGH, OPENING, Dream
from service.limits import HOUR, AddressLimits, Budget, CappedModel, Limits, Resting, visitor
from tests.test_dream import Model
from tests.test_scenes import Fake, good_reply
from tests.test_service import PLAYABLE, make_game, play, quest_game

START = {"start": "mjp99991.1", "seed": 3}


class Clock:
    """A clock the test moves."""

    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def game(tmp_path, clock):
    made = make_game(tmp_path)
    made.clock = clock
    yield made
    made.close()


def client_of(game, clock, limits: Limits, address: str = "203.0.113.7") -> TestClient:
    """A visitor at an address, behind the proxy on the service's own host."""
    app = create_app(game, client_dist=game.cache_dir / "no-client", limits=limits, clock=clock)
    return visitor_of(app, address)


def visitor_of(app, address: str) -> TestClient:
    proxied = ProxyHeadersMiddleware(app, trusted_hosts="127.0.0.1")
    return TestClient(proxied, client=("127.0.0.1", 50000), headers={"X-Forwarded-For": address})


# The settings


def test_the_limits_are_settings_with_defaults(tmp_path):
    dotenv = tmp_path / ".env"
    dotenv.write_text("LIMIT_SESSIONS_PER_HOUR=40\nLIMIT_IDLE_HOURS=2\n", encoding="utf-8")
    assert Limits.from_env({}, None) == Limits(1000, 20, 10, 120, 500, 6)
    limits = Limits.from_env({"LIMIT_IDLE_HOURS": "3", "LIMIT_MODEL_CALLS_PER_DAY": " 0 "}, dotenv)
    assert limits == Limits(model_calls_per_day=0, sessions_per_hour=40, idle_hours=3)
    assert Limits.from_env({"LIMIT_CALLS_PER_MINUTE": ""}, None).calls_per_minute == 120


@pytest.mark.parametrize("value", ["many", "-1", "1.5", "²"])
def test_a_limit_that_is_not_a_number_is_refused_rather_than_ignored(value):
    with pytest.raises(ValueError, match="LIMIT_MODEL_CALLS_PER_DAY"):
        Limits.from_env({"LIMIT_MODEL_CALLS_PER_DAY": value}, None)


def test_sessions_are_given_some_idle_time():
    with pytest.raises(ValueError, match="LIMIT_IDLE_HOURS must be a whole number, 1 or more"):
        Limits.from_env({"LIMIT_IDLE_HOURS": "0"}, None)


# The daily cap on model calls


def test_the_days_calls_outlast_a_restart_and_start_again_the_next_day(tmp_path, capsys):
    day = ["2026-12-16"]
    path = tmp_path / "local" / "model-calls.json"
    budget = Budget(path, 3, today=lambda: day[0])
    assert budget.take() and budget.take() and not budget.spent
    restarted = Budget(path, 3, today=lambda: day[0])
    assert restarted.made == 2
    assert restarted.take() and restarted.spent and not restarted.take()
    assert "3 model calls are used up" in capsys.readouterr().err
    assert Budget(path, 3, today=lambda: day[0]).spent
    # A higher cap takes effect after a restart, without losing the count.
    assert Budget(path, 4, today=lambda: day[0]).take()
    day[0] = "2026-12-17"
    assert not restarted.spent and restarted.take() and restarted.made == 1


def test_a_call_that_begins_just_before_midnight_uses_that_days_calls(tmp_path):
    reads: list[str] = []

    def today() -> str:
        """Midnight passes after the first look at the clock."""
        reads.append("2026-12-17" if reads else "2026-12-16")
        return reads[-1]

    budget = Budget(tmp_path / "calls.json", 1, today=today)
    reads.clear()
    assert budget.take()
    reads.clear()
    assert not budget.take(), "the 16th has none left, and the 17th's aren't lent to it"
    assert json.loads((tmp_path / "calls.json").read_text()) == {"day": "2026-12-16", "calls": 1}


def test_calls_made_at_once_never_pass_the_cap(tmp_path):
    budget = Budget(tmp_path / "calls.json", 25)
    with ThreadPoolExecutor(8) as pool:
        taken = list(pool.map(lambda _: budget.take(), range(100)))
    assert sum(taken) == 25
    assert json.loads((tmp_path / "calls.json").read_text())["calls"] == 25


@pytest.mark.parametrize("content", ["", "{", "[]", '{"day": "2026-12-16"}', '{"day": "2026-12-16", "calls": "1"}'])
def test_a_count_that_cannot_be_read_counts_as_used_up(tmp_path, capsys, content):
    path = tmp_path / "calls.json"
    path.write_text(content, encoding="utf-8")
    assert Budget(path, 5).spent
    assert "can't be read" in capsys.readouterr().err


def test_a_call_that_cannot_be_counted_is_not_made(tmp_path, capsys):
    (tmp_path / "file").write_text("", encoding="utf-8")
    model = Fake("{}")
    capped = CappedModel(model, Budget(tmp_path / "file" / "calls.json", 5))
    with pytest.raises(ComposerError):
        capped.complete([], {})
    assert not model.calls
    assert "can't be" in capsys.readouterr().err


def test_past_the_cap_cached_scenes_play_as_composed_and_others_use_the_defaults(tmp_path, game):
    composed, other = (game.load(game.run_dir, record, 2) for record in PLAYABLE[:2])
    model = Fake(good_reply(plan_scene(composed)))
    game.model = CappedModel(model, Budget(tmp_path / "calls.json", 1))
    assert game.compose(composed).outcome == "composed"
    assert game.compose(composed).outcome == "composed", "the cache needs no call"
    made = game.compose(other)
    assert made.outcome == "fallback" and made.spec["provenance"]["composer"] is None
    assert len(model.calls) == 1
    # Once there are calls again, the same scene is composed after all.
    game.model = CappedModel(model, Budget(tmp_path / "next-day.json", 1))
    assert game.compose(other).outcome == "composed"


def test_past_the_cap_a_walk_can_be_finished_without_a_model_call(tmp_path, monkeypatch):
    game = quest_game(tmp_path, monkeypatch)
    model = Fake("{}")
    game.model = CappedModel(model, Budget(tmp_path / "calls.json", 0))
    game.prefetching = True
    with TestClient(create_app(game, client_dist=tmp_path / "no-client")) as client:
        opened = client.post("/api/sessions", json={"quest": True, "seed": 7}).json()
        path = f"/api/sessions/{opened['session']}"
        assert opened["dream"]["reply"] == opened["dream"]["opening"] == CARDS_ONLY
        assert not opened["dream"]["free_text"] and opened["dream"]["cards"]
        start = client.post(f"{path}/goal", json={"card": "kindness"}).json()
        arrived = play(client, start)
        assert arrived["over"] and arrived["meter"]["distance"] == 0
        assert arrived["arrival"]["question"].endswith("Was this the story you were looking for?")
        assert client.post(f"{path}/arrival", json={"scene": 1, "rating": "yes"}).status_code == 200
    game.close()
    assert not model.calls


def test_a_dream_that_reaches_the_cap_turns_to_its_cards_and_keeps_a_proposal(tmp_path):
    vague = {"heard": {}, "unmapped": [], "reply": "Tell me more."}
    dream = Dream(CARDS, CappedModel(Model(vague), Budget(tmp_path / "a.json", 1)))
    assert dream.free_text and dream.reply == OPENING
    dream.answer("Something good", lambda goal: True)
    assert not dream.free_text and dream.reply == CARDS_ONLY
    assert dream.view()["opening"] == OPENING, "the first answer keeps the question it answered"
    dream.answer("Sent before the page knew", lambda goal: True)
    assert dream.reply == CARDS_ONLY and dream.confirm("wit") == CARDS[1]

    heard = {"heard": {"action": "rescue", "role": "victim"}, "unmapped": [], "reply": "Someone to save?"}
    dream = Dream(CARDS, CappedModel(Model(heard), Budget(tmp_path / "b.json", 1)))
    dream.answer("Saving someone", lambda goal: True)
    assert dream.reply == "Someone to save?" and not dream.free_text
    # A correction sent before the page knew changes nothing, so the goal isn't lost.
    dream.answer("A child, rather", lambda goal: True)
    assert dream.reply == HEARD_ENOUGH and not dream.free_text
    assert dream.confirm().facets == CARDS[2].facets


# Each visitor's limits


def test_one_address_cannot_start_sessions_without_limit(game, clock):
    client = client_of(game, clock, Limits(sessions_per_hour=2))
    assert client.post("/api/sessions", json=START).status_code == 200
    clock.now += 600
    assert client.post("/api/sessions", json=START).status_code == 200
    refused = client.post("/api/sessions", json=START)
    assert refused.status_code == 429
    assert refused.headers["Retry-After"] == "3000"
    assert refused.json() == {"detail": "The tales are resting. Come back in about 50 minutes."}
    assert len(game.sessions) == 2 and len(list(game.sessions_dir.iterdir())) == 2
    # Another visitor isn't held up, and the first can come back when the service said.
    assert visitor_of(client.app.app, "203.0.113.8").post("/api/sessions", json=START).status_code == 200
    clock.now += 3000
    assert client.post("/api/sessions", json=START).status_code == 200
    assert client.post("/api/sessions", json=START).status_code == 429


def test_one_address_cannot_send_dream_answers_without_limit(tmp_path, monkeypatch, clock):
    game = quest_game(tmp_path, monkeypatch)
    model = Fake("not a JSON object")
    game.model = model
    client = client_of(game, clock, Limits(dream_answers_per_hour=4))
    answers = []
    for _ in range(2):
        session = client.post("/api/sessions", json={"quest": True}).json()["session"]
        answers += [client.post(f"/api/sessions/{session}/dream", json={"text": "kindness"}) for _ in range(3)]
    assert [answer.status_code for answer in answers] == [200, 200, 200, 200, 429, 429]
    assert answers[-1].headers["Retry-After"] == "3600"
    assert answers[-1].json()["detail"] == "The dream is resting. Choose a goal below, or come back in about an hour."
    assert len(model.calls) == 4
    # The cards still lead on.
    assert client.post(f"/api/sessions/{session}/goal", json={"card": "kindness"}).status_code == 200
    game.close()


def test_one_address_cannot_make_other_calls_without_limit(game, clock):
    client = client_of(game, clock, Limits(calls_per_minute=3))
    path = f"/api/sessions/{client.post('/api/sessions', json=START).json()['session']}"
    assert [client.get(path).status_code for _ in range(4)] == [200, 200, 200, 429]
    refused = client.post(f"{path}/picks", json={"scene": 0, "option": "anything"})
    assert refused.status_code == 429 and refused.headers["Retry-After"] == "60"
    assert refused.json()["detail"] == "The tales are resting. Come back in a minute."
    clock.now += 60
    assert client.get(path).status_code == 200


def test_every_api_route_has_a_limit(game, clock):
    client = client_of(game, clock, Limits(sessions_per_hour=0, dream_answers_per_hour=0, calls_per_minute=0))
    routes = [(method, path) for path, methods in client.app.app.openapi()["paths"].items() for method in methods]
    assert len(routes) >= 11 and all(path.startswith("/api/") for _, path in routes)
    for method, path in routes:
        assert client.request(method, path.format(session_id="any")).status_code == 429, path


def test_a_visitor_cannot_pass_for_another_address_in_front_of_the_proxy(game, clock):
    """The proxy adds the address it sees last, so one a visitor sends along stands before it and isn't read."""
    client = client_of(game, clock, Limits(sessions_per_hour=1))
    sent = [
        client.post("/api/sessions", json=START, headers={"X-Forwarded-For": f"198.51.100.{n}, 203.0.113.7"})
        for n in range(2)
    ]
    assert [answer.status_code for answer in sent] == [200, 429]


def test_an_ipv6_visitor_counts_by_network_and_addresses_are_forgotten(clock):
    assert visitor("203.0.113.7") == visitor("::ffff:203.0.113.7") == "203.0.113.7"
    assert visitor("2001:db8:1:2::1") == visitor("2001:db8:1:2:ffff::9") != visitor("2001:db8:1:3::1")
    assert visitor(None) == "unknown"
    limits = AddressLimits(Limits(sessions_per_hour=1), clock)
    limits.take("session", "2001:db8:1:2::1")
    with pytest.raises(Resting):
        limits.take("session", "2001:db8:1:2::2")
    for n in range(50):
        limits.take("call", f"203.0.113.{n}")
    clock.now += 60
    limits.take("call", "203.0.113.200")
    assert len(limits._taken) == 2, "the minute's callers are forgotten, and the hour's session isn't"


def test_addresses_stay_out_of_the_session_logs(game, clock):
    client = client_of(game, clock, Limits())
    play(client, client.post("/api/sessions", json=START).json())
    for path in game.sessions_dir.iterdir():
        assert "203.0.113" not in path.read_text(encoding="utf-8")


def test_a_request_far_longer_than_any_client_sends_is_refused(game, clock):
    client = client_of(game, clock, Limits())
    assert client.post("/api/sessions", json={"start": "x" * MAX_BODY_BYTES}).status_code == 413
    assert not game.sessions


@pytest.mark.parametrize("start", ["mjp00001.1", "mjp99991", "mjp99991.1" + " " * 80])
def test_a_start_that_is_refused_leaves_no_log(game, clock, start):
    client = client_of(game, clock, Limits())
    assert client.post("/api/sessions", json={"start": start}).status_code == 422
    assert not game.sessions_dir.exists()


# The sessions in memory


def test_idle_sessions_leave_memory_and_their_logs_stay(game, clock):
    client = client_of(game, clock, Limits())
    idle, played = (client.post("/api/sessions", json=START).json()["session"] for _ in range(2))
    log = game.session(idle).log_path
    clock.now += 4 * HOUR
    assert client.get(f"/api/sessions/{played}").status_code == 200
    clock.now += 2 * HOUR
    assert client.get(f"/api/sessions/{played}").status_code == 200
    assert list(game.sessions) == [played]
    assert client.get(f"/api/sessions/{idle}").status_code == 404
    assert log.is_file()


def test_a_full_service_refuses_new_sessions_until_one_has_been_idle(game, clock):
    game.limits = Limits(sessions_in_memory=2, idle_hours=6)
    client = client_of(game, clock, Limits())
    first = client.post("/api/sessions", json=START).json()["session"]
    clock.now += HOUR
    client.post("/api/sessions", json=START)
    refused = client.post("/api/sessions", json=START)
    assert refused.status_code == 429 and refused.headers["Retry-After"] == str(5 * 3600)
    assert refused.json()["detail"] == "The tales are resting. Come back in about 5 hours."
    assert len(list(game.sessions_dir.iterdir())) == 2, "a refused session writes no log"
    assert client.get(f"/api/sessions/{first}").status_code == 200, "the walks under way go on"
    clock.now += 5 * HOUR
    assert client.post("/api/sessions", json=START).status_code == 429, "the first was played an hour after it began"
    clock.now += HOUR
    assert client.post("/api/sessions", json=START).status_code == 200


def test_sessions_opened_at_once_do_not_overfill_the_service(game):
    game.limits = Limits(sessions_in_memory=3)

    def start(_) -> bool:
        try:
            game.start("mjp99991.1", seed=3)
        except Resting:
            return False
        return True

    with ThreadPoolExecutor(8) as pool:
        assert sum(pool.map(start, range(12))) == 3
    assert len(game.sessions) == 3
    with pytest.raises(FileNotFoundError):
        game.limits = Limits(sessions_in_memory=4)
        game.start("mjp00001.1")
    assert game.start("mjp99991.1"), "a start that failed gives its place back"
