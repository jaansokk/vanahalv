"""Mark which client played each session log whose start doesn't name it.

Since 9 December 2026, a session's start names its client, ``text`` or ``3d``, and a quest in the 3D game has no
cohort. Before that, the service tagged every quest it opened as a newcomer's, the 3D game's
included, and logged nothing about the client. The 3D game first started sessions on the service on
1 December 2026: Vanahalv's live driver was committed at 14:22:50 UTC (``fa6ef0a``), and the host
served the game at ``/game/`` from about 15:38 UTC (release ``18291fa``). The default ``--3d-from``
is the commit. It assumes that no 3D build reached the host's service before then, such as a
development server through an SSH tunnel. It doesn't hold for logs from a developer's machine, where
the driver ran before it was committed: give those an earlier time.

Nothing in a session log is the 3D game's alone. It opens a quest, takes a goal card, picks options
and takes exits, as the text client does, with the same requests. So a log can be marked as the text
client's only from what the 3D game never did, and every other log is marked unknown, since either
client could have played it. The evidence for the text client:

- the session started before the 3D game could start one (``--3d-from``);
- its link named an episode, which only the text client reads;
- it started as the team's, from a link or the switch a browser remembers, or the sidebar's switch
  retagged it: the 3D game has neither;
- the player answered the dream in words, gave up, or gave the end ratings or a comment: the 3D
  game has no text field in the dream, no way to give up, and no end ratings;
- the player answered or skipped the question about the final tale. The 3D game's release at
  ``/game/`` doesn't ask it. A later release does, so give ``--3d-answers-from`` the time such a
  release was first served, if it was served before the service named its clients.

The script never changes the logs it reads. It writes a copy of each into ``--out``, appending one
``client_mark`` event to each log whose start doesn't name its client, with the client, ``text`` or
null, and the evidence. Marking a marked copy again replaces its mark. ``search.control_report``
reads the marks, and its ``--text-only`` leaves out every session not known to be the text
client's. The summary it prints holds counts only, without session IDs, tales or player words.

    uv run python -m search.mark_clients --sessions DIR --out DIR [--3d-from TIME] [--3d-answers-from TIME]
"""

from __future__ import annotations

import argparse
import json
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from search.control_report import Event, cohort_of

# When the 3D game could first start a session on the host: Vanahalv's live driver, fa6ef0a, was
# committed then. On a developer's machine it ran earlier.
THREE_D_FROM = datetime(2026, 12, 1, 14, 22, 50, tzinfo=UTC)

# What the 3D game never does, so a log that shows one of them is the text client's.
EVIDENCE = {
    "before_3d": "started before the 3D game could start a session",
    "episode_link": "started from a link that names an episode",
    "team_link": "started as the team's, from a link or a remembered switch",
    "team_switch": "retagged with the sidebar's team switch",
    "dream_words": "answered the dream in words",
    "gave_up": "gave up",
    "arrival_answer": "answered or skipped the question about the final tale",
    "end_ratings": "gave the end ratings or a comment",
}


def moment(text: str) -> datetime:
    """A time with its zone, such as ``2026-12-01T14:22:50Z``."""
    value = datetime.fromisoformat(text)
    if value.tzinfo is None:
        raise ValueError(f"give the time with its zone, such as {text}Z")
    return value


def evidence(events: list[Event], three_d_from: datetime, three_d_answers_from: datetime | None) -> list[str]:
    """What in the log the 3D game never does, in the order of ``EVIDENCE``."""
    start = events[0]
    began = moment(start["at"])
    kinds = {e["event"] for e in events}
    found = {
        "before_3d": began < three_d_from,
        "episode_link": bool(start.get("start")),
        "team_link": start.get("cohort") == "team",
        "team_switch": "cohort" in kinds,
        "dream_words": "dream_turn" in kinds,
        "gave_up": any(e["event"] == "over" and e.get("reason") == "gave_up" for e in events),
        "arrival_answer": "arrival_answer" in kinds and (three_d_answers_from is None or began < three_d_answers_from),
        "end_ratings": bool(kinds & {"survey_rating", "survey_comment"}),
    }
    return [name for name in EVIDENCE if found[name]]


