"""Player signals: record what the player does in a scene, and commit it at an exit.

A ``SceneSession`` follows one player through one scene
spec (``prototype/schemas/scene-spec.v1.schema.json``):

- ``pick`` records the option the player chose in an interaction. Picking another option in
  the same interaction replaces the first and counts as a retry, so only the last pick of each
  interaction emits its signals.
- ``open_exits`` lists the exits the picks have opened. An exit with no ``opened_by`` is
  always open.
- ``commit`` takes an exit and returns the commit a client sends
  (``prototype/schemas/signals.v1.schema.json``): the signals each picked option declares,
  in the order of the picks, then the telemetry (seconds in the scene and retries), then the
  exit signal. It builds on ``engine.commit_for``, checks the commit against the contract
  before returning it, and ends the scene.

The issue asks that any influence of telemetry be revealed in the next scene. The engine
gives telemetry no weight yet, so there is no influence to reveal: the scene spec's
``why.telemetry`` stays empty, and the card says so. Revealing an influence waits until the
engine has one.

The engine counts a facet value once, at its highest weight, so a value the player's own
choice shares with the exit appears on the card once, among the exit's facets.

The selection engine (``search/engine.py``) turns a commit into a query and weights it.
``thread_card`` writes that query as the text the player sees on the thread card: the exit's
facets first, since they lead, then what the player did. Telemetry has no influence on the
choice yet, so the card says it is recorded and doesn't steer.

These are Claude's assumptions on 30 November 2026, open to change: a retry is a changed pick
within an interaction, dwell time runs from the start of the scene to the exit, and the card's
wording. The session is in Python so the service behind the text client and the simulated
players can share it.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

from prototype.contract import scene_spec_errors, signal_errors
from search.engine import Query, Term, commit_for, query_from_commit

FACET_NAMES: dict[str, str] = {
    "action": "action",
    "role": "role",
    "item_function": "item",
    "setting": "setting",
    "mechanic": "mechanic",
}

TELEMETRY_NOTE = "Time in the scene and retries are recorded, but they don't steer the choice yet."


@dataclass
class SceneSession:
    """One player's way through one scene, up to the exit they take."""

    spec: dict[str, Any]
    session: str
    clock: Callable[[], float] = time.monotonic
    started: float = field(init=False)
    retries: int = field(init=False, default=0)
    ended: bool = field(init=False, default=False)
    _picks: dict[str, str] = field(init=False, default_factory=dict)
    _options: dict[str, tuple[str, dict[str, Any]]] = field(init=False, default_factory=dict)

    def __post_init__(self) -> None:
        errors = scene_spec_errors(self.spec)
        if errors:
            raise ValueError("invalid scene spec: " + "; ".join(errors))
        self._options = {
            option["id"]: (interaction["id"], option)
            for interaction in self.spec["interactions"]
            for option in interaction["options"]
        }
        self.started = self.clock()

    @property
    def picks(self) -> list[str]:
        """The option picked in each interaction, in the order of the picks."""
        return list(self._picks.values())

    def pick(self, option_id: str) -> None:
        """Record that the player chose an option. A changed pick in an interaction is a retry."""
        if self.ended:
            raise ValueError("the scene has ended: its exit was already taken")
        if option_id not in self._options:
            raise ValueError(f"no option {option_id!r} in scene {self.spec['id']!r}")
        interaction_id, _ = self._options[option_id]
        previous = self._picks.pop(interaction_id, None)
        if previous is not None and previous != option_id:
            self.retries += 1
        self._picks[interaction_id] = option_id

    def open_exits(self) -> list[dict[str, Any]]:
        """The exits the player can take now, in the scene spec's order."""
        picked = set(self._picks.values())
        return [exit_ for exit_ in self.spec["exits"] if not exit_["opened_by"] or picked & set(exit_["opened_by"])]

    def commit(self, exit_id: str, expectation: str | None = None, at: datetime | None = None) -> dict[str, Any]:
        """Take an exit and return the checked commit of the scene's signals. The scene then ends."""
        if self.ended:
            raise ValueError("the scene has ended: its exit was already taken")
        if at is not None and at.tzinfo is None:
            raise ValueError("at must carry a time zone")
        if exit_id not in {exit_["id"] for exit_ in self.open_exits()}:
            known = {exit_["id"] for exit_ in self.spec["exits"]}
            reason = "is not open yet" if exit_id in known else "is not in the scene"
            raise ValueError(f"exit {exit_id!r} {reason}")
        stamp = (at or datetime.now(UTC)).astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        commit = commit_for(self.spec, self.picks, exit_id, session=self.session, at=stamp)
        dwell = round(max(self.clock() - self.started, 0.0), 1)
        commit["signals"][-1:-1] = [
            {"kind": "telemetry", "metric": "dwell_seconds", "value": dwell, "about": None},
            {"kind": "telemetry", "metric": "retries", "value": self.retries, "about": None},
        ]
        text = (expectation or "").strip()
        commit["expectation"] = {"text": text} if text else None
        errors = signal_errors(commit, self.spec)
        if errors:
            raise ValueError("the commit breaks the contract: " + "; ".join(errors))
        self.ended = True
        return commit

    def query(self, commit: dict[str, Any]) -> Query:
        """The selection engine's query for a commit of this scene."""
        return query_from_commit(commit, self.spec)


def _term_text(term: Term) -> str:
    return f"{term.value.replace('_', ' ')} ({FACET_NAMES.get(term.facet, term.facet)})"


def _join(parts: list[str]) -> str:
    return parts[0] if len(parts) == 1 else f"{', '.join(parts[:-1])} and {parts[-1]}"


def thread_card(query: Query) -> str:
    """The query as the thread card shows it: the exit's facets first, then what the player did."""
    leading = [_term_text(term) for term in query.terms if term.leads]
    earlier = [_term_text(term) for term in query.terms if not term.leads]
    lines = []
    if leading:
        lines.append(f"Following: {_join(leading)}.")
    if earlier:
        lines.append(f"{'Also from' if leading else 'From'} what you did: {_join(earlier)}.")
    lines.append(TELEMETRY_NOTE)
    return " ".join(lines)
