from annotation.corpus import Tale, strip_page_markers
from tests.conftest import SAMPLE_TEXT


def test_page_before_any_marker_is_the_first_page(tale: Tale):
    assert tale.page_at(0) == 11


def test_page_follows_both_marker_styles(tale: Tale):
    assert tale.page_at(SAMPLE_TEXT.index("ja' hiir söi")) == 12
    assert tale.page_at(SAMPLE_TEXT.index("Sis tull")) == 12
    assert tale.page_at(SAMPLE_TEXT.index("kahr ei saa'")) == 13


def test_page_is_none_without_metadata_or_marker():
    assert Tale("x", "Elli üts tütrik.", first_page=None).page_at(3) is None


def test_strip_page_markers():
    assert strip_page_markers("leibä pag. 12. ja' kellä [13] ja'") == "leibä ja' kellä ja'"
