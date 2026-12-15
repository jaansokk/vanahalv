"""Find verbatim quotes in a source text and return their character offsets.

Matching works on a normalised view of the text that maps each character back to its
offset in the original. Two levels:

- **strict**, which counts as verbatim: page markers are skipped, runs of whitespace
  collapse to one space, and typographic variants of the apostrophe and quotation marks
  are unified. Spelling, case, accents and punctuation must match. The acute accent ``´``
  stays distinct from the apostrophe ``'``, since archival orthographies use both.
- **loose**, a diagnostic: also ignores case, punctuation, apostrophes and accent marks.
  A quote found only loosely is near-verbatim, not invented.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass

from annotation.corpus import PAGE_MARKER

_TYPOGRAPHIC = str.maketrans({"’": "'", "‘": "'", "ʼ": "'", "“": '"', "”": '"', "„": '"'})
_LOOSE_DROP = set("'´`’‘ʼ\"“”„«»")


@dataclass(frozen=True)
class Span:
    start: int
    end: int


def _normalise_char(char: str, loose: bool) -> str:
    """Return the normalised form of one character: '', ' ' or a single character."""
    if char.isspace():
        return " "
    char = char.translate(_TYPOGRAPHIC)
    if not loose:
        return char
    if char in _LOOSE_DROP:
        return ""
    if not char.isalnum():
        return " "
    return char.casefold()


def _view(text: str, loose: bool) -> tuple[str, list[int]]:
    """Return the normalised text and, for each of its characters, the original offset."""
    skipped = [False] * len(text)
    for match in PAGE_MARKER.finditer(text):
        for i in range(match.start(), match.end()):
            skipped[i] = True
    chars: list[str] = []
    offsets: list[int] = []
    for i, char in enumerate(text):
        norm = " " if skipped[i] else _normalise_char(char, loose)
        if not norm:
            continue
        if norm == " " and (not chars or chars[-1] == " "):
            continue
        chars.append(norm)
        offsets.append(i)
    if chars and chars[-1] == " ":
        chars.pop()
        offsets.pop()
    return "".join(chars), offsets


def normalise(fragment: str, loose: bool = False) -> str:
    return _view(unicodedata.normalize("NFC", fragment), loose)[0]


class SourceIndex:
    """A source text indexed for strict and loose quote lookup."""

    def __init__(self, text: str):
        self.text = text
        self._views = {loose: _view(text, loose) for loose in (False, True)}

    def find_all(self, quote: str, loose: bool = False) -> list[Span]:
        needle = normalise(quote, loose)
        if not needle:
            return []
        haystack, offsets = self._views[loose]
        spans = []
        pos = haystack.find(needle)
        while pos != -1:
            spans.append(Span(offsets[pos], offsets[pos + len(needle) - 1] + 1))
            pos = haystack.find(needle, pos + 1)
        return spans

    def find(
        self,
        quote: str,
        loose: bool = False,
        start: int = 0,
        end: int | None = None,
    ) -> Span | None:
        """Return the first match that lies within ``[start, end)``, or None."""
        limit = len(self.text) if end is None else end
        for span in self.find_all(quote, loose):
            if span.start >= start and span.end <= limit:
                return span
        return None

    def contains(self, fragment: str, loose: bool = True) -> bool:
        return bool(self.find_all(fragment, loose))