def mark(events: list[Event], three_d_from: datetime, three_d_answers_from: datetime | None, at: str) -> Event | None:
    """The mark for a log whose start doesn't name its client, or None if it does."""
    if events[0].get("client"):
        return None
    found = evidence(events, three_d_from, three_d_answers_from)
    return {
        "at": at,
        "session": events[0].get("session"),
        "event": "client_mark",
        "client": "text" if found else None,
        "evidence": found,
        "3d_from": three_d_from.isoformat(),
        "3d_answers_from": three_d_answers_from.isoformat() if three_d_answers_from else None,
    }


def mark_directory(
    sessions: Path, out: Path, three_d_from: datetime = THREE_D_FROM, three_d_answers_from: datetime | None = None
) -> dict[str, Any]:
    """Copy each log in ``sessions`` to ``out``, marked, and count the marks."""
    at = datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    summary: dict[str, Any] = {
        "logs": 0,
        "named": Counter(),
        "marked": Counter(),
        "evidence": Counter(),
        "by_cohort": {},
        "skipped": 0,
        "incomplete_lines_dropped": 0,
    }
    out.mkdir(parents=True, exist_ok=True)
    for path in sorted(sessions.glob("*.jsonl")):
        contents = path.read_bytes()
        end = contents.rfind(b"\n") + 1
        # A copy taken while a player was writing may end in part of a record, which the report ignores.
        summary["incomplete_lines_dropped"] += int(bool(contents[end:].strip()))
        lines = [line for line in contents[:end].split(b"\n") if line]
        try:
            events = [json.loads(line) for line in lines]
        except ValueError:
            raise ValueError(f"invalid JSON in session log {path.name}") from None
        summary["logs"] += 1
        if not events or events[0].get("event") != "start":
            summary["skipped"] += 1
            (out / path.name).write_bytes(contents[:end])
            continue
        kept = [line for line, event in zip(lines, events, strict=True) if event["event"] != "client_mark"]
        events = [event for event in events if event["event"] != "client_mark"]
        new = mark(events, three_d_from, three_d_answers_from, at)
        if new is None:
            summary["named"][events[0]["client"]] += 1
        else:
            client = new["client"] or "unknown"
            summary["marked"][client] += 1
            summary["evidence"].update(new["evidence"])
            summary["by_cohort"].setdefault(cohort_of(events) or "none", Counter())[client] += 1
            kept.append(json.dumps(new, ensure_ascii=False).encode("utf-8"))
        (out / path.name).write_bytes(b"".join(line + b"\n" for line in kept))
    return {
        **summary,
        "named": dict(sorted(summary["named"].items())),
        "marked": {client: summary["marked"][client] for client in ("text", "unknown")},
        "evidence": {name: summary["evidence"][name] for name in EVIDENCE},
        "by_cohort": {cohort: dict(sorted(counts.items())) for cohort, counts in sorted(summary["by_cohort"].items())},
    }


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Mark which client played each session log that doesn't say.")
    parser.add_argument("--sessions", type=Path, required=True, help="a directory of session logs, such as a copy")
    parser.add_argument("--out", type=Path, required=True, help="a new or empty directory for the marked copies")
    parser.add_argument(
        "--3d-from", dest="three_d_from", type=moment, default=THREE_D_FROM, metavar="TIME",
        help=f"when the 3D game could first start a session (default {THREE_D_FROM.isoformat()})",
    )  # fmt: skip
    parser.add_argument(
        "--3d-answers-from", dest="three_d_answers_from", type=moment, default=None, metavar="TIME",
        help="when a 3D release that answers the final-tale question was first served, if before the "
        "service named its clients",
    )  # fmt: skip
    args = parser.parse_args(argv)
    if not args.sessions.is_dir():
        parser.error("the session log directory does not exist")
    if args.out.resolve() == args.sessions.resolve():
        parser.error("write the marked copies to another directory")
    if args.out.exists() and any(args.out.iterdir()):
        parser.error("the output directory is not empty")
    try:
        summary = mark_directory(args.sessions, args.out, args.three_d_from, args.three_d_answers_from)
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
