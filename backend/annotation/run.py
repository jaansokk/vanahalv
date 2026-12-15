"""Run one pilot condition: a model, a reasoning level and a prompt condition, on the tales.

Examples:

    python -m annotation.run --model sonnet --effort low --condition seto
    python -m annotation.run --model sol --effort low --condition gloss --tales mjp02327
    python -m annotation.run --summary
    python -m annotation.run --corpus --model terra --effort medium --limit 50 --parallel 5

Each call runs the CLI non-interactively in an empty directory, with tools off and the
user's own settings left out where the CLI allows it. Codex runs use a separate CODEX_HOME
that holds only a link to the user's login, so the user's own AGENTS.md stays out. Neither
CLI exposes temperature.
Outputs go to ``dataset/en-annotation-pilot/runs/<run_id>/``, or with ``--corpus`` to
``dataset/en-annotation/runs/<run_id>/``, which git ignores: the raw CLI output, the parsed
reading, its episode records, and one log line per tale in ``log.jsonl``.

A tale runs again, by default once, when it fails or the validator flags its reading: an
episode whose English is much shorter than its Seto text, or one too long for a scene. Both
happened at random in the pilot. The best attempt stays in the run folder, and the others
go to ``attempts/<record_id>-<n>/``.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from annotation import neurotolge
from annotation.corpus import ANNOTATION_DIR, OUTPUT_DIR, PILOT_TALES, all_tales, load_tale
from annotation.prompt import PROMPT_VERSION, PROMPT_VERSIONS, SCHEMA_FOR_PROMPT, SYSTEM_PROMPT, user_prompt
from annotation.schema import build_schema
from annotation.validate import validate

RUNS_DIR = OUTPUT_DIR / "runs"
CORPUS_RUNS_DIR = ANNOTATION_DIR / "runs"
CODEX_HOME = Path.home() / ".cache" / "crash-annotation" / "codex-home"
USER_CODEX_HOME = Path.home() / ".codex"
CONDITIONS = ("seto", "gloss")
EFFORTS = ("low", "medium", "high")
TIMEOUT_S = 1200
RERUN_CHECKS = ("short_translations", "long_episodes")


@dataclass(frozen=True)
class Model:
    name: str
    cli: str
    model_id: str


MODELS = {
    m.name: m
    for m in (
        Model("sonnet", "claude", "claude-sonnet-5-5"),
        Model("opus", "claude", "claude-opus-5-5"),
        Model("terra", "codex", "gpt-6.1-terra"),
        Model("sol", "codex", "gpt-6.2-sol"),
    )
}

# US dollars per million tokens, for models whose CLI reports no cost: OpenAI's Standard
# tier for prompts up to 272K tokens, from developers.openai.com/api/docs/pricing, read on
# 29 November 2026. The Batch tier costs half. A model without a price logs no estimate.
PRICES: dict[str, dict[str, float] | None] = {
    "gpt-6.1-terra": {"input": 1.00, "cached_input": 0.05, "output": 5.00},
    "gpt-6.2-sol": {"input": 2.00, "cached_input": 0.10, "output": 10.00},
}


def run_id(model: str, effort: str, condition: str, label: str | None = None, prompt: str = "v0") -> str:
    """Name a run. Prompt versions after v0 are part of the name, so earlier runs keep theirs."""
    version = prompt if prompt != "v0" else None
    return "-".join(part for part in (model, effort, condition, version, label) if part)


def claude_command(model_id: str, effort: str, schema: dict[str, Any]) -> list[str]:
    return [
        "claude", "-p",
        "--model", model_id,
        "--effort", effort,
        "--output-format", "json",
        "--json-schema", json.dumps(schema),
        "--tools", "",
        "--system-prompt", SYSTEM_PROMPT,
        "--no-session-persistence",
        "--strict-mcp-config",
        "--setting-sources", "",
    ]  # fmt: skip


def codex_command(model_id: str, effort: str, schema_path: Path, last_path: Path, workdir: Path) -> list[str]:
    return [
        "codex", "exec",
        "-m", model_id,
        "-c", f"model_reasoning_effort={effort}",
        "--ignore-user-config",
        "--ignore-rules",
        "--output-schema", str(schema_path),
        "-o", str(last_path),
        "--json",
        "--skip-git-repo-check",
        "--ephemeral",
        "--sandbox", "read-only",
        "-C", str(workdir),
        "-",
    ]  # fmt: skip


def parse_claude(stdout: str) -> dict[str, Any]:
    """Return the reading, token usage, reported cost and any error from Claude's JSON."""
    try:
        data = json.loads(stdout)
    except json.JSONDecodeError as error:
        return {"reading": None, "error": f"unreadable CLI output: {error}"}
    usage = data.get("usage") or {}
    reading = data.get("structured_output")
    message = None
    if data.get("is_error") or reading is None:
        message = f"{data.get('subtype')}: {str(data.get('result'))[:300]}"
    return {
        "reading": reading,
        "error": message,
        "input_tokens": usage.get("input_tokens", 0)
        + usage.get("cache_creation_input_tokens", 0)
        + usage.get("cache_read_input_tokens", 0),
        "cached_input_tokens": usage.get("cache_read_input_tokens", 0),
        "output_tokens": usage.get("output_tokens", 0),
        "reasoning_tokens": (usage.get("output_tokens_details") or {}).get("thinking_tokens", 0),
        "cost_usd": data.get("total_cost_usd"),
        "tool_calls": len(data.get("permission_denials") or []),
    }


