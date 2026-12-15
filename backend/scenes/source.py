"""What the scene creator reads: an episode record, the earlier episodes of its tale, and the tale's text.

Records come from an annotation run, ``dataset/en-annotation/runs/<run>/<record_id>.records.jsonl``,
which the episode index store is built from too, so the scene records the run it came from. The run's
corrections from Kaisa's review, in ``annotation/corrections.py``, are applied as the records load.
Character IDs hold across a tale's episodes, so a character's earlier episodes can be found by ID.
Items have no IDs in the records: the scene numbers them ``i1``, ``i2`` and so on, in record order.

From these, the module works out what code decides in a scene, as Jaan decided on 30 November
2026:

- **The core of the interaction.** The record's choice where there is one, or else the template's
  core action, such as a kindness, a gift, a hiding or a substitution, with its Seto quote. The
  player plays its chooser or agent. An episode with neither is not playable.
- **Exit candidates.** For each character and item in the scene except the player, the facets it
  carries in this episode and in earlier episodes of the tale, each with the episode it comes from.
  The composer picks exits from this closed list.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import cached_property
from pathlib import Path
from typing import Any

from annotation.corpus import load_tale, metadata
from annotation.corrections import corrected, corrections_dir, load_corrections
from search.index_store import template_for

RUNS_DIR = Path("dataset/en-annotation/runs")

# The template's core actions, in the order the scene prefers them when the record has no choice.
CORE_ACTIONS: dict[str, tuple[str, ...]] = {
    "exchange": ("kindness", "gift", "reward", "bargain", "refusal", "mistreatment", "request"),
    "hide": ("hiding", "substitution", "deception", "disguise", "escape"),
    "decoy": ("substitution", "deception", "hiding", "disguise", "escape"),
}

# The alternatives the composer may pick from when the record has no choice to give one.
ALTERNATIVES: dict[str, tuple[str, ...]] = {
    "kindness": ("refusal", "mistreatment", "bargain"),
    "gift": ("refusal", "bargain"),
    "reward": ("refusal", "punishment"),
    "bargain": ("refusal", "deception", "theft"),
    "refusal": ("kindness", "gift", "bargain"),
    "mistreatment": ("kindness", "refusal"),
    "request": ("theft", "deception", "departure"),
    "hiding": ("escape", "attack", "refusal"),
    "substitution": ("refusal", "hiding", "escape"),
    "deception": ("refusal", "escape", "attack"),
    "disguise": ("hiding", "escape"),
    "escape": ("hiding", "attack", "refusal"),
}


class Unplayable(ValueError):
    """An episode the prototype's templates can't make a scene from, with the reason."""


def _record_choice(record: dict[str, Any]) -> dict[str, Any] | None:
    choices = record.get("choices")
    if choices is None:
        return record.get("choice")
    return choices[0] if choices else None


def with_article(gloss: str) -> str:
    """A gloss that reads after a verb: 'bell' becomes 'the bell', and 'the little mouse' stays."""
    determiners = ("the ", "a ", "an ", "his ", "her ", "their ", "its ", "my ", "your ", "one ", "two ", "three ")
    return gloss if gloss.lower().startswith(determiners) or gloss[:1].isupper() else f"the {gloss}"


def head_noun(gloss: str) -> str:
    """The last word of a gloss, to find an item in an action's English object."""
    words = re.findall(r"[a-z]+", gloss.lower())
    return words[-1] if words else ""


@dataclass(frozen=True)
class Core:
    """The recorded action an interaction offers, with its quote span and who the player is."""

    player: str
    action: str
    alternative: str | None
    alternatives: tuple[str, ...]
    span: tuple[int, int]
    counterpart: str | None
    object_en: str | None
    situation_en: str | None
    chosen_en: str | None
    alternative_en: str | None

    @property
    def from_choice(self) -> bool:
        return self.situation_en is not None


@dataclass(frozen=True)
class Candidate:
    """A facet value an exit may follow, with the subject it belongs to and the episode it comes from."""

    id: str
    subject: tuple[str, str]
    facet: str
    value: str
    from_episode: int
    evidence_en: str

    def facet_value(self) -> dict[str, Any]:
        return {"facet": self.facet, "value": self.value, "from_episode": self.from_episode}


