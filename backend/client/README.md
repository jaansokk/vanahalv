# Text client

A web page that plays the selection prototype's scenes, one recorded tale episode at a time. Choose a goal in the dream or take a goal card. What you pick and the exit it opens become the query that draws the next episode. The page shows the Seto passage with an English reading aid, the cast and items, and a meter that tracks your distance to the goal from the second scene.

The page is a React app in this folder. It talks to a FastAPI service in [`service/`](../service/), which runs the episode store, the selection engine and the scene creator.

## What you need

- [uv](https://docs.astral.sh/uv/) for the Python side. It installs Python 3.12 if you don't have it.
- Node.js 24 for the client. Node.js 22 works from 22.12, and 20 from 20.19.
- A `dataset/` folder in `backend/`, with the tales, their annotations and the index. It isn't released with the code. The [backend's README](../README.md#run-it-with-data) says what goes in it.
- A model API key, if you want to use your own words in the dream and play scenes composed by a model. Without one, `--defaults` plays from goal cards with the templates' default English.

## Set up once

From `backend/`:

```bash
uv sync
```

```bash
uv run python -m search.index_store build
```

```bash
cd client && npm install && npm run build && cd ..
```

The second command builds the episode store at `dataset/en-annotation/index.sqlite`. Build it again after the dataset changes. The third builds the page into `client/dist/`, which the service serves.

To have a model write the scenes, put its settings in a `.env` file in `backend/`. Git ignores this file. For example:

```
COMPOSER_MODEL=gpt-6-luna
COMPOSER_API_KEY=...
COMPOSER_REASONING_EFFORT=low
```

`COMPOSER_BASE_URL` points it at another OpenAI-compatible API. [`scenes/composer.py`](../scenes/composer.py) lists the other settings.

## Play

From `backend/`:

```bash
uv run python -m service
```

Then open <http://127.0.0.1:8000/>.

- `--defaults` offers goal cards and uses the templates' default English.
- `--no-prefetch` composes each scene only when you arrive at it. By default, the service composes the scenes behind every exit while you read.
- `--port 8001` uses another port.
- `--run NAME` picks the annotation run, if `dataset/en-annotation/runs/` holds more than one. Build the index from the same run first, with `uv run python -m search.index_store build --run NAME`.
- `--goal-report` prints the distance distribution for every goal card, building the local jump graph if it isn't cached, and exits. The service also builds or loads the graph, and solves the cards, before it starts serving. Building the graph took 15 seconds on 1 December.

The address takes these parameters:

- `?start=mjp02327.2` bypasses the dream for debugging and starts at episode 2 of record mjp02327.
- `?seed=7` fixes the session's seed. The same seed, confirmed goal, scenes and picks produce the same draws.
- Every quest counts as a newcomer's for the Control check. `?cohort=team` starts it as the team's, and the "I'm on the team" switch in the quest sidebar changes it during play. The browser remembers the switch for its next quests. The page names itself to the service as the text client, since a quest in the 3D game belongs to no cohort.
- `?session=…` is added by the page, so a reload resumes your session. The service keeps sessions in memory, so after it restarts, or after six hours without a call, the link starts a new one.

The service listens on 127.0.0.1. `TEXT_CLIENT_BASE=/proto/ npm run build` builds the page to be served under a path, such as `/proto/`, beside the 3D game at the root. Leave it out for a local build, which the service serves at the root.

## What it writes

Each session writes a JSON Lines log to `prototype/local/sessions/`. The sidebar tracks the jump cap and collects feedback after the walk ends. The log records the conversation, goal, meter, feedback, scenes, picks and draws. Composed scenes are cached in `prototype/local/scenes/composed/` and the model-free graph in `prototype/local/scenes/quest/`. Git ignores `prototype/local/` because it holds tale passages and player words. Keep it out of commits and shared folders. Free-text dream replies are sent to the configured model API.

Run `uv run python -m search.control_report --run terra-medium-seto-v4` from `backend/` to report tagged sessions. The report groups players by cohort, newcomer or team, and compares goal completion with three model-free walkers. `--text-only` leaves out sessions not known to come from the text client. For logs from before sessions named their client, [`search/mark_clients.py`](../search/mark_clients.py) says how to mark them first.

## Work on the client

Run the service, then the client's development server, which reloads as you edit and passes `/api` to the service on port 8000:

```bash
uv run python -m service
```

```bash
cd client && npm run dev
```

Then open <http://127.0.0.1:5173/>.

The tests:

```bash
cd client && npm test && npm run typecheck
```

```bash
uv run pytest tests/test_service.py tests/test_quest.py tests/test_dream.py
```

## If something goes wrong

- **`pass --run: found 0 runs`**: the dataset is missing or in the wrong place. It should be at `dataset/` in `backend/`.
- **`set COMPOSER_MODEL and COMPOSER_API_KEY or OPENAI_API_KEY in the environment or in .env`**: add the model settings to `.env`, or start the service with `--defaults`.
- **The page shows an error for a `?start=` link**: write the episode as record and episode number, such as `mjp02327.2`, and check that the annotation run has that episode. Leave out `?start=` to begin in the dream.
- **The page says the tales are resting**: your address, or the service as a whole, has reached one of the [service's limits](../README.md#limits-for-a-public-address). The message says when to come back.
- **The dream offers only cards, though a model is set**: the day's model calls are used up. They start again at midnight UTC.
- **The page says the session is over**: the session has played every tale it can reach. Start a new session.
