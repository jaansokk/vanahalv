import json
import subprocess
from pathlib import Path

import pytest

from annotation import run
from annotation.run import MODELS, claude_command, codex_command, estimate_cost, parse_claude, parse_codex


def test_claude_command_turns_tools_and_user_settings_off():
    command = claude_command("claude-sonnet-5-5", "low", {"type": "object"})
    joined = " ".join(command)
    assert command[:2] == ["claude", "-p"]
    assert "--effort low" in joined and "--model claude-sonnet-5-5" in joined
    assert command[command.index("--tools") + 1] == ""
    assert command[command.index("--setting-sources") + 1] == ""
    assert json.loads(command[command.index("--json-schema") + 1]) == {"type": "object"}


def test_codex_command_sets_reasoning_schema_and_sandbox(tmp_path):
    command = codex_command("gpt-6.2-sol", "medium", tmp_path / "s.json", tmp_path / "o.json", tmp_path)
    assert command[:2] == ["codex", "exec"]
    assert "model_reasoning_effort=medium" in command
    assert command[command.index("--sandbox") + 1] == "read-only"
    assert "--ignore-user-config" in command and command[-1] == "-"


def test_parse_claude_reads_structured_output_and_usage(reading):
    stdout = json.dumps(
        {
            "is_error": False,
            "subtype": "success",
            "structured_output": reading,
            "usage": {
                "input_tokens": 10,
                "cache_creation_input_tokens": 1000,
                "cache_read_input_tokens": 5,
                "output_tokens": 300,
                "output_tokens_details": {"thinking_tokens": 40},
            },
            "total_cost_usd": 0.02,
        }
    )
    parsed = parse_claude(stdout)
    assert parsed["reading"] == reading and parsed["error"] is None
    assert (parsed["input_tokens"], parsed["output_tokens"], parsed["reasoning_tokens"]) == (1015, 300, 40)
    assert estimate_cost("claude-sonnet-5-5", parsed) == 0.02


def test_parse_claude_reports_errors():
    assert parse_claude("not json")["error"].startswith("unreadable")
    parsed = parse_claude(json.dumps({"is_error": True, "subtype": "error_max_turns", "result": "x"}))
    assert parsed["reading"] is None and "error_max_turns" in parsed["error"]


def test_parse_codex_sums_usage_and_counts_tool_calls(reading):
    events = "\n".join(
        json.dumps(e)
        for e in [
            {"type": "thread.started"},
            {"type": "item.completed", "item": {"type": "command_execution"}},
            {"type": "item.completed", "item": {"type": "agent_message", "text": "{}"}},
            {
                "type": "turn.completed",
                "usage": {
                    "input_tokens": 21000,
                    "cached_input_tokens": 100,
                    "output_tokens": 50,
                    "reasoning_output_tokens": 7,
                },
            },
        ]
    )
    parsed = parse_codex(events, json.dumps(reading))
    assert parsed["reading"] == reading and parsed["error"] is None
    assert (parsed["input_tokens"], parsed["reasoning_tokens"], parsed["tool_calls"]) == (21000, 7, 1)
    assert estimate_cost("an-unpriced-model", parsed) is None
    assert estimate_cost("gpt-6.2-sol", parsed) == pytest.approx((21000 - 100) * 2e-6 + 100 * 1e-7 + 50 * 1e-5)


def test_parse_codex_reports_missing_output():
    assert parse_codex(json.dumps({"type": "turn.failed", "error": "x"}), "")["error"].startswith(
        '{"type": "turn.failed"'
    )
    assert parse_codex("", "")["error"] == "no final message"


def test_estimate_cost_from_price_table(monkeypatch):
    monkeypatch.setitem(run.PRICES, "gpt-6.2-sol", {"input": 2.0, "cached_input": 0.5, "output": 10.0})
    parsed = {"cost_usd": None, "input_tokens": 1_000_000, "cached_input_tokens": 200_000, "output_tokens": 100_000}
    assert estimate_cost("gpt-6.2-sol", parsed) == pytest.approx(1.6 + 0.1 + 1.0)


