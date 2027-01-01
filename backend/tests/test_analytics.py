"""Tests for the service that takes in what players do, and for its report. Every player here is invented."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from analytics.__main__ import main
from analytics.app import MAX_BODY_BYTES, Settings, create_app
from analytics.events import EVENTS, FRAME_EDGES, Levels, problem
from analytics.report import as_text
from analytics.report import report as report_of
from analytics.store import FORGOTTEN_FOR, Store
from service.limits import Limits

NOW = datetime(2026, 12, 31, 12, tzinfo=UTC)
#: An invented level, with something optional of each kind.
LEVELS = Levels(
    paths=frozenset({"wit"}),
    tellings=frozenset({"well"}),
    levels={
        "well": {
            "revision": 2,
            "locations": ["yard", "cellar"],
            "checkpoints": {"start": "yard", "gate": "yard", "deep": "cellar"},
            "encounters": ["open-gate", "find-key"],
            "endings": ["home"],
            "acts": ["pull-rope", "ring-bell", "read:almanac", "take:bucket"],
            "arrivals": {"creak": "cellar", "wind": "yard"},
            "moments": ["owl", "gate-opens"],
            "others": ["dog"],
            "objects": ["almanac", "bucket"],
            "required": {"acts": ["pull-rope"], "arrivals": [], "moments": ["gate-opens"]},
        }
    },
)


def fresh() -> str:
    return str(uuid.uuid4())


class Page:
    """A page load's events, numbered and timed."""

    def __init__(self, dream: str | None = None, level: str | None = "well", start: datetime = NOW) -> None:
        self.id, self.dream, self.level, self.start = fresh(), dream, level, start
        self.events: list[dict] = []

    def tell(self, at: int, event: str, **data) -> Page:
        self.events.append(
            {
                "id": fresh(), "dream": self.dream, "page": self.id, "n": len(self.events), "at": at,
                "time": (self.start + timedelta(milliseconds=at)).isoformat(), "build": "dev",
                "level": self.level, "revision": 2 if self.level else None, "event": event, "data": data,
            }
        )  # fmt: skip
        return self


@pytest.fixture
def store(tmp_path):
    made = Store(tmp_path / "events.sqlite")
    yield made
    made.close()


def report(events, levels=LEVELS):
    """The report on ``events``, stored as they would be."""
    kept = Store()
    kept.add(events, NOW, 10_000)
    return report_of(kept, levels)


def client_of(store, now=lambda: NOW, limits: Limits | None = None, **settings) -> TestClient:
    return TestClient(create_app(store, Settings(**{"enabled": True, **settings}), LEVELS, now=now, limits=limits))


def post(client, events):
    return client.post("/api/analytics/events", json={"version": 1, "events": events})


# What is taken


def test_each_event_is_answered_by_itself_and_a_copy_is_stored_once(store):
    client = client_of(store)
    good = Page().tell(0, "acted", act="pull-rope").events[0]
    bad = Page().tell(0, "acted", act="my name is Mari").events[0]
    assert post(client, [good, bad, good]).json() == {
        "results": ["ok", "refused: data.act: not a name the game has", "copy"]
    }
    assert post(client, [good]).json() == {"results": ["copy"]}
    assert store.count() == 1
    assert client.get("/api/analytics").json() == {"on": True, "version": 1}


