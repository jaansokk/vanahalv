"""The three mechanic templates of the prototype: their slots, the rules a filling must keep, and their defaults.

Exchange has a giver, a receiver, the item asked for (or none, when help is asked), what is asked,
and what follows sharing and refusing. Hide has a hider, a seeker, a hiding place and the threat.
Decoy has the one protected, the decoy bearer, the decoy item and the attacker. Jaan agreed these
slots on 30 November 2026, and ``prototype/schemas/scene-spec.v1.schema.json`` holds their shape.

The defaults fill every slot from the episode record alone, without a model: the cast's roles,
the recorded action and the record's English threat, outcome and place. The validator falls back
to them, slot by slot or for the whole scene, when the composer's output can't be used.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Any

from annotation.schema import SETTINGS
from prototype.contract import TEMPLATE_SLOTS
from scenes.source import Core, Source, head_noun, with_article

DESCRIPTIONS: dict[str, str] = {
    "exchange": "Something is asked, given, shared or refused.",
    "hide": "Someone hides from a seeker.",
    "decoy": "A decoy draws an attack away from someone.",
}

SLOT_DESCRIPTIONS: dict[str, dict[str, str]] = {
    "exchange": {
        "giver": "the character who gives, shares or refuses",
        "receiver": "the character who asks or receives",
        "asked_item": "the item asked for, or null when help is asked",
        "asked_en": "what is asked, in one short sentence",
        "if_shared_en": "what follows if it is shared or given, in one short sentence",
        "if_refused_en": "what follows if it is refused, in one short sentence",
    },
    "hide": {
        "hider": "the character who hides",
        "seeker": "the character who seeks or threatens",
        "hiding_place_en": "where they hide, in a few words",
        "threat_en": "what the seeker would do, in one short sentence",
    },
    "decoy": {
        "protected": "the character the decoy protects",
        "bearer": "the character who carries the decoy",
        "decoy": "the decoy item",
        "attacker": "the character the decoy draws away",
    },
}

TEXT_SLOTS: dict[str, tuple[str, ...]] = {
    template: tuple(slot for slot in slots if slot.endswith("_en")) for template, slots in SLOT_DESCRIPTIONS.items()
}

SHARING = frozenset({"kindness", "gift", "reward", "bargain", "rescue"})
REFUSING = frozenset({"refusal", "mistreatment", "theft", "deception"})
PROTECTED_ROLES = ("hero", "victim", "princess")
ASKED_FUNCTIONS = ("food", "gift", "treasure", "token", "clothing", "material", "tool")
HARMING = ("attack", "threat", "chase", "devouring", "capture", "killing", "abduction")


def character_slots(template: str) -> list[str]:
    return [slot for slot, kind in TEMPLATE_SLOTS[template].items() if kind == "character"]


def decoy_items(source: Source) -> list[str]:
    return [item["id"] for item in source.items if item["function"] == "decoy"]


def slot_partner(template: str, slots: dict[str, Any], player: str) -> str:
    """The character the player deals with in a filling of the template's slots."""
    if template == "exchange":
        return slots["giver"] if player == slots["receiver"] else slots["receiver"]
    if template == "hide":
        return slots["seeker"] if player == slots["hider"] else slots["hider"]
    if slots["bearer"] != player:
        return slots["bearer"]
    return slots["protected"] if slots["protected"] != player else slots["attacker"]


def fixed_slots(template: str, defaults: dict[str, Any], parties: set[str]) -> dict[str, Any]:
    """The slots code fixes: those the recorded action's parties fill in the defaults, and the item asked for.

    So the composer can't move the recorded action to another character or item, and the signals,
    which code sets from the recorded action, stay true to the quote.
    """
    fixed = {slot: defaults[slot] for slot in character_slots(template) if defaults[slot] in parties}
    if template == "exchange":
        fixed["asked_item"] = defaults["asked_item"]
    return fixed


def slot_problems(template: str, slots: dict[str, Any], source: Source, fixed: dict[str, Any]) -> list[str]:
    """What is wrong with a template's character and item slots, or an empty list. Text slots are checked elsewhere."""
    problems: list[str] = []
    cast = set(source.characters)
    for slot in character_slots(template):
        value = slots.get(slot)
        if not isinstance(value, str) or value not in cast:
            problems.append(f"{slot} is not a character of the episode")
    if template == "decoy":
        decoy = slots.get("decoy")
        if not isinstance(decoy, str) or decoy not in decoy_items(source):
            problems.append("decoy is not a decoy item of the episode")
    if problems:
        return problems
    for slot, value in fixed.items():
        if slots.get(slot) != value:
            problems.append(f"{slot} must be {value!r}, as the recorded action has it")
    if template == "exchange" and slots["giver"] == slots["receiver"]:
        problems.append("the giver is also the receiver")
    elif template == "hide" and slots["hider"] == slots["seeker"]:
        problems.append("the hider is also the seeker")
    elif template == "decoy" and slots["attacker"] in (slots["protected"], slots["bearer"]):
        problems.append("the attacker is also the one protected or the bearer")
    return problems


def _first(candidates: Sequence[str | None], exclude: set[str]) -> str | None:
    return next((c for c in candidates if c and c not in exclude), None)


def _antagonists(source: Source, exclude: set[str]) -> list[str]:
    by_role = [c["id"] for c in source.cast if c["role"] == "antagonist"]
    by_action = [
        a["agent"] for a in source.record["actions"] if a["action"] in HARMING and a["agent"] in source.characters
    ]
    return [c for c in [*by_role, *by_action] if c not in exclude]


