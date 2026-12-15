"""Marking which client played a session log that doesn't say, on invented logs."""

from __future__ import annotations

import json

import pytest

from search.control_report import client_of, read_sessions
from search.control_report import main as report_main
from search.mark_clients import main, mark_directory, moment

AFTER = "2026-12-02T10:00:00Z"
BEFORE = "2026-12-01T12:00:00Z"


def quest(*events: dict, at: str = AFTER, **start: object) -> list[dict]:
    """A card quest as either client plays it, with ``events`` after its walk."""
    opening = [
        {"event": "start", "seed": 7, "start": None, "cohort": "newcomer", **start},
        {"event": "dream", "reply": "An invented line.", "cards": []},
        {"event": "goal", "goal": {"card": "kindness", "facets": []}, "start": ["mjp99991", 1], "cap": 5},
        {"event": "scene", "index": 0},
        {"event": "pick", "index": 0, "option": "o1", "retries": 0},
        {"event": "commit", "index": 0, "options": ["o1"], "commit": {"exit": "e1"}},
        {"event": "scene", "index": 1},
    ]
    return [{"at": at, "session": "s1", **event} for event in (*opening, *events)]


def write(directory, name: str, events: list[dict], tail: bytes = b"") -> None:
    directory.mkdir(parents=True, exist_ok=True)
    lines = b"".join(json.dumps(event).encode() + b"\n" for event in events)
    (directory / name).write_bytes(lines + tail)


def lines_of(path) -> list[dict]:
    return [json.loads(line) for line in path.read_text().splitlines()]


ENDED = {"event": "over", "index": 1, "reason": "goal_reached"}
ASKED = {"event": "arrival", "index": 1, "question": "Was this it?"}

CASES = {
    "card_only": (quest(ENDED, ASKED), []),
    "before_3d": (quest(at=BEFORE), ["before_3d"]),
    "episode_link": (quest(start="mjp99991.1", cohort=None), ["episode_link"]),
    "team_link": (quest(cohort="team"), ["team_link"]),
    "team_switch": (quest({"event": "cohort", "index": 1, "cohort": "team"}), ["team_switch"]),
    "dream_words": (quest({"event": "dream_turn", "words": "invented"}), ["dream_words"]),
    "gave_up": (quest({"event": "over", "index": 1, "reason": "gave_up"}), ["gave_up"]),
    "arrival_answer": (quest(ENDED, ASKED, {"event": "arrival_answer", "answer": None}), ["arrival_answer"]),
    "end_ratings": (quest({"event": "survey_rating", "question": "trust", "rating": 3}), ["end_ratings"]),
    "comment": (quest({"event": "survey_comment", "comment": "invented"}), ["end_ratings"]),
}


@pytest.mark.parametrize("name", CASES)
def test_a_log_is_the_text_clients_only_when_it_shows_what_the_3d_game_never_does(tmp_path, name):
    events, evidence = CASES[name]
    write(tmp_path / "in", f"{name}.jsonl", events)
    mark_directory(tmp_path / "in", tmp_path / "out")
    marked = lines_of(tmp_path / "out" / f"{name}.jsonl")
    assert marked[:-1] == events
    assert marked[-1]["event"] == "client_mark" and marked[-1]["session"] == "s1"
    assert marked[-1]["evidence"] == evidence
    assert marked[-1]["client"] == ("text" if evidence else None)
    assert client_of(marked) == ("text" if evidence else "unknown")


def test_a_log_that_names_its_client_is_copied_as_it_is(tmp_path):
    for client in ("text", "3d"):
        write(tmp_path / "in", f"{client}.jsonl", quest(client=client, cohort=None if client == "3d" else "newcomer"))
    summary = mark_directory(tmp_path / "in", tmp_path / "out")
    for client in ("text", "3d"):
        name = f"{client}.jsonl"
        assert (tmp_path / "out" / name).read_bytes() == (tmp_path / "in" / name).read_bytes()
    assert summary["named"] == {"3d": 1, "text": 1} and summary["marked"] == {"text": 0, "unknown": 0}


def test_an_arrival_answer_counts_only_before_the_3d_game_asked_for_one(tmp_path):
    answered = quest(ENDED, ASKED, {"event": "arrival_answer", "answer": None, "rating": None})
    write(tmp_path / "in", "a.jsonl", answered)
    mark_directory(tmp_path / "in", tmp_path / "out", three_d_answers_from=moment("2026-12-02T09:00:00Z"))
    assert lines_of(tmp_path / "out" / "a.jsonl")[-1]["client"] is None
    mark_directory(tmp_path / "in", tmp_path / "later", three_d_answers_from=moment("2026-12-02T11:00:00Z"))
    assert lines_of(tmp_path / "later" / "a.jsonl")[-1]["evidence"] == ["arrival_answer"]


