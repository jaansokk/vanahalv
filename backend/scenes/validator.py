"""The scene creator's validator: it repairs the composer's output, falls back to the template's defaults, and builds the spec.

The composer returns a *filling*: the template's slots, the interaction's English prompt, labels and
outcomes, the alternative action, and the exits it picked from the closed list of candidates. The
validator checks each part and repairs what it can:

- an ID slot that names nothing in the episode, or a set of slots that breaks the template's rules,
  falls back to the default slots as a whole, so slots stay consistent with each other;
- an English text that is empty, too long or holds Seto words falls back to its default;
- an alternative action off the template's short list falls back to the first on it;
- an exit with facets off its subject's candidates, or fewer than two left, is dropped, and default
  exits fill the scene up to two;
- every exit opens after a choice. Options get distinct sets of exits when the scene can
  offer more than one exit. When it offers only one, both options open it. Labels name the
  subject of the exit.

Output that isn't a JSON object can't be repaired, so the whole scene falls back to the defaults.
Every repair is recorded. Code, not the composer, sets the actions, the signals and the quote, so
signals always use the index's vocabulary and quotes are always cut from the tale.

**No generated Seto.** The composer never sees the Seto passage or the cast's Seto names, and the
validator rejects any English text with a word that is in the Seto passage or the cast's Seto names
but not in the record's English, or that has a letter English doesn't use, such as õ or ´. The scene
shows only the archival passage and quotes cut from it.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from itertools import combinations, pairwise
from typing import Any

from annotation.schema import SETTINGS
from prototype.contract import TEMPLATE_SLOTS, scene_spec_errors
from scenes.source import Candidate, Core, Source, Unplayable, with_article
from scenes.templates import TEXT_SLOTS, default_slots, fixed_slots, slot_partner, slot_problems

OPTIONS = ("recorded", "alternative")
DEFAULTS_VERSION = "defaults-v2"
MIN_EXITS, MAX_EXITS = 2, 3
MIN_FACETS, MAX_FACETS = 2, 3

MAX_LENGTHS: dict[str, int] = {"label_en": 90, "prompt_en": 500, "outcome_en": 400, "slot": 300}

ACTION_LABELS: dict[str, str] = {
    "kindness": "Help them",
    "gift": "Give it",
    "reward": "Reward them",
    "bargain": "Strike a bargain",
    "refusal": "Refuse",
    "mistreatment": "Turn them away harshly",
    "request": "Ask for help",
    "hiding": "Hide",
    "substitution": "Make the switch",
    "deception": "Trick them",
    "disguise": "Disguise yourself",
    "escape": "Run away",
    "theft": "Take it in secret",
    "departure": "Leave",
    "punishment": "Punish them",
    "attack": "Fight",
}

ALTERNATIVE_OUTCOME = "The tale does not tell what would follow."

# A substitution reads differently for the one who is protected and for the one who takes their place.
SUBSTITUTION_LABELS: dict[str, str] = {"protected": "Let another take your place", "bearer": "Take their place"}

WORD = re.compile(r"[^\W\d_]+", re.UNICODE)
NOT_ENGLISH = frozenset("õäöüšžÕÄÖÜŠŽ´`")
# Short English words that are also Seto words, such as "as" and "and", are English wherever they
# appear, even when the record's English happens not to use them.
FUNCTION_WORDS = frozenset(
    {
        *("a", "an", "and", "as", "at", "be", "but", "by", "do", "for", "from", "he", "her", "him", "his", "if"),
        *("in", "is", "it", "its", "me", "my", "no", "not", "of", "on", "one", "or", "our", "she", "so", "than"),
        *("that", "the", "their", "them", "then", "there", "they", "this", "to", "too", "two", "up", "us", "was"),
        *("we", "what", "when", "who", "will", "with", "you", "your"),
    }
)


class Unusable(ValueError):
    """Composer output that can't be repaired, so the whole scene falls back to the template's defaults."""


def _facet_key(facets: list[Candidate]) -> frozenset[tuple[str, str]]:
    return frozenset((c.facet, c.value) for c in facets)


@dataclass
class Exit:
    subject: tuple[str, str]
    facets: list[Candidate]
    label_en: str
    opened_by: list[str] = field(default_factory=list)

    @property
    def key(self) -> frozenset[tuple[str, str]]:
        """The facet values the exit commits. Two exits with the same values give the engine the same query."""
        return _facet_key(self.facets)


@dataclass
class Filling:
    """What fills a template: the slots, the interaction's English, the alternative action and the exits."""

    slots: dict[str, Any]
    prompt_en: str
    recorded: dict[str, str]
    alternative: dict[str, str]
    exits: list[Exit]


