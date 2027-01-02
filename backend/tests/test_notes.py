"""Tests for the notes players write: taking them in, keeping them, and reading them. Every note here is invented."""

from __future__ import annotations

import json
import re
import sqlite3
import threading
import unicodedata
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from analytics.__main__ import keep_purged, log_config, main
from analytics.app import Settings, create_app
from analytics.notes.__main__ import as_text, shown
from analytics.notes.__main__ import main as notes_command
from analytics.notes.app import MAX_BODY_BYTES, NoteSettings
from analytics.notes.copies import KEPT, CopiedNotes, copies_of
from analytics.notes.store import COLUMNS, NoteStore
from analytics.store import Store
from service.limits import Limits
from tests.test_analytics import LEVELS, Page
from tests.test_analytics import post as post_events

NOW = datetime(2027, 1, 2, 15, 42, 7, tzinfo=UTC)
ADDRESS = "203.0.113.7"
JSON = {"Content-Type": "application/json"}


def note(words: str = "The owl by the well was a fright.", **changes) -> dict:
    return {
        "version": 1, "id": str(uuid.uuid4()), "words": words, "from": "ending", "level": "well", "ending": "home",
        "checkpoint": "by-the-gate", "language": "en", "build": "16a2a47", **changes,
    }  # fmt: skip


@pytest.fixture
def store(tmp_path):
    made = NoteStore(tmp_path / "notes" / "notes.sqlite")
    yield made
    made.close()


@pytest.fixture
def events(tmp_path):
    made = Store(tmp_path / "events.sqlite")
    yield made
    made.close()


def client_of(notes, *, events=None, now=lambda: NOW, limits=None, collecting=True, **settings) -> TestClient:
    """A visitor at an address, behind the proxy on the service's own host."""
    app = create_app(
        events, Settings(enabled=collecting), LEVELS, notes=notes,
        note_settings=NoteSettings(**{"enabled": True, **settings}), now=now, limits=limits,
    )  # fmt: skip
    proxied = ProxyHeadersMiddleware(app, trusted_hosts="127.0.0.1")
    return TestClient(proxied, client=("127.0.0.1", 50000), headers={"X-Forwarded-For": ADDRESS})


def send(client, sent):
    return client.post("/api/notes", json=sent)


# What is taken


def test_a_note_is_stored_with_the_day_and_nothing_more_of_when(store):
    client = client_of(store)
    assert client.get("/api/notes").json() == {"on": True, "version": 1, "days": 365}
    sent = note()
    answer = send(client, sent)
    assert (answer.status_code, answer.json()) == (200, {"result": "ok"})
    del sent["version"]
    assert store.notes() == [{**sent, "day": "2027-01-02"}]


def test_a_note_sent_twice_is_kept_once_as_it_first_came(store):
    client = client_of(store)
    sent = note()
    assert send(client, sent).json() == {"result": "ok"}
    assert send(client, sent).json() == {"result": "copy"}
    assert send(client, {**sent, "words": "Something else."}).json() == {"result": "copy"}
    assert [n["words"] for n in store.notes()] == [sent["words"]]


def test_the_camp_has_no_level_and_a_name_the_service_has_not_heard_of_is_taken(store):
    client = client_of(store)
    camp = note(**{"from": "menu"}, level=None, ending=None, checkpoint=None, language="et", build="dev")
    newer = note(level="a-level-made-tomorrow", ending="another-end", checkpoint="by-the-9th-stone")
    for sent in (camp, newer):
        assert send(client, sent).json() == {"result": "ok"}


@pytest.mark.parametrize(
    "change",
    [
        {"version": 2},
        {"id": "mari"},
        {"id": str(uuid.uuid4()) + "\n"},
        {"words": ""},
        {"words": " \n\t\r\n "},
        {"words": "\u0000\u001b"},
        {"words": "x" * 2001},
        {"words": 7},
        {"words": None},
        {"words": ["The owl"]},
        {"from": "elsewhere"},
        {"level": "My name is Mari"},
        {"level": "well\n"},
        {"level": "x" * 81},
        {"ending": ""},
        {"ending": "../home"},
        {"checkpoint": {"at": 1}},
        {"checkpoint": "\ud83e"},
        {"language": "seto"},
        {"build": "main; drop"},
    ],
)
def test_what_does_not_fit_is_refused_by_its_field(store, change):
    answer = client_of(store).post("/api/notes", content=json.dumps({**note(), **change}), headers=JSON)
    assert (answer.status_code, answer.json()) == (422, {"detail": f"refused: {next(iter(change))}"})
    assert store.count() == 0