def test_marking_a_marked_copy_again_replaces_its_mark(tmp_path):
    write(tmp_path / "in", "a.jsonl", quest(ENDED, ASKED))
    mark_directory(tmp_path / "in", tmp_path / "once")
    mark_directory(tmp_path / "once", tmp_path / "twice", three_d_from=moment("2026-12-03T00:00:00Z"))
    marked = lines_of(tmp_path / "twice" / "a.jsonl")
    assert [e["event"] for e in marked].count("client_mark") == 1
    assert marked[-1]["evidence"] == ["before_3d"] and marked[-1]["3d_from"] == "2026-12-03T00:00:00+00:00"


def test_the_report_reads_the_marks(tmp_path):
    write(tmp_path / "in", "a.jsonl", quest(ENDED, ASKED))
    write(tmp_path / "in", "b.jsonl", quest({"event": "dream_turn", "words": "invented"}))
    mark_directory(tmp_path / "in", tmp_path / "out")
    assert sorted(client_of(events) for events in read_sessions(tmp_path / "out")) == ["text", "unknown"]


def test_the_command_writes_counts_only_and_never_changes_the_logs_it_reads(tmp_path, capsys):
    write(tmp_path / "in", "a.jsonl", quest(ENDED, ASKED))
    write(tmp_path / "in", "b.jsonl", quest({"event": "dream_turn", "words": "private words"}, cohort="team"))
    write(tmp_path / "in", "c.jsonl", quest(at=BEFORE), tail=b'{"at": "2026-12-01T12:00:01Z", "sess')
    write(tmp_path / "in", "d.jsonl", [])
    before = {path.name: path.read_bytes() for path in (tmp_path / "in").iterdir()}
    main(["--sessions", str(tmp_path / "in"), "--out", str(tmp_path / "out")])
    output = capsys.readouterr().out
    summary = json.loads(output)
    assert {path.name: path.read_bytes() for path in (tmp_path / "in").iterdir()} == before
    assert summary["logs"] == 4 and summary["skipped"] == 1 and summary["incomplete_lines_dropped"] == 1
    assert summary["marked"] == {"text": 2, "unknown": 1}
    assert summary["evidence"]["before_3d"] == 1 and summary["evidence"]["dream_words"] == 1
    assert summary["by_cohort"] == {"newcomer": {"text": 1, "unknown": 1}, "team": {"text": 1}}
    assert "private" not in output and "s1" not in output
    assert lines_of(tmp_path / "out" / "c.jsonl")[-1]["event"] == "client_mark"


def test_the_command_refuses_to_write_over_the_logs_or_into_a_full_directory(tmp_path):
    write(tmp_path / "in", "a.jsonl", quest())
    write(tmp_path / "full", "x.jsonl", quest())
    for out in ("in", "full"):
        with pytest.raises(SystemExit):
            main(["--sessions", str(tmp_path / "in"), "--out", str(tmp_path / out)])
    with pytest.raises(SystemExit):
        main(["--sessions", str(tmp_path / "in"), "--out", str(tmp_path / "new"), "--3d-from", "2026-12-01T14:00"])
    assert (tmp_path / "in" / "a.jsonl").read_bytes() == (tmp_path / "full" / "x.jsonl").read_bytes()


def test_a_text_only_report_needs_no_index_for_the_sessions_it_leaves_out(tmp_path, capsys):
    run = {"store_digest": "invented", "composer": "defaults", "annotation_run": "invented-run"}
    write(tmp_path / "logs", "unknown.jsonl", quest(**run))
    write(tmp_path / "logs", "text.jsonl", quest(**run, client="text")[:2])
    missing = tmp_path / "no-index.sqlite"
    report_main(["--sessions", str(tmp_path / "logs"), "--index", str(missing), "--text-only"])
    result = json.loads(capsys.readouterr().out)
    assert result["left_out"] == 1 and result["cohorts"]["newcomer"]["clients"]["text"] == 1
    with pytest.raises(SystemExit):
        report_main(["--sessions", str(tmp_path / "logs"), "--index", str(missing)])
