"""Check one model reading against its source tale and build its episode records.

Checks, per the pilot issue:

- the reading is valid against schema v0, and every character ID it uses exists;
- every action quote matches the source strictly, inside its own episode;
- each episode's start quote is found, in order, so the episodes cover the tale without
  overlapping (code computes the offsets from the start quotes);
- every character's Seto name occurs in the text, so invented characters show up.

Schema v1 readings also have their choice quotes placed, counted apart from the action
quotes so that quote validity stays comparable across versions.

It also counts soft problems and notes them as warnings: an episode whose English is much
shorter than its Seto text, which suggests an abridged translation; an episode too long for
one scene; hooks longer than 12 words; and episodes with fewer than two or more than four
hooks. The reading's schema version is detected from its fields.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from jsonschema import Draft202012Validator

from annotation.corpus import Tale, strip_page_markers
from annotation.locate import SourceIndex, Span
from annotation.schema import SCHEMA_VERSIONS, build_schema

_VALIDATORS = {version: Draft202012Validator(build_schema(version)) for version in SCHEMA_VERSIONS}
# A full translation runs to about 1.3 English words per Seto word, and never below 1.1 in
# Terra's pilot runs at medium reasoning. Below 0.8 suggests an abridged translation.
MIN_TRANSLATION_RATIO = 0.8
MIN_WORDS_FOR_RATIO = 20
MAX_EPISODE_WORDS = 600
MAX_HOOK_WORDS = 12
_LETTER = re.compile(r"[^\W\d_]")
_MAX_TITLE = 100


@dataclass
class Report:
    record_id: str
    schema_errors: list[str] = field(default_factory=list)
    ref_errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    episodes: int = 0
    starts_found: int = 0
    uncovered_prefix: str = ""
    quotes: int = 0
    quotes_valid: int = 0
    quotes_elsewhere: int = 0
    quotes_loose: int = 0
    characters: int = 0
    names_found: int = 0
    missing_names: list[str] = field(default_factory=list)
    schema_version: str = "v0"
    choices: int = 0
    choice_quotes_valid: int = 0
    short_translations: int = 0
    long_episodes: int = 0
    hooks: int = 0
    long_hooks: int = 0
    records: list[dict[str, Any]] = field(default_factory=list)

    @property
    def schema_valid(self) -> bool:
        return not self.schema_errors and not self.ref_errors

    @property
    def coverage_ok(self) -> bool:
        return self.episodes > 0 and self.starts_found == self.episodes and not self.uncovered_prefix

    def summary(self) -> dict[str, Any]:
        return {
            "record_id": self.record_id,
            "schema_valid": self.schema_valid,
            "schema_errors": self.schema_errors[:20],
            "ref_errors": self.ref_errors[:20],
            "episodes": self.episodes,
            "starts_found": self.starts_found,
            "coverage_ok": self.coverage_ok,
            "uncovered_prefix": self.uncovered_prefix[:200],
            "quotes": self.quotes,
            "quotes_valid": self.quotes_valid,
            "quotes_elsewhere": self.quotes_elsewhere,
            "quotes_loose": self.quotes_loose,
            "characters": self.characters,
            "names_found": self.names_found,
            "missing_names": self.missing_names,
            "schema_version": self.schema_version,
            "choices": self.choices,
            "choice_quotes_valid": self.choice_quotes_valid,
            "short_translations": self.short_translations,
            "long_episodes": self.long_episodes,
            "hooks": self.hooks,
            "long_hooks": self.long_hooks,
            "warnings": self.warnings,
        }


def _check_refs(reading: dict[str, Any], report: Report) -> None:
    ids = [c["id"] for c in reading["characters"]]
    known = set(ids)
    if len(known) != len(ids):
        report.ref_errors.append("duplicate character IDs")
    for n, episode in enumerate(reading["episodes"], start=1):
        for role in episode["roles"]:
            if role["character"] not in known:
                report.ref_errors.append(f"episode {n}: role for unknown character {role['character']}")
        present = {role["character"] for role in episode["roles"]}
        for action in episode["actions"]:
            for slot in ("agent", "patient"):
                ref = action[slot]
                if ref is None:
                    continue
                if ref not in known:
                    report.ref_errors.append(f"episode {n}: {slot} {ref} is not a character")
                elif ref not in present:
                    report.warnings.append(f"episode {n}: {slot} {ref} has no role in this episode")
        for choice in episode_choices(episode):
            if choice["chooser"] not in known:
                report.ref_errors.append(f"episode {n}: chooser {choice['chooser']} is not a character")


def _check_prefix(prefix: str, report: Report) -> None:
    """Flag text before the first episode, unless it is a single short title line."""
    stripped = prefix.strip()
    if not _LETTER.search(stripped):
        return
    is_title = "\n" not in stripped and len(stripped) <= _MAX_TITLE and "\n" in prefix[len(prefix.rstrip()) :]
    if is_title:
        report.warnings.append(f"text before the first episode taken as its title: {stripped!r}")
    else:
        report.uncovered_prefix = stripped


def _place_episodes(reading: dict[str, Any], index: SourceIndex, report: Report) -> list[Span | None]:
    """Find each start quote after the previous one, and return each episode's span."""
    text = index.text
    starts: list[int | None] = []
    cursor = 0
    for n, episode in enumerate(reading["episodes"], start=1):
        span = index.find(episode["start_quote"], start=cursor)
        if span is None:
            span = index.find(episode["start_quote"], loose=True, start=cursor)
            if span is not None:
                report.warnings.append(f"episode {n}: start quote matches only loosely")
        if span is None:
            report.warnings.append(f"episode {n}: start quote not found after the previous episode")
            starts.append(None)
            continue
        starts.append(span.start)
        cursor = span.start + 1
    report.starts_found = sum(s is not None for s in starts)

    placed = [s for s in starts if s is not None]
    if placed:
        _check_prefix(text[: placed[0]], report)
    end_of_text = len(text.rstrip())
    spans: list[Span | None] = []
    for i, start in enumerate(starts):
        if start is None:
            spans.append(None)
            continue
        later = [s for s in starts[i + 1 :] if s is not None]
        spans.append(Span(start, later[0] if later else end_of_text))
    return spans


