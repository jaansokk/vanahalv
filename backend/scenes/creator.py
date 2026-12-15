"""The scene creator: fills a template from the chosen episode and emits a valid scene spec.

For one episode:

1. **Plan.** Code picks the template, the interaction's core and the player, and lists the exit
   candidates (``scenes/source.py``). An episode without a placed choice or core action, or with
   nothing to follow, is not playable.
2. **Compose.** A language model fills the slots, writes the English and picks the exits
   (``scenes/composer.py``).
3. **Validate.** The validator repairs the output, or falls back to the template's defaults
   (``scenes/validator.py``), and the spec is checked against the contract and the tale.

No invalid scene spec leaves the creator: if a repaired spec fails the contract, the scene falls
back to its defaults, and if those fail, the episode is reported as not playable. A fallback scene
has ``provenance.composer: null``, since no model composed it.

The composer reads only the episode, not the signals that led to it, as Jaan decided on 30 November
2026. So there is one scene per episode, template, model and prompt version, cached in
``prototype/local/scenes/composed/`` under the run and a hash of the records it reads, and the
engine's ``why`` is attached afterwards with ``attach_why``.
Scene specs quote the tales, so they stay in ``prototype/local/``, which git ignores.

    uv run python -m scenes.creator compose mjp02327 2 [--defaults] [--refresh]
    uv run python -m scenes.creator report [--sample 20] [--seed 0] [--defaults] [--all]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
import time
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from prototype.contract import LOCAL_DIR
from scenes.composer import (
    PROMPT_VERSION,
    ChatModel,
    ComposerConfig,
    ComposerError,
    OpenAICompatible,
    messages,
    output_schema,
)
from scenes.source import RUNS_DIR, Source, Unplayable, load_source, playable_episodes
from scenes.validator import (
    DEFAULTS_VERSION,
    Plan,
    Unusable,
    build_spec,
    default_filling,
    plan_scene,
    repair,
    spec_problems,
)

SCENES_DIR = LOCAL_DIR / "scenes"
CACHE_DIR = SCENES_DIR / "composed"
REPORTS_DIR = SCENES_DIR / "reports"


@dataclass
class Creation:
    """A scene spec with how it was made: composed as is, repaired, or a fallback to the template's defaults."""

    spec: dict[str, Any]
    outcome: str
    repairs: list[str] = field(default_factory=list)
    error: str | None = None
    usage: dict[str, Any] | None = None
    seconds: float = 0.0


def _now() -> str:
    return datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _fallback(plan: Plan, created: str, error: str | None, repairs: list[str] | None = None) -> Creation:
    spec = build_spec(plan, default_filling(plan), None, created)
    problems = spec_problems(spec, plan.source)
    if problems:
        raise Unplayable("the template's defaults give an invalid spec: " + "; ".join(problems))
    return Creation(spec, "fallback", repairs or [], error)


def create_scene(source: Source, model: ChatModel | None, *, created: str | None = None) -> Creation:
    """Make a valid scene spec for an episode, with the model if one is given. Raises Unplayable."""
    created = created or _now()
    plan = plan_scene(source)
    defaults = default_filling(plan)
    if model is None:
        return _fallback(plan, created, None)
    schema = output_schema(plan)
    response_format = getattr(getattr(model, "config", None), "response_format", "json_schema")
    started = time.monotonic()
    try:
        reply = model.complete(messages(plan, schema, response_format), schema)
    except ComposerError as error:
        creation = _fallback(plan, created, str(error))
        creation.seconds = time.monotonic() - started
        return creation
    seconds = time.monotonic() - started
    try:
        filling, repairs = repair(reply.content, plan, defaults)
    except Unusable as error:
        creation = _fallback(plan, created, str(error))
        creation.usage, creation.seconds = reply.usage, seconds
        return creation
    composer = {"model": model.name, "prompt_version": PROMPT_VERSION}
    spec = build_spec(plan, filling, composer, created)
    problems = spec_problems(spec, source)
    if problems:
        creation = _fallback(plan, created, "the repaired spec is invalid: " + "; ".join(problems), repairs)
        creation.usage, creation.seconds = reply.usage, seconds
        return creation
    return Creation(spec, "repaired" if repairs else "composed", repairs, None, reply.usage, seconds)