@dataclass(frozen=True)
class Plan:
    """What code decides before the composer runs.

    The episode, the interaction's core, the character the player deals with in it, the slots the
    recorded action fixes, and the exit candidates.
    """

    source: Source
    core: Core
    partner: str
    fixed: dict[str, Any]
    candidates: dict[tuple[str, str], list[Candidate]]

    @property
    def template(self) -> str:
        template = self.source.template
        assert template is not None
        return template

    def subject_gloss(self, subject: tuple[str, str]) -> str:
        kind, id_ = subject
        if kind == "character":
            return self.source.gloss(id_)
        return next(item["gloss_en"] for item in self.source.items if item["id"] == id_)

    def follow_label(self, subject: tuple[str, str]) -> str:
        return f"Follow {with_article(self.subject_gloss(subject))}"


def plan_scene(source: Source) -> Plan:
    """Decide what code decides. Raises Unplayable for an episode the templates can't make a scene from."""
    core = source.core()
    candidates = source.candidates(core.player)
    if not candidates:
        raise Unplayable("no character or item besides the player carries two facets to follow")
    template = source.template
    assert template is not None
    try:
        slots = default_slots(source, core)
    except ValueError as error:
        raise Unplayable(str(error)) from error
    partner = core.counterpart or slot_partner(template, slots, core.player)
    fixed = fixed_slots(template, slots, {core.player, partner})
    return Plan(source, core, partner, fixed, candidates)


def action_label(action: str, plan: Plan, slots: dict[str, Any]) -> str:
    """The default label of an option, worded for the player's place in a substitution."""
    if action == "substitution":
        for slot, label in SUBSTITUTION_LABELS.items():
            if slots.get(slot) == plan.core.player:
                return label
    return ACTION_LABELS.get(action, action.capitalize())


# English and Seto


@dataclass(frozen=True)
class Vocabulary:
    """The words of the Seto passage and the cast's Seto names, and the words of the record's English."""

    seto: frozenset[str]
    english: frozenset[str]

    @classmethod
    def of(cls, source: Source) -> Vocabulary:
        start, end = source.span or (0, 0)
        record = source.record
        seto_texts = [source.text[start:end], *(c["seto_name"] for c in source.cast)]
        seto_texts += [item["seto_name"] for item in record["items"]]
        english_texts = [
            record.get(key) or "" for key in ("translation_en", "summary_en", "threat_en", "outcome_en", "place_en")
        ]
        english_texts += [f"{c['gloss_en']} {c['type_en']}" for c in source.cast]
        english_texts += [item["gloss_en"] for item in record["items"]]
        english_texts += [a.get("object_en") or "" for a in record["actions"]]
        english_texts += [hook["text"] for hook in record["hooks"]]
        for choice in record.get("choices") or []:
            english_texts += [choice["situation_en"], choice["chosen_en"], choice["alternative_en"]]

        def words(texts: list[str]) -> frozenset[str]:
            return frozenset(word.lower() for text in texts for word in WORD.findall(text))

        return cls(words(seto_texts), words(english_texts))

    def seto_words(self, text: str) -> list[str]:
        """Words of an English text that look like Seto: from the passage but not the English, or with a non-English letter."""
        found = []
        for word in WORD.findall(text):
            lower = word.lower()
            if lower in self.english or lower in FUNCTION_WORDS:
                continue
            if lower in self.seto or any(letter in NOT_ENGLISH for letter in word):
                found.append(word)
        return found