def parse_codex(events: str, last_message: str) -> dict[str, Any]:
    """Return the reading, token usage and any error from Codex's JSONL events."""
    usage: dict[str, int] = {}
    errors: list[str] = []
    tool_calls = 0
    for line in events.splitlines():
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        kind = event.get("type")
        if kind == "turn.completed":
            for key, value in (event.get("usage") or {}).items():
                usage[key] = usage.get(key, 0) + value
        elif kind in ("turn.failed", "error"):
            errors.append(json.dumps(event)[:300])
        elif kind == "item.completed" and (event.get("item") or {}).get("type") not in (
            "agent_message",
            "reasoning",
        ):
            tool_calls += 1
    reading = None
    try:
        reading = json.loads(last_message) if last_message.strip() else None
    except json.JSONDecodeError as error:
        errors.append(f"unreadable final message: {error}")
    if reading is None and not errors:
        errors.append("no final message")
    return {
        "reading": reading,
        "error": "; ".join(errors) or None,
        "input_tokens": usage.get("input_tokens", 0),
        "cached_input_tokens": usage.get("cached_input_tokens", 0),
        "output_tokens": usage.get("output_tokens", 0),
        "reasoning_tokens": usage.get("reasoning_output_tokens", 0),
        "cost_usd": None,
        "tool_calls": tool_calls,
    }


def estimate_cost(model_id: str, parsed: dict[str, Any]) -> float | None:
    if parsed.get("cost_usd") is not None:
        return parsed["cost_usd"]
    price = PRICES.get(model_id)
    if not price:
        return None
    uncached = parsed["input_tokens"] - parsed["cached_input_tokens"]
    return (
        uncached * price["input"]
        + parsed["cached_input_tokens"] * price.get("cached_input", price["input"])
        + parsed["output_tokens"] * price["output"]
    ) / 1_000_000


def isolated_codex_home(path: Path = CODEX_HOME, user_home: Path = USER_CODEX_HOME) -> Path:
    """Return a CODEX_HOME holding only a link to the user's login, creating it if needed.

    It lives outside the repository and the dataset, so the link is never shared with them.
    """
    path.mkdir(parents=True, exist_ok=True)
    link = path / "auth.json"
    if not link.exists() and not link.is_symlink():
        link.symlink_to(user_home / "auth.json")
    return path


def cli_version(cli: str) -> str:
    result = subprocess.run([cli, "--version"], capture_output=True, text=True, timeout=60, check=False)
    return result.stdout.strip().splitlines()[0] if result.stdout.strip() else "unknown"


def _gloss(record_id: str, text: str) -> str:
    path = neurotolge.gloss_path(record_id, "est")
    if path.exists():
        return path.read_text(encoding="utf-8")
    gloss = neurotolge.translate(text, tgt="est")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(gloss + "\n", encoding="utf-8")
    return gloss


