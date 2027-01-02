"""The limits that keep visitors from running up the model bill or filling the host.

- **A daily cap on model calls**, for the whole service: ``Budget`` counts them in a small file, so
  that a restart doesn't reset the count, and ``CappedModel`` makes no call past the cap. The game
  goes on without a model: composed scenes in the cache still play, others use the templates'
  default English, and the dream offers only its cards. The day is UTC's.
- **Limits for each visitor's address**, in ``AddressLimits``: new sessions, dream answers and the
  notes that ``analytics.notes`` takes an hour, and other calls a minute. Addresses stay in memory,
  and are never logged.
- **A limit on sessions in memory**, which ``service.game`` keeps: it drops the idle ones, and
  refuses new ones when it is full.

Past a limit the service answers 429 with ``Retry-After``, and a plain line that a client can show.

Each limit is a setting, ``LIMIT_`` and its name in ``Limits``, such as ``LIMIT_MODEL_CALLS_PER_DAY``,
read from the environment, then from ``.env``. The defaults are starting points, not measured.
"""

from __future__ import annotations

import ipaddress
import json
import math
import os
import sys
import threading
import time
from collections import deque
from collections.abc import Callable, Mapping
from dataclasses import dataclass, fields
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from prototype.contract import LOCAL_DIR
from scenes.composer import DOTENV, ChatModel, ComposerError, Reply, read_dotenv

CALLS_PATH = LOCAL_DIR / "model-calls.json"

HOUR = 3600.0
MINUTE = 60.0


@dataclass(frozen=True)
class Limits:
    model_calls_per_day: int = 1000
    sessions_per_hour: int = 20
    dream_answers_per_hour: int = 10
    calls_per_minute: int = 120
    sessions_in_memory: int = 500
    idle_hours: int = 6
    notes_per_hour: int = 60

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None, dotenv: Path | None = DOTENV) -> Limits:
        """Read the settings, with the defaults for those not set. Raises ValueError for one that isn't a number."""
        values = {**(read_dotenv(dotenv) if dotenv else {}), **(os.environ if env is None else env)}
        chosen = {}
        for field in fields(cls):
            name = f"LIMIT_{field.name.upper()}"
            value = values.get(name, "").strip()
            if not value:
                continue
            # With no idle time at all, a session would be gone by its next call.
            least = 1 if field.name == "idle_hours" else 0
            if not (value.isascii() and value.isdigit()) or int(value) < least:
                raise ValueError(f"{name} must be a whole number, {least} or more, not {value!r}")
            chosen[field.name] = int(value)
        return cls(**chosen)


DEFAULT_LIMITS = Limits()


# The daily cap on model calls


def _today() -> str:
    return datetime.now(UTC).date().isoformat()


class Budget:
    """The day's model calls, counted in a file. A call is counted before it is made, whether or not it succeeds."""

    def __init__(self, path: Path, cap: int, *, today: Callable[[], str] = _today) -> None:
        self.path = path
        self.cap = cap
        self._today = today
        self._lock = threading.Lock()
        self._day, self._calls = self._read()

    def _read(self) -> tuple[str, int]:
        try:
            saved = json.loads(self.path.read_text(encoding="utf-8"))
            day, calls = saved["day"], saved["calls"]
            if not isinstance(day, str) or type(calls) is not int or calls < 0:
                raise ValueError("it doesn't hold a day and a count")
        except FileNotFoundError:
            return self._today(), 0
        except (OSError, ValueError, KeyError, TypeError) as error:
            # A count that can't be read counts as used up, so that a damaged file doesn't lift the cap.
            print(f"warning: no model calls today, since {self.path} can't be read: {error}", file=sys.stderr)
            return self._today(), self.cap
        return day, calls

    def _made(self, day: str) -> int:
        return self._calls if self._day == day else 0

    @property
    def made(self) -> int:
        """The calls made today."""
        with self._lock:
            return self._made(self._today())

    @property
    def spent(self) -> bool:
        return self.made >= self.cap

    def take(self) -> bool:
        """Count one call, and say whether it may be made."""
        with self._lock:
            # Read once, so that a call made at midnight is counted on the day whose calls it uses.
            day = self._today()
            calls = self._made(day) + 1
            if calls > self.cap:
                return False
            try:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                saving = self.path.with_name(f"{self.path.name}.new")
                saving.write_text(json.dumps({"day": day, "calls": calls}) + "\n", encoding="utf-8")
                saving.replace(self.path)
            except OSError as error:
                # A restart would forget a call that isn't saved, so it isn't made.
                print(f"warning: no model call, since {self.path} can't be written: {error}", file=sys.stderr)
                return False
            self._day, self._calls = day, calls
            if calls == self.cap:
                print(f"the day's {self.cap} model calls are used up, until midnight UTC", file=sys.stderr)
            return True