@pytest.mark.parametrize(
    ("change", "why"),
    [
        ({"extra": 1}, "envelope"),
        ({"id": "mari"}, "id"),
        ({"dream": "mari"}, "dream"),
        ({"n": -1}, "n"),
        ({"at": 1.5}, "at"),
        ({"build": "main; drop"}, "build"),
        ({"time": "2026-12-31T12:00:00"}, "time"),
        ({"time": (NOW + timedelta(days=2)).isoformat()}, "time: ahead"),
        ({"time": (NOW - timedelta(days=9)).isoformat()}, "time: old"),
        ({"level": "elsewhere"}, "level"),
        ({"level": None, "revision": None}, "level"),
        ({"event": "typed"}, "event"),
        ({"event": ["typed"]}, "event"),
        ({"data": {"act": "pull-rope", "text": "hello"}}, "data"),
        ({"data": {}}, "data.act: missing"),
        ({"data": {"act": "take:gold"}}, "data.act: not a name the game has"),
        ({"data": {"act": ["pull-rope"]}}, "data.act: not a name the game has"),
    ],
)
def test_what_does_not_fit_is_refused(change, why):
    event = Page().tell(0, "acted", act="pull-rope").events[0]
    assert problem(event, NOW, LEVELS) is None
    assert problem({**event, **change}, NOW, LEVELS) == why


def test_a_model_is_the_only_free_value_and_is_held_to_a_few_plain_characters():
    facts = {
        "screen": "camp", "touch": True, "language": "et", "system": "android", "browser": "chrome",
        "width": 412, "height": 915, "ratio": 263,
    }  # fmt: skip
    for model, fits in (("SM-S928B", True), (None, True), ("x" * 41, False), ("<b>", False), ("a@b.ee", False)):
        event = Page(level=None).tell(0, "page", **facts, model=model).events[0]
        assert (problem(event, NOW, LEVELS) is None) == fits
    assert problem(Page(level=None).tell(0, "page", **{**facts, "touch": 1}).events[0], NOW, LEVELS)


def test_two_dreams_sent_together_are_not_linked_by_when_they_came(store):
    two = [Page(fresh()).tell(0, "acted", act="pull-rope").events[0] for _ in range(2)]
    store.add(two, NOW, 10)
    assert {row[0][11:] for row in store.db.execute("SELECT received FROM events")} == {"00:00:00.000+00:00"}


def test_nothing_malformed_costs_the_others_in_its_batch(store):
    good = Page().tell(0, "acted", act="pull-rope").events[0]
    odd = [
        {**good, "id": fresh(), key: value} for key in good if key != "id" for value in ([], {}, ["well"], 1.5, True)
    ]
    odd += [[], None, "x", 3, {**good, "id": []}]
    for some in (odd[:60], odd[60:]):
        results = post(client_of(store), [*some, good]).json()["results"]
        assert all(r.startswith("refused") for r in results[:-1])
        assert results[-1] in ("ok", "copy")


def test_only_what_the_level_lists_can_be_done():
    for act, fits in (
        ("take:bucket", True),
        ("put:bucket", True),
        ("read:almanac", True),
        ("read:bucket", False),
        ("put:almanac", False),
    ):
        assert (problem(Page().tell(0, "acted", act=act).events[0], NOW, LEVELS) is None) == fits, act


def test_the_levels_own_names_are_known():
    levels = Levels.load()
    assert {"mjp01006", "mjp01007", "mjp01100"} <= set(levels.levels)
    assert levels.paths and levels.tellings
    own = levels.levels["mjp01100"]
    event = {**Page().tell(0, "acted", act=own["required"]["acts"][0]).events[0], "level": "mjp01100"}
    assert problem(event, NOW, levels) is None


def test_every_event_the_game_has_is_one_the_service_has():
    source = (Path(__file__).parents[2] / "src/lib/analytics/events.ts").read_text(encoding="utf-8")
    listed = source.split("export interface EventData {")[1].split("\n}")[0]
    names = [line.strip().split(":")[0].strip('"') for line in listed.splitlines() if ":" in line and "*" not in line]
    assert sorted(names) == sorted(EVENTS)


# Off, full, too much, too old, forgotten