def test_every_field_is_needed_and_no_other_is_taken(store):
    client = client_of(store)
    for field in note():
        answer = send(client, {k: v for k, v in note().items() if k != field})
        assert (answer.status_code, answer.json()) == (422, {"detail": f"refused: {field}"})
    assert send(client, {**note(), "dream": str(uuid.uuid4())}).status_code == 422
    assert store.count() == 0


def test_words_are_counted_as_characters_after_trimming(store):
    client = client_of(store)
    # An emoji is one character here and two in the browser, which so never sends more than fits. The
    # longest note also fits with every character written as \uXXXX.
    for words in ("x" * 2000, "  " + "õ" * 2000 + "\n", "🦉" * 2000):
        sent = json.dumps(note(words))
        assert client.post("/api/notes", content=sent, headers=JSON).json() == {"result": "ok"}
        assert words.strip() in {n["words"] for n in store.notes()}


def test_an_odd_character_costs_only_itself(store):
    client = client_of(store)
    for words, kept in (
        ("One.\r\n\r\nTwo.\rThree.\nFour.", "One.\n\nTwo.\nThree.\nFour."),
        ("One.\u2028Two.\u0085Three.", "One.\nTwo.\nThree."),
        ("a\tb", "a b"),
        ("The \u0000owl\u0007 was \u001b[31mred\u009b0m.\u007f", "The owl was [31mred0m."),
        # Half of an emoji, left where a browser cut the text.
        ("The owl \ud83e", "The owl"),
        # What joins an emoji's parts, and what a right-to-left language may need, is a person's own.
        ("👩‍🌾 שלום\u200f!", "👩‍🌾 שלום\u200f!"),
    ):
        sent = note(words)
        # Written as a browser does, with half a character as \ud83e.
        assert client.post("/api/notes", content=json.dumps(sent), headers=JSON).json() == {"result": "ok"}
        assert {n["id"]: n["words"] for n in store.notes()}[sent["id"]] == kept


def test_a_refusal_never_repeats_or_logs_what_was_sent(store, capfd, caplog):
    client = client_of(store)
    secret = "Mari from the third house"
    odd = [
        json.dumps({**note(secret), "level": secret}),
        json.dumps({**note(secret * 100), "build": secret}),
        json.dumps({**note(), "words": [secret]}),
        json.dumps({**note(), secret: secret}),
        json.dumps({**note(), secret + "\ud83e": "\ud83e"}),
        json.dumps([secret]),
        json.dumps(secret),
        json.dumps(note(secret))[:-1],
        "[" * 20_000 + f'"{secret}"',
        secret,
        secret.encode() + b"\xff",
        "",
    ]
    for content in odd:
        answer = client.post("/api/notes", content=content, headers=JSON)
        assert answer.status_code in (400, 422), content
        assert "Mari" not in answer.text
        assert str(answer.json()["detail"]) in (
            "refused: level", "refused: words, build", "refused: words", "refused: not a note",
            "There was an error parsing the body",
        )  # fmt: skip
    # Words sent as anything but JSON are no note either.
    assert "Mari" not in client.post("/api/notes", content=secret, headers={"Content-Type": "text/plain"}).text
    assert send(client, note(secret)).status_code == 200
    out, err = capfd.readouterr()
    assert "Mari" not in out + err + caplog.text
    assert "refused a note: words, build" in err
    # Uvicorn's own log names no call.
    assert log_config()["loggers"]["uvicorn.access"]["handlers"] == []
    assert store.count() == 1


# Full, too much, too old


def test_past_the_cap_a_new_note_is_refused_and_a_copy_still_passes(store):
    client = client_of(store, most=2)
    first, second, third = note(), note(), note()
    assert [send(client, n).status_code for n in (first, second)] == [200, 200]
    answer = send(client, third)
    assert (answer.status_code, answer.headers["Retry-After"], answer.json()) == (503, "3600", {"detail": "full"})
    assert send(client, second).json() == {"result": "copy"}
    # What is deleted by another process makes room as well.
    store.delete(first["id"])
    assert send(client, third).json() == {"result": "ok"}


