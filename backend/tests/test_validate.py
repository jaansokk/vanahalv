from annotation.validate import validate
from tests.conftest import SAMPLE_TEXT


def test_good_reading_passes_every_check(reading, tale):
    report = validate(reading, tale)
    assert report.schema_valid
    assert report.coverage_ok
    assert report.starts_found == report.episodes == 2
    assert (report.quotes, report.quotes_valid) == (3, 3)
    assert report.names_found == report.characters == 3
    assert any("taken as its title" in w for w in report.warnings)


def test_records_get_offsets_pages_and_roles(reading, tale):
    first, second = validate(reading, tale).records
    assert first["char_start"] == SAMPLE_TEXT.index("Elli üts")
    assert first["char_end"] == second["char_start"] == SAMPLE_TEXT.index("Sis tull")
    assert second["char_end"] == len(SAMPLE_TEXT.rstrip())
    assert (first["page"], second["page"]) == (11, 12)
    assert {c["seto_name"]: c["role"] for c in second["characters"]}["hiir"] == "helper"
    action = first["actions"][0]
    assert action["quote_valid"]
    assert SAMPLE_TEXT[action["char_start"] : action["char_end"]].startswith("Tütrik and'")


def test_quote_from_another_episode_is_not_valid(reading, tale):
    reading["episodes"][1]["actions"][0]["quote"] = "Hiir ütles"
    report = validate(reading, tale)
    assert (report.quotes_valid, report.quotes_elsewhere) == (2, 1)


def test_near_verbatim_and_invented_quotes_are_told_apart(reading, tale):
    reading["episodes"][1]["actions"][0]["quote"] = "Käsk kellä, helistä"  # accents and case differ
    reading["episodes"][1]["actions"][1]["quote"] = "kahr söi tütrikut ar'"
    report = validate(reading, tale)
    assert (report.quotes_valid, report.quotes_loose) == (1, 1)


def test_missing_start_quote_breaks_coverage(reading, tale):
    reading["episodes"][1]["start_quote"] = "Sis tull hunt"
    report = validate(reading, tale)
    assert not report.coverage_ok
    assert report.records[1]["char_start"] is None
    assert report.records[0]["char_end"] == len(SAMPLE_TEXT.rstrip())


def test_out_of_order_start_quote_is_not_found(reading, tale):
    episodes = reading["episodes"]
    episodes[0]["start_quote"], episodes[1]["start_quote"] = episodes[1]["start_quote"], episodes[0]["start_quote"]
    assert validate(reading, tale).starts_found == 1


def test_skipped_opening_is_uncovered(reading, tale):
    reading["episodes"][0]["start_quote"] = "Hiir ütles"
    report = validate(reading, tale)
    assert report.uncovered_prefix.endswith("Elli üts tütrik ja' hiir.")
    assert not report.coverage_ok


def test_invented_character_is_reported(reading, tale):
    reading["characters"].append({"id": "c4", "seto_name": "hunt", "gloss_en": "wolf", "kind": "animal"})
    report = validate(reading, tale)
    assert report.missing_names == ["hunt"]


def test_unknown_character_reference_is_an_error(reading, tale):
    reading["episodes"][0]["actions"][0]["agent"] = "c9"
    assert not validate(reading, tale).schema_valid


def test_schema_error_stops_validation(reading, tale):
    reading["episodes"][0]["actions"][0]["action"] = "dancing"
    report = validate(reading, tale)
    assert report.schema_errors and not report.records


def test_hook_count_is_a_warning(reading, tale):
    reading["episodes"][0]["hooks"] = ["Only one."]
    report = validate(reading, tale)
    assert report.schema_valid
    assert any("1 hooks" in w for w in report.warnings)


def test_v1_reading_is_detected_and_validated(reading_v1, tale):
    report = validate(reading_v1, tale)
    assert report.schema_version == "v1" and report.schema_valid
    assert (report.choices, report.choice_quotes_valid) == (1, 1)
    assert report.quotes == 3  # choice quotes are counted apart from action quotes
    first, second = report.records
    assert first["choices"][0]["quote_valid"] and first["setting"] == "house"
    assert second["items"][0]["function"] == "decoy" and "magic_objects" not in second


def test_v1_unknown_chooser_and_invented_item(reading_v1, tale):
    reading_v1["episodes"][0]["choices"][0]["chooser"] = "c9"
    reading_v1["episodes"][1]["items"][0]["seto_name"] = "sõrmus"
    report = validate(reading_v1, tale)
    assert any("chooser c9" in e for e in report.ref_errors)
    assert any("'sõrmus' not in text" in w for w in report.warnings)


def test_v1_schema_rejects_a_v0_style_hook(reading_v1, tale):
    reading_v1["episodes"][0]["hooks"][0] = "A plain string hook."
    assert validate(reading_v1, tale).schema_errors


def test_short_translation_and_long_hooks_are_counted(tale):
    from annotation.corpus import Tale

    seto = "VANA.\n\n" + "Elli üts tütrik ja' hiir. " * 10
    long_tale = Tale("mjp99998", seto, first_page=1)
    reading = {
        "characters": [{"id": "c1", "seto_name": "tütrik", "gloss_en": "girl", "kind": "human"}],
        "episodes": [
            {
                "start_quote": "Elli üts tütrik ja' hiir.",
                "translation_en": "A girl lived.",
                "summary_en": "A girl lives with a mouse.",
                "roles": [{"character": "c1", "role": "hero"}],
                "actions": [],
                "threat_en": None,
                "magic_objects": [],
                "outcome_en": "Nothing.",
                "hooks": ["A hero lives alone with a small helper in a quiet house far away.", "Short."],
            }
        ],
    }
    report = validate(reading, long_tale)
    assert report.short_translations == 1
    assert (report.hooks, report.long_hooks) == (2, 1)


def test_v2_reading_has_one_nullable_choice(reading_v2, tale):
    report = validate(reading_v2, tale)
    assert report.schema_version == "v2" and report.schema_valid
    assert (report.choices, report.choice_quotes_valid) == (1, 1)
    first, second = report.records
    assert len(first["choices"]) == 1 and second["choices"] == []


def test_v2_choice_may_not_use_other(reading_v2, tale):
    reading_v2["episodes"][0]["choice"]["alternative_action"] = "other"
    assert validate(reading_v2, tale).schema_errors


def test_v2_accepts_new_item_functions(reading_v2, tale):
    reading_v2["episodes"][1]["items"][0]["function"] = "container"
    assert validate(reading_v2, tale).schema_valid


def test_v3_reading_keeps_the_place_in_its_records(reading_v3, tale):
    report = validate(reading_v3, tale)
    assert report.schema_version == "v3" and report.schema_valid
    assert report.records[0]["place_en"] == "a girl's hut by the field"


def test_v3_schema_requires_a_place(reading_v3, tale):
    del reading_v3["episodes"][1]["place_en"]
    assert validate(reading_v3, tale).schema_errors