def test_switched_off_it_answers_404(store):
    client = client_of(store, enabled=False)
    assert client.get("/api/analytics").status_code == 404
    assert post(client, Page().tell(0, "acted", act="pull-rope").events).status_code == 404
    assert Settings.from_env({}).enabled is False
    assert (
        Settings.from_env({"ANALYTICS_ENABLED": "1", "ANALYTICS_PATH": "a.sqlite", "ANALYTICS_DAYS": "30"}).days == 30
    )
    # Nobody should keep the events in a release's folder without having said so.
    with pytest.raises(ValueError, match="ANALYTICS_PATH"):
        Settings.from_env({"ANALYTICS_ENABLED": "1"})
    with pytest.raises(ValueError, match="ANALYTICS_DAYS"):
        Settings.from_env({"ANALYTICS_DAYS": "soon"})
    with pytest.raises(ValueError, match="ANALYTICS_ENABLED"):
        Settings.from_env({"ANALYTICS_ENABLED": "maybe"})


def test_switched_off_it_still_deletes_what_it_has(store, monkeypatch, tmp_path):
    old = Page(fresh()).tell(0, "acted", act="pull-rope").events
    store.add(old, NOW, 10)
    client = client_of(store, enabled=False)
    assert client.delete(f"/api/analytics/sessions/{old[0]['dream']}").json() == {"deleted": 1}
    # Started switched off, it opens a file that is there, and makes none where there is none.
    opened = []
    monkeypatch.setattr("analytics.__main__.uvicorn.run", lambda app, **_: opened.append(app))
    monkeypatch.setattr(
        "analytics.__main__.keep_purged", lambda store, days, stop: opened.append(store.purge(NOW, days))
    )
    there, missing = tmp_path / "there.sqlite", tmp_path / "missing.sqlite"
    filled = Store(there)
    filled.add(Page().tell(0, "acted", act="pull-rope").events, NOW - timedelta(days=91), 10)
    filled.close()
    monkeypatch.delenv("ANALYTICS_ENABLED", raising=False)
    monkeypatch.setenv("ANALYTICS_PATH", str(there))
    main([])
    assert 1 in opened
    monkeypatch.setenv("ANALYTICS_PATH", str(missing))
    main([])
    assert not missing.exists()


def test_a_batch_that_does_not_fit_is_refused_whole_and_copies_still_pass(store):
    client = client_of(store, most=2)
    two = Page().tell(0, "acted", act="pull-rope").tell(1, "acted", act="ring-bell").events
    assert post(client, two).status_code == 200
    more = Page().tell(0, "acted", act="pull-rope").events
    answer = post(client, [*two, *more])
    assert (answer.status_code, answer.headers["Retry-After"], store.count()) == (503, "3600", 2)
    assert post(client, two).json() == {"results": ["copy", "copy"]}
    # What is deleted makes room, by the running total too.
    client.delete(f"/api/analytics/sessions/{two[0]['page']}")
    assert post(client, more).json() == {"results": ["ok"]}
    assert store.count() == 1


def test_requests_are_bounded(store):
    client = client_of(store, limits=Limits(calls_per_minute=3))
    many = [Page().tell(0, "acted", act="pull-rope").events[0] for _ in range(101)]
    assert post(client, many).status_code == 422
    assert post(client, []).status_code == 422
    big = client.post(
        "/api/analytics/events", content=b"x" * (MAX_BODY_BYTES + 1), headers={"Content-Type": "application/json"}
    )
    assert big.status_code == 413
    # A body over the bound is refused before it is read, and so before it counts as a call.
    assert client.get("/api/analytics").status_code == 200
    refused = client.get("/api/analytics")
    assert refused.status_code == 429
    assert int(refused.headers["Retry-After"]) > 0


def test_events_past_their_days_are_deleted(store):
    events = [e for p in (Page(), Page()) for e in p.tell(0, "acted", act="pull-rope").events]
    store.add(events[:1], NOW - timedelta(days=91), 10)
    store.add(events[1:], NOW - timedelta(days=89), 10)
    assert store.purge(NOW, 90) == 1
    assert [e["id"] for session in store.sessions() for e in session] == [events[1]["id"]]


