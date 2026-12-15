"""The episode index store: one SQLite table of episodes, searchable by facet.

The store loads the episode records of an annotation
run, ``dataset/en-annotation/runs/<run>/<record_id>.records.jsonl``, which
``annotation/validate.py`` writes, and rebuilds the database from scratch each time, so it
picks up every tale the run has added.

Three tables:

- ``episodes``: one row per episode, keyed by record ID and episode number, with the
  offsets, page, setting, place, mechanic, template, texts, and the cast, actions, choice,
  items and hooks as JSON.
- ``facets``: one row per facet value of an episode, as (facet, value), indexed so the
  selection engine can filter and score episodes by exact match. Facets are ``role``,
  ``kind``, ``action``, ``choice_chosen``, ``choice_alternative``, ``item_function``,
  ``setting``, ``mechanic``, ``template``, ``hook_action`` and ``hook_role``.
- ``meta``: the name of the run the store was built from, under the key ``run``, so that
  ``check_run`` can refuse to pair the store with another run.

The run's corrections in ``dataset/en-annotation/corrections/``, from Kaisa Langer's review,
are applied to the records as they load, and the build fails if one no longer applies.

Every value is checked against the closed vocabularies of ``annotation/schema.py``, so the
store never holds a value the scene spec or signals could not name. Only records of schema
v1 or later are accepted, since v0 has no setting, mechanic or items.

The template follows the selection prototype spec: ``exchange`` for exchange episodes,
``decoy`` for hide episodes with a decoy item, ``hide`` for the other hide episodes, and
none for the rest, which the prototype leaves out.

The store holds tale texts and quotes, so it lives under ``dataset/``, outside git.

    uv run python -m search.index_store build [--run terra-medium-seto-v4]
    uv run python -m search.index_store coverage
"""

from __future__ import annotations

import argparse
import json
import os
import shlex
import sqlite3
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from annotation.corrections import CorrectionError, corrected, corrections_dir, load_corrections
from annotation.schema import ACTIONS, ITEM_FUNCTIONS_V2, KINDS, MECHANICS, ROLES_V1, SETTINGS_V2

RUNS_DIR = Path("dataset/en-annotation/runs")
DB_PATH = Path("dataset/en-annotation/index.sqlite")

VOCABULARIES: dict[str, frozenset[str]] = {
    "role": frozenset(ROLES_V1),
    "kind": frozenset(KINDS),
    "action": frozenset(ACTIONS),
    "choice_chosen": frozenset(ACTIONS),
    "choice_alternative": frozenset(ACTIONS),
    "item_function": frozenset(ITEM_FUNCTIONS_V2),
    "setting": frozenset(SETTINGS_V2),
    "mechanic": frozenset(MECHANICS),
    "template": frozenset({"exchange", "hide", "decoy"}),
    "hook_action": frozenset(ACTIONS),
    "hook_role": frozenset(ROLES_V1),
}

SCHEMA_SQL = """
CREATE TABLE episodes (
    record_id TEXT NOT NULL,
    episode INTEGER NOT NULL,
    schema_version TEXT NOT NULL,
    page INTEGER,
    char_start INTEGER,
    char_end INTEGER,
    setting TEXT NOT NULL,
    place_en TEXT,
    mechanic TEXT NOT NULL,
    template TEXT,
    start_quote TEXT NOT NULL,
    translation_en TEXT NOT NULL,
    summary_en TEXT NOT NULL,
    threat_en TEXT,
    outcome_en TEXT NOT NULL,
    characters TEXT NOT NULL,
    actions TEXT NOT NULL,
    choice TEXT,
    items TEXT NOT NULL,
    hooks TEXT NOT NULL,
    PRIMARY KEY (record_id, episode)
);
CREATE TABLE facets (
    record_id TEXT NOT NULL,
    episode INTEGER NOT NULL,
    facet TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (record_id, episode, facet, value),
    FOREIGN KEY (record_id, episode) REFERENCES episodes (record_id, episode)
);
CREATE TABLE meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE INDEX facets_by_value ON facets (facet, value);
CREATE INDEX episodes_by_template ON episodes (template);
"""

EPISODE_COLUMNS = 20


class RecordError(ValueError):
    """A record that does not fit the store, with the file and line it came from."""


def template_for(record: dict[str, Any]) -> str | None:
    """Return the prototype template an episode plays with, or None if it has none."""
    if record["mechanic"] == "exchange":
        return "exchange"
    if record["mechanic"] == "hide":
        return "decoy" if any(item["function"] == "decoy" for item in record["items"]) else "hide"
    return None