def attach_why(spec: dict[str, Any], why: dict[str, Any] | None, source: Source | None = None) -> dict[str, Any]:
    """The spec with the selection engine's explanation of why its episode was chosen, checked again."""
    with_why = {**spec, "why": why}
    problems = spec_problems(with_why, source) if source else []
    if problems:
        raise ValueError("the spec with its why is invalid: " + "; ".join(problems))
    return with_why


def _slug(text: str) -> str:
    return "".join(ch if ch.isalnum() or ch in "-_." else "-" for ch in text)


def input_digest(source: Source) -> str:
    """A short hash of the records a scene is made from: its episode and the earlier ones of the tale."""
    records = [*source.earlier, source.record]
    return hashlib.sha256(json.dumps(records, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def cache_path(source: Source, model_name: str, cache_dir: Path = CACHE_DIR) -> Path:
    """Where a scene is cached: by episode, template, run, the records, and how the scene was made.

    A change to the records, composer prompt, or template defaults gives a new path.
    """
    made_by = f"{_slug(model_name)}.{PROMPT_VERSION}" if model_name != "defaults" else DEFAULTS_VERSION
    inputs = f"{_slug(source.run)}.{input_digest(source)}"
    name = f"{source.record_id}.{source.episode}.{source.template}.{inputs}.{made_by}.json"
    return cache_dir / name


def cached_scene(
    source: Source, model: ChatModel | None, *, cache_dir: Path = CACHE_DIR, refresh: bool = False
) -> Creation:
    """The scene for an episode from the cache, or made and cached. API failures are not cached, so they retry."""
    path = cache_path(source, model.name if model else "defaults", cache_dir)
    if path.is_file() and not refresh:
        creation = Creation(**json.loads(path.read_text(encoding="utf-8")))
        # The archive reference is metadata, not composed, so a scene cached before it was cleaned
        # gets the source's reference, without making the scene again.
        creation.spec["episode"]["archive_ref"] = source.archive_ref
        return creation
    creation = create_scene(source, model)
    transient = creation.outcome == "fallback" and creation.error is not None and creation.usage is None
    if not transient:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(asdict(creation), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return creation


# The fallback report


def sample_episodes(run_dir: Path, size: int | None, seed: int) -> list[tuple[str, int, str]]:
    """A sample of playable episodes that takes the templates in turn, so each appears; all of them if size is None."""
    episodes = playable_episodes(run_dir)
    if size is None:
        return episodes
    by_template: dict[str, list[tuple[str, int, str]]] = defaultdict(list)
    for episode in episodes:
        by_template[episode[2]].append(episode)
    rng = random.Random(seed)
    for group in by_template.values():
        rng.shuffle(group)
    picked: list[tuple[str, int, str]] = []
    queues = [by_template[t] for t in ("exchange", "hide", "decoy") if by_template[t]]
    while len(picked) < size and any(queues):
        for queue in queues:
            if queue and len(picked) < size:
                picked.append(queue.pop())
    return picked


def repair_kind(repair: str) -> str:
    """A repair without its specifics, such as 'exits: facets are not candidates of', for counting."""
    where, _, detail = repair.partition(": ")
    detail = re.sub(r"\(.*?\)|\[.*?\]|'.*?'|\d+", "", detail.split(";")[0])
    return f"{re.sub(r'/\d+', '', where)}: {' '.join(detail.split())}"


def report(
    run_dir: Path, model: ChatModel | None, episodes: list[tuple[str, int, str]], *, cache_dir: Path = CACHE_DIR,
    refresh: bool = False, log_path: Path | None = None, load: Callable[[Path, str, int], Source] = load_source,
) -> dict[str, Any]:  # fmt: skip
    """Make the scenes of the given episodes and count the outcomes, with the share of fallbacks."""
    outcomes: Counter[str] = Counter()
    by_template: dict[str, Counter[str]] = defaultdict(Counter)
    repairs: Counter[str] = Counter()
    unplayable: Counter[str] = Counter()
    tokens = Counter[str]()
    lines = []
    for record_id, episode, template in episodes:
        source = load(run_dir, record_id, episode)
        try:
            creation = cached_scene(source, model, cache_dir=cache_dir, refresh=refresh)
        except Unplayable as error:
            outcome, reason = "unplayable", str(error)
            unplayable[reason.split(":")[0]] += 1
            lines.append(
                {"record_id": record_id, "episode": episode, "template": template, "outcome": outcome, "error": reason}
            )
        else:
            outcome = creation.outcome
            repairs.update(repair_kind(r) for r in creation.repairs)
            for key, value in (creation.usage or {}).items():
                if isinstance(value, int):
                    tokens[key] += value
            lines.append(
                {
                    "record_id": record_id, "episode": episode, "template": template, "outcome": outcome,
                    "repairs": creation.repairs, "error": creation.error, "usage": creation.usage,
                    "seconds": round(creation.seconds, 2),
                }
            )  # fmt: skip
        outcomes[outcome] += 1
        by_template[template][outcome] += 1
    made = sum(n for outcome, n in outcomes.items() if outcome != "unplayable")
    result = {
        "run": run_dir.name,
        "model": model.name if model else None,
        "prompt_version": PROMPT_VERSION if model else None,
        "episodes": len(episodes),
        "outcomes": dict(outcomes),
        "fallback_share": outcomes["fallback"] / made if made else 0.0,
        "by_template": {template: dict(counts) for template, counts in sorted(by_template.items())},
        "repairs": dict(repairs.most_common()),
        "unplayable": dict(unplayable.most_common()),
        "tokens": dict(tokens),
    }
    if log_path:
        log_path.parent.mkdir(parents=True, exist_ok=True)
        with log_path.open("w", encoding="utf-8") as handle:
            for line in [{"summary": result}, *lines]:
                handle.write(json.dumps(line, ensure_ascii=False) + "\n")
    return result


def _default_run() -> Path:
    runs = sorted(p for p in RUNS_DIR.iterdir() if p.is_dir()) if RUNS_DIR.is_dir() else []
    if len(runs) != 1:
        raise SystemExit(f"pass --run: found {len(runs)} runs in {RUNS_DIR}")
    return runs[0]


def _model(defaults: bool) -> ChatModel | None:
    if defaults:
        return None
    try:
        return OpenAICompatible(ComposerConfig.from_env())
    except ValueError as error:
        raise SystemExit(f"{error}, or pass --defaults to use the template's defaults without a model") from error


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="The scene creator of the selection prototype.")
    parser.add_argument("--run", help=f"run name under {RUNS_DIR}, needed if there is more than one")
    parser.add_argument("--defaults", action="store_true", help="use the template's defaults, without a model")
    parser.add_argument("--refresh", action="store_true", help="make scenes again even when cached")
    sub = parser.add_subparsers(dest="command", required=True)
    compose = sub.add_parser("compose", help="make the scene spec of one episode")
    compose.add_argument("record_id")
    compose.add_argument("episode", type=int)
    report_parser = sub.add_parser("report", help="make scenes for a sample of playable episodes and count fallbacks")
    report_parser.add_argument("--sample", type=int, default=20)
    report_parser.add_argument("--seed", type=int, default=0)
    report_parser.add_argument("--all", action="store_true", help="every playable episode instead of a sample")
    args = parser.parse_args(argv)

    run_dir = RUNS_DIR / args.run if args.run else _default_run()
    model = _model(args.defaults)
    if args.command == "compose":
        source = load_source(run_dir, args.record_id, args.episode)
        creation = cached_scene(source, model, cache_dir=CACHE_DIR, refresh=args.refresh)
        path = cache_path(source, model.name if model else "defaults", CACHE_DIR)
        print(json.dumps({"path": str(path), "outcome": creation.outcome, "repairs": creation.repairs,
                          "error": creation.error, "usage": creation.usage}, ensure_ascii=False, indent=1))  # fmt: skip
        return
    episodes = sample_episodes(run_dir, None if args.all else args.sample, args.seed)
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    log_path = REPORTS_DIR / f"{stamp}.{_slug(model.name if model else 'defaults')}.jsonl"
    result = report(
        run_dir, model, episodes, cache_dir=CACHE_DIR, refresh=args.refresh, log_path=log_path, load=load_source
    )
    print(json.dumps({**result, "log": str(log_path)}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
