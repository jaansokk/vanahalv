"""Works out, from the events as they came, where players stop and what they find.

    uv run python -m analytics.report [--db PATH] [--json]

- A *session* is a dream, or a page load where a level was opened outside one.
- *Play* is the time between two events with nothing holding it. *With scenes* also counts staged
  moments and books. Neither counts loading, the menu, a hidden page or a failure being shown.
- A *stretch* goes from one checkpoint to the next one reached. One that a reload or a late yes cut has
  lost some of its time, so it is counted but left out of the medians.
- What the shortest way through a level does is *required* (``levels.json``). For the rest the report
  tells apart who never got there, who got there and didn't, and who did.

It prints totals only. A session's ID is in none of them.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from statistics import median
from typing import Any

from analytics.app import Settings
from analytics.events import FRAME_EDGES, Levels
from analytics.store import Store

Event = dict[str, Any]
SCENES = {"moment", "reading"}


@dataclass
class Stretch:
    level: str
    start: str
    end: str
    play: int
    with_scenes: int
    failures: int
    cut: bool


@dataclass
class Wait:
    """From something Elli did to the next checkpoint."""

    level: str
    act: str
    checkpoint: str
    play: int
    with_scenes: int


@dataclass
class Visit:
    """A session's play of one level."""

    level: str
    last: str | None = None
    objective: str | None = None
    ended: bool = False
    #: Any part of it without the level's beginning, so that what is missing may only be unknown.
    joined: bool = False
    locations: set[str] = field(default_factory=set)
    offered: set[str] = field(default_factory=set)
    acted: set[str] = field(default_factory=set)
    arrived: set[str] = field(default_factory=set)
    staged: set[str] = field(default_factory=set)
    failures: Counter[str] = field(default_factory=Counter)


@dataclass
class Findings:
    visits: dict[tuple[str, str], Visit] = field(default_factory=dict)
    stretches: list[Stretch] = field(default_factory=list)
    waits: list[Wait] = field(default_factory=list)
    dreams: dict[str, dict[str, Any]] = field(default_factory=dict)
    devices: dict[str, dict[str, Any]] = field(default_factory=dict)
    frames: list[tuple[str, str, Event]] = field(default_factory=list)
    lost: int = 0


def session_of(event: Event) -> str:
    return event["dream"] or event["page"]


def read(events: Iterable[Event], levels: Levels) -> Findings:
    """Goes through each page load's events in order."""
    found = Findings()
    pages: dict[str, list[Event]] = defaultdict(list)
    for event in events:
        pages[event["page"]].append(event)
    # In the order they were played, so that the last of a session is where it stopped.
    for page in sorted(pages.values(), key=lambda p: min(e["time"] for e in p)):
        _read_page(sorted(page, key=lambda e: e["n"]), levels, found)
    return found


