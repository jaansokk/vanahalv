"""The composer: a language model fills a template from an episode record, through an OpenAI-compatible chat API.

Jaan decided on 30 November 2026 that the composer uses a small OpenAI model for now,
of the same class as the chat models on the DHinfra cluster. The cluster's gateway speaks the same
API, so switching changes only the address, the key and the model name, all set in configuration:

- ``COMPOSER_MODEL``: the model name. Required.
- ``COMPOSER_API_KEY``, or ``OPENAI_API_KEY``: the key.
- ``COMPOSER_BASE_URL``: the API's address, ``https://api.openai.com/v1`` by default.
- ``COMPOSER_RESPONSE_FORMAT``: ``json_schema`` (strict structured output, the default),
  ``json_object``, or ``none``. The last two put the schema in the prompt, for APIs without
  structured output.
- ``COMPOSER_REASONING_EFFORT``: passed on as ``reasoning_effort`` when set.
- ``COMPOSER_TIMEOUT``: seconds, 120 by default.

They are read from the environment, then from a local ``.env``, which git ignores. Keys stay out of git.

The composer reads only the episode's English record: the translation, summary, threat, outcome,
cast, items, the interaction's core and the exit candidates. It never sees the Seto passage, so it
has no Seto to copy. Its output follows a JSON schema whose character, item, candidate and action
IDs are closed lists taken from the episode. The validator checks and repairs it.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol

from annotation.schema import SETTINGS
from scenes.templates import DESCRIPTIONS, SLOT_DESCRIPTIONS, slots_schema
from scenes.validator import MAX_EXITS, MAX_FACETS, MIN_EXITS, MIN_FACETS, OPTIONS, Plan

# composer-v1 picked three actions per exit and no role, and no thread from an earlier episode, on
# the bell scene with gpt-6-luna and gpt-5.6-luna. composer-v2 asks for a role or function with one or
# two actions, and for one exit that follows an earlier episode where a subject carries one. On 20
# episodes, gpt-6-luna left the player out of the slots in 4; composer-v3 says the player fills one.
# composer-v4 fixes the slots of the recorded action's parties and the item asked for, after the
# a review found the composer could move a recorded kindness to another character.
# composer-v5 asks for distinct exits per choice and uses code-written labels.
PROMPT_VERSION = "composer-v5"
DEFAULT_BASE_URL = "https://api.openai.com/v1"
DOTENV = Path(".env")
RESPONSE_FORMATS = ("json_schema", "json_object", "none")


class ComposerError(RuntimeError):
    """The model API failed or refused, so the scene falls back to the template's defaults."""


@dataclass(frozen=True)
class Reply:
    content: str
    usage: dict[str, Any] | None = None


class ChatModel(Protocol):
    """Anything that answers chat messages with JSON for a schema."""

    @property
    def name(self) -> str: ...

    def complete(self, messages: list[dict[str, str]], schema: dict[str, Any]) -> Reply: ...


def read_dotenv(path: Path) -> dict[str, str]:
    """Read KEY=VALUE lines, skipping blanks and comments, and unquoting values."""
    if not path.is_file():
        return {}
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.removeprefix("export ").split("=", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        values[key.strip()] = value
    return values


@dataclass(frozen=True)
class ComposerConfig:
    model: str
    api_key: str = field(repr=False)
    base_url: str = DEFAULT_BASE_URL
    response_format: str = "json_schema"
    reasoning_effort: str | None = None
    timeout: float = 120.0

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None, dotenv: Path | None = DOTENV) -> ComposerConfig:
        """Read the configuration from the environment, then from a ``.env`` file. Raises ValueError if incomplete."""
        values = {**(read_dotenv(dotenv) if dotenv else {}), **(os.environ if env is None else env)}
        model = values.get("COMPOSER_MODEL", "").strip()
        key = (values.get("COMPOSER_API_KEY") or values.get("OPENAI_API_KEY") or "").strip()
        missing = [
            name
            for name, value in (("COMPOSER_MODEL", model), ("COMPOSER_API_KEY or OPENAI_API_KEY", key))
            if not value
        ]
        if missing:
            raise ValueError(f"set {' and '.join(missing)} in the environment or in .env")
        response_format = values.get("COMPOSER_RESPONSE_FORMAT", "json_schema").strip() or "json_schema"
        if response_format not in RESPONSE_FORMATS:
            raise ValueError(f"COMPOSER_RESPONSE_FORMAT must be one of {', '.join(RESPONSE_FORMATS)}")
        return cls(
            model=model,
            api_key=key,
            base_url=(values.get("COMPOSER_BASE_URL") or DEFAULT_BASE_URL).rstrip("/"),
            response_format=response_format,
            reasoning_effort=values.get("COMPOSER_REASONING_EFFORT") or None,
            timeout=float(values.get("COMPOSER_TIMEOUT") or 120),
        )