def text_problem(value: Any, limit: int, vocabulary: Vocabulary) -> str | None:
    """What is wrong with a piece of generated English, or None."""
    if not isinstance(value, str) or not value.strip():
        return "empty"
    if len(value) > limit:
        return f"longer than {limit} characters"
    seto = vocabulary.seto_words(value)
    if seto:
        return f"Seto words ({', '.join(seto)})"
    return None


# The defaults


def _label(text: str) -> str:
    return text.strip().rstrip(".")


def _exit_pairs(plan: Plan, subject: tuple[str, str]) -> Iterator[list[Candidate]]:
    """Prefer a local role or function and a local action, then consider other distinct pairs."""
    candidates = plan.candidates[subject]
    here = [candidate for candidate in candidates if candidate.from_episode == plan.source.episode]
    kind_facet = "role" if subject[0] == "character" else "item_function"
    first = next((candidate for candidate in here if candidate.facet == kind_facet), None)
    if first:
        actions = [candidate for candidate in candidates if candidate.facet == "action"]
        actions.sort(key=lambda c: (c.from_episode != plan.source.episode, c.value != plan.core.action))
        for action in actions:
            yield [first, action]
    for pair in pairwise(candidates):
        yield list(pair)
    for pair in combinations(candidates, 2):
        yield list(pair)


def default_exits(plan: Plan, taken: list[Exit] | None = None) -> list[Exit]:
    """Choose distinct subjects and queries, starting with the slots' characters and items."""
    taken = taken or []
    slots = default_slots(plan.source, plan.core)
    kinds = TEMPLATE_SLOTS[plan.template]
    preferred = [(kinds[slot], slots[slot]) for slot in kinds if slots.get(slot)]
    order = [*preferred, *plan.candidates]
    exits: list[Exit] = []
    used = {exit_.subject for exit_ in taken}
    keys = {exit_.key for exit_ in taken}
    blocked: list[tuple[str, str]] = []
    for subject in dict.fromkeys(order):
        if subject not in plan.candidates or subject in used:
            continue
        facets = next((pair for pair in _exit_pairs(plan, subject) if _facet_key(pair) not in keys), None)
        if facets is None:
            blocked.append(subject)
            continue
        exit_ = Exit(subject, facets, plan.follow_label(subject))
        keys.add(exit_.key)
        exits.append(exit_)
        if len(taken) + len(exits) >= MAX_EXITS:
            break

    # If two subjects share the only query offered so far, give the first a different one if it can.
    if not taken and len(exits) == 1 and blocked:
        first = exits[0]
        replacement = next((pair for pair in _exit_pairs(plan, first.subject) if _facet_key(pair) != first.key), None)
        if replacement is not None:
            subject = blocked[0]
            exits.append(Exit(subject, next(_exit_pairs(plan, subject)), plan.follow_label(subject)))
            first.facets = replacement
    return exits


def _default_gates(exits: list[Exit], recorded_action: str) -> list[list[str]]:
    """Open exits with the recorded action after that option and the other exits after its alternative."""
    if len(exits) == 1:
        return [list(OPTIONS)]
    recorded, alternative = OPTIONS
    gates = [[recorded if ("action", recorded_action) in exit_.key else alternative] for exit_ in exits]
    if all(gate == [alternative] for gate in gates):
        gates[0] = [recorded]
    elif all(gate == [recorded] for gate in gates):
        gates[-1] = [alternative]
    return gates


def default_filling(plan: Plan) -> Filling:
    """Fill the template from the record alone. Raises Unplayable if the cast can't fill it."""
    source, core = plan.source, plan.core
    try:
        slots = default_slots(source, core)
    except ValueError as error:
        raise Unplayable(str(error)) from error
    record = source.record
    if core.situation_en:
        prompt = core.situation_en
    elif plan.template == "exchange":
        prompt = slots["asked_en"]
    elif plan.template == "hide":
        prompt = slots["threat_en"]
    else:
        attacker = with_article(source.gloss(slots["attacker"])).capitalize()
        prompt = (
            record.get("threat_en") or f"{attacker} is coming for {with_article(source.gloss(slots['protected']))}."
        )
    alternative = core.alternative or core.alternatives[0]
    exits = default_exits(plan)
    if not exits:
        raise Unplayable("no exit can be made from the candidates")
    for exit_, gate in zip(exits, _default_gates(exits, core.action), strict=True):
        exit_.opened_by = gate
    return Filling(
        slots=slots,
        prompt_en=prompt,
        recorded={
            "label_en": _label(core.chosen_en or action_label(core.action, plan, slots)),
            "outcome_en": record["outcome_en"],
        },
        alternative={
            "action": alternative,
            "label_en": _label(core.alternative_en or action_label(alternative, plan, slots)),
            "outcome_en": ALTERNATIVE_OUTCOME,
        },
        exits=exits,
    )


