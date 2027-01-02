"""A copy of the notes for each day, beside them, for when the file is damaged or a note is lost by mistake.

- **Where.** In ``copies/`` in the notes' own folder, which only the service's user can read. So they are on
  the same disk as the notes, and don't help where the whole host is lost.
- **How long.** Each copy goes after ``KEPT`` days. A note past its days goes from the copies in the same
  hour as from the notes, and one deleted at somebody's request goes from them at once. So no copy keeps
  what the notes themselves may not.
"""

from __future__ import annotations

import os
import re
import sqlite3
import sys
from datetime import datetime, timedelta
from pathlib import Path

from analytics.notes.store import NoteStore, day_of

#: How many days a copy is kept.
KEPT = 30
#: What a copy is called while it is written, after its name. It can hold notes already.
UNFINISHED = ".new"
NAMED = re.compile(r"notes-(\d{4}-\d{2}-\d{2})\.sqlite(?:\.new)?")


def folder_of(path: Path) -> Path:
    return path.parent / "copies"


def copies_of(path: Path) -> list[Path]:
    """The copies of the notes in this file, the oldest first, an unfinished one too."""
    folder = folder_of(path)
    return sorted(each for each in folder.iterdir() if NAMED.fullmatch(each.name)) if folder.is_dir() else []


class CopiedNotes:
    """The notes in a file together with their copies, for the hourly deletion."""

    def __init__(self, store: NoteStore, path: Path) -> None:
        self.store = store
        self.path = path

    def purge(self, now: datetime, days: int) -> int:
        """Deletes what is past its days, from the copies too, and makes the day's copy where there is none yet."""
        gone = self.store.purge(now, days)
        try:
            self._tend(now, days)
        except (OSError, sqlite3.Error) as error:
            # Such as a full disk. The notes themselves are well, and it is tried again in an hour.
            print(f"the notes' copies weren't seen to this hour: {error}", file=sys.stderr)
        return gone

    def _tend(self, now: datetime, days: int) -> None:
        oldest = day_of(now - timedelta(days=KEPT))
        for copy in copies_of(self.path):
            if NAMED.fullmatch(copy.name)[1] <= oldest:
                copy.unlink()
                continue
            _in(copy, lambda notes: notes.purge(now, days))
        today = folder_of(self.path) / f"notes-{day_of(now)}.sqlite"
        if not today.exists():
            today.parent.mkdir(mode=0o700, exist_ok=True)
            unfinished = today.with_name(today.name + UNFINISHED)
            unfinished.unlink(missing_ok=True)
            self.store.copy(unfinished)
            os.replace(unfinished, today)


def delete_from_copies(path: Path, note: str) -> list[dict]:
    """Deletes the note with this ID from every copy. Gives what it was, or nothing where none had it."""
    found: list[dict] = []
    for copy in copies_of(path):
        found = _in(copy, lambda notes: notes.delete(note)) or found
    return found


def _in(copy: Path, do):
    notes = NoteStore(copy, "rw")
    try:
        return do(notes)
    finally:
        notes.close()