def test_a_dream_is_deleted_whole_and_what_was_on_its_way_is_refused(store):
    moment = [NOW]
    client = client_of(store, now=lambda: moment[0])
    dream = fresh()
    mine = [e for p in (Page(dream), Page(dream)) for e in p.tell(0, "acted", act="pull-rope").events]
    others = Page(fresh()).tell(0, "acted", act="pull-rope").events
    post(client, [*mine, *others])
    assert client.delete(f"/api/analytics/sessions/{dream}").json() == {"deleted": 2}
    # Still on its way from a page load that was deleted.
    late = [{**mine[0], "id": fresh(), "n": 1}]
    assert post(client, late).json() == {"results": ["forgotten"]}
    # The player agreed again, and plays on in the same dream.
    again = Page(dream).tell(0, "acted", act="ring-bell").events
    assert post(client, again).json() == {"results": ["ok"]}
    assert client.delete(f"/api/analytics/sessions/{dream}").json() == {"deleted": 1}
    assert [e["dream"] for session in store.sessions() for e in session] == [others[0]["dream"]]
    moment[0] += FORGOTTEN_FOR + timedelta(minutes=1)
    assert post(client, late).json() == {"results": ["ok"]}
    assert client.delete("/api/analytics/sessions/everything").status_code == 422


def test_what_the_camp_told_before_a_dream_goes_with_the_dream(store):
    client = client_of(store)
    phone = {
        "screen": "camp", "touch": True, "language": "et", "system": "android", "browser": "chrome",
        "model": "Some Phone", "width": 412, "height": 923, "ratio": 263,
    }  # fmt: skip

    def begun() -> Page:
        """A yes at the camp, and then a dream."""
        camp = Page(level=None).tell(0, "page", **phone)
        camp.dream = fresh()
        return camp.tell(5000, "dream-began", path="wit")

    mine, another = begun(), begun()
    level = Page(mine.dream).tell(0, "acted", act="pull-rope")
    # Who comes back to the camp later does so on another page load, which nothing links to the dream.
    later = Page(level=None).tell(0, "page", **phone)
    post(client, [*mine.events, *level.events, *another.events, *later.events])
    assert client.delete(f"/api/analytics/sessions/{mine.dream}").json() == {"deleted": 3}
    assert {e["page"] for session in store.sessions() for e in session} == {another.id, later.id}
    assert store.count() == 3


# The report


def played() -> list[dict]:
    """Three players of the invented level."""
    # Mari pauses, sees a moment, fails once, comes back after a reload and finishes.
    dream = fresh()
    first = Page(dream).tell(100, "level-began", path="wit", telling="well", place=1)
    first.tell(400, "begin", how="new", checkpoint="start", objective="open-gate", ending=None)
    first.tell(400, "hold", why="loading").tell(1000, "release", why="loading")
    first.tell(2000, "offered", act="ring-bell")
    first.tell(3000, "hold", why="menu").tell(13_000, "release", why="menu")
    first.tell(15_000, "acted", act="pull-rope")
    first.tell(15_000, "staged", moment="gate-opens", by="pull-rope").tell(15_000, "hold", why="moment")
    first.tell(19_000, "release", why="moment")
    first.tell(20_000, "checkpoint", checkpoint="gate", objective="find-key")
    first.tell(21_000, "moved", **{"from": "yard", "to": "cellar"})
    first.tell(
        22_000,
        "failed",
        by="dog",
        **{"as": "capture"},
        repeat=False,
        encounter=None,
        checkpoint="gate",
        objective="find-key",
    )
    first.tell(22_000, "hold", why="presentation").tell(24_000, "release", why="presentation")
    second = Page(dream, start=NOW + timedelta(hours=1))
    second.tell(500, "begin", how="resumed", checkpoint="gate", objective="find-key", ending=None)
    second.tell(4500, "acted", act="read:almanac").tell(4500, "hold", why="reading").tell(
        9500, "release", why="reading"
    )
    second.tell(10_500, "checkpoint", checkpoint="deep", objective=None)
    second.tell(12_500, "ended", ending="home").tell(12_500, "level-ended", path="wit", telling="well", place=1)
    # Juhan opens the level directly, pulls the rope and stops.
    third = Page().tell(0, "begin", how="new", checkpoint="start", objective="open-gate", ending=None)
    third.tell(8000, "acted", act="pull-rope").tell(9000, "checkpoint", checkpoint="gate", objective="find-key")
    # Leida said yes only later on.
    fourth = Page().tell(0, "begin", how="joined", checkpoint="gate", objective="find-key", ending=None)
    return [*first.events, *second.events, *third.events, *fourth.events]