def run_tale(
    record_id: str,
    model: Model,
    effort: str,
    condition: str,
    out_dir: Path,
    version: str,
    codex_home: Path | None = None,
    prompt_version: str = PROMPT_VERSION,
) -> dict[str, Any]:
    tale = load_tale(record_id)
    gloss = _gloss(record_id, tale.text) if condition == "gloss" else None
    prompt = user_prompt(tale.text, gloss, prompt_version)
    schema = build_schema(SCHEMA_FOR_PROMPT[prompt_version])
    started = datetime.now(UTC)
    clock = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="pilot-") as tmp:
        workdir = Path(tmp)
        env = dict(os.environ)
        if model.cli == "claude":
            command = claude_command(model.model_id, effort, schema)
        else:
            schema_path = workdir / "schema.json"
            schema_path.write_text(json.dumps(schema), encoding="utf-8")
            last_path = workdir / "last.json"
            command = codex_command(model.model_id, effort, schema_path, last_path, workdir)
            if codex_home is not None:
                env["CODEX_HOME"] = str(codex_home)
        try:
            result = subprocess.run(
                command,
                input=prompt,
                capture_output=True,
                text=True,
                cwd=workdir,
                env=env,
                timeout=TIMEOUT_S,
                check=False,
            )
            exit_code, stdout, stderr = result.returncode, result.stdout, result.stderr
        except subprocess.TimeoutExpired as expired:
            partial = expired.stdout or ""
            exit_code, stderr = None, f"timed out after {TIMEOUT_S} s"
            stdout = partial.decode() if isinstance(partial, bytes) else partial
        wall_s = round(time.monotonic() - clock, 1)
        if model.cli == "claude":
            parsed = parse_claude(stdout)
            (out_dir / f"{record_id}.raw.json").write_text(stdout, encoding="utf-8")
        else:
            last = last_path.read_text(encoding="utf-8") if last_path.exists() else ""
            parsed = parse_codex(stdout, last)
            (out_dir / f"{record_id}.events.jsonl").write_text(stdout, encoding="utf-8")
            (out_dir / f"{record_id}.last.json").write_text(last, encoding="utf-8")
    if stderr.strip():
        (out_dir / f"{record_id}.stderr.txt").write_text(stderr, encoding="utf-8")

    checks = None
    reading = parsed.pop("reading")
    if reading is not None:
        (out_dir / f"{record_id}.reading.json").write_text(
            json.dumps(reading, ensure_ascii=False, indent=1), encoding="utf-8"
        )
        report = validate(reading, tale)
        checks = report.summary()
        with (out_dir / f"{record_id}.records.jsonl").open("w", encoding="utf-8") as handle:
            for record in report.records:
                handle.write(json.dumps(record, ensure_ascii=False) + "\n")
    if exit_code not in (0, None) and not parsed["error"]:
        parsed["error"] = f"exit code {exit_code}"

    return {
        "run_id": out_dir.name,
        "record_id": record_id,
        "model": model.name,
        "model_id": model.model_id,
        "cli": version,
        "effort": effort,
        "condition": condition,
        "prompt_version": prompt_version,
        "schema_version": SCHEMA_FOR_PROMPT[prompt_version],
        "temperature": None,
        "codex_home": str(codex_home) if codex_home else None,
        "started_at": started.isoformat(timespec="seconds"),
        "wall_s": wall_s,
        "exit_code": exit_code,
        "ok": reading is not None and not parsed["error"],
        **parsed,
        "cost_usd": estimate_cost(model.model_id, parsed),
        "cost_reported": parsed["cost_usd"] is not None,
        "checks": checks,
    }


def rerun_reasons(entry: dict[str, Any]) -> list[str]:
    """Return why a tale should run again: it failed, or the validator flagged its reading."""
    if not entry["ok"]:
        return ["failed"]
    checks = entry["checks"] or {}
    if not checks.get("schema_valid", True):
        return ["schema invalid"]
    return [f"{name} {checks[name]}" for name in RERUN_CHECKS if checks.get(name)]


def _rank(entry: dict[str, Any]) -> tuple[bool, bool, int, int]:
    """Order attempts: working before failed, valid before invalid, fewer flags, more output."""
    checks = entry["checks"] or {}
    flagged = sum(checks.get(name) or 0 for name in RERUN_CHECKS)
    return (not entry["ok"], not checks.get("schema_valid", False), flagged, -entry["output_tokens"])


