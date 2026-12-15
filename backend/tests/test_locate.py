from annotation.locate import SourceIndex, normalise
from tests.conftest import SAMPLE_TEXT


def test_strict_match_skips_page_markers_and_maps_back_to_original_offsets():
    index = SourceIndex(SAMPLE_TEXT)
    span = index.find("hiirele leibä ja' hiir söi")
    assert span is not None
    assert SAMPLE_TEXT[span.start : span.end] == "hiirele leibä pag. 12. ja' hiir söi"


def test_strict_match_skips_bracketed_page_markers():
    index = SourceIndex(SAMPLE_TEXT)
    span = index.find("helist´ kellä ja' kahr")
    assert span is not None
    assert SAMPLE_TEXT[span.start : span.end] == "helist´ kellä [13] ja' kahr"


def test_strict_match_collapses_whitespace_and_unifies_typographic_apostrophes():
    index = SourceIndex(SAMPLE_TEXT)
    assert index.find("Elli  üts\ntütrik ja’ hiir.") is not None


def test_strict_match_keeps_case_accents_and_spelling():
    index = SourceIndex(SAMPLE_TEXT)
    assert index.find("elli üts tütrik") is None
    assert index.find("käsk' kellä") is None  # the text has the acute accent, not an apostrophe
    assert index.find("Tütrik and hiirele") is None


def test_loose_match_ignores_case_apostrophes_accents_and_punctuation():
    index = SourceIndex(SAMPLE_TEXT)
    assert index.find("elli üts tütrik ja hiir", loose=True) is not None
    assert index.find("käsk kellä helistä", loose=True) is not None
    assert index.find("Hiir ütles Ma aita sinno", loose=True) is not None


def test_invented_quote_is_not_found_even_loosely():
    index = SourceIndex(SAMPLE_TEXT)
    assert index.find("kahr söi tütrikut", loose=True) is None


def test_find_respects_bounds():
    index = SourceIndex(SAMPLE_TEXT)
    second = SAMPLE_TEXT.index("Sis tull")
    assert index.find("hiir", start=second) is None  # lowercase "hiir" occurs only earlier
    assert index.find("Hiir", start=second) is not None
    assert index.find("kahr", end=second) is None


def test_normalise_strips_markers_from_quotes_too():
    assert normalise("leibä pag. 12. ja'") == "leibä ja'"
