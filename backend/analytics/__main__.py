"""Starts the service that takes in the game's events, on localhost.

    ANALYTICS_ENABLED=1 uv run python -m analytics [--port 8010]

It needs no tales, no index and no model. The settings are in ``analytics.app.Settings``. Events past
their days are deleted as it starts and once an hour.
"""

from __future__ import annotations

import argparse
import copy
import sys
import threading
from datetime import UTC, datetime
from typing import Any

import uvicorn
from uvicorn.config import LOGGING_CONFIG

from analytics.app import Settings, create_app
from analytics.events import Levels
from analytics.store import Store
from service.limits import Limits

HOUR = 3600


def log_config() -> dict[str, Any]:
    """Uvicorn's logging without visitors' addresses, and without a session's ID, which its deletion names."""
    config = copy.deepcopy(LOGGING_CONFIG)
    config["loggers"]["uvicorn.access"] = {"handlers": [], "level": "WARNING", "propagate": False}
    return config


def keep_purged(store: Store, days: int, stop: threading.Event) -> None:
    while True:
        store.purge(datetime.now(UTC), days)
        if stop.wait(HOUR):
            return


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Takes in what players of the 3D game do.")
    parser.add_argument("--port", type=int, default=8010)
    args = parser.parse_args(argv)
    try:
        settings, limits = Settings.from_env(), Limits.from_env()
    except ValueError as error:
        raise SystemExit(str(error)) from error
    store = Store(settings.path) if settings.enabled else None
    stop = threading.Event()
    if store:
        threading.Thread(target=keep_purged, args=(store, settings.days, stop), daemon=True).start()
    print(f"Collection is {'on' if store else 'off'}.", file=sys.stderr)
    try:
        uvicorn.run(
            create_app(store, settings, Levels.load(), limits=limits), host="127.0.0.1", port=args.port,
            proxy_headers=True, forwarded_allow_ips=settings.proxies, log_config=log_config(),
        )  # fmt: skip
    finally:
        stop.set()
        if store:
            store.close()


if __name__ == "__main__":
    main()