class CappedModel:
    """A chat model that makes no call past the day's budget. The caller falls back, as when the API fails."""

    def __init__(self, model: ChatModel, budget: Budget) -> None:
        self.model = model
        self.budget = budget
        # The scene creator reads the response format from the model's configuration.
        self.config = getattr(model, "config", None)

    @property
    def name(self) -> str:
        return self.model.name

    @property
    def spent(self) -> bool:
        return self.budget.spent

    def complete(self, messages: list[dict[str, str]], schema: dict[str, Any]) -> Reply:
        if not self.budget.take():
            raise ComposerError("the day's model calls are used up")
        return self.model.complete(messages, schema)


# The limits for each visitor


class Resting(Exception):
    """A limit is reached. The message is for the player, and says when to come back."""

    def __init__(self, seconds: float, what: str = "The tales are resting. Come back") -> None:
        self.seconds = max(1, math.ceil(seconds))
        super().__init__(f"{what} {_when(self.seconds)}.")


def _when(seconds: int) -> str:
    minutes = math.ceil(seconds / 60)
    if minutes <= 1:
        return "in a minute"
    if minutes < 60:
        return f"in about {minutes} minutes"
    hours = math.ceil(minutes / 60)
    return "in about an hour" if hours == 1 else f"in about {hours} hours"


def visitor(host: str | None) -> str:
    """Whom an address counts as: itself, or for IPv6 its /64 network, since one visitor usually has all of it."""
    try:
        address = ipaddress.ip_address(host or "")
    except ValueError:
        return host or "unknown"
    if isinstance(address, ipaddress.IPv4Address):
        return str(address)
    if address.ipv4_mapped:
        return str(address.ipv4_mapped)
    return str(ipaddress.IPv6Network((int(address), 64), strict=False))


Kind = Literal["session", "dream", "note", "call"]


class AddressLimits:
    """Counts each visitor's calls of each kind over the last hour or minute. Refused calls don't count."""

    def __init__(self, limits: Limits, clock: Callable[[], float] = time.monotonic) -> None:
        self._limits: dict[Kind, tuple[int, float]] = {
            "session": (limits.sessions_per_hour, HOUR),
            "dream": (limits.dream_answers_per_hour, HOUR),
            "note": (limits.notes_per_hour, HOUR),
            "call": (limits.calls_per_minute, MINUTE),
        }
        self._clock = clock
        self._lock = threading.Lock()
        self._taken: dict[tuple[Kind, str], deque[float]] = {}
        self._swept = clock()

    def take(self, kind: Kind, host: str | None) -> None:
        """Count a call from an address. Raises Resting when the visitor has no more of them for now."""
        most, window = self._limits[kind]
        with self._lock:
            now = self._clock()
            self._sweep(now)
            taken = self._taken.setdefault((kind, visitor(host)), deque())
            while taken and now - taken[0] >= window:
                taken.popleft()
            if len(taken) >= most:
                wait = taken[0] + window - now if taken else window
                if kind == "dream":
                    raise Resting(wait, "The dream is resting. Choose a goal below, or come back")
                raise Resting(wait)
            taken.append(now)

    def _sweep(self, now: float) -> None:
        """Forget the visitors who have made no call that still counts, once a minute."""
        if now - self._swept < MINUTE:
            return
        self._swept = now
        for key, taken in list(self._taken.items()):
            if not taken or now - taken[-1] >= self._limits[key[0]][1]:
                del self._taken[key]
