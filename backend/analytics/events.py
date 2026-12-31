"""The events the game may send, and the check of each.

Every value is one of a list, a name that a level or the camp has (``levels.json``), a whole number
within bounds, or yes or no. The one exception is a phone's model, which its browser tells and nobody
can list: it is held to a few characters and to letters, digits and plain signs. So no words of a
player's, no place Elli stands at and nothing about who plays can be stored, even by mistake.

An event is ``{id, dream, page, n, at, time, build, level, revision, event, data}``:

- ``id`` is the event's own, made at random, so that a copy is known for one;
- ``dream`` is the dream's random ID, or null outside a dream. ``page`` is made anew at each page load,
  and ``n`` counts its events from 0;
- ``at`` is milliseconds since the page loaded, by a clock that nobody can set, and ``time`` is the
  device's own time;
- ``build`` is the game's release. ``level`` and ``revision`` say which level it was, and are null at the camp.
"""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

VERSION = 1

LEVELS_PATH = Path(__file__).resolve().parent / "levels.json"

RANDOM_ID = re.compile(r"[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}")
BUILD = re.compile(r"dev|[0-9a-f]{7,40}")
MODEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9 ()+._/-]{0,39}")

DAY_MS = 86_400_000
#: How far ahead of the server a device's clock may be, and how old an event may be: the game keeps one for a week.
AHEAD = timedelta(days=1)
OLDEST = timedelta(days=8)

#: Up to how many milliseconds each of a sample's counters takes a frame. The last counter takes the rest.
FRAME_EDGES = (17, 21, 26, 34, 51, 101)

#: ``loading`` lasts from a playthrough's beginning until the level is there to be seen.
HOLDS = ("menu", "hidden", "presentation", "moment", "reading", "loading")
FAILURES = ("slip", "capture", "consequence", "dead-end")


@dataclass(frozen=True)
class Levels:
    """What each level has, by its ID, and the names of the paths and the tellings a dream goes through."""

    paths: frozenset[str] = frozenset()
    tellings: frozenset[str] = frozenset()
    levels: Mapping[str, Mapping[str, Any]] = field(default_factory=dict)

    @classmethod
    def load(cls, path: Path = LEVELS_PATH) -> Levels:
        raw = json.loads(path.read_text(encoding="utf-8"))
        return cls(frozenset(raw["paths"]), frozenset(raw["tellings"]), raw["levels"])

    def has(self, level: str | None, kind: str, name: str) -> bool:
        if kind == "paths":
            return name in self.paths
        if kind == "tellings":
            return name in self.tellings
        own = self.levels.get(level or "")
        if own is None:
            return False
        if kind == "acts" and name.startswith("put:"):
            # What can be picked up can be put down.
            return f"take:{name.removeprefix('put:')}" in own["acts"]
        if kind == "any":
            return any(name in own[k] for k in own if k not in ("revision", "required"))
        return name in own[kind]


class Prop:
    """A value an event carries. ``error`` says why one doesn't fit, or None."""

    optional = False

    def error(self, value: Any, level: str | None, levels: Levels) -> str | None:
        raise NotImplementedError


@dataclass(frozen=True)
class OneOf(Prop):
    values: tuple[Any, ...]
    optional: bool = False

    def error(self, value: Any, level: str | None, levels: Levels) -> str | None:
        # 1 == True in Python, so the kind has to match as well.
        return None if any(value == v and type(value) is type(v) for v in self.values) else "not in the list"


@dataclass(frozen=True)
class Whole(Prop):
    most: int
    least: int = 0
    optional: bool = False

    def error(self, value: Any, level: str | None, levels: Levels) -> str | None:
        return None if type(value) is int and self.least <= value <= self.most else "not a whole number within bounds"


@dataclass(frozen=True)
class Name(Prop):
    """A name of something the level has, of a kind that ``levels.json`` lists."""

    kind: str
    optional: bool = False

    def error(self, value: Any, level: str | None, levels: Levels) -> str | None:
        return None if isinstance(value, str) and levels.has(level, self.kind, value) else "not a name the game has"


@dataclass(frozen=True)
class Model(Prop):
    optional: bool = True

    def error(self, value: Any, level: str | None, levels: Levels) -> str | None:
        return None if isinstance(value, str) and MODEL.fullmatch(value) else "not a model"


@dataclass(frozen=True)
class Counts(Prop):
    """How many frames each counter took."""

    optional: bool = False

    def error(self, value: Any, level: str | None, levels: Levels) -> str | None:
        fits = isinstance(value, list) and len(value) == len(FRAME_EDGES) + 1
        return None if fits and all(type(n) is int and 0 <= n <= 100_000 for n in value) else "not a frame sample"


YES_OR_NO = OneOf((True, False))
PATH = Name("paths")
IN_DREAM = {"path": PATH, "telling": Name("tellings"), "place": Whole(100)}
CHECKPOINT = Name("checkpoints")
OBJECTIVE = Name("encounters", optional=True)

