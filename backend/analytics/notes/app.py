"""Takes in the notes players write.

- ``GET /api/notes`` says that notes are taken. The game asks it before it offers to take one.
- ``POST /api/notes`` takes one. The answer is ``ok``, or ``copy`` for one it has already. After a 429,
  a 503 or no answer the game keeps the words and tells the player.

Switched off, which it is by default, both get 404. What was sent before is deleted once its days are over.

A note names its level, ending and checkpoint by the shape of a name only, not by ``levels.json``: a
service older than the game mustn't refuse a person's words over a name it hasn't heard of.
"""

from __future__ import annotations

import os
import re
import sys
import unicodedata
from collections.abc import Callable, Coroutine, Mapping
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

from analytics.events import BUILD, RANDOM_ID
from analytics.notes.store import NoteStore
from analytics.settings import switched_on, whole
from analytics.store import StoreFull
from service.limits import AddressLimits, Limits

VERSION = 1
MAX_WORDS = 2000
#: A note of the longest words takes 24 KB at most, with each character written as two ``\uXXXX``.
MAX_BODY_BYTES = 32 * 1024

#: The shape of every ID in a level, as ``ID_PATTERN`` in src/lib/level/validate.ts has it.
NAME = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")
#: What else than a line feed ends a line, in text from other systems.
LINE_ENDS = re.compile("\r\n|[\r\x85\u2028\u2029]")


@dataclass(frozen=True)
class NoteSettings:
    """``NOTES_`` and each name in capitals, read from the environment. The proxies are ``ANALYTICS_PROXIES``."""

    enabled: bool = False
    #: Where the notes are kept. It has no default, for the reason the events' has none.
    path: Path | None = None
    #: A year, by the owner's decision of 2 January 2027.
    days: int = 365
    most: int = 20_000

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> NoteSettings:
        env = os.environ if env is None else env
        enabled = switched_on(env, "NOTES_ENABLED")
        path, events = env.get("NOTES_PATH", "").strip(), env.get("ANALYTICS_PATH", "").strip()
        if enabled and not path:
            raise ValueError(
                "NOTES_PATH must say where the notes are kept, outside the folder of any release, "
                "such as /var/lib/vanahalv-notes/notes.sqlite"
            )
        if path and events and Path(path).resolve() == Path(events).resolve():
            raise ValueError("NOTES_PATH must be another file than ANALYTICS_PATH")
        return cls(
            enabled=enabled,
            path=Path(path) if path else None,
            days=whole(env, "NOTES_DAYS", cls.days),
            most=whole(env, "NOTES_MOST", cls.most),
        )


# The check of a note


def cleaned(words: Any) -> Any:
    """Words as they are kept. One odd character costs only itself, not what a person has written.

    Line ends become line feeds and tabs spaces. Other control characters go, and so does half of a
    character that takes two in JavaScript, which is left when a browser cuts a text in its middle.
    """
    if not isinstance(words, str):
        return words
    words = LINE_ENDS.sub("\n", words).replace("\t", " ")
    return "".join(c for c in words if c == "\n" or unicodedata.category(c) not in ("Cc", "Cs")).strip()


def _like(pattern: re.Pattern[str]) -> AfterValidator:
    def check(value: str) -> str:
        if not pattern.fullmatch(value):
            raise ValueError("another shape")
        return value

    return AfterValidator(check)


Name = Annotated[str, Field(max_length=80), _like(NAME)]


class Note(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: Literal[1]
    #: Made at random for this note alone, so that a copy is known for one.
    id: Annotated[str, _like(RANDOM_ID)]
    words: Annotated[str, Field(min_length=1, max_length=MAX_WORDS), BeforeValidator(cleaned)]
    #: Where the form was opened.
    opened: Literal["ending", "tale", "menu"] = Field(alias="from")
    #: Null at the camp.
    level: Name | None
    ending: Name | None
    checkpoint: Name | None
    language: Literal["en", "et"]
    build: Annotated[str, _like(BUILD)]


FIELDS = tuple(field.alias or name for name, field in Note.model_fields.items())


def misfits(error: RequestValidationError) -> str:
    """Which of a note's fields don't fit. Any other that came is not named, since its name may be anything."""
    wrong = {part for each in error.errors() for part in each["loc"][1:2]}
    return ", ".join(name for name in FIELDS if name in wrong) or "not a note"


class NoteRoute(APIRoute):
    """Answers what doesn't fit with the fields' names alone. FastAPI would repeat what was sent, words and all."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handle = super().get_route_handler()

        async def answer(request: Request) -> Response:
            try:
                return await handle(request)
            except RequestValidationError as error:
                why = misfits(error)
                print(f"refused a note: {why}", file=sys.stderr)
                return JSONResponse({"detail": f"refused: {why}"}, 422)

        return answer


def note_routes(
    store: NoteStore,
    settings: NoteSettings,
    *,
    now: Callable[[], datetime],
    limits: Limits,
    clock: Callable[[], float],
) -> APIRouter:
    """The notes' routes, for an app that answers ``Resting`` with a 429."""
    # Counted apart from the events' calls, so that a busy game never costs a player their note, nor notes
    # the events. A page load only asks whether notes are taken, as often as it asks about the events. A
    # note is rare, so few are taken, and by the hour: enough for a class that plays behind one address,
    # and still one address would need two weeks to fill the store for everybody.
    addresses = AddressLimits(limits, clock)

    async def asked(request: Request) -> None:
        addresses.take("call", request.client.host if request.client else None)

    async def sent(request: Request) -> None:
        addresses.take("note", request.client.host if request.client else None)

    api = APIRouter(prefix="/api/notes", route_class=NoteRoute, max_body_size=MAX_BODY_BYTES)

    @api.get("", dependencies=[Depends(asked)])
    def status() -> dict[str, Any]:
        return {"on": True, "version": VERSION, "days": settings.days}

    @api.post("", dependencies=[Depends(sent)])
    def take(note: Note) -> Any:
        try:
            result = store.add(note.model_dump(by_alias=True, exclude={"version"}), now(), settings.most)
        except StoreFull:
            return JSONResponse({"detail": "full"}, 503, {"Retry-After": "3600"})
        return {"result": result}

    return api