def _read_page(events: list[Event], levels: Levels, found: Findings) -> None:
    held: set[str] = set()
    play = with_scenes = 0
    before: int | None = None
    since: dict[str, Any] | None = None  # the checkpoint play last left, and the clocks and failures since
    acts: list[tuple[str, int, int]] = []
    for event in events:
        name, data, level = event["event"], event["data"], event["level"]
        if before is not None:
            passed = max(0, event["at"] - before)
            play += passed if not held else 0
            with_scenes += passed if held <= SCENES else 0
        before = event["at"] if before is not None or name == "begin" else None
        session = session_of(event)
        if name == "page":
            found.devices.setdefault(session, data)
        elif name == "lost":
            found.lost += data["count"]
        elif name.startswith("dream-"):
            dream = found.dreams.setdefault(session, {"path": data["path"], "ended": False, "left": False, "levels": 0})
            dream["ended"] |= name == "dream-ended"
            dream["left"] |= name == "dream-left"
        elif name in ("level-began", "level-ended"):
            dream = found.dreams.setdefault(session, {"path": data["path"], "ended": False, "left": False, "levels": 0})
            dream["levels"] = max(dream["levels"], data["place"] if name == "level-ended" else data["place"] - 1)
        if level is None or level not in levels.levels:
            continue
        own = levels.levels[level]
        visit = found.visits.setdefault((session, level), Visit(level))

        def at_checkpoint(checkpoint: str, own: Mapping[str, Any] = own, visit: Visit = visit) -> None:
            visit.last = checkpoint
            visit.locations.add(own["checkpoints"].get(checkpoint, ""))

        if "objective" in data:
            visit.objective = data["objective"]
        if name == "begin":
            at_checkpoint(data["checkpoint"])
            visit.joined |= data["how"] == "joined"
            visit.ended |= data.get("ending") is not None
            since = {
                "at": data["checkpoint"],
                "play": play,
                "with": with_scenes,
                "failures": 0,
                "cut": data["how"] != "new",
            }
            acts = []
        elif name == "hold":
            held.add(data["why"])
        elif name == "release":
            held.discard(data["why"])
        elif name in ("checkpoint", "ended"):
            end = data["checkpoint"] if name == "checkpoint" else f"end:{data['ending']}"
            if since and end != since["at"]:
                spent = (play - since["play"], with_scenes - since["with"])
                found.stretches.append(Stretch(level, since["at"], end, *spent, since["failures"], since["cut"]))
                for act, at_play, at_with in acts:
                    found.waits.append(Wait(level, act, end, play - at_play, with_scenes - at_with))
                since = {"at": end, "play": play, "with": with_scenes, "failures": 0, "cut": False}
                acts = []
            if name == "ended":
                visit.ended = True
            else:
                at_checkpoint(end)
        elif name == "moved":
            visit.locations |= {data["from"], data["to"]}
        elif name == "failed":
            visit.failures[data["by"]] += 1
            if since:
                since["failures"] += 1
            # What she did before it came to nothing.
            acts = []
        elif name == "returned":
            acts = []
        elif name == "offered":
            visit.offered.add(data["act"])
        elif name == "acted":
            visit.acted.add(data["act"])
            acts.append((data["act"], play, with_scenes))
        elif name == "arrived":
            visit.arrived.add(data["arrival"])
        elif name == "staged":
            visit.staged.add(data["moment"])
        elif name == "frames":
            found.frames.append((session, level, data))


def _seconds(values: list[int]) -> float | None:
    return round(median(values) / 1000, 1) if values else None


def _device(facts: Mapping[str, Any] | None) -> str:
    if not facts:
        return "unknown"
    if facts.get("model"):
        return facts["model"]
    if facts["system"] == "ios" or facts["touch"]:
        size = "×".join(str(x) for x in sorted((facts["width"], facts["height"])))
        return f"{facts['system']} {size} @{facts['ratio'] / 100:g}"
    return facts["system"]


def _share(counts: list[int], over: int) -> float:
    """The share of frames over ``over`` ms, one of the counters' edges."""
    first = FRAME_EDGES.index(over) + 1
    return round(sum(counts[first:]) / max(1, sum(counts)), 3)


def report(events: Iterable[Event], levels: Levels) -> dict[str, Any]:
    """The answers, as totals."""
    found = read(events, levels)
    out: dict[str, Any] = {
        "sessions": len({s for s, _ in found.visits} | set(found.dreams) | set(found.devices)),
        "events lost on devices": found.lost,
    }
    paths: dict[str, Counter[str]] = defaultdict(Counter)
    for dream in found.dreams.values():
        paths[dream["path"]]["begun"] += 1
        paths[dream["path"]]["ended"] += dream["ended"]
        paths[dream["path"]]["left"] += dream["left"]
        paths[dream["path"]][f"levels finished: {dream['levels']}"] += 1
    out["dreams"] = {path: dict(sorted(c.items())) for path, c in sorted(paths.items())}
    out["devices"] = dict(Counter(_device(f) for f in found.devices.values()).most_common())
    out["levels"] = {}
    for level, own in levels.levels.items():
        visits = [v for (_, name), v in found.visits.items() if name == level]
        if not visits:
            continue
        required = {k: set(own["required"][k]) for k in ("acts", "arrivals", "moments")}
        stopped = Counter(f"{v.last or 'before play'} → {v.objective or 'no objective'}" for v in visits if not v.ended)
        stretches: dict[tuple[str, str], list[Stretch]] = defaultdict(list)
        for s in found.stretches:
            if s.level == level:
                stretches[s.start, s.end].append(s)
        waits: dict[tuple[str, str], list[Wait]] = defaultdict(list)
        for w in found.waits:
            if w.level == level and w.act in required["acts"]:
                waits[w.act, w.checkpoint].append(w)
        samples: dict[tuple[str, int, str], list[Event]] = defaultdict(list)
        for session, name, data in found.frames:
            if name == level:
                samples[data["location"], data["after"], _device(found.devices.get(session))].append(data)
        out["levels"][level] = {
            "played by": len(visits),
            "finished by": sum(v.ended for v in visits),
            "stopped at": dict(stopped.most_common()),
            "failures by": dict(sum((v.failures for v in visits), Counter()).most_common()),
            "between checkpoints": [
                {
                    "from": start, "to": end, "times": len(all_), "cut": sum(s.cut for s in all_),
                    "play s": _seconds([s.play for s in all_ if not s.cut]),
                    "with scenes s": _seconds([s.with_scenes for s in all_ if not s.cut]),
                    "failures": sum(s.failures for s in all_),
                }
                for (start, end), all_ in stretches.items()
            ],
            "from a required act to a checkpoint": [
                {"act": act, "to": end, "times": len(all_), "play s": _seconds([w.play for w in all_]), "with scenes s": _seconds([w.with_scenes for w in all_])}
                for (act, end), all_ in waits.items()
            ],
            "optional": [
                *(_found("act", act, visits, lambda v, a=act: a in v.acted, lambda v, a=act: a in v.offered) for act in own["acts"] if act not in required["acts"]),
                *(
                    _found("arrival", arrival, visits, lambda v, a=arrival: a in v.arrived, lambda v, w=where: w in v.locations)
                    for arrival, where in own["arrivals"].items() if arrival not in required["arrivals"]
                ),
            ],
            "optional moments played": {m: sum(m in v.staged for v in visits) for m in own["moments"] if m not in required["moments"]},
            "frames": [
                {
                    "location": location, "after s": after, "device": device, "samples": len(all_),
                    "fps": round(median(1000 * sum(d["counts"]) / d["ms"] for d in all_ if d["ms"]), 1),
                    "over 34 ms": round(median(_share(d["counts"], 34) for d in all_), 3),
                    "worst ms": max(d["worst"] for d in all_),
                }
                for (location, after, device), all_ in sorted(samples.items())
            ],
        }  # fmt: skip
    return out


