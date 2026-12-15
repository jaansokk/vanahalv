"""Tests for the episode index store. The records come from the invented sample tale."""

import copy
import json
import sqlite3

import pytest

from annotation.corpus import Tale
from annotation.validate import validate
from search.engine import Store
from search.index_store import (
    VOCABULARIES,
    RecordError,
    build,
    check_run,
    coverage,
    facets_of,
    recorded_run,
    template_for,
)
from tests.conftest import SAMPLE_READING, SAMPLE_TEXT, to_v1, to_v2, to_v3


def sample_records(record_id="mjp99999"):
    """Two v3 episode records: an exchange with a choice, and a hide with a decoy bell."""
    reading = to_v3(to_v2(to_v1(copy.deepcopy(SAMPLE_READING))))
    reading["episodes"][1]["mechanic"] = "hide"
    reading["episodes"][1]["setting"] = "yard"
    report = validate(reading, Tale(record_id, SAMPLE_TEXT, first_page=11))
    assert not report.schema_errors
    return report.records


def write_run(run_dir, tales):
    run_dir.mkdir(parents=True, exist_ok=True)
    for record_id, records in tales.items():
        lines = [json.dumps(r, ensure_ascii=False) for r in records]
        (run_dir / f"{record_id}.records.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")


@pytest.fixture
def run_dir(tmp_path):
    path = tmp_path / "runs" / "test-run"
    write_run(path, {"mjp99998": sample_records("mjp99998"), "mjp99999": sample_records("mjp99999")})
    return path


def forget_run(db):
    """Make a store like the ones built before stores recorded their run."""
    connection = sqlite3.connect(db)
    connection.execute("DROP TABLE meta")
    connection.close()


def rows(db, sql):
    connection = sqlite3.connect(db)
    try:
        return connection.execute(sql).fetchall()
    finally:
        connection.close()


