"""Validate scene specs and player signals against the prototype's contract.

The contract is two JSON Schema files in ``schemas/``, written by hand so that the game's
own repository can use them as they are: the scene spec, and the signals a client commits
at an exit. The signals schema also holds the vocabularies, copied from the annotation
schema (``annotation/schema.py``), and the tests check that the copies match.

JSON Schema cannot check that IDs resolve, so ``reference_errors`` does: every slot, player,
subject and ``opened_by`` points to something in the spec, IDs are unique, and every quote
lies inside the episode and matches its Seto passage. Whether quotes match the tale itself,
and whether a composer's output is playable, is for the scene creator's validator. For a
commit, ``signal_errors`` checks that the exit signal comes last and names the exit taken,
and, given the scene spec, that every signal is one the spec declares, that a chosen option
opened the exit, and that the exit signal carries that exit's facets.

Offsets count code points after removing the byte-order mark and turning CRLF into LF, as
``annotation.corpus.read_text`` reads the tales.

Real scene specs and session logs quote the tales, so they go in ``local/``, which git
ignores. Jaan decided on 30 November 2026 that they live there rather than under dataset/.
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

PROTOTYPE_DIR = Path(__file__).resolve().parent
SCHEMA_DIR = PROTOTYPE_DIR / "schemas"
EXAMPLES_DIR = PROTOTYPE_DIR / "examples"
LOCAL_DIR = PROTOTYPE_DIR / "local"

SCENE_SPEC_SCHEMA = "scene-spec.v1.schema.json"
SIGNALS_SCHEMA = "signals.v1.schema.json"

TEMPLATE_SLOTS: dict[str, dict[str, str]] = {
    "exchange": {"giver": "character", "receiver": "character", "asked_item": "item"},
    "hide": {"hider": "character", "seeker": "character"},
    "decoy": {"protected": "character", "bearer": "character", "decoy": "item", "attacker": "character"},
}


def load_schema(name: str) -> dict[str, Any]:
    return json.loads((SCHEMA_DIR / name).read_text(encoding="utf-8"))


@cache
def _registry() -> Registry:
    resources = []
    for name in (SCENE_SPEC_SCHEMA, SIGNALS_SCHEMA):
        schema = load_schema(name)
        resources.append((schema["$id"], Resource.from_contents(schema)))
    return Registry().with_resources(resources)


@cache
def _validator(name: str) -> Draft202012Validator:
    return Draft202012Validator(load_schema(name), registry=_registry())


def _schema_errors(document: Any, name: str) -> list[str]:
    errors = sorted(_validator(name).iter_errors(document), key=lambda error: list(error.absolute_path))
    return [f"{'/'.join(map(str, error.absolute_path)) or '(root)'}: {error.message}" for error in errors]


def _offsets(span: dict[str, Any]) -> tuple[int, int]:
    """Return a span's offsets as integers. JSON Schema counts 169.0 as an integer, but Python cannot slice by it."""
    return int(span["char_start"]), int(span["char_end"])


def signal_errors(commit: Any, spec: dict[str, Any] | None = None) -> list[str]:
    """Return what is wrong with a commit of signals at an exit, or an empty list.

    Given the scene spec the commit was made in, it also checks the commit against it.
    """
    errors = _schema_errors(commit, SIGNALS_SCHEMA)
    if errors:
        return errors
    last = commit["signals"][-1]
    if last["kind"] != "exit":
        errors.append("signals: the exit signal must come last")
    exit_signal = next(signal for signal in commit["signals"] if signal["kind"] == "exit")
    if exit_signal["exit"] != commit["exit"]:
        errors.append(f"signals: the exit signal names {exit_signal['exit']!r}, but the commit {commit['exit']!r}")
    if spec is not None:
        errors += commit_spec_errors(commit, spec)
    return errors


