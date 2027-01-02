# The search behind Vanahalv

What a player does in a scene becomes a query, and the query picks the next recorded tale episode. This folder holds that search, the scene creator, the service both clients play, a text version of the game, and the pipeline that indexes a tale corpus.

**The tales are not here.** The Seto corpus, its annotations and the index built from them aren't released with the code, so the service can't play until it has data. We plan to release a reviewed dataset later. Without it you can read the code, run the tests, which use invented tales, and play the 3D game's invented scenes with `?fixtures`.

## What is in it

| Folder | What it does |
| --- | --- |
| [`annotation/`](annotation/) | Reads a tale with a language model into episodes: roles, actions, items, setting, hooks, an English translation, and the Seto quotes that support them. It checks every quote against the tale and applies a folklorist's corrections. |
| [`search/`](search/) | The index of episodes and the selection engine, which draws the next episode from the signals of an exit and says why it matched. No language model chooses. It also holds the goal quest, with its jump graph and expected distances, and the tools of the Control check. |
| [`scenes/`](scenes/) | Turns an episode into a playable scene. Code picks the template, the recorded action and the exits. A model writes the English, and a validator repairs it or falls back to the template's defaults. |
| [`service/`](service/) | The FastAPI service: sessions, the opening dream, prefetching, logs and the limits on visitors and model calls. |
| [`prototype/`](prototype/) | The contract between the service and its clients: JSON Schemas for [scenes](prototype/schemas/scene-spec.v1.schema.json) and [signals](prototype/schemas/signals.v1.schema.json), with an invented example of each. |
| [`client/`](client/README.md) | The text version of the game, in React. |
| [`analytics/`](analytics/) | A small service of its own that stores what players of the 3D game do, for those who agree to it, and the report on it. It also keeps the [notes](../_specs/notes.md) players write, apart from that. It needs no tales. See [analytics](../_specs/analytics.md). |
| [`tests/`](tests/) | Tests on invented tales. |

## Run the tests

You need [uv](https://docs.astral.sh/uv/). From this folder:

```bash
uv sync
```

```bash
uv run pytest
```

Tests that need the real corpus are skipped without it.

## Run it with data

The service reads a `dataset/` folder here, which git ignores:

- `dataset/MjPseto_ime_puhas/`: one `mjpNNNNN.txt` for each tale, and `MjPsisestekstid_Seto_ime_puhas.csv`, separated by semicolons, with at least the columns `ID`, `arhiiviide` (the archive reference) and `viideLK` (the first page).
- `dataset/en-annotation/runs/<run>/`: the annotation of each tale.
- `dataset/en-annotation/index.sqlite`: the index built from one annotation run.

Annotate the tales first. This command reads the first five tales not yet done. Leave out `--limit 5` to read them all:

```bash
uv run python -m annotation.run --corpus --model terra --effort medium --limit 5
```

`terra` and `sol` need the [Codex](https://github.com/openai/codex) command line, and `opus` and `sonnet` need [Claude Code](https://claude.com/claude-code), installed and signed in. Either sends the tales to that model's provider and uses your plan or credit, so check that you may send your texts there.

Then build the index:

```bash
uv run python -m search.index_store build
```

With more than one annotation run, name the same one with `--run` here and when you start the service. The service doesn't start on an index built from another run.

Then start the service without a model, using the templates' default English:

```bash
uv run python -m service --defaults
```

The 3D game's development server, `npm run dev` in the repository's root, passes its `/api` calls to the service on port 8000. The [text client's README](client/README.md) explains how to have a model write the scenes.

## Limits for a public address

The service limits what visitors can cost you ([`service/limits.py`](service/limits.py)). Each limit is a setting, read from the environment or from `.env` when the service starts:

| Setting | Default | What it limits |
| --- | --- | --- |
| `LIMIT_MODEL_CALLS_PER_DAY` | 1000 | Model calls, for the whole service. The day is UTC's. |
| `LIMIT_SESSIONS_PER_HOUR` | 20 | New sessions from one address. The 3D game starts one each time its page loads. |
| `LIMIT_DREAM_ANSWERS_PER_HOUR` | 10 | Answers to the dream in the player's own words, from one address |
| `LIMIT_CALLS_PER_MINUTE` | 120 | Every other call from one address |
| `LIMIT_SESSIONS_IN_MEMORY` | 500 | Sessions the service holds at once |
| `LIMIT_IDLE_HOURS` | 6 | How long a session can be left before it is dropped from memory. It goes the next time anyone opens or plays a session. |

The defaults are starting points and haven't been measured against real traffic.

- **Past the daily cap the game goes on without a model.** Scenes already composed play as they are, others use the templates' default English, and the dream offers only its goal cards. The count is kept in `prototype/local/model-calls.json`, so a restart doesn't reset it. If that file can't be read, the service makes no model calls that day. Delete the file and restart to start the count again.
- **Past any other limit the service answers 429**, with `Retry-After` and a line for the player that says when to come back. Both clients show one.
- **People who share an address share its limits**, as at a museum or a school. Raise `LIMIT_SESSIONS_PER_HOUR` and `LIMIT_DREAM_ANSWERS_PER_HOUR` before a group plays together.
- **Addresses stay in memory.** They are in neither the session logs nor the service's access log.
- **Behind a proxy,** the service takes the visitor's address from `X-Forwarded-For`, and only from a proxy on the same host. The proxy has to set or append the address itself, as Caddy does.

Set a spending limit with your model provider too. The cap counts calls, not what they cost.

## The Control check

Our question at the CRASH hackathon was whether a player can learn to steer which tale comes next. The check builds on a user test that Maria Antonia Molina proposed. [`search/control_report.py`](search/control_report.py) reads the session logs. It compares each option and exit a player took with the best pair on offer and with a random choice, and compares players with scripted walkers ([`search/control_walkers.py`](search/control_walkers.py)). Its output holds counts and statistics, and no tale text or player words.

## What a model did

- Language models read the tales into the index and write the scenes' English. Those are a model's readings, and a folklorist has reviewed only some of them.
- Code, not a model, chooses the next tale, and every draw is seeded and logged.
- Claude wrote most of the code, under Jaan Sokk's direction.
