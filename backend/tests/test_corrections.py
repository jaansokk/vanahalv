"""Tests for the corrections layer. The records come from the invented sample tale."""

import json
import sqlite3

import pytest

from annotation.corrections import CorrectionError, apply_corrections, check, corrections_dir, load_corrections
from scenes.source import read_tale_records
from search.index_store import RecordError, build
from tests.test_index_store import sample_records, write_run

RUN = "test-run"


def correction(**fields):
    base = {
        "id": "k1",
        "run_id": RUN,
        "record_id": "mjp99999",
        "episode": 1,
        "field": "translation_en",
        "old": "a mouse",
        "new": "a little mouse",
        "source": "kaisa",
        "note": "hiir = mouse",
        "basis": None,
    }
    return base | fields


def write_corrections(directory, *rows, name="kaisa.jsonl"):
    directory.mkdir(parents=True, exist_ok=True)
    (directory / name).write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")


@pytest.fixture
def run_dir(tmp_path):
    path = tmp_path / "runs" / RUN
    write_run(path, {"mjp99999": sample_records("mjp99999")})
    return path


def loaded(run_dir, *rows):
    write_corrections(corrections_dir(run_dir), *rows)
    return load_corrections(corrections_dir(run_dir), RUN)


def test_corrections_dir_sits_beside_runs(run_dir):
    assert corrections_dir(run_dir) == run_dir.parent.parent / "corrections"


def test_translation_is_corrected_and_the_record_lists_the_correction(run_dir):
    by_tale = loaded(run_dir, correction())
    records = apply_corrections(sample_records(), by_tale["mjp99999"])
    assert records[0]["translation_en"].startswith("There lived a girl and a little mouse.")
    assert records[0]["corrections"] == ["k1"]
    assert "corrections" not in records[1]


def test_original_records_are_left_unchanged(run_dir):
    original = sample_records()
    apply_corrections(original, loaded(run_dir, correction())["mjp99999"])
    assert "a little mouse" not in original[0]["translation_en"]


def test_character_gloss_is_corrected_in_every_episode(run_dir):
    row = correction(episode=None, field="characters.c2.gloss_en", old="mouse", new="little mouse")
    records = apply_corrections(sample_records(), loaded(run_dir, row)["mjp99999"])
    assert [next(c for c in r["characters"] if c["id"] == "c2")["gloss_en"] for r in records] == [
        "little mouse",
        "little mouse",
    ]


def test_list_steps_take_an_index(run_dir):
    row = correction(episode=2, field="items.0.gloss_en", old="bell", new="little bell")
    records = apply_corrections(sample_records(), loaded(run_dir, row)["mjp99999"])
    assert records[1]["items"][0]["gloss_en"] == "little bell"


def test_a_tale_wide_correction_skips_episodes_where_the_field_is_null(run_dir):
    row = correction(episode=None, field="threat_en", old="bear", new="big bear")
    records = apply_corrections(sample_records(), loaded(run_dir, row)["mjp99999"])
    assert records[0]["threat_en"] is None
    assert records[1]["threat_en"] == "The big bear will catch the girl."


def test_old_text_not_found_raises_with_the_id(run_dir):
    with pytest.raises(CorrectionError, match="k1"):
        apply_corrections(sample_records(), loaded(run_dir, correction(old="a goblin"))["mjp99999"])


def test_missing_episode_and_path_raise(run_dir):
    with pytest.raises(CorrectionError, match="no episode 9"):
        apply_corrections(sample_records(), loaded(run_dir, correction(episode=9))["mjp99999"])
    with pytest.raises(CorrectionError, match="not found"):
        row = correction(id="k2", field="characters.c9.gloss_en")
        apply_corrections(sample_records(), loaded(run_dir, row)["mjp99999"])


def test_other_runs_are_ignored(run_dir):
    assert loaded(run_dir, correction(run_id="another-run")) == {}


@pytest.mark.parametrize(
    "fields, message",
    [
        ({"source": "claude"}, "source"),
        ({"source": "model"}, "basis"),
        ({"new": "a mouse"}, "differ"),
        ({"surprise": 1}, "unknown"),
    ],
)
def test_invalid_corrections_are_refused(run_dir, fields, message):
    with pytest.raises(CorrectionError, match=message):
        loaded(run_dir, correction(**fields))


def test_duplicate_ids_are_refused(run_dir):
    with pytest.raises(CorrectionError, match="already defined"):
        loaded(run_dir, correction(), correction(old="a girl"))


def test_model_correction_with_basis_loads(run_dir):
    row = correction(id="m1", source="model", basis="k0")
    assert loaded(run_dir, row)["mjp99999"][0].basis == "k0"


def test_index_build_applies_corrections(run_dir, tmp_path):
    write_corrections(corrections_dir(run_dir), correction())
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    connection = sqlite3.connect(db)
    (text,) = connection.execute("SELECT translation_en FROM episodes WHERE episode = 1").fetchone()
    connection.close()
    assert "a little mouse" in text


def test_index_build_fails_on_a_stale_correction_and_keeps_the_old_store(run_dir, tmp_path):
    db = tmp_path / "index.sqlite"
    build(run_dir, db)
    write_corrections(corrections_dir(run_dir), correction(old="a goblin"))
    with pytest.raises(RecordError, match="k1"):
        build(run_dir, db)
    assert db.exists()


def test_index_build_fails_on_a_correction_for_a_missing_tale(run_dir, tmp_path):
    write_corrections(corrections_dir(run_dir), correction(record_id="mjp99998"))
    with pytest.raises(RecordError, match="mjp99998"):
        build(run_dir, tmp_path / "index.sqlite")


def test_scene_source_applies_corrections(run_dir):
    write_corrections(corrections_dir(run_dir), correction())
    assert "a little mouse" in read_tale_records(run_dir, "mjp99999")[0]["translation_en"]


def test_check_counts_by_source(run_dir):
    write_corrections(
        corrections_dir(run_dir),
        correction(),
        correction(id="m1", old="a girl", new="a maiden", source="model", basis="k1"),
    )
    counts = check(run_dir)
    assert (counts["kaisa"], counts["model"], counts["tales"]) == (1, 1, 1)