def test_a_body_that_is_too_large_is_refused(store):
    answer = client_of(store).post("/api/notes", content=b"x" * (MAX_BODY_BYTES + 1), headers=JSON)
    assert answer.status_code == 413


def test_notes_and_events_do_not_use_up_each_others_calls(store, events):
    client = client_of(store, events=events, limits=Limits(calls_per_minute=2, notes_per_hour=3))
    for _ in range(3):
        assert send(client, note()).status_code == 200
    refused = send(client, note())
    assert (refused.status_code, refused.json()) == (429, {"detail": "too many calls"})
    assert 0 < int(refused.headers["Retry-After"]) <= 3600
    # Asking has a limit of its own, and so have the events.
    assert [client.get("/api/notes").status_code for _ in range(3)] == [200, 200, 429]
    assert [client.get("/api/analytics").status_code for _ in range(3)] == [200, 200, 429]


def test_the_limit_on_notes_is_a_setting():
    assert Limits().notes_per_hour == 60
    assert Limits.from_env({"LIMIT_NOTES_PER_HOUR": "5"}, None).notes_per_hour == 5


def test_notes_are_kept_for_their_days_and_no_longer(store):
    came = datetime(2027, 1, 2, 23, 59, tzinfo=UTC)
    store.add({k: v for k, v in note().items() if k != "version"}, came, 10)
    midnight = datetime(2028, 1, 2, tzinfo=UTC)  # 365 days after the day it came
    assert store.purge(midnight - timedelta(seconds=1), 365) == 0
    assert store.purge(midnight, 365) == 1
    assert store.count() == 0


def test_a_file_that_is_held_does_not_end_the_hourly_deletion(capsys):
    stop = threading.Event()

    class Held:
        def purge(self, now, days):
            stop.set()
            raise sqlite3.OperationalError("database is locked")

    keep_purged(Held(), 365, stop)
    assert "nothing was deleted this hour: database is locked" in capsys.readouterr().err


# The copies


def stored(words="The owl by the well was a fright."):
    return {k: v for k, v in note(words).items() if k != "version"}


def words_in(path):
    copy = NoteStore(path, "ro")
    try:
        return [n["words"] for n in copy.notes()]
    finally:
        copy.close()


def test_the_notes_are_copied_once_a_day_and_a_copy_goes_after_its_days(store, tmp_path):
    path = tmp_path / "notes" / "notes.sqlite"
    copied = CopiedNotes(store, path)
    store.add(stored("One"), NOW, 10)
    copied.purge(NOW, 365)
    store.add(stored("Two"), NOW, 10)
    copied.purge(NOW + timedelta(hours=1), 365)
    assert [(p.name, words_in(p)) for p in copies_of(path)] == [("notes-2027-01-02.sqlite", ["One"])]
    for day in range(1, KEPT + 5):
        copied.purge(NOW + timedelta(days=day), 365)
    names = [p.name for p in copies_of(path)]
    assert len(names) == KEPT and names[-1] == "notes-2027-02-05.sqlite"
    assert sorted(words_in(copies_of(path)[-1])) == ["One", "Two"]


def test_no_copy_keeps_a_note_past_its_days(store, tmp_path):
    path = tmp_path / "notes" / "notes.sqlite"
    copied = CopiedNotes(store, path)
    store.add(stored("An old one about the owl"), NOW, 10)
    for day in (355, 364):
        copied.purge(NOW + timedelta(days=day), 365)
    assert [words_in(p) for p in copies_of(path)] == [["An old one about the owl"]] * 2
    copied.purge(NOW + timedelta(days=365), 365)
    assert [words_in(p) for p in copies_of(path)] == [[], [], []]
    assert all(b"the owl" not in p.read_bytes() for p in copies_of(path))