@dataclass(frozen=True)
class Source:
    """One episode of a tale, ready for a template: the record, the earlier records and the tale's text."""

    record: dict[str, Any]
    earlier: tuple[dict[str, Any], ...]
    text: str
    archive_ref: str
    run: str

    @property
    def record_id(self) -> str:
        return self.record["record_id"]

    @property
    def episode(self) -> int:
        return self.record["episode"]

    @property
    def template(self) -> str | None:
        return template_for(self.record)

    @property
    def span(self) -> tuple[int, int] | None:
        start, end = self.record.get("char_start"), self.record.get("char_end")
        return None if start is None or end is None else (int(start), int(end))

    @property
    def cast(self) -> list[dict[str, Any]]:
        return self.record["characters"]

    @cached_property
    def characters(self) -> dict[str, dict[str, Any]]:
        return {character["id"]: character for character in self.cast}

    @cached_property
    def items(self) -> list[dict[str, Any]]:
        """The episode's items with scene IDs, in record order."""
        return [{"id": f"i{n}", **item} for n, item in enumerate(self.record["items"], start=1)]

    def gloss(self, character_id: str | None) -> str:
        character = self.characters.get(character_id or "")
        return character["gloss_en"] if character else "someone"

    def placed(self, record: dict[str, Any]) -> tuple[int, int] | None:
        """The span of a quoted action or choice, if it was found in the tale and lies in this episode."""
        start, end, span = record.get("char_start"), record.get("char_end"), self.span
        if start is None or end is None or span is None or not span[0] <= start < end <= span[1]:
            return None
        return int(start), int(end)

    def describe(self, action: dict[str, Any], characters: dict[str, dict[str, Any]] | None = None) -> str:
        """An action in English, such as 'the kindly daughter → the little mouse: kindness (food from the ladle)'."""
        known = characters or self.characters

        def name(who: str | None) -> str | None:
            return known[who]["gloss_en"] if who in known else None

        people = " → ".join(name for name in (name(action.get("agent")), name(action.get("patient"))) if name)
        detail = f" ({action['object_en']})" if action.get("object_en") else ""
        return f"{people}: {action['action']}{detail}" if people else f"{action['action']}{detail}"

    # The core of the interaction

    def core(self) -> Core:
        """The recorded action the scene's one interaction offers. Raises Unplayable if there is none."""
        template = self.template
        if template is None:
            raise Unplayable(f"mechanic {self.record['mechanic']!r} has no template")
        if self.span is None:
            raise Unplayable("the episode has no place in the text")
        choice = _record_choice(self.record)
        if choice and choice["chosen_action"] != "other" and choice["chooser"] in self.characters:
            span = self.placed(choice)
            if span:
                action = choice["chosen_action"]
                alternative = choice["alternative_action"]
                if alternative in ("other", action):
                    alternative = None
                acted = next(
                    (a for a in self.record["actions"] if a["agent"] == choice["chooser"] and a["action"] == action),
                    None,
                )
                return Core(
                    player=choice["chooser"],
                    action=action,
                    alternative=alternative,
                    alternatives=(alternative,) if alternative else ALTERNATIVES.get(action, ("refusal",)),
                    span=span,
                    counterpart=self._counterpart(acted, choice["chooser"]),
                    object_en=acted.get("object_en") if acted else None,
                    situation_en=choice["situation_en"],
                    chosen_en=choice["chosen_en"],
                    alternative_en=choice["alternative_en"] if alternative else None,
                )
        for wanted in CORE_ACTIONS[template]:
            for action in self.record["actions"]:
                span = self.placed(action)
                if action["action"] == wanted and span and action["agent"] in self.characters:
                    return Core(
                        player=action["agent"],
                        action=wanted,
                        alternative=None,
                        alternatives=ALTERNATIVES[wanted],
                        span=span,
                        counterpart=self._counterpart(action, action["agent"]),
                        object_en=action.get("object_en"),
                        situation_en=None,
                        chosen_en=None,
                        alternative_en=None,
                    )
        raise Unplayable(f"no placed choice or {template} core action ({', '.join(CORE_ACTIONS[template])})")

    def _counterpart(self, action: dict[str, Any] | None, player: str) -> str | None:
        if action is None:
            return None
        other = action["patient"] if action["agent"] == player else action["agent"]
        return other if other in self.characters and other != player else None

    # Exit candidates

    def candidates(self, player: str) -> dict[tuple[str, str], list[Candidate]]:
        """The facets each character and item of the scene, except the player, carries in this and earlier episodes.

        An item carries the actions whose English object names it, or, where none in this episode
        does, this episode's actions with no object. A value found in several episodes keeps the
        latest. Values of ``other`` are left out.
        """
        episodes = [*self.earlier, self.record]
        found: dict[tuple[str, str], list[Candidate]] = {}
        for character in self.cast:
            if character["id"] == player:
                continue
            subject = ("character", character["id"])
            values: dict[tuple[str, str], tuple[int, str]] = {}
            if character["role"] != "other":
                values[("role", character["role"])] = (
                    self.episode,
                    f"{character['gloss_en']} is the {character['role'].replace('_', ' ')} here",
                )
            for episode in episodes:
                cast = {c["id"]: c for c in episode["characters"]}
                acts = [a for a in episode["actions"] if character["id"] in (a["agent"], a.get("patient"))]
                for action in acts:
                    if action["action"] != "other":
                        values[("action", action["action"])] = (episode["episode"], self.describe(action, cast))
                choice = _record_choice(episode)
                if choice and choice["chooser"] == character["id"] and choice["chosen_action"] != "other":
                    values[("action", choice["chosen_action"])] = (episode["episode"], choice["chosen_en"])
                if acts:
                    for item in episode["items"]:
                        if item["function"] != "other":
                            values[("item_function", item["function"])] = (episode["episode"], item["gloss_en"])
            found[subject] = self._numbered(subject, values)
        for item in self.items:
            subject = ("item", item["id"])
            values = {}
            head = head_noun(item["gloss_en"])
            for episode in episodes:
                same = [i for i in episode["items"] if head_noun(i["gloss_en"]) == head]
                if not same:
                    continue
                cast = {c["id"]: c for c in episode["characters"]}
                for other in same:
                    if other["function"] != "other":
                        values[("item_function", other["function"])] = (episode["episode"], other["gloss_en"])
                acts = [a for a in episode["actions"] if a["action"] != "other"]
                mentioning = [a for a in acts if head and head in (a.get("object_en") or "").lower()]
                if episode is self.record and not mentioning:
                    # Nothing names the item, so it takes the episode's actions that name no other
                    # object. An action about something else, such as a shield, never passes to it.
                    mentioning = [a for a in acts if not a.get("object_en")]
                for action in mentioning:
                    values[("action", action["action"])] = (episode["episode"], self.describe(action, cast))
            found[subject] = self._numbered(subject, values)
        return {subject: candidates for subject, candidates in found.items() if len(candidates) >= 2}

    @staticmethod
    def _numbered(subject: tuple[str, str], values: dict[tuple[str, str], tuple[int, str]]) -> list[Candidate]:
        return [
            Candidate(f"{subject[1]}.{n}", subject, facet, value, episode, evidence)
            for n, ((facet, value), (episode, evidence)) in enumerate(values.items(), start=1)
        ]


