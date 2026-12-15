import pytest

from annotation import neurotolge
from annotation.neurotolge import REQUEST_LIMIT, segments, translate


class FakeApi:
    def __init__(self, fail_first: int = 0):
        self.calls: list[list[str]] = []
        self.fail_first = fail_first

    def __call__(self, batch, src, tgt, domain):
        self.calls.append(batch)
        if len(self.calls) <= self.fail_first:
            raise OSError("temporary failure")
        assert sum(map(len, batch)) <= REQUEST_LIMIT
        return [f"<{tgt}:{piece}>" for piece in batch]


def test_segments_drop_page_markers_and_keep_paragraphs():
    text = "Elli üts tütrik pag. 12. ja' hiir.\n\n  Sis tull\nkahr [13] ja' läts.\n"
    assert segments(text) == [["Elli üts tütrik ja' hiir."], ["Sis tull kahr ja' läts."]]


def test_long_paragraph_splits_at_sentences_under_the_limit():
    sentence = "Elli üts tütrik ja' hiir. "
    pieces = segments(sentence * 50, limit=100)[0]
    assert all(len(p) <= 100 for p in pieces)
    assert " ".join(pieces) == (sentence * 50).strip()


def test_overlong_sentence_splits_at_spaces():
    pieces = segments("sõna " * 100, limit=50)[0]
    assert all(len(p) <= 50 for p in pieces)
    assert " ".join(pieces).split() == ["sõna"] * 100


def test_translate_batches_under_request_limit_and_rebuilds_paragraphs(tmp_path):
    api = FakeApi()
    text = "\n\n".join(["a" * 6_000, "b" * 6_000, "c."])
    result = translate(text, cache_dir=tmp_path, post=api, pause=0)
    assert len(api.calls) == 2
    assert result.split("\n\n") == [f"<est:{'a' * 6000}>", f"<est:{'b' * 6000}>", "<est:c.>"]


def test_translate_uses_cache(tmp_path):
    api = FakeApi()
    translate("Elli üts tütrik.", cache_dir=tmp_path, post=api, pause=0)
    again = translate("Elli üts tütrik.", cache_dir=tmp_path, post=api, pause=0)
    assert len(api.calls) == 1
    assert again == "<est:Elli üts tütrik.>"
    translate("Elli üts tütrik.", tgt="eng", cache_dir=tmp_path, post=api, pause=0)
    assert len(api.calls) == 2


def test_translate_retries_then_gives_up(tmp_path, monkeypatch):
    monkeypatch.setattr(neurotolge.time, "sleep", lambda _: None)
    assert translate("Elli.", cache_dir=tmp_path, post=FakeApi(fail_first=2), pause=0) == "<est:Elli.>"
    with pytest.raises(OSError):
        translate("Sis tull.", cache_dir=tmp_path, post=FakeApi(fail_first=3), pause=0)
