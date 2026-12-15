"""Run the text client's service on localhost.

    uv run python -m service [--defaults] [--no-prefetch] [--port 8000] [--run RUN] [--goal-report]

The episode index store must be built (``uv run python -m search.index_store build``), and from the
same run: the service doesn't start on another run's index. Without ``--defaults``, scenes are
composed by the model that ``COMPOSER_MODEL`` and the other ``COMPOSER_*`` variables name, read from
the environment or ``.env``, as ``scenes.creator`` does.
"""

from __future__ import annotations

import argparse
import json

import uvicorn

from scenes.creator import _default_run, _model
from scenes.source import RUNS_DIR
from search.engine import Store
from search.index_store import DB_PATH, check_run
from service.app import create_app
from service.game import Game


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

    run_dir = RUNS_DIR / args.run if args.run else _default_run()
    check_run(DB_PATH, run_dir)
    game = Game(Store.load(DB_PATH), run_dir, _model(args.defaults or args.goal_report), prefetch=not args.no_prefetch)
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
            # Localhost only, as Jaan decided on 1 December 2026: the scenes quote the tales.
            uvicorn.run(create_app(game), host="127.0.0.1", port=args.port)
    finally:
        game.close()


if __name__ == "__main__":
    main()
