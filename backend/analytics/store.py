"""The events in SQLite: one row for each, as it came.

- **Copies.** The event's ID is the key, so a batch that is sent again stores nothing twice.
- **A cap.** A batch whose new events don't fit under it is refused whole, before it fills the disk.
- **Retention.** ``purge`` deletes what arrived more than the agreed number of days ago.
- **Deletion.** ``forget`` deletes everything of a dream, or of a page load outside one, and for five
  minutes refuses what was still on its way. The device empties its own queue before it asks.

A lock serialises the writes here, and ``BEGIN IMMEDIATE`` those of another process.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from collections.abc import Iterator, Sequence
from datetime import UTC, datetime, timedelta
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
CREATE INDEX IF NOT EXISTS events_dream ON events (dream);
CREATE INDEX IF NOT EXISTS events_page ON events (page, n);
CREATE INDEX IF NOT EXISTS events_received ON events (received);
CREATE TABLE IF NOT EXISTS forgotten (id TEXT PRIMARY KEY, since TEXT NOT NULL) WITHOUT ROWID;
"""

COLUMNS = ("id", "dream", "page", "n", "at", "time", "build", "level", "revision", "event", "data", "received")


#: How long after a deletion what was on its way is refused.
FORGOTTEN_FOR = timedelta(minutes=5)


class StoreFull(Exception):
    """The new events of a batch don't fit under the cap. None was stored."""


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

    def close(self) -> None:
        self.db.close()

    def add(self, events: Sequence[dict[str, Any]], now: datetime, most: int) -> list[str]:
        """Stores checked events. Says for each, in order, whether it is ``ok``, a ``copy`` or ``forgotten``."""
        with self._lock, self.db:
            self.db.execute("BEGIN IMMEDIATE")
            results: list[str] = []
            for event in events:
                if self.db.execute(
                    "SELECT 1 FROM forgotten WHERE id IN (?, ?) AND since > ?",
                    (event["dream"], event["page"], stamp(now - FORGOTTEN_FOR)),
                ).fetchone():
                    results.append("forgotten")
                    continue
                row = {**event, "data": json.dumps(event["data"], sort_keys=True), "received": stamp(now)}
                added = self.db.execute(
                    f"INSERT OR IGNORE INTO events VALUES ({', '.join('?' * len(COLUMNS))})",
                    [row[c] for c in COLUMNS],
                ).rowcount
                results.append("ok" if added else "copy")
            if "ok" in results and self.count() > most:
                # Undoes the whole batch.
                raise StoreFull
        return results

    def count(self) -> int:
        return self.db.execute("SELECT count(*) FROM events").fetchone()[0]

    def purge(self, now: datetime, days: int) -> int:
        """Deletes what arrived more than ``days`` ago. Says how many events."""
        with self._lock, self.db:
            self.db.execute("DELETE FROM forgotten WHERE since < ?", (stamp(now - FORGOTTEN_FOR),))
            return self.db.execute(
                "DELETE FROM events WHERE received < ?", (stamp(now - timedelta(days=days)),)
            ).rowcount

    def forget(self, session: str, now: datetime) -> int:
        """Deletes everything of a dream, or of a page load outside one. Says how many events."""
        with self._lock, self.db:
            self.db.execute("INSERT OR REPLACE INTO forgotten VALUES (?, ?)", (session, stamp(now)))
            return self.db.execute(
                "DELETE FROM events WHERE dream = ? OR (page = ? AND dream IS NULL)", (session, session)
            ).rowcount

    def rows(self) -> Iterator[dict[str, Any]]:
        """Every event, each page load's in order."""
        for row in self.db.execute(f"SELECT {', '.join(COLUMNS)} FROM events ORDER BY page, n"):
            event = dict(zip(COLUMNS, row, strict=True))
            yield {**event, "data": json.loads(event["data"])}