def facets_of(record: dict[str, Any]) -> set[tuple[str, str]]:
    """Return an episode's facet values as (facet, value) pairs."""
    pairs = {("setting", record["setting"]), ("mechanic", record["mechanic"])}
    template = template_for(record)
    if template:
        pairs.add(("template", template))
    pairs |= {("role", c["role"]) for c in record["characters"]}
    pairs |= {("kind", c["kind"]) for c in record["characters"]}
    pairs |= {("action", a["action"]) for a in record["actions"]}
    pairs |= {("item_function", i["function"]) for i in record["items"]}
    for choice in record["choices"]:
        pairs.add(("choice_chosen", choice["chosen_action"]))
        pairs.add(("choice_alternative", choice["alternative_action"]))
    for hook in record["hooks"]:
        pairs |= {("hook_action", a) for a in hook["actions"]}
        pairs |= {("hook_role", r) for r in hook["roles"]}
    return pairs


def check_record(record: dict[str, Any], pairs: set[tuple[str, str]]) -> None:
    """Raise ValueError if a record is too old for the store or names a value outside the schema."""
    if record.get("schema_version") in (None, "v0"):
        raise ValueError(f"schema {record.get('schema_version')} has no scene fields; need v1 or later")
    if len(record["choices"]) > 1:
        raise ValueError(f"{len(record['choices'])} choices; the store keeps at most one")
    for facet, value in sorted(pairs):
        if value not in VOCABULARIES[facet]:
            raise ValueError(f"{facet} {value!r} is not in the annotation schema's vocabulary")


def read_records(run_dir: Path) -> Iterator[tuple[str, dict[str, Any]]]:
    """Yield each record of a run with its source, as ``file:line``, in record-ID order.

    The run's corrections, from ``annotation/corrections.py``, are applied to each tale's records.
    """
    files = sorted(run_dir.glob("*.records.jsonl"))
    if not files:
        raise FileNotFoundError(f"no *.records.jsonl in {run_dir}")
    try:
        pending = load_corrections(corrections_dir(run_dir), run_dir.name)
    except CorrectionError as error:
        raise RecordError(f"corrections: {error}") from error
    for path in files:
        sources: list[str] = []
        records: list[dict[str, Any]] = []
        with path.open(encoding="utf-8") as handle:
            for n, line in enumerate(handle, start=1):
                if not line.strip():
                    continue
                try:
                    records.append(json.loads(line))
                except json.JSONDecodeError as error:
                    raise RecordError(f"{path.name}:{n}: not valid JSON ({error.msg})") from error
                sources.append(f"{path.name}:{n}")
        record_id = path.name.removesuffix(".records.jsonl")
        try:
            records = corrected(records, record_id, pending)
        except CorrectionError as error:
            raise RecordError(f"{path.name}: correction {error}") from error
        pending.pop(record_id, None)
        yield from zip(sources, records)
    if pending:
        raise RecordError(f"corrections for tales not in {run_dir}: {', '.join(sorted(pending))}")


def _json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False)


def _row(record: dict[str, Any]) -> tuple[Any, ...]:
    choice = record["choices"][0] if record["choices"] else None
    return (
        record["record_id"],
        record["episode"],
        record["schema_version"],
        record["page"],
        record["char_start"],
        record["char_end"],
        record["setting"],
        record.get("place_en"),
        record["mechanic"],
        template_for(record),
        record["start_quote"],
        record["translation_en"],
        record["summary_en"],
        record["threat_en"],
        record["outcome_en"],
        _json(record["characters"]),
        _json(record["actions"]),
        _json(choice) if choice else None,
        _json(record["items"]),
        _json(record["hooks"]),
    )


def build(run_dir: Path, db_path: Path = DB_PATH) -> int:
    """Rebuild the store from a run's records and return the number of episodes.

    The database is written to a temporary file and moved into place only when every
    record has loaded, so a failed build leaves the previous store as it was.
    """
    db_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = db_path.with_name(db_path.name + ".tmp")
    tmp_path.unlink(missing_ok=True)
    connection = sqlite3.connect(tmp_path)
    count = 0
    try:
        connection.executescript(SCHEMA_SQL)
        connection.execute("INSERT INTO meta VALUES ('run', ?)", (run_dir.name,))
        insert = f"INSERT INTO episodes VALUES ({', '.join('?' * EPISODE_COLUMNS)})"
        for source, record in read_records(run_dir):
            try:
                pairs = facets_of(record)
                check_record(record, pairs)
                connection.execute(insert, _row(record))
            except (KeyError, TypeError, ValueError, sqlite3.IntegrityError) as error:
                raise RecordError(f"{source}: {type(error).__name__}: {error}") from error
            connection.executemany(
                "INSERT INTO facets VALUES (?, ?, ?, ?)",
                [(record["record_id"], record["episode"], facet, value) for facet, value in sorted(pairs)],
            )
            count += 1
        connection.commit()
    except BaseException:
        connection.close()
        tmp_path.unlink(missing_ok=True)
        raise
    connection.close()
    try:
        os.replace(tmp_path, db_path)
    except OSError:
        tmp_path.unlink(missing_ok=True)
        raise
    return count


