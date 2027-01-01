"""Takes in what the game sends.

- ``GET /api/analytics`` says that events are taken. The game asks it before it asks the player.
- ``POST /api/analytics/events`` takes up to 100 events. Each is checked by itself, so one that
  doesn't fit costs only itself. The answer says for each, in order, ``ok``, ``copy``, ``forgotten``
  or ``refused: `` and why, and the game keeps none of them after that. A 429 or a 503 means later.
- ``DELETE /api/analytics/sessions/{id}`` deletes a dream's events, or a page load's outside a dream.
  Only the player's own device knows the random ID.

Switched off, which it is by default, it takes no events: the first two get 404, and the game records
nothing. What was collected before can still be deleted, and is once its days are over.
"""

from __future__ import annotations

import os
import sys
import time
from collections import Counter
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from analytics.events import RANDOM_ID, VERSION, Levels, problem
from analytics.store import Store, StoreFull
from service.limits import AddressLimits, Limits, Resting

MAX_BODY_BYTES = 64 * 1024
MAX_EVENTS = 100


@dataclass(frozen=True)
class Settings:
    """``ANALYTICS_`` and each name in capitals, read from the environment."""

    enabled: bool = False
    #: Where the events are kept. It has no default, so that nobody keeps them in a release's folder, which
    #: the next release leaves empty and a later one deletes.
    path: Path | None = None
    #: By the owner's decision of 31 December 2026, and as the question to the player says.
    days: int = 90
    most: int = 2_000_000
    #: The proxies believed about a visitor's address, separated by commas.
    proxies: str = "127.0.0.1"

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> Settings:
        env = os.environ if env is None else env

        def whole(name: str, default: int) -> int:
            value = env.get(name, "").strip()
            if not value:
                return default
            if not (value.isascii() and value.isdigit()) or int(value) < 1:
                raise ValueError(f"{name} must be a whole number, 1 or more, not {value!r}")
            return int(value)

        on = env.get("ANALYTICS_ENABLED", "").strip().lower()
        if on not in ("", "0", "false", "no", "1", "true", "yes"):
            raise ValueError(f"ANALYTICS_ENABLED must be 1 or 0, not {on!r}")
        enabled = on in ("1", "true", "yes")
        path = env.get("ANALYTICS_PATH", "").strip()
        if enabled and not path:
            raise ValueError(
                "ANALYTICS_PATH must say where the events are kept, outside the folder of any release, "
                "such as /var/lib/vanahalv-analytics/events.sqlite"
            )
        return cls(
            enabled=enabled,
            path=Path(path) if path else None,
            days=whole("ANALYTICS_DAYS", cls.days),
            most=whole("ANALYTICS_MOST", cls.most),
            proxies=env.get("ANALYTICS_PROXIES", "").strip() or cls.proxies,
        )


class Batch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: int
    events: list[Any] = Field(min_length=1, max_length=MAX_EVENTS)


def _now() -> datetime:
    return datetime.now(UTC)


def create_app(
    store: Store | None,
    settings: Settings,
    levels: Levels,
    *,
    now: Callable[[], datetime] = _now,
    limits: Limits | None = None,
    clock: Callable[[], float] = time.monotonic,
) -> FastAPI:
    app = FastAPI(title="Vanahalv analytics", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None)
    if store is None:
        return app
    addresses = AddressLimits(limits or Limits(), clock)

    async def count(request: Request) -> None:
        addresses.take("call", request.client.host if request.client else None)

    @app.exception_handler(Resting)
    async def resting(_: Request, error: Resting) -> JSONResponse:
        return JSONResponse({"detail": "too many calls"}, 429, {"Retry-After": str(error.seconds)})

    api = APIRouter(prefix="/api/analytics", dependencies=[Depends(count)], max_body_size=MAX_BODY_BYTES)

    def open_only() -> None:
        if not settings.enabled:
            raise HTTPException(404)

    @api.get("", dependencies=[Depends(open_only)])
    def status() -> dict[str, Any]:
        return {"on": True, "version": VERSION}

    @api.post("/events", dependencies=[Depends(open_only)])
    def take(batch: Batch) -> Any:
        if batch.version != VERSION:
            raise HTTPException(422, "another version")
        moment = now()
        problems = [problem(event, moment, levels) for event in batch.events]
        if refused := Counter(wrong for wrong in problems if wrong):
            # A reason names what the service expects, and nothing of what came.
            print("refused: " + ", ".join(f"{why} ({n})" for why, n in refused.items()), file=sys.stderr)
        fits = [event for event, wrong in zip(batch.events, problems, strict=True) if wrong is None]
        try:
            stored = iter(store.add(fits, moment, settings.most))
        except StoreFull:
            return JSONResponse({"detail": "full"}, 503, {"Retry-After": "3600"})
        return {"results": [next(stored) if wrong is None else f"refused: {wrong}" for wrong in problems]}

    @api.delete("/sessions/{session}")
    def forget(session: str) -> dict[str, int]:
        if not RANDOM_ID.fullmatch(session):
            raise HTTPException(422, "not a session")
        return {"deleted": store.forget(session, now())}

    app.include_router(api)
    return app
