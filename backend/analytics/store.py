"""The events in SQLite: one row for each, as it came.

- **Copies.** The event's ID is the key, so a batch that is sent again stores nothing twice.
- **A cap.** A batch whose new events don't fit under it is refused whole, before it fills the disk. The
  events are counted once and then kept count of, so only one process may write to a file.
- **Retention.** ``purge`` deletes what arrived more than the agreed number of days ago.
- **Deletion.** ``forget`` deletes everything of a session: a dream, or a page load outside one. With a
  dream goes what its page loads told outside it, as the camp does of the device before a dream has
  begun. For five minutes it refuses what was still on its way from the same page loads. A player who
  agrees again plays on under a new page load's ID, so that is taken.

A lock serialises the writes here, and ``BEGIN IMMEDIATE`` those of another process.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from collections.abc import Iterator, Sequence
from datetime import UTC, datetime, timedelta
from itertools import groupby
from operator import itemgetter
from pathlib import Path
from typing import Any

SCHEMA = """
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    dream TEXT,
    page TEXT NOT NULL,
    n INTEGER NOT NULL,
    at INTEGER NOT NULL,
    time TEXT NOT NULL,
    build TEXT NOT NULL,
    level TEXT,
    revision INTEGER,
    event TEXT NOT NULL,
    data TEXT NOT NULL,
    received TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS events_session ON events (coalesce(dream, page), page, n);
CREATE INDEX IF NOT EXISTS events_received ON events (received);
CREATE TABLE IF NOT EXISTS forgotten (id TEXT PRIMARY KEY, since TEXT NOT NULL) WITHOUT ROWID;
"""

COLUMNS = ("id", "dream", "page", "n", "at", "time", "build", "level", "revision", "event", "data", "received")


#: How long after a deletion what was on its way is refused.
FORGOTTEN_FOR = timedelta(minutes=5)


class StoreFull(Exception):
    """What is new, a batch's events or a note, doesn't fit under the cap. None of it was stored."""


def stamp(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat(timespec="milliseconds")


class Store:
    def __init__(self, path: Path | str = ":memory:") -> None:
        if str(path) != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self.db = sqlite3.connect(str(path), check_same_thread=False)
        self.db.execute("PRAGMA journal_mode=WAL")
        # What is deleted is overwritten, so that it can't be read out of the file.
        self.db.execute("PRAGMA secure_delete=ON")
        self.db.executescript(SCHEMA)
        self._total: int | None = None

    def close(self) -> None:
        self.db.close()

    def add(self, events: Sequence[dict[str, Any]], now: datetime, most: int) -> list[str]:
        """Stores checked events. Says for each, in order, whether it is ``ok``, a ``copy`` or ``forgotten``."""
        with self._lock, self.db:
            self.db.execute("BEGIN IMMEDIATE")
            results: list[str] = []
            # Only the day: the moment would tell which dreams' events came together.
            received = stamp(now.astimezone(UTC).replace(hour=0, minute=0, second=0, microsecond=0))
            for event in events:
                if self.db.execute(
                    "SELECT 1 FROM forgotten WHERE id = ? AND since > ?", (event["page"], stamp(now - FORGOTTEN_FOR))
                ).fetchone():
                    results.append("forgotten")
                    continue
                row = {**event, "data": json.dumps(event["data"], sort_keys=True), "received": received}
                added = self.db.execute(
                    f"INSERT OR IGNORE INTO events VALUES ({', '.join('?' * len(COLUMNS))})",
                    [row[c] for c in COLUMNS],
                ).rowcount
                results.append("ok" if added else "copy")
            new = results.count("ok")
            if self._total is None:
                self._total = self.count() - new
            if new and self._total + new > most:
                # Undoes the whole batch.
                raise StoreFull
            self._total += new
        return results

    def count(self) -> int:
        return self.db.execute("SELECT count(*) FROM events").fetchone()[0]

    def purge(self, now: datetime, days: int) -> int:
        """Deletes what arrived more than ``days`` ago. Says how many events."""
        with self._lock, self.db:
            self.db.execute("DELETE FROM forgotten WHERE since < ?", (stamp(now - FORGOTTEN_FOR),))
            return self._gone(
                self.db.execute("DELETE FROM events WHERE received < ?", (stamp(now - timedelta(days=days)),)).rowcount
            )

    def _gone(self, events: int) -> int:
        if self._total is not None:
            self._total -= events
        return events

    def forget(self, session: str, now: datetime) -> int:
        """Deletes everything of a dream, or of a page load outside one. Says how many events."""
        with self._lock, self.db:
            self.db.execute("BEGIN IMMEDIATE")
            pages = self.db.execute("SELECT DISTINCT page FROM events WHERE coalesce(dream, page) = ?", (session,))
            sessions = {session, *(page for (page,) in pages)}
            self.db.executemany(
                "INSERT OR REPLACE INTO forgotten VALUES (?, ?)", [(each, stamp(now)) for each in sessions]
            )
            # By a page load's ID go only those of its events that are outside a dream.
            return self._gone(
                self.db.executemany(
                    "DELETE FROM events WHERE coalesce(dream, page) = ?", [(each,) for each in sessions]
                ).rowcount
            )

    def sessions(self) -> Iterator[list[dict[str, Any]]]:
        """Every session's events, one session at a time, each page load's in order."""
        rows = self.db.execute(
            f"SELECT coalesce(dream, page), {', '.join(COLUMNS)} FROM events ORDER BY coalesce(dream, page), page, n"
        )
        for _, session in groupby(rows, key=itemgetter(0)):
            yield [
                {**(event := dict(zip(COLUMNS, row[1:], strict=True))), "data": json.loads(event["data"])}
                for row in session
            ]

    def causes(self) -> dict[tuple[str, str], set[str]]:
        """What has set off each moment, by its level and its name, in any session."""
        found: dict[tuple[str, str], set[str]] = {}
        for level, moment, by in self.db.execute(
            "SELECT DISTINCT level, json_extract(data, '$.moment'), json_extract(data, '$.by') FROM events WHERE event = 'staged'"
        ):
            found.setdefault((level, moment), set()).add(by)
        return found