def _move_tale_files(src: Path, dst: Path, record_id: str) -> None:
    dst.mkdir(parents=True, exist_ok=True)
    for path in src.glob(f"{record_id}.*"):
        if path.is_file():
            shutil.move(path, dst / path.name)


def run_with_reruns(
    record_id: str,
    model: Model,
    effort: str,
    condition: str,
    out_dir: Path,
    version: str,
    codex_home: Path | None = None,
    prompt_version: str = PROMPT_VERSION,
    reruns: int = 1,
) -> dict[str, Any]:
    """Run a tale, and again up to ``reruns`` times while it fails or its reading is flagged.

    The best attempt's files stay in ``out_dir``, the others go to ``attempts/<record_id>-<n>/``.
    The log entry is the kept attempt's, with its remaining flags and a summary of every attempt.
    """

    def attempt(n: int, directory: Path) -> dict[str, Any]:
        directory.mkdir(parents=True, exist_ok=True)
        entry = run_tale(record_id, model, effort, condition, directory, version, codex_home, prompt_version)
        return {**entry, "run_id": out_dir.name, "attempt": n}

    best = attempt(1, out_dir)
    tried = [best]
    while rerun_reasons(best) and len(tried) <= reruns:
        n = len(tried) + 1
        attempt_dir = out_dir / "attempts" / f"{record_id}-{n}"
        entry = attempt(n, attempt_dir)
        tried.append(entry)
        if _rank(entry) < _rank(best):
            _move_tale_files(out_dir, out_dir / "attempts" / f"{record_id}-{best['attempt']}", record_id)
            _move_tale_files(attempt_dir, out_dir, record_id)
            attempt_dir.rmdir()
            best = entry
    summaries = [
        {
            "attempt": e["attempt"],
            "ok": e["ok"],
            "flags": rerun_reasons(e),
            "wall_s": e["wall_s"],
            "output_tokens": e["output_tokens"],
            "cost_usd": e["cost_usd"],
        }
        for e in tried
    ]
    return {**best, "flags": rerun_reasons(best), "attempts": summaries}


def spent(entry: dict[str, Any]) -> float | None:
    """Return what a tale cost over all its attempts, or None if any cost is unknown."""
    costs = [a["cost_usd"] for a in entry.get("attempts", [entry])]
    return None if any(c is None for c in costs) else sum(costs)


def _done(out_dir: Path) -> set[str]:
    log = out_dir / "log.jsonl"
    if not log.exists():
        return set()
    return {entry["record_id"] for entry in map(json.loads, log.read_text().splitlines()) if entry["ok"]}


def run(args: argparse.Namespace) -> None:
    model = MODELS[args.model]
    runs_dir = CORPUS_RUNS_DIR if args.corpus else RUNS_DIR
    out_dir = runs_dir / run_id(args.model, args.effort, args.condition, args.label, args.prompt)
    out_dir.mkdir(parents=True, exist_ok=True)
    if args.tales:
        tales = args.tales.split(",")
    else:
        tales = all_tales() if args.corpus else list(PILOT_TALES)
    done = set() if args.force else _done(out_dir)
    todo = [t for t in tales if t not in done]
    if args.limit is not None:
        todo = todo[: args.limit]
    version = cli_version(model.cli)
    print(f"{out_dir.name}: {len(todo)} of {len(tales)} tales to run with {version}, {len(done)} done before")
    codex_home = None
    if model.cli == "codex":
        codex_home = Path(args.codex_home).expanduser() if args.codex_home else isolated_codex_home()

    def one(record_id: str) -> dict[str, Any]:
        return run_with_reruns(
            record_id, model, args.effort, args.condition, out_dir, version, codex_home, args.prompt, args.reruns
        )

    with ThreadPoolExecutor(max_workers=args.parallel) as pool:
        futures = [pool.submit(one, record_id) for record_id in todo]
        for n, future in enumerate(as_completed(futures), start=1):
            try:
                entry = future.result()
            except Exception as error:  # noqa: BLE001 - one tale's crash must not stop the batch
                print(f"  [{n}/{len(todo)}] {todo[futures.index(future)]}: CRASHED {error!r}"[:200], flush=True)
                continue
            with (out_dir / "log.jsonl").open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(entry, ensure_ascii=False) + "\n")
            checks = entry["checks"] or {}
            flags = f" | still flagged: {', '.join(entry['flags'])}" if entry["flags"] else ""
            print(
                f"  [{n}/{len(todo)}] {entry['record_id']}: "
                f"{'ok' if entry['ok'] else 'FAILED ' + str(entry['error'])[:120]}"
                f" | attempt {entry['attempt']} of {len(entry['attempts'])}"
                f" | {entry['wall_s']} s, {entry['output_tokens']} out"
                f" | quotes {checks.get('quotes_valid')}/{checks.get('quotes')}"
                f" | starts {checks.get('starts_found')}/{checks.get('episodes')}{flags}",
                flush=True,
            )


