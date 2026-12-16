"""Run the text client's service on localhost.

    uv run python -m service [--defaults] [--no-prefetch] [--port 8000] [--run RUN] [--goal-report]

The episode index store must be built (``uv run python -m search.index_store build``), and from the
same run: the service doesn't start on another run's index. Without ``--defaults``, scenes are
composed by the model that ``COMPOSER_MODEL`` and the other ``COMPOSER_*`` variables name, read from
the environment or ``.env``, as ``scenes.creator`` does. The limits on visitors and on model calls
are in ``service.limits``, with the ``LIMIT_*`` variables that set them.
"""

from __future__ import annotations

import argparse
import copy
import json
import sys
from typing import Any

import uvicorn
from uvicorn.config import LOGGING_CONFIG

from scenes.creator import _default_run, _model
from scenes.source import RUNS_DIR
from search.engine import Store
from search.index_store import DB_PATH, check_run
from service.app import create_app
from service.game import Game
from service.limits import CALLS_PATH, Budget, CappedModel, Limits


def log_config() -> dict[str, Any]:
    """Uvicorn's logging, without the visitor's address in the access log."""
    config = copy.deepcopy(LOGGING_CONFIG)
    config["formatters"]["access"]["fmt"] = '%(levelprefix)s "%(request_line)s" %(status_code)s'
    return config


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="The text client's service for the selection prototype.")
    parser.add_argument("--run", help=f"run name under {RUNS_DIR}, needed if there is more than one")
    parser.add_argument("--defaults", action="store_true", help="use the templates' defaults, without a model")
    parser.add_argument("--no-prefetch", action="store_true", help="compose a scene only when the player arrives")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument(
        "--goal-report", action="store_true", help="build the jump graph and report goal-card distances"
    )
    args = parser.parse_args(argv)

    try:
        limits = Limits.from_env()
    except ValueError as error:
        raise SystemExit(str(error)) from error
    run_dir = RUNS_DIR / args.run if args.run else _default_run()
    check_run(DB_PATH, run_dir)
    model = _model(args.defaults or args.goal_report)
    if model:
        budget = Budget(CALLS_PATH, limits.model_calls_per_day)
        model = CappedModel(model, budget)
        print(f"{budget.made} model calls made today, of {budget.cap}", file=sys.stderr)
    game = Game(Store.load(DB_PATH), run_dir, model, prefetch=not args.no_prefetch, limits=limits)
    try:
        if args.goal_report:
            graph, store = game.quest_store()
            print(
                json.dumps(
                    {"store_digest": store.digest, "episodes": len(graph), "cards": game.card_report()}, indent=2
                )
            )
        else:
            # Ready the graph and the cards first, so that no player waits for them.
            game.warm_quest()
            # Localhost only, as Jaan decided on 1 December 2026: the scenes quote the tales. Only a
            # proxy on the same host is believed when it says which address a call comes from.
            uvicorn.run(
                create_app(game, limits=limits), host="127.0.0.1", port=args.port,
                proxy_headers=True, forwarded_allow_ips="127.0.0.1", log_config=log_config(),
            )  # fmt: skip
    finally:
        game.close()


if __name__ == "__main__":
    main()
