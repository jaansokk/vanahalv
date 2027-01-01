"""Works out, from the events as they came, where players stop and what they find.

    uv run python -m analytics.report [--db PATH] [--json]

- A *session* is a dream, or a page load where a level was opened outside one. The camp alone is none:
  who says yes there, or comes back after a dream, would be counted again. They are read one at a time,
  so the report fits in memory however many there are.
- *Play* is the time between two events with nothing holding it. *With scenes* also counts staged
  moments and books. Neither counts loading, the menu, a hidden page or a failure being shown.
- A *stretch* goes from one checkpoint to the next other one reached. One that a reload or a late yes cut
  has lost some of its time, so it is counted, with its failures, but left out of the medians.
- From something Elli did, the time runs to the next save, also at the checkpoint she has already.
- What the shortest way through a level does is *required* (``levels.json``). For the rest the report
  tells apart who never got there, who got there and didn't, and who did. For a moment, getting there is
  getting to something that has set it off, in anybody's play. Nobody knows that of one never seen.
- A finished level that is only opened again isn't counted as played.

It prints totals only. A session's ID is in none of them.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from statistics import median
from typing import Any

from analytics.app import Settings
from analytics.events import FRAME_EDGES, Levels
from analytics.store import Store

Event = dict[str, Any]
SCENES = {"moment", "reading"}
#: What a level's page tells without the level being played.
NOT_PLAY = {"page", "hold", "release", "frames", "lost", "level-began", "level-ended"}


@dataclass
class Visit:
    """A session's play of one level."""

    last: str | None = None
    objective: str | None = None
    ended: bool = False
    #: Whether anything was played, rather than a finished level opened again.
    played: bool = False
    #: Any part of it without the level's beginning, so that what is missing may only be unknown.
    joined: bool = False
    locations: set[str] = field(default_factory=set)
    #: What Elli could do or did.
    near: set[str] = field(default_factory=set)
    acted: set[str] = field(default_factory=set)
    arrived: set[str] = field(default_factory=set)
    staged: set[str] = field(default_factory=set)
    failures: Counter[str] = field(default_factory=Counter)
    #: The checkpoint play last left, with the clocks and the failures since.
    since: dict[str, Any] | None = None


@dataclass
class Stretches:
    """The stretches from one checkpoint to another."""

    times: int = 0
    cut: int = 0
    failures: int = 0
    play: list[int] = field(default_factory=list)
    with_scenes: list[int] = field(default_factory=list)


@dataclass
class Found:
    """How many sessions did something optional, got there and didn't, never got there, or can't be told."""

    did: int = 0
    there: int = 0
    never: int = 0
    unknown: int = 0

    def add(self, did: bool, there: bool | None, joined: bool) -> None:
        if did:
            self.did += 1
        elif there:
            self.there += 1
        # Who joined late may have got there unseen.
        elif there is None or joined:
            self.unknown += 1
        else:
            self.never += 1


@dataclass
class LevelTotals:
    played: int = 0
    finished: int = 0
    stopped: Counter[str] = field(default_factory=Counter)
    failures: Counter[str] = field(default_factory=Counter)
    stretches: dict[tuple[str, str], Stretches] = field(default_factory=lambda: defaultdict(Stretches))
    #: From something required that Elli did to the next save: its play, and that with scenes.
    waits: dict[tuple[str, str], list[tuple[int, int]]] = field(default_factory=lambda: defaultdict(list))
    optional: dict[tuple[str, str], Found] = field(default_factory=dict)
    #: Each sample's frames a second, its share of slow ones and its worst, by location, time and device.
    frames: dict[tuple[str, int, str], list[tuple[float, float, int]]] = field(
        default_factory=lambda: defaultdict(list)
    )


@dataclass
class Totals:
    sessions: int = 0
    lost: int = 0
    paths: dict[str, Counter[str]] = field(default_factory=lambda: defaultdict(Counter))
    devices: Counter[str] = field(default_factory=Counter)
    levels: dict[str, LevelTotals] = field(default_factory=dict)