@pytest.mark.parametrize("model_name", ["sonnet", "terra"])
def test_run_tale_end_to_end_with_a_fake_cli(model_name, reading, tale, tmp_path, monkeypatch):
    monkeypatch.setattr(run, "load_tale", lambda _: tale)
    seen = {}

    def fake_run(command, input, cwd, env, **kwargs):
        seen["command"], seen["prompt"] = command, input
        if command[0] == "claude":
            stdout = json.dumps({"structured_output": reading, "usage": {"output_tokens": 9}, "total_cost_usd": 0.01})
        else:
            Path(command[command.index("-o") + 1]).write_text(json.dumps(reading))
            stdout = json.dumps({"type": "turn.completed", "usage": {"input_tokens": 5, "output_tokens": 9}})
        return subprocess.CompletedProcess(command, 0, stdout, "")

    monkeypatch.setattr(run.subprocess, "run", fake_run)
    out_dir = tmp_path / "run"
    out_dir.mkdir()
    entry = run.run_tale(tale.record_id, MODELS[model_name], "low", "seto", out_dir, "cli 1.0")
    assert entry["ok"] and entry["output_tokens"] == 9
    assert entry["checks"]["quotes_valid"] == 3 and entry["checks"]["coverage_ok"]
    assert "<seto_text>" in seen["prompt"] and "<estonian_gloss>" not in seen["prompt"]
    records = (out_dir / f"{tale.record_id}.records.jsonl").read_text().splitlines()
    assert len(records) == 2


def test_summarise_uses_latest_entry_per_tale(tmp_path):
    log = tmp_path / "sonnet-low-seto" / "log.jsonl"
    log.parent.mkdir()
    checks = {
        "schema_valid": True,
        "coverage_ok": True,
        "quotes": 4,
        "quotes_valid": 3,
        "characters": 2,
        "names_found": 2,
    }
    base = {
        "record_id": "a",
        "ok": True,
        "input_tokens": 10,
        "output_tokens": 5,
        "wall_s": 1.0,
        "cost_usd": 0.1,
        "checks": checks,
    }
    lines = [{**base, "ok": False, "checks": None}, base, {**base, "record_id": "b"}]
    log.write_text("\n".join(map(json.dumps, lines)))
    (row,) = run.summarise(tmp_path)
    assert (row["tales"], row["ok"], row["quote_validity"], row["cost_usd"]) == (2, 2, 0.75, 0.2)


def test_isolated_codex_home_links_only_the_login(tmp_path):
    user_home = tmp_path / "user"
    user_home.mkdir()
    (user_home / "auth.json").write_text("{}")
    (user_home / "AGENTS.md").write_text("# Personal instructions")
    home = run.isolated_codex_home(tmp_path / "isolated", user_home)
    assert [p.name for p in home.iterdir()] == ["auth.json"]
    assert (home / "auth.json").resolve() == (user_home / "auth.json").resolve()
    assert run.isolated_codex_home(tmp_path / "isolated", user_home) == home  # idempotent


def test_run_id_names_prompt_versions_after_v0():
    assert run.run_id("terra", "low", "seto") == "terra-low-seto"
    assert run.run_id("terra", "low", "seto", prompt="v0") == "terra-low-seto"
    assert run.run_id("terra", "medium", "seto", prompt="v1") == "terra-medium-seto-v1"
    assert run.run_id("terra", "low", "seto", "smoke", "v1") == "terra-low-seto-v1-smoke"


def _fake_attempts(monkeypatch, outcomes):
    """Make run_tale return scripted outcomes, writing one file per attempt."""
    calls = iter(outcomes)

    def fake_run_tale(record_id, model, effort, condition, out_dir, version, codex_home, prompt_version):
        ok, checks, output_tokens, label = next(calls)
        (out_dir / f"{record_id}.reading.json").write_text(label)
        return {
            "run_id": out_dir.name,
            "record_id": record_id,
            "ok": ok,
            "error": None if ok else "boom",
            "checks": checks,
            "output_tokens": output_tokens,
            "wall_s": 1.0,
            "cost_usd": 0.05,
        }

    monkeypatch.setattr(run, "run_tale", fake_run_tale)


CLEAN = {"schema_valid": True, "short_translations": 0, "long_episodes": 0}
SHORT = {"schema_valid": True, "short_translations": 1, "long_episodes": 1}


def _reruns(tmp_path, reruns=1):
    out_dir = tmp_path / "terra-medium-seto-v4"
    return out_dir, run.run_with_reruns("mjp1", MODELS["terra"], "medium", "seto", out_dir, "cli", reruns=reruns)


def test_rerun_reasons():
    assert run.rerun_reasons({"ok": False, "checks": None}) == ["failed"]
    assert run.rerun_reasons({"ok": True, "checks": {"schema_valid": False}}) == ["schema invalid"]
    assert run.rerun_reasons({"ok": True, "checks": SHORT}) == ["short_translations 1", "long_episodes 1"]
    assert run.rerun_reasons({"ok": True, "checks": CLEAN}) == []