def recorded_run(db_path: Path) -> str | None:
    """Return the name of the run a store was built from, or None if it was built before stores recorded it."""
    if not db_path.is_file():
        raise FileNotFoundError(f"no store at {db_path}; run: uv run python -m search.index_store build")
    connection = sqlite3.connect(db_path)
    try:
        if not connection.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").fetchone():
            return None
        row = connection.execute("SELECT value FROM meta WHERE key = 'run'").fetchone()
        return row[0] if row else None
    finally:
        connection.close()


def check_run(db_path: Path, run_dir: Path) -> None:
    """Exit if a store was built from another run than ``run_dir``, and warn on stderr if it doesn't say.

    Retrieval reads the store and the scenes read the run, so with two different runs the game would
    show another reading of an episode than the one it was chosen by.
    """
    command = ["uv", "run", "python", "-m", "search.index_store", "build", "--run", run_dir.name]
    if db_path != DB_PATH:
        command += ["--db", str(db_path)]
    built = recorded_run(db_path)
    if built is None:
        print(
            f"warning: the index {db_path} doesn't record its run, so it may not match {run_dir.name}. "
            f"To be sure, rebuild it: {shlex.join(command)}",
            file=sys.stderr,
        )
    elif built != run_dir.name:
        raise SystemExit(
            f"the index {db_path} was built from run {built}, not from the selected run {run_dir.name}. "
            f"To rebuild it for {run_dir.name}: {shlex.join(command)}"
        )


def coverage(db_path: Path = DB_PATH) -> dict[str, Any]:
    """Count the episodes the prototype can play, and the values it cannot use."""
    if not db_path.is_file():
        raise FileNotFoundError(f"no store at {db_path}; run the build command first")
    connection = sqlite3.connect(db_path)

    def one(sql: str) -> int:
        return connection.execute(sql).fetchone()[0]

    def counts(sql: str) -> dict[str, int]:
        return {str(key): n for key, n in connection.execute(sql)}

    try:
        return {
            "tales": one("SELECT COUNT(DISTINCT record_id) FROM episodes"),
            "episodes": one("SELECT COUNT(*) FROM episodes"),
            "unplaced": one("SELECT COUNT(*) FROM episodes WHERE char_start IS NULL"),
            "with_choice": one("SELECT COUNT(*) FROM episodes WHERE choice IS NOT NULL"),
            "tales_with_template": one("SELECT COUNT(DISTINCT record_id) FROM episodes WHERE template IS NOT NULL"),
            "by_mechanic": counts("SELECT mechanic, COUNT(*) FROM episodes GROUP BY 1 ORDER BY 2 DESC, 1"),
            "by_template": counts(
                "SELECT COALESCE(template, 'none'), COUNT(*) FROM episodes GROUP BY 1 ORDER BY 2 DESC, 1"
            ),
            "by_setting": counts("SELECT setting, COUNT(*) FROM episodes GROUP BY 1 ORDER BY 2 DESC, 1"),
            "other_by_facet": counts(
                "SELECT facet, COUNT(*) FROM facets WHERE value = 'other' GROUP BY 1 ORDER BY 2 DESC, 1"
            ),
        }
    finally:
        connection.close()


def _default_run() -> Path:
    runs = sorted(p for p in RUNS_DIR.iterdir() if p.is_dir()) if RUNS_DIR.is_dir() else []
    if len(runs) != 1:
        raise SystemExit(f"pass --run: found {len(runs)} runs in {RUNS_DIR}")
    return runs[0]


def _print_coverage(report: dict[str, Any]) -> None:
    for key, value in report.items():
        if isinstance(value, dict):
            print(f"{key}:")
            for name, n in value.items():
                print(f"  {name:<20} {n:>5}")
        else:
            print(f"{key:<22} {value:>5}")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="The episode index store of the selection prototype.")
    sub = parser.add_subparsers(dest="command", required=True)
    build_parser = sub.add_parser("build", help="rebuild the store from a run's records")
    build_parser.add_argument("--run", help=f"run name under {RUNS_DIR}, needed if there is more than one")
    build_parser.add_argument("--db", type=Path, default=DB_PATH)
    coverage_parser = sub.add_parser("coverage", help="count playable episodes per mechanic and template")
    coverage_parser.add_argument("--db", type=Path, default=DB_PATH)
    args = parser.parse_args(argv)
    if args.command == "build":
        run_dir = RUNS_DIR / args.run if args.run else _default_run()
        n = build(run_dir, args.db)
        print(f"{n} episodes from {run_dir} -> {args.db}\n")
    _print_coverage(coverage(args.db))


if __name__ == "__main__":
    main()