Opener = Callable[..., Any]


class OpenAICompatible:
    """A chat model behind an OpenAI-compatible ``/chat/completions`` endpoint."""

    def __init__(self, config: ComposerConfig, opener: Opener = urllib.request.urlopen) -> None:
        self.config = config
        self._open = opener

    @property
    def name(self) -> str:
        """The model, with its reasoning effort when set, as the provenance and the cache record it."""
        effort = self.config.reasoning_effort
        return f"{self.config.model}@{effort}" if effort else self.config.model

    def body(self, messages: list[dict[str, str]], schema: dict[str, Any]) -> dict[str, Any]:
        body: dict[str, Any] = {"model": self.config.model, "messages": messages}
        if self.config.response_format == "json_schema":
            body["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": "scene_filling", "strict": True, "schema": schema},
            }
        elif self.config.response_format == "json_object":
            body["response_format"] = {"type": "json_object"}
        if self.config.reasoning_effort:
            body["reasoning_effort"] = self.config.reasoning_effort
        return body

    def complete(self, messages: list[dict[str, str]], schema: dict[str, Any]) -> Reply:
        request = urllib.request.Request(
            f"{self.config.base_url}/chat/completions",
            data=json.dumps(self.body(messages, schema)).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {self.config.api_key}"},
            method="POST",
        )
        try:
            with self._open(request, timeout=self.config.timeout) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")[:500]
            raise ComposerError(f"HTTP {error.code} from {self.config.base_url}: {detail}") from error
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            raise ComposerError(f"no usable answer from {self.config.base_url}: {error}") from error
        try:
            message = payload["choices"][0]["message"]
        except (KeyError, IndexError, TypeError) as error:
            raise ComposerError("the answer has no message") from error
        if message.get("refusal"):
            raise ComposerError(f"the model refused: {message['refusal']}")
        if not message.get("content"):
            raise ComposerError("the answer is empty")
        return Reply(message["content"], payload.get("usage"))


# The prompt

SYSTEM_PROMPT = f"""You compose one scene of a text game built from a recorded Seto wonder tale.

The scene follows one episode of the tale, read by a model into English. Code has already chosen the
template, the player's character, the action the tale records and the facets each exit may follow.
You fill the template's slots and write the English the player reads.

Rules:
- Write in English only. Never write Seto words or Seto names. Call characters and items by their
  English gloss, such as "the little mouse".
- Address the player as "you". The player plays the character the brief names.
- prompt_en: one or two sentences that set up the choice from what the episode tells, without saying
  which option the tale takes.
- recorded: what the tale records. label_en is an imperative of at most eight words, and outcome_en
  says in one sentence what follows in the tale.
- alternative: pick its action from the brief's list. Its label_en is an imperative of at most eight
  words. Its outcome_en says in one sentence what might follow; the tale doesn't show it, so keep it
  plausible and modest.
- exits: pick up to {MAX_EXITS} exits, with at least {MIN_EXITS} when possible. Each follows a different
  character or item from the exit candidates, never the player. Each takes {MIN_FACETS} or {MAX_FACETS} of its facet IDs
  that make one thread a player can follow: its role or item function, and one or two actions. The
  next tale is searched for every facet of the exit taken, so pick facets that belong together, not
  every action the subject is in. Where a subject carries facets from an earlier episode, let one
  exit follow that thread back, as following a mouse to the bread it was given earlier does.
  Code labels each exit by the character or item it follows.
  opened_by lists one or both options after which the exit makes sense: {", ".join(repr(o) for o in OPTIONS)}.
  Both options must open an exit, and they must open different sets of exits. An individual exit
  can open after both options. If only one distinct exit can be made, both options open it.
- Slots: the brief's fixed_slots hold the recorded action's parties and the item asked for; keep
  them as they are. Fill the other character and item slots with IDs from the cast and items.
  Text slots take one short sentence, true to who does what in the fixed slots.
"""