def latest_entries(run_dir: Path) -> dict[str, dict[str, Any]]:
    """Return the latest log entry for each tale in a run."""
    log = run_dir / "log.jsonl"
    latest: dict[str, dict[str, Any]] = {}
    if log.exists():
        for entry in map(json.loads, log.read_text().splitlines()):
            latest[entry["record_id"]] = entry
    return latest


def summarise(runs_dir: Path = RUNS_DIR) -> list[dict[str, Any]]:
    """Aggregate the latest log entry per tale for each run."""
    rows = []
    for log in sorted(runs_dir.glob("*/log.jsonl")):
        entries = list(latest_entries(log.parent).values())
        checked = [e["checks"] for e in entries if e["checks"]]
        quotes = sum(c["quotes"] for c in checked)
        names = sum(c["characters"] for c in checked)
        costs = [spent(e) for e in entries]
        rows.append(
            {
                "run_id": log.parent.name,
                "tales": len(entries),
                "ok": sum(e["ok"] for e in entries),
                "schema_valid": sum(c["schema_valid"] for c in checked),
                "coverage_ok": sum(c["coverage_ok"] for c in checked),
                "quote_validity": round(sum(c["quotes_valid"] for c in checked) / quotes, 3) if quotes else None,
                "names_found": round(sum(c["names_found"] for c in checked) / names, 3) if names else None,
                "input_tokens": sum(e["input_tokens"] for e in entries),
                "output_tokens": sum(e["output_tokens"] for e in entries),
                "wall_s": round(sum(e["wall_s"] for e in entries), 1),
                "cost_usd": round(sum(c for c in costs if c is not None), 4) if None not in costs else None,
                "reruns": sum(len(e.get("attempts", [e])) - 1 for e in entries),
                "still_flagged": sum(bool(e.get("flags")) for e in entries),
            }
        )
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--model", choices=sorted(MODELS))
    parser.add_argument("--effort", choices=EFFORTS, default="low")
    parser.add_argument("--condition", choices=CONDITIONS, default="seto")
    parser.add_argument("--corpus", action="store_true", help="the full corpus, written to dataset/en-annotation/")
    parser.add_argument("--tales", help="comma-separated record IDs, by default the pilot's, or all with --corpus")
    parser.add_argument("--limit", type=int, help="run at most this many tales not yet done, in order")
    parser.add_argument("--prompt", choices=PROMPT_VERSIONS, default=PROMPT_VERSION, help="prompt version")
    parser.add_argument("--label", help="suffix for the run ID, such as smoke")
    parser.add_argument("--parallel", type=int, default=3)
    parser.add_argument("--force", action="store_true", help="rerun tales that already succeeded")
    parser.add_argument("--reruns", type=int, default=1, help="reruns of a tale that fails or is flagged")
    parser.add_argument("--codex-home", help=f"CODEX_HOME for Codex runs, by default {CODEX_HOME}")
    parser.add_argument("--summary", action="store_true", help="print a summary of all runs")
    args = parser.parse_args()
    if args.summary:
        for row in summarise(CORPUS_RUNS_DIR if args.corpus else RUNS_DIR):
            print(json.dumps(row))
        return
    if not args.model:
        parser.error("--model is required unless --summary is given")
    run(args)


if __name__ == "__main__":
    main()