# Repairing the composer's output


def repair(raw: str, plan: Plan, defaults: Filling) -> tuple[Filling, list[str]]:
    """Turn the composer's reply into a filling, repairing what it can. Raises Unusable if it can't.

    Each part's type is checked before it is used. Should a shape slip past those checks, the
    error becomes Unusable, so the scene falls back to the defaults rather than failing.
    """
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as error:
        raise Unusable(f"the reply is not JSON ({error.msg})") from error
    if not isinstance(data, dict):
        raise Unusable("the reply is not a JSON object")
    try:
        return _repair(data, plan, defaults)
    except (TypeError, AttributeError, KeyError) as error:
        raise Unusable(f"the reply has an unexpected shape ({type(error).__name__}: {error})") from error


def _repair(data: dict[str, Any], plan: Plan, defaults: Filling) -> tuple[Filling, list[str]]:
    vocabulary = Vocabulary.of(plan.source)
    repairs: list[str] = []

    def text(value: Any, default: str, limit: int, where: str) -> str:
        problem = text_problem(value, limit, vocabulary)
        if problem:
            repairs.append(f"{where}: {problem}; used the default")
            return default
        return value.strip()

    def section(name: str) -> dict[str, Any]:
        value = data.get(name)
        return value if isinstance(value, dict) else {}

    template = plan.template
    given = section("slots")
    slots = dict(defaults.slots)
    ids = {slot: given.get(slot) for slot in TEMPLATE_SLOTS[template]}
    problems = slot_problems(template, ids, plan.source, plan.fixed)
    if problems:
        repairs.append(f"slots: {'; '.join(problems)}; used the default slots")
    else:
        slots.update(ids)
    for slot in TEXT_SLOTS[template]:
        slots[slot] = text(given.get(slot), defaults.slots[slot], MAX_LENGTHS["slot"], f"slots/{slot}")

    prompt = text(data.get("prompt_en"), defaults.prompt_en, MAX_LENGTHS["prompt_en"], "prompt_en")
    recorded_in, alternative_in = section("recorded"), section("alternative")
    recorded = {
        key: text(recorded_in.get(key), defaults.recorded[key], MAX_LENGTHS[key], f"recorded/{key}")
        for key in ("label_en", "outcome_en")
    }
    action = alternative_in.get("action")
    if not isinstance(action, str) or action not in plan.core.alternatives:
        # The label and outcome were written for the rejected action, so they go with it.
        repairs.append(
            f"alternative/action: {action!r} is not on the list; used the default alternative "
            f"{defaults.alternative['action']!r} with its label and outcome"
        )
        alternative = dict(defaults.alternative)
    else:
        alternative_default = (
            defaults.alternative
            if action == defaults.alternative["action"]
            else {"label_en": _label(action_label(action, plan, slots)), "outcome_en": ALTERNATIVE_OUTCOME}
        )
        alternative = {"action": action} | {
            key: text(alternative_in.get(key), alternative_default[key], MAX_LENGTHS[key], f"alternative/{key}")
            for key in ("label_en", "outcome_en")
        }
    alternative["label_en"] = _label(alternative["label_en"])
    recorded["label_en"] = _label(recorded["label_en"])

    exits = _repair_exits(data.get("exits"), plan, defaults.exits, repairs)
    return Filling(slots, prompt, recorded, alternative, exits), repairs