def add_session(
    events: list[Event], levels: Levels, causes: Mapping[tuple[str, str], set[str]], totals: Totals
) -> None:
    """Adds one session to the totals."""
    pages: dict[str, list[Event]] = defaultdict(list)
    for event in events:
        pages[event["page"]].append(event)
    device = _device(next((e["data"] for e in events if e["event"] == "page"), None))
    if any(e["dream"] or e["level"] for e in events):
        totals.sessions += 1
        if device != "unknown":
            totals.devices[device] += 1
    visits: dict[str, Visit] = {}
    dream: dict[str, Any] = {}
    # In the order they were played, so that the last is where the session stopped.
    for page in sorted(pages.values(), key=lambda p: min(e["time"] for e in p)):
        _add_page(sorted(page, key=lambda e: e["n"]), levels, device, visits, dream, totals)
    if dream:
        path = totals.paths[dream["path"]]
        path["begun"] += 1
        path["ended"] += dream["ended"]
        path["left"] += dream["left"]
        path[f"levels finished: {dream['levels']}"] += 1
    for level, visit in visits.items():
        if visit.played:
            _add_visit(visit, levels.levels[level], level, causes, totals.levels.setdefault(level, LevelTotals()))


def _add_page(
    events: list[Event], levels: Levels, device: str, visits: dict[str, Visit], dream: dict[str, Any], totals: Totals
) -> None:
    held: set[str] = set()
    play = with_scenes = 0
    before: int | None = None
    acts: list[tuple[str, int, int]] = []
    for event in events:
        name, data, level = event["event"], event["data"], event["level"]
        if before is not None:
            passed = max(0, event["at"] - before)
            play += passed if not held else 0
            with_scenes += passed if held <= SCENES else 0
        before = event["at"] if before is not None or name == "begin" else None
        if name == "lost":
            totals.lost += data["count"]
        elif name.startswith("dream-") or name in ("level-began", "level-ended"):
            dream.setdefault("path", data["path"])
            dream["ended"] = dream.get("ended", False) or name == "dream-ended"
            dream["left"] = dream.get("left", False) or name == "dream-left"
            finished = data["place"] - (name == "level-began") if "place" in data else 0
            dream["levels"] = max(dream.get("levels", 0), finished)
        if level is None or level not in levels.levels:
            continue
        own = levels.levels[level]
        visit = visits.setdefault(level, Visit())
        visit.played |= name not in NOT_PLAY and not (name == "begin" and data.get("ending") is not None)
        if "objective" in data:
            visit.objective = data["objective"]
        if name in ("begin", "checkpoint"):
            visit.last = data["checkpoint"]
            visit.locations.add(own["checkpoints"].get(data["checkpoint"], ""))
        if name == "begin":
            visit.joined |= data["how"] == "joined"
            # The attempts at this checkpoint before a reload count with those after it.
            again = data["how"] != "new" and visit.since is not None and visit.since["at"] == data["checkpoint"]
            visit.since = None if data.get("ending") is not None else {
                "at": data["checkpoint"], "play": play, "with": with_scenes, "cut": data["how"] != "new",
                "failures": visit.since["failures"] if again and visit.since else 0,
            }  # fmt: skip
            acts = []
        elif name == "hold":
            held.add(data["why"])
        elif name == "release":
            held.discard(data["why"])
        elif name in ("checkpoint", "ended"):
            end = data["checkpoint"] if name == "checkpoint" else f"end:{data['ending']}"
            for act, at_play, at_with in acts:
                if act in own["required"]["acts"]:
                    waits = totals.levels.setdefault(level, LevelTotals()).waits
                    waits[act, end].append((play - at_play, with_scenes - at_with))
            acts = []
            since = visit.since
            if since and end != since["at"]:
                stretch = totals.levels.setdefault(level, LevelTotals()).stretches[since["at"], end]
                stretch.times += 1
                stretch.cut += since["cut"]
                stretch.failures += since["failures"]
                if not since["cut"]:
                    stretch.play.append(play - since["play"])
                    stretch.with_scenes.append(with_scenes - since["with"])
                visit.since = {"at": end, "play": play, "with": with_scenes, "failures": 0, "cut": False}
            if name == "ended":
                visit.ended = True
                # Nothing is played after it, though the ending may save.
                visit.since = None
        elif name == "moved":
            visit.locations |= {data["from"], data["to"]}
        elif name == "failed":
            visit.failures[data["by"]] += 1
            if visit.since:
                visit.since["failures"] += 1
            # What she did before it came to nothing.
            acts = []
        elif name == "returned":
            acts = []
        elif name == "offered":
            visit.near.add(data["act"])
        elif name == "acted":
            visit.near.add(data["act"])
            visit.acted.add(data["act"])
            acts.append((data["act"], play, with_scenes))
        elif name == "arrived":
            visit.arrived.add(data["arrival"])
        elif name == "staged":
            visit.staged.add(data["moment"])
        elif name == "frames" and data["ms"] > 0:
            sample = (1000 * sum(data["counts"]) / data["ms"], _share(data["counts"], 34), data["worst"])
            samples = totals.levels.setdefault(level, LevelTotals()).frames
            samples[data["location"], data["after"], device].append(sample)


