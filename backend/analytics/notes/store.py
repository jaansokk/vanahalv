"""The notes in SQLite: one row for each.

- **Copies.** The note's ID is the key, so a note that is sent again is kept once, as it first came.
- **A cap.** A new note past it is refused, before they fill the disk.
- **Retention.** ``purge`` deletes what arrived more than the agreed number of days ago.
- **Nothing of when.** A row has the day it arrived and no more, and the table has no row numbers, which
  would tell the order the day's notes came in.

There is no write-ahead log here, unlike with the events. What is deleted would stay readable in it for
a while, and reading the notes would make files beside them. So a read holds up a write for a moment,
which notes are few enough for. Another process may delete a note while the service runs.
"""

from __future__ import annotations

import sqlite3
import threading
from collections.abc import Mapping
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, Literal

from analytics.store import StoreFull

SCHEMA = """
CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    day TEXT NOT NULL,
    "from" TEXT NOT NULL,
    level TEXT,
    ending TEXT,
    checkpoint TEXT,
    language TEXT NOT NULL,
    build TEXT NOT NULL,
    words TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS notes_day ON notes (day);
"""

COLUMNS = ("id", "day", "from", "level", "ending", "checkpoint", "language", "build", "words")


def day_of(moment: datetime) -> str:
    return moment.astimezone(UTC).date().isoformat()


class NoteStore:
    def __init__(self, path: Path | str = ":memory:", mode: Literal["rwc", "rw", "ro"] = "rwc") -> None:
        """Opens the file, and makes it where there is none. ``rw`` only opens one, and ``ro`` only reads it."""
        self._lock = threading.Lock()
        if str(path) == ":memory:":
            self.db = sqlite3.connect(":memory:", check_same_thread=False)
        else:
            if mode == "rwc":
                Path(path).parent.mkdir(parents=True, exist_ok=True)
            uri = f"{Path(path).resolve().as_uri()}?mode={mode}"
            self.db = sqlite3.connect(uri, uri=True, check_same_thread=False)
        # What is deleted is overwritten, so that it can't be read out of the file.
        self.db.execute("PRAGMA secure_delete=ON")
        if mode == "rwc":
            self.db.executescript(SCHEMA)

    def close(self) -> None:
        self.db.close()

    def add(self, note: Mapping[str, Any], now: datetime, most: int) -> Literal["ok", "copy"]:
        """Stores a checked note. Raises StoreFull when it is new and there are ``most`` already."""
        with self._lock, self.db:
            self.db.execute("BEGIN IMMEDIATE")
            if self.db.execute("SELECT 1 FROM notes WHERE id = ?", (note["id"],)).fetchone():
                return "copy"
            if self.count() >= most:
                raise StoreFull
            row = {**note, "day": day_of(now)}
            self.db.execute(f"INSERT INTO notes VALUES ({', '.join('?' * len(COLUMNS))})", [row[c] for c in COLUMNS])
        return "ok"

    def count(self) -> int:
        return self.db.execute("SELECT count(*) FROM notes").fetchone()[0]

    def purge(self, now: datetime, days: int) -> int:
        """Deletes what arrived more than ``days`` ago, counted from midnight UTC. Says how many notes."""
        with self._lock, self.db:
            return self.db.execute("DELETE FROM notes WHERE day <= ?", (day_of(now - timedelta(days=days)),)).rowcount

    def delete(self, note: str) -> list[dict[str, Any]]:
        """Deletes the note with this ID, if there is one. Gives what it was."""
        with self._lock, self.db:
            self.db.execute("BEGIN IMMEDIATE")
            found = self._rows("WHERE id = ?", (note,))
            self.db.execute("DELETE FROM notes WHERE id = ?", (note,))
        return found

    def copy(self, to: Path) -> None:
        """Writes all notes as they are now into a new file."""
        made = sqlite3.connect(to)
        try:
            with self._lock:
                self.db.backup(made)
        finally:
            made.close()

    def notes(self) -> list[dict[str, Any]]:
        """Every note, the newest day first. Within a day their order says nothing."""
        return self._rows("ORDER BY day DESC, id")

    def _rows(self, which: str, values: tuple[str, ...] = ()) -> list[dict[str, Any]]:
        # Read whole, so that whoever reads them slowly doesn't hold up the service.
        return [dict(zip(COLUMNS, row, strict=True)) for row in self.db.execute(f"SELECT * FROM notes {which}", values)]