def _place_quote(quote: str, span: Span | None, index: SourceIndex, report: Report) -> Span | None:
    report.quotes += 1
    if span is not None:
        found = index.find(quote, start=span.start, end=span.end)
        if found is not None:
            report.quotes_valid += 1
            return found
    elsewhere = index.find(quote)
    if elsewhere is not None:
        report.quotes_elsewhere += 1
        return None
    if index.contains(quote, loose=True):
        report.quotes_loose += 1
    return None


def detect_version(reading: Any) -> str:
    """Return the schema version a reading was written in, judged by its fields."""
    try:
        if any("place_en" in episode for episode in reading["episodes"]):
            return "v3"
        if any("choice" in episode for episode in reading["episodes"]):
            return "v2"
        return "v1" if any("mechanic" in episode for episode in reading["episodes"]) else "v0"
    except (KeyError, TypeError):
        return "v0"


def episode_choices(episode: dict[str, Any]) -> list[dict[str, Any]]:
    """Return an episode's choices as a list: schema v1 has a list, v2 one choice or null."""
    if "choice" in episode:
        return [episode["choice"]] if episode["choice"] else []
    return list(episode.get("choices", []))


def hook_text(hook: str | dict[str, Any]) -> str:
    """Return a hook's text, whether it is a schema v0 string or a schema v1 object."""
    return hook if isinstance(hook, str) else hook["text"]


def _check_episode_text(n: int, seto: str, english: str, report: Report) -> None:
    seto_words = len(strip_page_markers(seto).split())
    ratio = len(english.split()) / seto_words if seto_words else 1.0
    if seto_words >= MIN_WORDS_FOR_RATIO and ratio < MIN_TRANSLATION_RATIO:
        report.short_translations += 1
        report.warnings.append(f"episode {n}: translation has {ratio:.2f} English words per Seto word")
    if seto_words > MAX_EPISODE_WORDS:
        report.long_episodes += 1
        report.warnings.append(f"episode {n}: {seto_words} Seto words, long for one scene")


def validate(reading: Any, tale: Tale) -> Report:
    """Validate a parsed model reading and build its episode records."""
    report = Report(tale.record_id)
    version = report.schema_version = detect_version(reading)
    report.schema_errors = [
        f"{'/'.join(map(str, error.absolute_path)) or '(root)'}: {error.message}"
        for error in _VALIDATORS[version].iter_errors(reading)
    ]
    if report.schema_errors:
        return report
    _check_refs(reading, report)

    index = SourceIndex(tale.text)
    characters = {c["id"]: c for c in reading["characters"]}
    report.characters = len(characters)
    for character in characters.values():
        if index.contains(character["seto_name"]):
            report.names_found += 1
        else:
            report.missing_names.append(character["seto_name"])

    report.episodes = len(reading["episodes"])
    spans = _place_episodes(reading, index, report)
    for n, (episode, span) in enumerate(zip(reading["episodes"], spans), start=1):
        if not 2 <= len(episode["hooks"]) <= 4:
            report.warnings.append(f"episode {n}: {len(episode['hooks'])} hooks, expected 2 to 4")
        report.hooks += len(episode["hooks"])
        for hook in episode["hooks"]:
            if len(hook_text(hook).split()) > MAX_HOOK_WORDS:
                report.long_hooks += 1
        if span is not None:
            _check_episode_text(n, tale.text[span.start : span.end], episode["translation_en"], report)
        actions = []
        for action in episode["actions"]:
            found = _place_quote(action["quote"], span, index, report)
            actions.append(
                {
                    **action,
                    "quote_valid": found is not None,
                    "char_start": found.start if found else None,
                    "char_end": found.end if found else None,
                }
            )
        for obj in episode.get("magic_objects", []) + episode.get("items", []):
            if not index.contains(obj["seto_name"]):
                report.warnings.append(f"episode {n}: object {obj['seto_name']!r} not in text")
        record = {
            "record_id": tale.record_id,
            "schema_version": version,
            "episode": n,
            "char_start": span.start if span else None,
            "char_end": span.end if span else None,
            "page": tale.page_at(span.start) if span else None,
            "start_quote": episode["start_quote"],
            "translation_en": episode["translation_en"],
            "summary_en": episode["summary_en"],
            "characters": [
                {**characters[r["character"]], "role": r["role"]}
                for r in episode["roles"]
                if r["character"] in characters
            ],
            "actions": actions,
            "threat_en": episode["threat_en"],
            "outcome_en": episode["outcome_en"],
            "hooks": episode["hooks"],
        }
        if version == "v0":
            record["magic_objects"] = episode["magic_objects"]
        else:
            choices = []
            for choice in episode_choices(episode):
                report.choices += 1
                found = index.find(choice["quote"], start=span.start, end=span.end) if span else None
                report.choice_quotes_valid += found is not None
                choices.append(
                    {
                        **choice,
                        "quote_valid": found is not None,
                        "char_start": found.start if found else None,
                        "char_end": found.end if found else None,
                    }
                )
            record |= {
                "setting": episode["setting"],
                **({"place_en": episode["place_en"]} if "place_en" in episode else {}),
                "mechanic": episode["mechanic"],
                "choices": choices,
                "items": episode["items"],
            }
        report.records.append(record)
    return report
