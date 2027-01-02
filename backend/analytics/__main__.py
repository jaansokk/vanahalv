"""Starts the service that takes in the game's events and players' notes, on localhost.

    ANALYTICS_ENABLED=1 ANALYTICS_PATH=analytics/local/events.sqlite \\
    NOTES_ENABLED=1 NOTES_PATH=analytics/local/notes.sqlite uv run python -m analytics [--port 8010]

It needs no tales, no index and no model. The settings are in ``analytics.app.Settings`` and
``analytics.notes.app.NoteSettings``, and either can be on without the other. Events and notes past
their days are deleted as it starts and once an hour, also while it takes no new ones, and the notes
are copied once a day (``analytics.notes.copies``). So keep it running with ``ANALYTICS_PATH`` and ``NOTES_PATH`` set for as long as there are any.
"""

from __future__ import annotations

import argparse
import copy
import sqlite3
import sys
import threading
from datetime import UTC, datetime
from typing import Any

import uvicorn
from uvicorn.config import LOGGING_CONFIG

from analytics.app import Settings, create_app
from analytics.events import Levels
from analytics.notes.app import NoteSettings
from analytics.notes.copies import CopiedNotes
from analytics.notes.store import NoteStore
from analytics.store import Store
from service.limits import Limits

HOUR = 3600


def log_config() -> dict[str, Any]:
    """Uvicorn's logging without visitors' addresses, and without a session's ID, which its deletion names."""
    config = copy.deepcopy(LOGGING_CONFIG)
    config["loggers"]["uvicorn.access"] = {"handlers": [], "level": "WARNING", "propagate": False}
    return config


def keep_purged(store: Store | CopiedNotes, days: int, stop: threading.Event) -> None:
    while True:
        try:
            store.purge(datetime.now(UTC), days)
        except sqlite3.OperationalError as error:
            # Another program holds the file, such as one that copies it. What is due goes an hour later.
            print(f"nothing was deleted this hour: {error}", file=sys.stderr)
        if stop.wait(HOUR):
            return


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Takes in what players of the 3D game do, and the notes they write.")
    parser.add_argument("--port", type=int, default=8010)
    args = parser.parse_args(argv)
    try:
        settings, note_settings, limits = Settings.from_env(), NoteSettings.from_env(), Limits.from_env()
    except ValueError as error:
        raise SystemExit(str(error)) from error
    # Switched off, it still deletes what is there, and makes no file where there is none.
    store = Store(settings.path) if settings.path and (settings.enabled or settings.path.exists()) else None
    noted = note_settings.path
    notes = NoteStore(noted) if noted and (note_settings.enabled or noted.exists()) else None
    stop = threading.Event()
    copied = CopiedNotes(notes, noted) if notes else None
    for each, days in ((store, settings.days), (copied, note_settings.days)):
        if each:
            threading.Thread(target=keep_purged, args=(each, days, stop), daemon=True).start()
    kept = "" if settings.enabled or not store else ", and what was collected before is deleted when its days are over"
    print(f"Collection is {'on' if settings.enabled else 'off'}{kept}.", file=sys.stderr)
    kept = "" if note_settings.enabled or not notes else ", and those sent before are deleted when their days are over"
    print(f"Notes are {'taken' if note_settings.enabled else 'not taken'}{kept}.", file=sys.stderr)
    try:
        uvicorn.run(
            create_app(store, settings, Levels.load(), notes=notes, note_settings=note_settings, limits=limits),
            host="127.0.0.1", port=args.port,
            proxy_headers=True, forwarded_allow_ips=settings.proxies, log_config=log_config(),
        )  # fmt: skip
    finally:
        stop.set()
        for each in (store, notes):
            if each:
                each.close()


if __name__ == "__main__":
    main()