def _others(source: Source, exclude: set[str]) -> list[str]:
    return [c["id"] for c in source.cast if c["id"] not in exclude]


def default_hiding_place(record: dict[str, Any]) -> str:
    """The hide template's default hiding place: what the recorded hiding names, else the place, else the setting."""
    hiding = next((a for a in record["actions"] if a["action"] == "hiding" and a.get("object_en")), None)
    return hiding["object_en"] if hiding else record.get("place_en") or SETTINGS[record["setting"]]


def default_slots(source: Source, core: Core) -> dict[str, Any]:
    """Fill a template's slots from the record alone. Raises ValueError when the cast is too small to fill them."""
    template = source.template
    player = core.player
    record = source.record
    if template == "exchange":
        if core.action == "request":
            giver = _first([core.counterpart, *_others(source, {player})], {player})
            receiver = player
        else:
            asker = [a["agent"] for a in record["actions"] if a["action"] == "request" and a.get("patient") == player]
            giver = player
            receiver = _first([core.counterpart, *asker, *_others(source, {player})], {player})
        if giver is None or receiver is None:
            raise ValueError("an exchange needs two characters")
        objects = " ".join(
            text
            for text in [core.object_en, *(a.get("object_en") for a in record["actions"] if a["action"] == "request")]
            if text
        )
        words = set(re.findall(r"[a-z]+", objects.lower()))
        named = [i for i in source.items if head_noun(i["gloss_en"]) in words or i["function"] in words]
        named.sort(key=lambda i: ASKED_FUNCTIONS.index(i["function"]) if i["function"] in ASKED_FUNCTIONS else 99)
        asked = named[0]["id"] if named else None
        receiver_name, giver_name = with_article(source.gloss(receiver)), with_article(source.gloss(giver))
        asked_en = core.situation_en or (
            f"{receiver_name.capitalize()} asks {giver_name} for {core.object_en}."
            if core.object_en
            else f"{receiver_name.capitalize()} asks {giver_name} for help."
        )
        shared = record["outcome_en"] if core.action in SHARING else f"{receiver_name.capitalize()} is helped."
        refused = (
            record["outcome_en"] if core.action in REFUSING else f"{receiver_name.capitalize()} goes away with nothing."
        )
        return {
            "giver": giver,
            "receiver": receiver,
            "asked_item": asked,
            "asked_en": asked_en,
            "if_shared_en": shared,
            "if_refused_en": refused,
        }
    if template == "hide":
        if source.characters[player]["role"] == "antagonist":
            seeker = player
            hider = _first([core.counterpart, *_others(source, {player})], {player})
        else:
            hider = player
            seeker = _first([*_antagonists(source, {player}), core.counterpart, *_others(source, {player})], {player})
        if hider is None or seeker is None:
            raise ValueError("a hide scene needs two characters")
        threat = record.get("threat_en") or f"{with_article(source.gloss(seeker)).capitalize()} is searching."
        return {"hider": hider, "seeker": seeker, "hiding_place_en": default_hiding_place(record), "threat_en": threat}
    if template == "decoy":
        decoys = decoy_items(source)
        if not decoys:
            raise ValueError("a decoy scene needs a decoy item")
        if source.characters[player]["role"] == "antagonist":
            attacker: str | None = player
        else:
            attacker = _first(_antagonists(source, {player}), set()) or _first(_others(source, {player}), set())
        if attacker is None:
            raise ValueError("a decoy scene needs two characters")
        # The records don't agree on who is the agent of a substitution, so the one protected is
        # the hero or victim among the core action's two parties, and the bearer is the other.
        parties = [c for c in (player, core.counterpart) if c and c != attacker]
        protected = next((c for c in parties if source.characters[c]["role"] in PROTECTED_ROLES), None)
        protected = protected or _first([*parties, *_others(source, {attacker})], set())
        if protected is None:
            raise ValueError("a decoy scene needs someone to protect")
        helpers = [c["id"] for c in source.cast if c["role"] == "helper"]
        bearer = _first([*parties, *helpers], {protected, attacker}) or protected
        return {"protected": protected, "bearer": bearer, "decoy": decoys[0], "attacker": attacker}
    raise ValueError(f"no template {template!r}")


def slots_schema(template: str, source: Source, fixed: dict[str, Any]) -> dict[str, Any]:
    """The JSON Schema of a template's slots for the composer, with closed lists of the episode's IDs.

    A slot that code fixes has a list of one.
    """
    cast = sorted(source.characters)
    properties: dict[str, Any] = {}
    for slot, description in SLOT_DESCRIPTIONS[template].items():
        kind = TEMPLATE_SLOTS[template].get(slot)
        if slot in fixed:
            value = fixed[slot]
            schema: dict[str, Any] = {"type": "null"} if value is None else {"type": "string", "enum": [value]}
            properties[slot] = {**schema, "description": f"{description}; fixed by the recorded action"}
        elif kind == "character":
            properties[slot] = {"type": "string", "enum": cast, "description": description}
        elif slot == "decoy":
            properties[slot] = {"type": "string", "enum": decoy_items(source), "description": description}
        elif slot == "asked_item":
            ids = [item["id"] for item in source.items]
            properties[slot] = (
                {"anyOf": [{"type": "string", "enum": ids}, {"type": "null"}], "description": description}
                if ids
                else {"type": "null", "description": description}
            )
        else:
            properties[slot] = {"type": "string", "description": description}
    return {"type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}