def test_build_loads_one_row_per_record_line(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    assert build(run_dir, db) == 4
    assert rows(db, "SELECT record_id, episode FROM episodes ORDER BY 1, 2") == [
        ("mjp99998", 1),
        ("mjp99998", 2),
        ("mjp99999", 1),
        ("mjp99999", 2),
    ]


def test_episode_row_keeps_offsets_page_place_and_choice(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    (row,) = rows(
        db, "SELECT char_start, char_end, page, place_en, choice FROM episodes WHERE record_id='mjp99999' AND episode=1"
    )
    char_start, char_end, page, place_en, choice = row
    assert SAMPLE_TEXT[char_start:].startswith("Elli üts tütrik")
    assert char_end > char_start
    assert page == 11
    assert place_en == "a girl's hut by the field"
    assert json.loads(choice)["chosen_action"] == "kindness"


def test_templates_follow_the_spec():
    exchange, hide = sample_records()
    assert template_for(exchange) == "exchange"
    assert template_for(hide) == "decoy"
    hide["items"] = []
    assert template_for(hide) == "hide"
    hide["mechanic"] = "chase"
    assert template_for(hide) is None


def test_facets_hold_roles_actions_items_choice_and_hooks():
    exchange, hide = sample_records()
    assert {("choice_chosen", "kindness"), ("choice_alternative", "refusal"), ("template", "exchange")} <= facets_of(
        exchange
    )
    assert {("item_function", "decoy"), ("action", "substitution"), ("role", "antagonist")} <= facets_of(hide)
    assert {("hook_action", "substitution"), ("hook_role", "helper"), ("kind", "animal")} <= facets_of(hide)


def test_every_stored_facet_value_is_in_the_schema_vocabulary(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    stored = rows(db, "SELECT facet, value FROM facets")
    assert stored
    for facet, value in stored:
        assert value in VOCABULARIES[facet], (facet, value)


def test_vocabularies_are_the_latest_schema_lists():
    assert {"container", "clothing", "material"} <= VOCABULARIES["item_function"]
    assert "rival" in VOCABULARIES["role"]
    assert "other" in VOCABULARIES["setting"] and "underworld" in VOCABULARIES["setting"]
    assert len(VOCABULARIES["action"]) == 33


def test_newer_item_functions_are_stored(tmp_path):
    records = sample_records()
    records[1]["items"][0]["function"] = "container"
    write_run(tmp_path / "run", {"mjp99999": records})
    build(tmp_path / "run", tmp_path / "index.sqlite")
    assert ("item_function", "container") in rows(tmp_path / "index.sqlite", "SELECT facet, value FROM facets")


def test_truncated_json_line_names_its_file_and_line(run_dir, tmp_path):
    path = run_dir / "mjp99999.records.jsonl"
    path.write_text(path.read_text(encoding="utf-8") + '{"record_id": "mjp99999", "epis', encoding="utf-8")
    with pytest.raises(RecordError, match=r"mjp99999\.records\.jsonl:3: not valid JSON"):
        build(run_dir, tmp_path / "index.sqlite")


def test_coverage_of_a_missing_store_creates_nothing(tmp_path):
    with pytest.raises(FileNotFoundError):
        coverage(tmp_path / "missing.sqlite")
    assert not (tmp_path / "missing.sqlite").exists()


def test_rebuild_gives_the_same_store_and_picks_up_new_tales(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    first = rows(db, "SELECT * FROM facets ORDER BY 1, 2, 3, 4")
    build(run_dir, db)
    assert rows(db, "SELECT * FROM facets ORDER BY 1, 2, 3, 4") == first
    write_run(run_dir, {"mjp99997": sample_records("mjp99997")})
    assert build(run_dir, db) == 6


def test_unknown_value_fails_with_file_and_line_and_keeps_the_old_store(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    bad = sample_records("mjp99996")
    bad[1]["items"][0]["function"] = "teleporter"
    write_run(run_dir, {"mjp99996": bad})
    with pytest.raises(RecordError, match=r"mjp99996\.records\.jsonl:2: .*item_function 'teleporter'"):
        build(run_dir, db)
    assert rows(db, "SELECT COUNT(*) FROM episodes") == [(4,)]
    assert not db.with_name(db.name + ".tmp").exists()


def test_v0_records_are_refused(run_dir, tmp_path):
    old = sample_records("mjp99995")
    old[0]["schema_version"] = "v0"
    write_run(run_dir, {"mjp99995": old})
    with pytest.raises(RecordError, match="need v1 or later"):
        build(run_dir, tmp_path / "index.sqlite")


def test_empty_run_is_an_error(tmp_path):
    (tmp_path / "empty").mkdir()
    with pytest.raises(FileNotFoundError):
        build(tmp_path / "empty", tmp_path / "index.sqlite")


def test_coverage_counts_episodes_by_mechanic_and_template(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    report = coverage(db)
    assert report["tales"] == 2
    assert report["episodes"] == 4
    assert report["with_choice"] == 2
    assert report["tales_with_template"] == 2
    assert report["by_mechanic"] == {"exchange": 2, "hide": 2}
    assert report["by_template"] == {"decoy": 2, "exchange": 2}
    assert report["by_setting"] == {"house": 2, "yard": 2}


def test_build_records_the_run_and_a_rebuild_replaces_it(run_dir, tmp_path, capsys):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    assert recorded_run(db) == "test-run"
    check_run(db, run_dir)
    other = tmp_path / "runs" / "other-run"
    write_run(other, {"mjp99999": sample_records("mjp99999")})
    build(other, db)
    assert recorded_run(db) == "other-run"
    check_run(db, other)
    assert capsys.readouterr() == ("", "")


def test_a_store_of_another_run_is_refused_with_both_names_and_the_command(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    with pytest.raises(SystemExit) as refused:
        check_run(db, tmp_path / "runs" / "other-run")
    message = str(refused.value)
    assert "built from run test-run, not from the selected run other-run" in message
    assert message.endswith(f"uv run python -m search.index_store build --run other-run --db {db}")


def test_a_store_without_a_recorded_run_gets_a_warning_on_stderr(run_dir, tmp_path, capsys):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    forget_run(db)
    assert recorded_run(db) is None
    check_run(db, run_dir)
    out, err = capsys.readouterr()
    assert out == "" and err.startswith("warning: ") and "build --run test-run" in err


def test_checking_the_run_of_a_missing_store_creates_nothing(run_dir, tmp_path):
    with pytest.raises(FileNotFoundError):
        check_run(tmp_path / "missing.sqlite", run_dir)
    assert not (tmp_path / "missing.sqlite").exists()


def test_the_recorded_run_leaves_the_store_digest_unchanged(run_dir, tmp_path):
    """Cached graphs and session logs name the digest, so it must depend on the episodes alone."""
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    digest = Store.load(db).digest
    forget_run(db)
    assert Store.load(db).digest == digest
    build(run_dir.rename(run_dir.with_name("renamed-run")), db)
    assert recorded_run(db) == "renamed-run" and Store.load(db).digest == digest