def _near(cause: str, visit: Visit, own: Mapping[str, Any]) -> bool | None:
    """Whether a session got to what can set a moment off, or None where that can't be told."""
    for act in (cause, f"read:{cause}"):
        if act in own["acts"]:
            return act in visit.near
    return own["arrivals"][cause] in visit.locations if cause in own["arrivals"] else None


def _add_visit(
    visit: Visit, own: Mapping[str, Any], level: str, causes: Mapping[tuple[str, str], set[str]], to: LevelTotals
) -> None:
    to.played += 1
    to.finished += visit.ended
    to.failures.update(visit.failures)
    if not visit.ended:
        to.stopped[f"{visit.last or 'before play'} → {visit.objective or 'no objective'}"] += 1
    required = own["required"]
    for act in own["acts"]:
        if act not in required["acts"]:
            to.optional.setdefault(("act", act), Found()).add(act in visit.acted, act in visit.near, visit.joined)
    for arrival, where in own["arrivals"].items():
        if arrival not in required["arrivals"]:
            found = to.optional.setdefault(("arrival", arrival), Found())
            found.add(arrival in visit.arrived, where in visit.locations, visit.joined)
    for moment in own["moments"]:
        if moment not in required["moments"]:
            near = [_near(cause, visit, own) for cause in causes.get((level, moment), ())]
            there = True if True in near else None if not near or None in near else False
            to.optional.setdefault(("moment", moment), Found()).add(moment in visit.staged, there, visit.joined)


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


def report(store: Store, levels: Levels) -> dict[str, Any]:
    """The answers, as totals."""
    totals, causes = Totals(), store.causes()
    for session in store.sessions():
        add_session(session, levels, causes, totals)
    out: dict[str, Any] = {
        "sessions": totals.sessions,
        "events lost on devices": totals.lost,
        "dreams": {path: dict(sorted(c.items())) for path, c in sorted(totals.paths.items())},
        "devices": dict(totals.devices.most_common()),
        "levels": {},
    }
    for level in levels.levels:
        own = totals.levels.get(level)
        # A finished level opened again still tells how it ran.
        if own is None or not (own.played or own.frames):
            continue
        out["levels"][level] = {
            "played by": own.played,
            "finished by": own.finished,
            "stopped at": dict(own.stopped.most_common()),
            "failures by": dict(own.failures.most_common()),
            "between checkpoints": [
                {
                    "from": start, "to": end, "times": s.times, "cut": s.cut,
                    "play s": _seconds(s.play), "with scenes s": _seconds(s.with_scenes), "failures": s.failures,
                }
                for (start, end), s in own.stretches.items()
            ],
            "from a required act to the next save": [
                {
                    "act": act, "save": end, "times": len(all_),
                    "play s": _seconds([w[0] for w in all_]), "with scenes s": _seconds([w[1] for w in all_]),
                }
                for (act, end), all_ in own.waits.items()
            ],
            "optional": [
                {
                    "kind": kind, "name": name, "did": f.did, "got there and didn't": f.there,
                    "never got there": f.never, "unknown": f.unknown,
                }
                for (kind, name), f in own.optional.items()
            ],
            "frames": [
                {
                    "location": location, "after s": after, "device": device, "samples": len(all_),
                    "fps": round(median(s[0] for s in all_), 1), "over 34 ms": round(median(s[1] for s in all_), 3),
                    "worst ms": max(s[2] for s in all_),
                }
                for (location, after, device), all_ in sorted(own.frames.items())
            ],
        }  # fmt: skip
    return out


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
        table("From a required act to the next save", own["from a required act to the next save"])
        table("Optional", own["optional"])
        table("Frames", own["frames"])
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Reports what players did, in totals.")
    parser.add_argument("--db", type=Path, default=Settings.from_env().path, help="or ANALYTICS_PATH")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    if args.db is None:
        parser.error("say where the events are, with --db or ANALYTICS_PATH")
    if not args.db.exists():
        raise SystemExit(f"There is nothing at {args.db}.")
    store = Store(args.db)
    try:
        result = report(store, Levels.load())
    finally:
        store.close()
    print(json.dumps(result, ensure_ascii=False, indent=2) if args.json else as_text(result))


if __name__ == "__main__":
    main()
