"""How a setting is read from the environment, for the events and for the notes alike."""

from __future__ import annotations

from collections.abc import Mapping


def switched_on(env: Mapping[str, str], name: str) -> bool:
    """Whether a switch is on. Not set, it is off. Raises ValueError for what is neither 1 nor 0."""
    value = env.get(name, "").strip().lower()
    if value not in ("", "0", "false", "no", "1", "true", "yes"):
        raise ValueError(f"{name} must be 1 or 0, not {value!r}")
    return value in ("1", "true", "yes")


def whole(env: Mapping[str, str], name: str, default: int) -> int:
    """A whole number, 1 or more. Raises ValueError for anything else."""
    value = env.get(name, "").strip()
    if not value:
        return default
    if not (value.isascii() and value.isdigit()) or int(value) < 1:
        raise ValueError(f"{name} must be a whole number, 1 or more, not {value!r}")
    return int(value)