#: What each event carries. ``at_camp`` ones come from the camp too, and the others only from a level.
EVENTS: dict[str, dict[str, Prop]] = {
    # The page loaded, or the player said yes on it, and on what.
    "page": {
        "screen": OneOf(("camp", "level")),
        "touch": YES_OR_NO,
        "language": OneOf(("en", "et", "seto")),
        "system": OneOf(("ios", "android", "mac", "windows", "linux", "other")),
        "browser": OneOf(("safari", "chrome", "edge", "firefox", "samsung", "other")),
        "model": Model(),
        "width": Whole(20_000),
        "height": Whole(20_000),
        "ratio": Whole(1_000),  # the pixel ratio, times 100
    },
    # The dream, as src/lib/journey/dream.ts tells it.
    "dream-began": {"path": PATH},
    "dream-left": {"path": PATH},
    "dream-ended": {"path": PATH},
    "level-began": IN_DREAM,
    "level-ended": IN_DREAM,
    # Play, as src/lib/level/lifecycle.ts tells it. ``joined`` is a playthrough under way as the player said yes.
    "begin": {
        "how": OneOf(("new", "resumed", "joined")),
        "checkpoint": CHECKPOINT,
        "objective": OBJECTIVE,
        "ending": Name("endings", optional=True),
    },
    "hold": {"why": OneOf(HOLDS)},
    "release": {"why": OneOf(HOLDS)},
    "checkpoint": {"checkpoint": CHECKPOINT, "objective": OBJECTIVE},
    "entered": {"encounter": Name("encounters")},
    "moved": {"from": Name("locations"), "to": Name("locations")},
    "solved": {"id": Name("any"), "objective": OBJECTIVE},
    "failed": {
        "by": Name("any"),
        "as": OneOf(FAILURES),
        "repeat": YES_OR_NO,
        "encounter": Name("encounters", optional=True),
        "checkpoint": CHECKPOINT,
        "objective": OBJECTIVE,
    },
    "returned": {"checkpoint": CHECKPOINT, "objective": OBJECTIVE},
    "ended": {"ending": Name("endings")},
    # What the player could do and did. An offer is told once in a page load.
    "offered": {"act": Name("acts")},
    "acted": {"act": Name("acts")},
    "arrived": {"arrival": Name("arrivals")},
    # What set a moment off is an act, an arrival or something that fails an attempt.
    "staged": {"moment": Name("moments"), "by": Name("any")},
    # Frame times in a location: from its first second, or once a minute has been played in it.
    "frames": {
        "location": Name("locations"),
        "after": OneOf((0, 60)),
        "ms": Whole(60_000, least=1),
        "counts": Counts(),
        "worst": Whole(60_000),
    },
    # How many events the device had to let go.
    "lost": {"count": Whole(1_000_000)},
}

#: The events that need no level.
AT_CAMP = {"page", "dream-began", "dream-left", "dream-ended", "lost"}

ENVELOPE = ("id", "dream", "page", "n", "at", "time", "build", "level", "revision", "event", "data")


def parse_time(value: str) -> datetime:
    moment = datetime.fromisoformat(value)
    if moment.tzinfo is None:
        raise ValueError("a time needs its offset")
    return moment


def problem(event: Any, now: datetime, levels: Levels) -> str | None:
    """Why ``event`` is refused, or None when it may be stored."""
    if not isinstance(event, dict) or set(event) != set(ENVELOPE):
        return "envelope"
    for key in ("id", "page"):
        if not isinstance(event[key], str) or not RANDOM_ID.fullmatch(event[key]):
            return key
    if event["dream"] is not None and not (isinstance(event["dream"], str) and RANDOM_ID.fullmatch(event["dream"])):
        return "dream"
    if type(event["n"]) is not int or not 0 <= event["n"] <= 1_000_000:
        return "n"
    if type(event["at"]) is not int or not 0 <= event["at"] <= 8 * DAY_MS:
        return "at"
    if not isinstance(event["build"], str) or not BUILD.fullmatch(event["build"]):
        return "build"
    try:
        time = parse_time(event["time"])
    except (TypeError, ValueError):
        return "time"
    if time > now + AHEAD:
        return "time: ahead"
    if time < now - OLDEST:
        return "time: old"
    name, data, level = event["event"], event["data"], event["level"]
    props = EVENTS.get(name) if isinstance(name, str) else None
    if props is None:
        return "event"
    if level is None:
        if name not in AT_CAMP or event["revision"] is not None:
            return "level"
    elif (
        not isinstance(level, str)
        or level not in levels.levels
        or type(event["revision"]) is not int
        or not 0 <= event["revision"] <= 100_000
    ):
        return "level"
    if not isinstance(data, dict) or not set(data) <= set(props):
        return "data"
    for key, prop in props.items():
        if data.get(key) is None:
            if not prop.optional:
                return f"data.{key}: missing"
        elif error := prop.error(data[key], level, levels):
            return f"data.{key}: {error}"
    return None