def test_a_note_deleted_at_request_goes_from_the_copies_too(store, tmp_path, capsys):
    path = tmp_path / "notes" / "notes.sqlite"
    mine, other = stored("Please forget the well"), stored("Keep this.")
    for each in (mine, other):
        store.add(each, NOW, 10)
    copied = CopiedNotes(store, path)
    copied.purge(NOW, 365)
    copied.purge(NOW + timedelta(days=1), 365)
    notes_command(["--db", str(path), "--delete", mine["id"]])
    assert "Please forget the well" in capsys.readouterr().out
    assert [words_in(p) for p in [path, *copies_of(path)]] == [["Keep this."]] * 3
    assert all(b"forget the well" not in p.read_bytes() for p in copies_of(path))
    # One that is only in a copy any more can be deleted as well.
    store.delete(other["id"])
    notes_command(["--db", str(path), "--delete", other["id"]])
    assert [words_in(p) for p in copies_of(path)] == [[], []]


def test_copies_that_can_not_be_made_hold_up_neither_the_notes_nor_their_deletion(store, tmp_path, capsys):
    path = tmp_path / "notes" / "notes.sqlite"
    (path.parent / "copies").write_text("In the way.", encoding="utf-8")
    store.add(stored(), NOW, 10)
    assert CopiedNotes(store, path).purge(NOW + timedelta(days=365), 365) == 1
    assert "the notes' copies weren't seen to this hour" in capsys.readouterr().err


# The switches


def test_switched_off_it_answers_404(store):
    for client in (client_of(store, enabled=False), client_of(None)):
        assert client.get("/api/notes").status_code == 404
        assert send(client, note()).status_code == 404
    assert store.count() == 0


def test_the_settings_have_a_switch_and_a_file_of_their_own():
    assert NoteSettings.from_env({}) == NoteSettings(enabled=False, path=None, days=365, most=20_000)
    on = {"NOTES_ENABLED": "1", "NOTES_PATH": "notes.sqlite"}
    assert NoteSettings.from_env({**on, "NOTES_DAYS": "30", "NOTES_MOST": "5"}).days == 30
    for wrong, why in (
        ({"NOTES_ENABLED": "1"}, "NOTES_PATH"),
        ({"NOTES_ENABLED": "maybe"}, "NOTES_ENABLED"),
        ({**on, "NOTES_DAYS": "soon"}, "NOTES_DAYS"),
        ({**on, "NOTES_MOST": "0"}, "NOTES_MOST"),
        ({**on, "ANALYTICS_PATH": "./notes.sqlite"}, "another file"),
    ):
        with pytest.raises(ValueError, match=why):
            NoteSettings.from_env(wrong)


@pytest.mark.parametrize("collecting", [True, False])
@pytest.mark.parametrize("noting", [True, False])
@pytest.mark.parametrize("there", [True, False])
def test_either_works_without_the_other(monkeypatch, tmp_path, capsys, collecting, noting, there):
    """Started as on a server, with each switched on or off, and with files from before or none."""
    paths = {"ANALYTICS": tmp_path / "events.sqlite", "NOTES": tmp_path / "apart" / "notes.sqlite"}
    if there:
        Store(paths["ANALYTICS"]).close()
        NoteStore(paths["NOTES"]).close()
    for name, on in (("ANALYTICS", collecting), ("NOTES", noting)):
        monkeypatch.setenv(f"{name}_ENABLED", "1" if on else "0")
        monkeypatch.setenv(f"{name}_PATH", str(paths[name]))
    answers, purged = {}, []

    def run(app, **_):
        client = TestClient(app)
        answers["events"] = (client.get("/api/analytics").status_code, post_events(client, event).status_code)
        answers["notes"] = (client.get("/api/notes").status_code, send(client, note()).status_code)

    event = Page(level=None).tell(0, "lost", count=1).events
    event[0]["time"] = datetime.now(UTC).isoformat()
    monkeypatch.setattr("analytics.__main__.uvicorn.run", run)
    monkeypatch.setattr("analytics.__main__.keep_purged", lambda store, days, stop: purged.append(days))
    main([])
    assert answers == {
        "events": (200, 200) if collecting else (404, 404),
        "notes": (200, 200) if noting else (404, 404),
    }
    # What is there is deleted in time also when switched off, and no file is made then.
    assert sorted(purged) == [90] * (collecting or there) + [365] * (noting or there)
    assert [path.exists() for path in paths.values()] == [collecting or there, noting or there]
    said = capsys.readouterr().err
    assert f"Collection is {'on' if collecting else 'off'}" in said
    assert f"Notes are {'taken' if noting else 'not taken'}" in said