def brief(plan: Plan) -> dict[str, Any]:
    """The English brief the composer reads. It holds no Seto."""
    source, core = plan.source, plan.core
    record = source.record
    acted = next(
        (a for a in record["actions"] if a.get("char_start") == core.span[0] and a["action"] == core.action), None
    )
    return {
        "template": {
            "name": plan.template,
            "means": DESCRIPTIONS[plan.template],
            "slots": SLOT_DESCRIPTIONS[plan.template],
        },
        "episode": {
            "place": record.get("place_en") or SETTINGS[record["setting"]],
            "setting": record["setting"],
            "translation": record["translation_en"],
            "summary": record["summary_en"],
            "threat": record.get("threat_en"),
            "outcome": record["outcome_en"],
        },
        "cast": [{"id": c["id"], "gloss": c["gloss_en"], "kind": c["kind"], "role": c["role"]} for c in source.cast],
        "items": [
            {"id": i["id"], "gloss": i["gloss_en"], "function": i["function"], "magic": i["magic"]}
            for i in source.items
        ],
        "player": {"id": core.player, "gloss": source.gloss(core.player)},
        "fixed_slots": plan.fixed,
        "interaction": {
            "recorded_action": core.action,
            "with": {"id": plan.partner, "gloss": source.gloss(plan.partner)},
            "the_tale_shows": core.chosen_en or (source.describe(acted) if acted else core.action),
            "situation": core.situation_en,
            "alternative_actions": list(core.alternatives),
            "alternative_hint": core.alternative_en,
        },
        "exit_candidates": [
            {
                "follows": subject[1],
                "kind": subject[0],
                "gloss": plan.subject_gloss(subject),
                "facets": [
                    {
                        "id": c.id,
                        "facet": c.facet,
                        "value": c.value,
                        "episode": c.from_episode,
                        "evidence": c.evidence_en,
                    }
                    for c in candidates
                ],
            }
            for subject, candidates in plan.candidates.items()
        ],
    }


def output_schema(plan: Plan) -> dict[str, Any]:
    """The JSON Schema of the composer's reply, in the subset strict structured output accepts."""

    def closed(properties: dict[str, Any]) -> dict[str, Any]:
        return {"type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}

    text = {"type": "string"}
    candidate_ids = [c.id for candidates in plan.candidates.values() for c in candidates]
    return closed(
        {
            "slots": slots_schema(plan.template, plan.source, plan.fixed),
            "prompt_en": text,
            "recorded": closed({"label_en": text, "outcome_en": text}),
            "alternative": closed(
                {
                    "action": {"type": "string", "enum": list(plan.core.alternatives)},
                    "label_en": text,
                    "outcome_en": text,
                }
            ),
            "exits": {
                "type": "array",
                "items": closed(
                    {
                        "follows": {"type": "string", "enum": [subject[1] for subject in plan.candidates]},
                        "facets": {"type": "array", "items": {"type": "string", "enum": candidate_ids}},
                        "opened_by": {"type": "array", "items": {"type": "string", "enum": list(OPTIONS)}},
                    }
                ),
            },
        }
    )


def messages(plan: Plan, schema: dict[str, Any], response_format: str = "json_schema") -> list[dict[str, str]]:
    user = "Fill the template for this episode.\n\n" + json.dumps(brief(plan), ensure_ascii=False, indent=1)
    if response_format != "json_schema":
        user += "\n\nReply with one JSON object that follows this JSON Schema:\n" + json.dumps(schema)
    return [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}]