def _found(kind: str, name: str, visits: list[Visit], did: Any, got_there: Any) -> dict[str, Any]:
    done = sum(bool(did(v)) for v in visits)
    there = sum(bool(got_there(v)) and not did(v) for v in visits)
    # Who joined late may have got there unseen.
    unknown = sum(v.joined and not did(v) and not got_there(v) for v in visits)
    return {
        "kind": kind,
        "name": name,
        "did": done,
        "got there and didn't": there,
        "never got there": len(visits) - done - there - unknown,
        "unknown": unknown,
    }


def as_text(result: Mapping[str, Any]) -> str:
    """The report in Markdown."""
    lines = [
        "# What players did",
        "",
        f"{result['sessions']} sessions. Devices let go of {result['events lost on devices']} events.",
        "",
    ]

    def counts(title: str, of: Mapping[str, Any]) -> None:
        lines.extend([f"**{title}:** " + (", ".join(f"{k} ({v})" for k, v in of.items()) or "none"), ""])

    def table(title: str, rows: list[dict[str, Any]]) -> None:
        lines.extend([f"### {title}", ""])
        if not rows:
            return lines.extend(["None yet.", ""])
        lines.append("| " + " | ".join(rows[0]) + " |")
        lines.append("|" + " --- |" * len(rows[0]))
        lines.extend("| " + " | ".join("–" if v is None else str(v) for v in row.values()) + " |" for row in rows)
        lines.append("")

    counts("Devices", result["devices"])
    for path, dreams in result["dreams"].items():
        counts(f"Dreams, {path}", dreams)
    for level, own in result["levels"].items():
        lines.extend([f"## {level}", "", f"Played by {own['played by']}, finished by {own['finished by']}.", ""])
        counts("Stopped at (last checkpoint → objective)", own["stopped at"])
        counts("Failures by", own["failures by"])
        table("Between checkpoints", own["between checkpoints"])
        table("From a required act to a checkpoint", own["from a required act to a checkpoint"])
        table("Optional", own["optional"])
        counts("Optional moments played", own["optional moments played"])
        table("Frames", own["frames"])
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Reports what players did, in totals.")
    parser.add_argument("--db", type=Path, default=Settings.from_env().path)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    if not args.db.exists():
        raise SystemExit(f"There is nothing at {args.db}.")
    store = Store(args.db)
    try:
        result = report(store.rows(), Levels.load())
    finally:
        store.close()
    print(json.dumps(result, ensure_ascii=False, indent=2) if args.json else as_text(result))


if __name__ == "__main__":
    main()