def _repair_exits(given: Any, plan: Plan, defaults: list[Exit], repairs: list[str]) -> list[Exit]:
    exits: list[Exit] = []
    subjects = {subject[1]: subject for subject in plan.candidates}
    for n, item in enumerate(given if isinstance(given, list) else []):
        where = f"exits/{n}"
        if not isinstance(item, dict):
            repairs.append(f"{where}: not an object; dropped")
            continue
        follows = item.get("follows")
        subject = subjects.get(follows) if isinstance(follows, str) else None
        if subject is None:
            repairs.append(f"{where}: follows {follows!r}, which has no candidates; dropped")
            continue
        own = {c.id: c for c in plan.candidates[subject]}
        raw_facets = item.get("facets")
        picked = (
            list(dict.fromkeys(f for f in raw_facets if isinstance(f, str))) if isinstance(raw_facets, list) else []
        )
        facets = [own[f] for f in picked if f in own]
        if len(facets) < len(picked):
            repairs.append(
                f"{where}: facets {sorted(set(picked) - set(own))} are not candidates of {subject[1]}; removed"
            )
        if len(facets) < MIN_FACETS:
            repairs.append(f"{where}: fewer than {MIN_FACETS} facets; dropped")
            continue
        if len(facets) > MAX_FACETS:
            repairs.append(f"{where}: more than {MAX_FACETS} facets; kept the first {MAX_FACETS}")
            facets = facets[:MAX_FACETS]
        raw_opened = item.get("opened_by")
        opened: list[Any] = raw_opened if isinstance(raw_opened, list) else []
        opened_by = [option for option in OPTIONS if option in opened]
        if any(option not in OPTIONS for option in opened):
            repairs.append(f"{where}/opened_by: unknown options removed")
        exit_ = Exit(subject, facets, plan.follow_label(subject), opened_by)
        if any(exit_.key == other.key for other in exits):
            repairs.append(f"{where}: commits the same facets as an earlier exit; dropped")
            continue
        if any(exit_.subject == other.subject for other in exits):
            repairs.append(f"{where}: follows the same subject as an earlier exit; dropped")
            continue
        exits.append(exit_)
    if len(exits) > MAX_EXITS:
        repairs.append(f"exits: more than {MAX_EXITS}; kept the first {MAX_EXITS}")
        exits = exits[:MAX_EXITS]
    if len(exits) < MIN_EXITS:
        added = default_exits(plan, exits)[: MIN_EXITS - len(exits)]
        if added:
            repairs.append(f"exits: {len(exits)} usable; added {len(added)} by rule")
            exits += added
        if len(exits) < MIN_EXITS and len(defaults) >= MIN_EXITS:
            repairs.append("exits: could not add a different query; used the defaults")
            return defaults
    if not exits:
        raise Unusable("no usable exit")

    gates = [exit_.opened_by or list(OPTIONS) for exit_ in exits]
    if len(exits) == 1 or all(gate == list(OPTIONS) for gate in gates):
        gates = _default_gates(exits, plan.core.action)
    else:
        missing = next((option for option in OPTIONS if not any(option in gate for gate in gates)), None)
        if missing is not None:
            preferred = _default_gates(exits, plan.core.action)
            index = next(i for i, gate in enumerate(preferred) if missing in gate)
            gates[index] = list(OPTIONS)

    for index, (exit_, gate) in enumerate(zip(exits, gates, strict=True)):
        if exit_.opened_by != gate:
            repairs.append(f"exits/{index}/opened_by: set to {', '.join(gate)}")
            exit_.opened_by = gate
    return exits


# The scene spec


def _option_id(action: str) -> str:
    return f"opt-{action.replace('_', '-')}"