def test_the_report_tells_where_players_stop():
    well = report(played())["levels"]["well"]
    assert (well["played by"], well["finished by"]) == (3, 1)
    assert well["stopped at"] == {"gate → find-key": 2}
    assert well["failures by"] == {"dog": 1}


def test_the_report_works_out_play_from_what_held_it():
    well = report(played())["levels"]["well"]
    by = {(r["from"], r["to"]): r for r in well["between checkpoints"]}
    # Mari: 19 s once it has loaded, less 10 in the menu, is 9 with the moment and 5 without. Juhan: 9 and 9.
    assert by["start", "gate"] == {
        "from": "start", "to": "gate", "times": 2, "cut": 0, "play s": 7.0, "with scenes s": 9.0, "failures": 0,
    }  # fmt: skip
    # Begun before the reload, so its time isn't known.
    assert (by["gate", "deep"]["cut"], by["gate", "deep"]["play s"]) == (1, None)
    # The attempt that failed before the reload counts all the same.
    assert by["gate", "deep"]["failures"] == 1
    assert by["deep", "end:home"]["play s"] == 2.0
    # From the rope to the gate: a second of play each, and the moment besides for Mari.
    assert well["from a required act to the next save"] == [
        {"act": "pull-rope", "save": "gate", "times": 2, "play s": 1.0, "with scenes s": 3.0}
    ]


def test_an_act_is_timed_to_the_next_save_and_an_ending_is_the_end():
    page = Page().tell(0, "begin", how="new", checkpoint="start", objective=None, ending=None)
    page.tell(1000, "checkpoint", checkpoint="gate", objective=None)
    page.tell(2000, "acted", act="pull-rope").tell(5000, "checkpoint", checkpoint="gate", objective=None)
    page.tell(30_000, "checkpoint", checkpoint="deep", objective=None)
    # The ending saves as well.
    page.tell(31_000, "ended", ending="home").tell(31_000, "checkpoint", checkpoint="gate", objective=None)
    well = report(page.events)["levels"]["well"]
    assert [(r["act"], r["save"], r["play s"]) for r in well["from a required act to the next save"]] == [
        ("pull-rope", "gate", 3.0)
    ]
    assert [(r["from"], r["to"]) for r in well["between checkpoints"]] == [
        ("start", "gate"),
        ("gate", "deep"),
        ("deep", "end:home"),
    ]


def test_a_finished_level_opened_again_is_not_played_again():
    def again() -> Page:
        page = Page().tell(0, "begin", how="resumed", checkpoint="deep", objective=None, ending="home")
        return page.tell(0, "hold", why="loading").tell(900, "release", why="loading")

    played_once = played()
    before = report(played_once)["levels"]
    after = report([*played_once, *again().events, *again().events])["levels"]
    assert after == before


def test_the_report_reads_one_session_at_a_time(store):
    store.add(played(), NOW, 100)
    sizes = [len({e["dream"] or e["page"] for e in session}) for session in store.sessions()]
    assert sizes == [1, 1, 1]