def test_clean_tale_runs_once(tmp_path, monkeypatch):
    _fake_attempts(monkeypatch, [(True, CLEAN, 900, "first")])
    out_dir, entry = _reruns(tmp_path)
    assert entry["attempt"] == 1 and len(entry["attempts"]) == 1 and entry["flags"] == []
    assert not (out_dir / "attempts").exists()


def test_flagged_tale_reruns_and_keeps_the_better_attempt(tmp_path, monkeypatch):
    _fake_attempts(monkeypatch, [(True, SHORT, 3000, "abridged"), (True, CLEAN, 9000, "complete")])
    out_dir, entry = _reruns(tmp_path)
    assert entry["attempt"] == 2 and entry["flags"] == [] and entry["run_id"] == out_dir.name
    assert [a["flags"] for a in entry["attempts"]] == [["short_translations 1", "long_episodes 1"], []]
    assert (out_dir / "mjp1.reading.json").read_text() == "complete"
    assert (out_dir / "attempts" / "mjp1-1" / "mjp1.reading.json").read_text() == "abridged"
    assert not (out_dir / "attempts" / "mjp1-2").exists()
    assert run.spent(entry) == pytest.approx(0.10)


def test_worse_rerun_is_set_aside(tmp_path, monkeypatch):
    _fake_attempts(monkeypatch, [(True, SHORT, 3000, "abridged"), (False, None, 0, "failed")])
    out_dir, entry = _reruns(tmp_path)
    assert entry["attempt"] == 1 and entry["flags"] == ["short_translations 1", "long_episodes 1"]
    assert (out_dir / "mjp1.reading.json").read_text() == "abridged"
    assert (out_dir / "attempts" / "mjp1-2" / "mjp1.reading.json").read_text() == "failed"


def test_reruns_stop_at_the_limit(tmp_path, monkeypatch):
    _fake_attempts(monkeypatch, [(False, None, 0, "a"), (False, None, 0, "b"), (True, CLEAN, 10, "c")])
    _, entry = _reruns(tmp_path, reruns=1)
    assert len(entry["attempts"]) == 2 and entry["flags"] == ["failed"]


def test_summarise_counts_reruns_and_their_cost(tmp_path):
    log = tmp_path / "terra-medium-seto-v4" / "log.jsonl"
    log.parent.mkdir()
    checks = {**CLEAN, "coverage_ok": True, "quotes": 2, "quotes_valid": 2, "characters": 1, "names_found": 1}
    entry = {"record_id": "a", "ok": True, "input_tokens": 1, "output_tokens": 1, "wall_s": 1.0, "checks": checks}
    attempts = [{"cost_usd": 0.05}, {"cost_usd": 0.07}]
    log.write_text(json.dumps({**entry, "cost_usd": 0.07, "flags": [], "attempts": attempts}))
    (row,) = run.summarise(tmp_path)
    assert (row["cost_usd"], row["reruns"], row["still_flagged"]) == (0.12, 1, 0)


def test_corpus_batches_take_the_next_tales_not_yet_done(tmp_path, monkeypatch):
    import argparse

    monkeypatch.setattr(run, "CORPUS_RUNS_DIR", tmp_path / "runs")
    monkeypatch.setattr(run, "all_tales", lambda: [f"mjp0{n}" for n in range(1, 8)])
    monkeypatch.setattr(run, "cli_version", lambda cli: "codex 1.0")
    monkeypatch.setattr(run, "isolated_codex_home", lambda: tmp_path / "home")

    def fake(record_id, *args):
        if record_id == "mjp03":
            raise RuntimeError("crash")
        return {"record_id": record_id, "ok": True, "error": None, "checks": CLEAN, "flags": [], "attempt": 1,
                "attempts": [{}], "wall_s": 1.0, "output_tokens": 1}  # fmt: skip

    monkeypatch.setattr(run, "run_with_reruns", fake)
    args = argparse.Namespace(
        model="terra", effort="medium", condition="seto", label=None, prompt="v4", corpus=True, tales=None,
        limit=3, force=False, codex_home=None, parallel=2, reruns=1,
    )  # fmt: skip
    run.run(args)
    log = tmp_path / "runs" / "terra-medium-seto-v4" / "log.jsonl"
    assert sorted(json.loads(line)["record_id"] for line in log.read_text().splitlines()) == ["mjp01", "mjp02"]
    run.run(args)  # the crashed tale is not done, so it comes first again
    logged = [json.loads(line)["record_id"] for line in log.read_text().splitlines()]
    assert sorted(logged) == ["mjp01", "mjp02", "mjp04", "mjp05"]