def test_with_no_settings_it_still_starts(monkeypatch, tmp_path):
    for name in ("ANALYTICS_ENABLED", "ANALYTICS_PATH", "NOTES_ENABLED", "NOTES_PATH"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.chdir(tmp_path)
    codes = []
    monkeypatch.setattr(
        "analytics.__main__.uvicorn.run",
        lambda app, **_: codes.extend(TestClient(app).get(p).status_code for p in ("/api/analytics", "/api/notes")),
    )
    main([])
    assert codes == [404, 404]
    assert list(tmp_path.iterdir()) == []


# Apart from the events


def test_nothing_in_the_notes_file_ties_a_note_to_a_session(store, events, tmp_path):
    client = client_of(store, events=events)
    dream = str(uuid.uuid4())
    page = Page(dream).tell(0, "acted", act="pull-rope").tell(5, "ended", ending="home")
    # Two notes from one visit, and the events of the same visit.
    first, second = sorted((note("First."), note("Second.")), key=lambda n: n["id"], reverse=True)
    for sent in (first, second):
        assert send(client, sent).status_code == 200
    assert post_events(client, page.events).json() == {"results": ["ok", "ok"]}

    held = (tmp_path / "notes" / "notes.sqlite").read_bytes()
    known = [dream, page.id, ADDRESS, "127.0.0.1", *(e["id"] for e in page.events), *(e["time"] for e in page.events)]
    assert not [value for value in known if value.encode() in held or value.replace("-", "").encode() in held]
    # The day is there and no time of day, in no spelling.
    assert b"2027-01-02" in held
    assert not re.search(rb"15:42|\d\dT\d\d|" + str(int(NOW.timestamp())).encode(), held)
    assert [row[1] for row in store.db.execute("PRAGMA table_info(notes)")] == list(COLUMNS)
    # Nor does the order tell which came first: it is that of the random IDs, and there are no row numbers.
    assert [n["words"] for n in store.notes()] == [second["words"], first["words"]]
    with pytest.raises(sqlite3.OperationalError, match="rowid"):
        store.db.execute("SELECT rowid FROM notes")
    # And nothing of the note is with the events.
    for path in tmp_path.glob("events.sqlite*"):
        assert not [v for v in (first["id"], first["words"]) if v.encode() in path.read_bytes()]


# Reading and deleting


def keep(store, *notes, now=NOW):
    for each in notes:
        store.add({k: v for k, v in each.items() if k != "version"}, now, 100)


def is_harmless(text: str) -> bool:
    """Whether a terminal would only show it: no control character but line feeds, and nothing that turns letters around."""
    return all(c == "\n" or unicodedata.category(c) not in ("Cc", "Cf", "Cs", "Zl", "Zp") for c in text)


def test_the_command_prints_notes_newest_first(store, tmp_path, capsys):
    path = tmp_path / "notes" / "notes.sqlite"
    old = note("An old one.", **{"from": "menu"}, level=None, ending=None, checkpoint=None, language="et", build="dev")
    new = note("A new one.\n\nWith two lines, õ and 🦉.")
    keep(store, old, now=NOW - timedelta(days=3))
    keep(store, new)
    notes_command(["--db", str(path)])
    assert capsys.readouterr().out == (
        "Notes: 2, the newest day first.\n\n"
        f"2027-01-02  {new['id']}\n"
        "from ending, level well, ending home, checkpoint by-the-gate, language en, build 16a2a47\n\n"
        "    A new one.\n\n    With two lines, õ and 🦉.\n\n"
        f"2026-12-30  {old['id']}\n"
        "from menu, language et, build dev\n\n"
        "    An old one.\n\n"
    )
    notes_command(["--db", str(path), "--json"])
    assert json.loads(capsys.readouterr().out) == store.notes()


def test_a_note_can_not_act_on_the_terminal_it_is_printed_on(store, tmp_path, capsys):
    path = tmp_path / "notes" / "notes.sqlite"
    evil = "\u001b]0;gone\u0007\u001b[2J\u009b31m\u202egnorts\u202c \u2066a\u2069 \u200f\u061c\u007f\r\u0000\u2028 \ufeff\U000e0041 \u0085"
    # Straight into the store, as if the check on the way in had let it through.
    keep(store, {**note(evil), "level": evil, "build": evil})
    notes_command(["--db", str(path)])
    text = capsys.readouterr().out
    assert is_harmless(text)
    assert "<U+001B>]0;gone<U+0007>" in text.replace("\n    ", "")
    assert "<U+202E>gnorts<U+202C>" in text.replace("\n    ", "")
    notes_command(["--db", str(path), "--json"])
    printed = capsys.readouterr().out
    assert printed.isascii() and is_harmless(printed)
    assert json.loads(printed)[0]["words"] == evil
    with pytest.raises(SystemExit) as stopped:
        notes_command(["--db", str(path), "--delete", "\u001b[2J"])
    assert is_harmless(str(stopped.value))


def test_no_line_of_a_note_can_pass_for_a_heading():
    faked = note("Nice.\n\n2027-01-02  another\nfrom menu, language en, build dev\n\n" + "word " * 60)
    lines = as_text({**faked, "day": "2027-01-02"}, 60).split("\n")
    assert all(line.startswith("    ") or not line for line in lines[3:])
    assert max(map(len, lines[3:])) <= 60
    assert shown("👩‍🌾 õäöü — “jah”") == "👩‍🌾 õäöü — “jah”"


def test_reading_neither_makes_nor_changes_the_file(store, tmp_path, capsys, monkeypatch):
    path = tmp_path / "notes" / "notes.sqlite"
    keep(store, note())

    def state():
        return [(p.name, p.stat().st_mtime_ns, p.read_bytes()) for p in sorted(path.parent.iterdir())]

    before = state()
    for more in ([], ["--json"]):
        notes_command(["--db", str(path), *more])
    store.close()
    notes_command(["--db", str(path)])
    assert state() == before and len(before) == 1
    with pytest.raises(sqlite3.OperationalError, match="readonly"):
        NoteStore(path, "ro").purge(NOW + timedelta(days=999), 1)
    capsys.readouterr()
    missing = tmp_path / "missing" / "notes.sqlite"
    for more in ([], ["--delete", str(uuid.uuid4())]):
        with pytest.raises(SystemExit, match="There is nothing at"):
            notes_command(["--db", str(missing), *more])
    assert not missing.parent.exists()
    # Without --db it reads the setting, and says so where there is none.
    monkeypatch.setenv("NOTES_PATH", str(path))
    notes_command([])
    assert capsys.readouterr().out.startswith("Notes: 1,")
    monkeypatch.delenv("NOTES_PATH")
    with pytest.raises(SystemExit):
        notes_command([])
    assert "NOTES_PATH" in capsys.readouterr().err


def test_a_file_that_holds_no_notes_is_said_to(tmp_path):
    other = tmp_path / "other.txt"
    other.write_text("Not a database, and long enough to be taken for a damaged one." * 20, encoding="utf-8")
    with pytest.raises(SystemExit, match="can't be read"):
        notes_command(["--db", str(other)])


def test_a_note_is_deleted_at_request_while_the_service_runs(store, tmp_path, capsys):
    path = tmp_path / "notes" / "notes.sqlite"
    client = client_of(store)
    mine, other = note("Please forget the well " + "and the owl " * 100), note("Keep this.")
    for sent in (mine, other):
        send(client, sent)
    notes_command(["--db", str(path), "--delete", mine["id"]])
    said = capsys.readouterr().out
    assert said.startswith("Deleted this note:\n\n") and mine["id"] in said and "Please forget the well" in said
    assert [n["id"] for n in store.notes()] == [other["id"]]
    # Nor is it left to be read in the file, or beside it.
    assert [p.name for p in path.parent.iterdir()] == ["notes.sqlite"]
    assert b"the owl" not in path.read_bytes()
    for gone in (mine["id"], ""):
        with pytest.raises(SystemExit, match="Nothing was deleted"):
            notes_command(["--db", str(path), "--delete", gone])
    notes_command(["--db", str(path), "--delete", other["id"], "--json"])
    assert [n["words"] for n in json.loads(capsys.readouterr().out)] == ["Keep this."]
    assert store.count() == 0
