"""Corrections to the annotation records, kept apart from the model's output.

Kaisa Langer reviews the corpus run in batches, and her feedback corrects the English of
some episodes: a mistranslated word, a character's gloss. Her corrections also recur in tales
she did not review, where they are applied by a model reading the Seto text. Both kinds live in
``dataset/en-annotation/corrections/*.jsonl``, one correction per line, and are applied when the
records are loaded, so the run's own files stay as the model wrote them.

A correction replaces every occurrence of ``old`` with ``new`` in one string field of a tale's
records::

    {"id": "b01-mjp01011-george", "run_id": "terra-medium-seto-v4", "record_id": "mjp01011",
     "episode": 1, "field": "translation_en", "old": "Pühä Juri", "new": "St George",
     "source": "kaisa", "note": "Püha Jüri = St George (batch 01)", "basis": null}

- ``episode`` is the episode number, or null for every episode of the tale where the field
  exists, as for a character's gloss, which each episode repeats.
- ``field`` is a dotted path. A list step is an index, or for characters their ID, so
  ``characters.c5.gloss_en``, ``items.0.gloss_en`` and ``hooks.1.text`` all work.
- ``source`` is ``kaisa`` for a correction Kaisa made, or ``model`` for one a model applied
  from her correction to another episode, with ``basis`` naming the correction it follows.
  Model-applied corrections are readings by a model, not reviewed by Kaisa.

A correction whose ``old`` text is not found raises an error naming it, so a tale that is
rerun, or a correction that no longer fits, is caught at load time rather than lost. Each
corrected record lists the IDs of its corrections under ``corrections``.

    uv run python -m annotation.corrections check [--run terra-medium-seto-v4]
"""

from __future__ import annotations

import argparse
import copy
import json
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

SOURCES = ("kaisa", "model")
FIELDS = ("id", "run_id", "record_id", "episode", "field", "old", "new", "source", "note", "basis")


class CorrectionError(ValueError):
    """A correction that cannot be read or applied, named by its ID."""


@dataclass(frozen=True)
class Correction:
    id: str
    run_id: str
    record_id: str
    episode: int | None
    field: str
    old: str
    new: str
    source: str
    note: str | None = None
    basis: str | None = None


def corrections_dir(run_dir: Path) -> Path:
    """Return the corrections folder of a run, ``<annotation dir>/corrections``."""
    return run_dir.parent.parent / "corrections"


def _parse(data: dict[str, Any], where: str) -> Correction:
    unknown = set(data) - set(FIELDS)
    missing = {"id", "run_id", "record_id", "episode", "field", "old", "new", "source"} - set(data)
    if unknown or missing:
        raise CorrectionError(f"{where}: unknown fields {sorted(unknown)}, missing fields {sorted(missing)}")
    correction = Correction(**data)
    if correction.source not in SOURCES:
        raise CorrectionError(f"{where}: {correction.id}: source must be one of {SOURCES}")
    if correction.source == "model" and not correction.basis:
        raise CorrectionError(f"{where}: {correction.id}: a model correction names its basis")
    if not correction.old or correction.old == correction.new:
        raise CorrectionError(f"{where}: {correction.id}: old must be non-empty and differ from new")
    if correction.episode is not None and not isinstance(correction.episode, int):
        raise CorrectionError(f"{where}: {correction.id}: episode must be a number or null")
    return correction


def load_corrections(directory: Path, run_id: str) -> dict[str, list[Correction]]:
    """Read every ``*.jsonl`` in ``directory`` and return the run's corrections by record ID."""
    found: dict[str, list[Correction]] = {}
    seen: dict[str, str] = {}
    if not directory.is_dir():
        return found
    for path in sorted(directory.glob("*.jsonl")):
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
            if not line.strip():
                continue
            where = f"{path.name}:{n}"
            try:
                correction = _parse(json.loads(line), where)
            except (json.JSONDecodeError, TypeError) as error:
                raise CorrectionError(f"{where}: {error}") from error
            if correction.id in seen:
                raise CorrectionError(f"{where}: {correction.id} is already defined at {seen[correction.id]}")
            seen[correction.id] = where
            if correction.run_id == run_id:
                found.setdefault(correction.record_id, []).append(correction)
    return found


