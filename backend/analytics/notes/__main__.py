"""Prints the notes players have left, the newest day first, or deletes one at somebody's request.

    uv run python -m analytics.notes [--db PATH] [--json] [--delete ID]

The words come from strangers. So what a terminal would act on, or what would turn the order of the
letters around, is printed as its code, such as ``<U+202E>``. Every line of a note is set in, so that none
can pass for another note's heading. The JSON is plain ASCII, with everything else escaped.

Printing opens the file only to read it, and makes none where there is none. A deletion takes the note
out of the daily copies too (``analytics.notes.copies``).
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sqlite3
import textwrap
import unicodedata
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from analytics.notes.copies import delete_from_copies
from analytics.notes.store import NoteStore

INDENT = "    "
#: They join letters and the parts of an emoji, and do nothing to a terminal.
JOINERS = "\u200c\u200d"


def _is_read(c: str) -> bool:
    kind = unicodedata.category(c)
    return c in JOINERS or not (kind.startswith("C") or kind in ("Zl", "Zp"))


def shown(text: str) -> str:
    """Text that is safe on a terminal: what isn't there to be read is printed as its code."""
    return "".join(c if _is_read(c) else f"<U+{ord(c):04X}>" for c in text)


def as_text(note: Mapping[str, Any], width: int = 80) -> str:
    """A note under its heading: the day and its ID, then where it was written, then the words."""
    about = ", ".join(
        f"{key} {note[key]}"
        for key in ("from", "level", "ending", "checkpoint", "language", "build")
        if note[key] is not None
    )
    lines = [f"{shown(note['day'])}  {shown(note['id'])}", shown(about), ""]
    for line in note["words"].split("\n"):
        lines.extend(textwrap.wrap(shown(line), width, initial_indent=INDENT, subsequent_indent=INDENT) or [""])
    return "\n".join([*lines, ""])


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Prints the notes players have left, or deletes one.")
    parser.add_argument(
        "--db", type=Path, default=os.environ.get("NOTES_PATH", "").strip() or None, help="or NOTES_PATH"
    )
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--delete", metavar="ID", help="delete this note, and print what it was")
    args = parser.parse_args(argv)
    if args.db is None:
        parser.error("say where the notes are, with --db or NOTES_PATH")
    if not args.db.exists():
        raise SystemExit(f"There is nothing at {args.db}.")
    deleting = args.delete is not None
    try:
        store = NoteStore(args.db, "rw" if deleting else "ro")
        try:
            notes = store.delete(args.delete) if deleting else store.notes()
        finally:
            store.close()
        if deleting:
            copied = delete_from_copies(args.db, args.delete)
            notes = notes or copied
    except sqlite3.Error as error:
        raise SystemExit(f"The notes in {args.db} can't be read: {error}") from error
    if deleting and not notes:
        raise SystemExit(f"There is no note {shown(args.delete)}. Nothing was deleted.")
    if args.json:
        return print(json.dumps(notes, indent=2))
    width = max(40, min(100, shutil.get_terminal_size().columns))
    print("Deleted this note:" if deleting else f"Notes: {len(notes)}, the newest day first.", end="\n\n")
    for note in notes:
        print(as_text(note, width))


if __name__ == "__main__":
    main()