def test_the_report_tells_who_never_got_there_from_who_did_not_try():
    well = report(played())["levels"]["well"]
    optional = {
        r["name"]: (r["did"], r["got there and didn't"], r["never got there"], r["unknown"]) for r in well["optional"]
    }
    assert optional == {
        "ring-bell": (0, 1, 1, 1),
        "read:almanac": (1, 0, 1, 1),
        "take:bucket": (0, 0, 2, 1),
        "creak": (0, 1, 1, 1),
        "wind": (0, 3, 0, 0),
        # Nobody has set it off, so nobody knows who got near it.
        "owl": (0, 0, 0, 3),
    }
    # Somebody rings the bell and sees it. Mari was offered the bell too, and Juhan never got there.
    fifth = Page().tell(0, "begin", how="new", checkpoint="start", objective="open-gate", ending=None)
    fifth.tell(500, "acted", act="ring-bell").tell(500, "staged", moment="owl", by="ring-bell")
    rows = report([*played(), *fifth.events])["levels"]["well"]["optional"]
    owl = next(r for r in rows if r["name"] == "owl")
    assert (owl["did"], owl["got there and didn't"], owl["never got there"], owl["unknown"]) == (1, 1, 1, 1)


def test_the_report_groups_frames_by_device_and_names_nobody():
    counts = [0] * (len(FRAME_EDGES) + 1)
    nothing = Page().tell(0, "frames", location="yard", after=0, ms=0, counts=counts, worst=0)
    assert problem(nothing.events[0], NOW, LEVELS) == "data.ms: not a whole number within bounds"
    # Nor would one that got in stop the report.
    assert report([*played(), *nothing.events])["levels"]["well"]["frames"] == []
    counts[0], counts[4] = 150, 50
    phone = {
        "screen": "level", "touch": True, "language": "et", "system": "ios", "browser": "safari", "model": None,
        "width": 852, "height": 393, "ratio": 300,
    }  # fmt: skip
    page = (
        Page().tell(0, "page", **phone).tell(9000, "frames", location="yard", after=0, ms=5000, counts=counts, worst=48)
    )
    result = report(page.events)
    assert result["devices"] == {"ios 393×852 @3": 1}
    assert result["levels"]["well"]["frames"] == [
        {
            "location": "yard",
            "after s": 0,
            "device": "ios 393×852 @3",
            "samples": 1,
            "fps": 40.0,
            "over 34 ms": 0.25,
            "worst ms": 48,
        }
    ]
    text = as_text(report([*played(), *page.events]))
    assert "| act | ring-bell | 0 | 1 | 1 | 1 |" in text
    assert not any(e["page"] in text or (e["dream"] or "–none–") in text for e in played())


def test_a_player_who_agrees_at_the_camp_is_counted_once():
    phone = {
        "touch": True, "language": "et", "system": "android", "browser": "chrome", "model": "Some Phone",
        "width": 412, "height": 923, "ratio": 263,
    }  # fmt: skip
    dream = fresh()
    # The yes comes before the dream has begun, so the camp tells of the device outside one.
    camp = Page(level=None).tell(0, "page", screen="camp", **phone)
    camp.dream = dream
    camp.tell(5000, "dream-began", path="wit")
    level = Page(dream).tell(0, "page", screen="level", **phone)
    level.tell(100, "begin", how="new", checkpoint="start", objective="open-gate", ending=None)
    # Back at the camp once the dream is over, and then gone.
    after = Page(level=None).tell(0, "page", screen="camp", **phone).tell(10, "lost", count=3)
    result = report([*camp.events, *level.events, *after.events])
    assert (result["sessions"], result["devices"]) == (1, {"Some Phone": 1})
    assert result["dreams"]["wit"]["begun"] == 1
    # What a device let go of is told all the same.
    assert result["events lost on devices"] == 3


def test_the_report_of_nothing_is_empty():
    assert report([]) == {
        "sessions": 0,
        "events lost on devices": 0,
        "dreams": {},
        "devices": {},
        "levels": {},
    }