def read_tale_records(run_dir: Path, record_id: str) -> list[dict[str, Any]]:
    path = run_dir / f"{record_id}.records.jsonl"
    if not path.is_file():
        raise FileNotFoundError(f"no records for {record_id} in {run_dir}")
    lines = path.read_text(encoding="utf-8").splitlines()
    records = [json.loads(line) for line in lines if line.strip()]
    records = corrected(records, record_id, load_corrections(corrections_dir(run_dir), run_dir.name))
    return sorted(records, key=lambda record: record["episode"])


def clean_archive_ref(archive_ref: str) -> str:
    """The archival reference as players see and cite it, without the space before a comma.

    The corpus metadata writes a reference with no volume as ``S , 18221/5 (9)``. Kaisa Langer asked
    on 1 December 2026 for ``S, 18221/5 (9)``. The rest of the reference is kept as written.
    """
    return re.sub(r"\s+,", ",", archive_ref).strip()


def load_source(
    run_dir: Path, record_id: str, episode: int, *, text: str | None = None, archive_ref: str | None = None
) -> Source:
    """Load one episode with the earlier episodes of its tale. The text and archive reference default to the corpus."""
    records = read_tale_records(run_dir, record_id)
    record = next((r for r in records if r["episode"] == episode), None)
    if record is None:
        raise LookupError(f"{record_id} has no episode {episode} in {run_dir}")
    if text is None:
        text = load_tale(record_id).text
    if archive_ref is None:
        archive_ref = metadata().get(record_id, {}).get("arhiiviide") or record_id
    earlier = tuple(r for r in records if r["episode"] < episode)
    return Source(record, earlier, text, clean_archive_ref(archive_ref), run_dir.name)


def playable_episodes(run_dir: Path) -> list[tuple[str, int, str]]:
    """Every episode of a run with a template and a place in the text, as (record ID, episode, template)."""
    found = []
    for path in sorted(run_dir.glob("*.records.jsonl")):
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            record = json.loads(line)
            template = template_for(record)
            if template and record.get("char_start") is not None:
                found.append((record["record_id"], record["episode"], template))
    return found