def _container(record: dict[str, Any], path: list[str]) -> tuple[Any, str | int] | None:
    """Return the object holding the field at ``path`` and its key, or None if the path is absent."""
    node: Any = record
    for step in path[:-1]:
        if isinstance(node, dict):
            node = node.get(step)
        elif isinstance(node, list):
            if step.isdigit():
                node = node[int(step)] if int(step) < len(node) else None
            else:
                node = next((x for x in node if isinstance(x, dict) and x.get("id") == step), None)
        else:
            return None
        if node is None:
            return None
    last = path[-1]
    if isinstance(node, dict) and last in node:
        return node, last
    if isinstance(node, list) and last.isdigit() and int(last) < len(node):
        return node, int(last)
    return None


def apply_corrections(records: list[dict[str, Any]], corrections: list[Correction]) -> list[dict[str, Any]]:
    """Return copies of one tale's records with its corrections applied, in file order."""
    records = copy.deepcopy(records)
    for correction in corrections:
        targets = [r for r in records if correction.episode in (None, r["episode"])]
        if not targets:
            raise CorrectionError(f"{correction.id}: {correction.record_id} has no episode {correction.episode}")
        replaced = 0
        for record in targets:
            held = _container(record, correction.field.split("."))
            if held is None:
                continue
            node, key = held
            value = node[key]
            if value is None:
                continue
            if not isinstance(value, str):
                raise CorrectionError(f"{correction.id}: {correction.field} is not a text field")
            if correction.old in value:
                node[key] = value.replace(correction.old, correction.new)
                record.setdefault("corrections", []).append(correction.id)
                replaced += 1
        if not replaced:
            raise CorrectionError(
                f"{correction.id}: {correction.old!r} not found in {correction.field} of "
                f"{correction.record_id} episode {correction.episode if correction.episode is not None else 'any'}"
            )
    return records


def corrected(
    records: list[dict[str, Any]], record_id: str, corrections: dict[str, list[Correction]]
) -> list[dict[str, Any]]:
    """Apply a tale's corrections, if it has any, to its records."""
    return apply_corrections(records, corrections[record_id]) if record_id in corrections else records


def check(run_dir: Path, directory: Path | None = None) -> Counter[str]:
    """Apply every correction to the run's records and count them by source. Raises on any failure."""
    by_tale = load_corrections(directory or corrections_dir(run_dir), run_dir.name)
    counts: Counter[str] = Counter()
    for record_id, corrections in sorted(by_tale.items()):
        path = run_dir / f"{record_id}.records.jsonl"
        if not path.is_file():
            raise CorrectionError(f"{corrections[0].id}: no records for {record_id} in {run_dir}")
        lines = path.read_text(encoding="utf-8").splitlines()
        apply_corrections([json.loads(line) for line in lines if line.strip()], corrections)
        counts.update(c.source for c in corrections)
        counts["tales"] += 1
    return counts


def main(argv: list[str] | None = None) -> None:
    from annotation.run import CORPUS_RUNS_DIR

    parser = argparse.ArgumentParser(
        description="Corrections to the annotation records, kept apart from the model's output."
    )
    commands = parser.add_subparsers(dest="command", required=True)
    check_parser = commands.add_parser("check", help="apply every correction to the run and report")
    check_parser.add_argument("--run", default="terra-medium-seto-v4")
    args = parser.parse_args(argv)
    try:
        counts = check(CORPUS_RUNS_DIR / args.run)
    except CorrectionError as error:
        raise SystemExit(f"Correction does not apply: {error}") from error
    print(
        f"All corrections apply: {counts['kaisa']} by Kaisa, {counts['model']} model-applied, in {counts['tales']} tales"
    )


if __name__ == "__main__":
    main()