def commit_spec_errors(commit: dict[str, Any], spec: dict[str, Any]) -> list[str]:
    """Check a valid commit against the scene spec it was made in: every signal is one the spec declares."""
    errors: list[str] = []
    if commit["scene"] != spec["id"]:
        errors.append(f"scene: the commit is for {commit['scene']!r}, not {spec['id']!r}")
    options = {
        (interaction["id"], option["id"]): option
        for interaction in spec["interactions"]
        for option in interaction["options"]
    }
    chosen: set[str] = set()
    for i, signal in enumerate(commit["signals"]):
        if signal["kind"] in ("choice", "item", "character"):
            option = options.get((signal["interaction"], signal["option"]))
            declared = {key: signal[key] for key in ("kind", "facets", "about")}
            if option is None:
                errors.append(f"signals/{i}: no option {signal['option']!r} in interaction {signal['interaction']!r}")
            elif declared not in option["signals"]:
                errors.append(f"signals/{i}: option {signal['option']!r} declares no such signal")
            else:
                chosen.add(signal["option"])
    exits = {exit_["id"]: exit_ for exit_ in spec["exits"]}
    exit_ = exits.get(commit["exit"])
    if exit_ is None:
        errors.append(f"exit: no exit {commit['exit']!r} in the scene")
        return errors
    if exit_["opened_by"] and not chosen & set(exit_["opened_by"]):
        errors.append(f"exit: no chosen option opens {exit_['id']!r}")
    exit_signal = next(signal for signal in commit["signals"] if signal["kind"] == "exit")
    if exit_signal["facets"] != exit_["facets"]:
        errors.append(f"signals: the exit signal's facets differ from those of {exit_['id']!r} in the scene")
    return errors


def scene_spec_errors(spec: Any) -> list[str]:
    """Return what is wrong with a scene spec, or an empty list. References are checked only on a valid schema."""
    errors = _schema_errors(spec, SCENE_SPEC_SCHEMA)
    return errors or reference_errors(spec)


def reference_errors(spec: dict[str, Any]) -> list[str]:
    """Check what a schema cannot: that IDs are unique and resolve, and that quotes fit the passage."""
    errors: list[str] = []
    characters = {character["id"] for character in spec["cast"]}
    items = {item["id"] for item in spec["items"]}
    options = [option["id"] for interaction in spec["interactions"] for option in interaction["options"]]
    ids = [
        *[character["id"] for character in spec["cast"]],
        *[item["id"] for item in spec["items"]],
        *[interaction["id"] for interaction in spec["interactions"]],
        *options,
        *[exit_["id"] for exit_ in spec["exits"]],
    ]
    errors += [f"id {id_!r} is used more than once" for id_ in sorted({i for i in ids if ids.count(i) > 1})]

    known = {"character": characters, "item": items}

    def check(subject: dict[str, str] | None, where: str) -> None:
        if subject is None:
            return
        ((kind, id_),) = subject.items()
        if id_ not in known[kind]:
            errors.append(f"{where}: no {kind} {id_!r}")

    if spec["player"] not in characters:
        errors.append(f"player: no character {spec['player']!r}")
    for slot, kind in TEMPLATE_SLOTS[spec["template"]].items():
        if spec["slots"].get(slot) is not None:
            check({kind: spec["slots"][slot]}, f"slots/{slot}")

    episode = spec["episode"]
    episode_start, episode_end = _offsets(episode)
    if episode_end <= episode_start:
        errors.append("episode: char_end must come after char_start")
    elif len(episode["seto"]) != episode_end - episode_start:
        errors.append("episode/seto: its length differs from its offsets")

    def check_quote(quote: dict[str, Any] | None, where: str) -> None:
        if quote is None:
            return
        start, end = _offsets(quote)
        if not episode_start <= start < end <= episode_end:
            errors.append(f"{where}: the quote lies outside the episode")
        elif episode["seto"][start - episode_start : end - episode_start] != quote["text"]:
            errors.append(f"{where}: the quote differs from the Seto passage at its offsets")

    for i, interaction in enumerate(spec["interactions"]):
        check(interaction["with"], f"interactions/{i}/with")
        for j, option in enumerate(interaction["options"]):
            check_quote(option["quote"], f"interactions/{i}/options/{j}/quote")
            for k, signal in enumerate(option["signals"]):
                check(signal["about"], f"interactions/{i}/options/{j}/signals/{k}/about")

    for i, exit_ in enumerate(spec["exits"]):
        check(exit_["follows"], f"exits/{i}/follows")
        errors += [f"exits/{i}/opened_by: no option {id_!r}" for id_ in exit_["opened_by"] if id_ not in options]
        errors += [
            f"exits/{i}/facets/{j}: from_episode {facet['from_episode']} is later than this episode"
            for j, facet in enumerate(exit_["facets"])
            if facet["from_episode"] > episode["episode"]
        ]

    if spec["why"] is not None:
        for i, match in enumerate(spec["why"]["matches"]):
            check_quote(match["quote"], f"why/matches/{i}/quote")
    return errors