def build_spec(plan: Plan, filling: Filling, composer: dict[str, str] | None, created: str) -> dict[str, Any]:
    """Assemble the scene spec. Code sets the actions, signals and quote; the filling gives the rest."""
    source, core, template = plan.source, plan.core, plan.template
    record = source.record
    start, end = source.span or (0, 0)
    slots = filling.slots
    with_id = plan.partner
    item_id = slots.get("asked_item") if template == "exchange" else slots.get("decoy") if template == "decoy" else None
    item_function = next((i["function"] for i in source.items if i["id"] == item_id), None)

    def signals(action: str) -> list[dict[str, Any]]:
        emitted: list[dict[str, Any]] = [
            {"kind": "choice", "about": None, "facets": [{"facet": "action", "value": action}]}
        ]
        if item_id and item_function:
            emitted.append(
                {
                    "kind": "item",
                    "about": {"item": item_id},
                    "facets": [
                        {"facet": "action", "value": action},
                        {"facet": "item_function", "value": item_function},
                    ],
                }
            )
        emitted.append(
            {
                "kind": "character",
                "about": {"character": with_id},
                "facets": [
                    {"facet": "action", "value": action},
                    {"facet": "role", "value": source.characters[with_id]["role"]},
                ],
            }
        )
        return emitted

    option_ids = {"recorded": _option_id(core.action), "alternative": _option_id(filling.alternative["action"])}
    quote_start, quote_end = core.span
    exits = []
    seen: dict[str, int] = {}
    for exit_ in filling.exits:
        base = f"follow-{exit_.subject[1]}"
        seen[base] = seen.get(base, 0) + 1
        exits.append(
            {
                "id": base if seen[base] == 1 else f"{base}-{seen[base]}",
                "label_en": exit_.label_en,
                "follows": {exit_.subject[0]: exit_.subject[1]},
                "facets": [c.facet_value() for c in exit_.facets],
                "opened_by": [option_ids[option] for option in exit_.opened_by],
            }
        )
    return {
        "version": "v1",
        "id": f"{source.record_id}.{source.episode}.{template}",
        "episode": {
            "record_id": source.record_id,
            "archive_ref": source.archive_ref,
            "record_url": None,
            "episode": source.episode,
            "page": record.get("page"),
            "char_start": start,
            "char_end": end,
            "seto": source.text[start:end],
            "translation": {"text": record["translation_en"], "by": "model", "source": source.run},
            "setting": record["setting"],
            "place_en": record.get("place_en") or SETTINGS[record["setting"]],
            "mechanic": record["mechanic"],
        },
        "template": template,
        "player": core.player,
        "slots": slots,
        "cast": [
            {key: character[key] for key in ("id", "seto_name", "gloss_en", "type_en", "kind", "role")}
            for character in source.cast
        ],
        "items": [
            {key: item[key] for key in ("id", "seto_name", "gloss_en", "function", "magic")} for item in source.items
        ],
        "interactions": [
            {
                "id": "choice",
                "with": {"character": with_id},
                "prompt_en": filling.prompt_en,
                "options": [
                    {
                        "id": option_ids["recorded"],
                        "label_en": filling.recorded["label_en"],
                        "outcome_en": filling.recorded["outcome_en"],
                        "as_recorded": True,
                        "quote": {
                            "text": source.text[quote_start:quote_end],
                            "char_start": quote_start,
                            "char_end": quote_end,
                        },
                        "signals": signals(core.action),
                    },
                    {
                        "id": option_ids["alternative"],
                        "label_en": filling.alternative["label_en"],
                        "outcome_en": filling.alternative["outcome_en"],
                        "as_recorded": False,
                        "quote": None,
                        "signals": signals(filling.alternative["action"]),
                    },
                ],
            }
        ],
        "exits": exits,
        "why": None,
        "provenance": {
            "composer": composer,
            "seed": None,
            "created": created,
            "annotation_run": source.run,
            "record_schema": record["schema_version"],
        },
    }


def spec_problems(spec: dict[str, Any], source: Source) -> list[str]:
    """The contract's checks, and that every quote is verbatim from the tale at its offsets."""
    errors = scene_spec_errors(spec)
    if errors:
        return errors
    quotes = [option["quote"] for i in spec["interactions"] for option in i["options"] if option["quote"]]
    if spec["why"]:
        quotes += [match["quote"] for match in spec["why"]["matches"] if match["quote"]]
    for quote in quotes:
        if source.text[quote["char_start"] : quote["char_end"]] != quote["text"]:
            errors.append(f"quote {quote['text']!r} is not verbatim from the tale at its offsets")
    return errors
