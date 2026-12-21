# Level modules

A level is one playable place and its story, written by hand as a TypeScript module on the runtime's shared primitives. It launches directly, plays without the service or any request once loaded, and signals when it ends. The regular game is unchanged by it.

- `?level=practice-yard` plays the invented practice level. `?level` alone lists the levels.
- `?lang=et` shows a level in a language its strings cover. Otherwise it uses its default.
- `?vary=time:evening,wind:west` chooses its variations for the playthrough.
- `?debug` exposes `window.vanahalvLevel` (validation, state, location, offer) and `window.vanahalvPlayer`. `?stats`, `?start` and `?hold` work as in the game.

A level module is `ID.level.ts`, whose default export is a `LevelModule` ([contract](contract.ts)). Write it with `defineLevel` from `@vanahalv/level`. The [practice yard](fixtures/practice-yard.level.ts) is a complete example.

## The module

**Identity.** Every location, shape, actor, object, interaction, hazard, checkpoint and ending has an id unique within the level: lowercase letters, digits and single hyphens, starting with a letter. Name each thing for what it is, such as `store-hut` or `by-the-gate`, never by an episode or scene number, so a save and other references survive a change of numbering or order. The level's id is its file's name.

**Format and revision.** `format` names the level format the module was written for. This runtime reads format 1 and refuses others plainly. `revision` is a whole number from 1. Raise it when a change could break a save. `restores` lists the earlier revisions whose saves still restore, each with an optional `upgrade` of the saved world.

**Data.**

- `locations`: rectangles on the ground, each `exterior` or `interior`, with the camera's `view` while Elli is in it (`iso` or `side`). The smallest location holding Elli wins, as a room within a yard. Crossing between two views changes the camera, and walking back changes it back. Elli has to be half a metre past a boundary before her location changes, so she can stop or turn on a sill without flicker.
- `shapes`: rough boxes for ground, walls and roofs. `hiddenFrom` hides a shape while Elli is in the named locations, as a room's roof and the walls that face the camera. A hidden shape still blocks her.
- `actors`: figures from the asset library, as `library:ID`, turning to face Elli.
- `objects`: a library model or rough boxes. Each has a state (`rest` by default), a turn and a place. `carry` lets Elli pick it up. `solidIn` and `hiddenIn` name the states in which it blocks or vanishes.
- `interactions`: what Interact (E) does with an actor, an object or a place. The runtime offers the nearest interaction in reach, from the location its target stands in, so nothing is reached through a wall. A press acts on what is in reach as the key goes down. A key held down acts once.
- `hazards`: where an attempt fails, such as a ditch's floor, optionally below a height. Falling 2 m below the level's lowest shape fails an attempt too, as `@fell`, so Elli can't be stranded outside the level.
- `checkpoints`: safe places. Walking into `reach` saves there. `start` names the first.
- `endings`: at least one. Reaching one completes the level.
- `variations`: options chosen once per playthrough and kept in its saves. The runtime itself reads `time` (a time of day) and `weather`. A level reads its own, such as the practice yard's `wind`.
- `languages` and `strings`: text by key, the default language first. Every listed language must cover every key.

**Behaviour.** Functions that read a frozen `LevelContext` and return what changes: `act` and `offered` on an interaction, `active` on a hazard, `begin` to set up a playthrough for its variations, and `upgrade` on a restore. An `Outcome` can say a line, set facts, change objects, mark work solved, save at a checkpoint, fail the attempt or end the level. Write a level's own mechanics this way, in the module, with any state they need in `facts` or the objects' states. The practice yard's vanes are an example that needed no change to the format. Move behaviour into the runtime only once a second level needs it.

## State

A playthrough's `LevelState` is plain, frozen JSON with the level's id, revision, the variations chosen, the last checkpoint, and two worlds. `world` is the world now. `saved` is the world at the last checkpoint. A `WorldState` holds what Elli carries, each object's place, state and turn, the solved work, the level's facts and the ending. `kept` holds what a restore keeps: failed attempts by what failed them, and how many times a checkpoint was restored.

The steps in [state.ts](state.ts) are pure: `startLevel`, `offers`, `offerAt`, `interact`, `footing`, `reach`, `failAttempt`. Each returns the next state and the events it caused, or what Elli's position means. An offer that isn't open, such as a spent mechanism, changes nothing. `footing` resolves a failure before a checkpoint, so no checkpoint saves the step that failed. A failed attempt brings back the saved world and keeps the attempt. If a level's behaviour throws, names something the level lacks or returns a value that a save can't hold, such as a non-finite number, the runtime reports it as an event and changes nothing for that part.

`snapshot(state)` gives the last safe state as a `LevelSave`, never the world between checkpoints. `restoreSave(module, data)` takes it back from storage. It refuses, with a reason, a save for another level or format, an earlier revision the module doesn't restore, one that names something the revision lacks, or one without a supported option for every variation. The caller keeps the save it had. Storing saves on the device comes later.

## Validation

`validateLevel(module, { file })` checks a module without trusting its types: its format, revision and restores, every id and reference, its assets against the library's manifest, geometry, facts, checkpoints (one to start at, none inside a hazard), endings, variations, and every string in every listed language. Once the data holds together, it starts a playthrough with every combination of the variations' options and asks every check about the initial state.

The result, `LevelValidation`, is plain data for one level revision: `ok`, each problem with its code, path and message, and the languages, variations and endings the level supports. The runtime refuses a level with problems and lists them. An eligibility check can combine the result with availability and permissions. Validation doesn't play the level. Whether each ending can be reached and each failure recovered from is checked in play.

## Private levels

A level that mustn't be public stays in a folder outside this repository. Name the folder when starting the dev server:

```sh
VANAHALV_PRIVATE_LEVELS=/absolute/path/to/levels npm run dev
```

The dev server then lists every `*.level.ts` in that folder and its subfolders beside the fixtures, and serves them on this machine alone. A private module imports `@vanahalv/level` like a fixture. It never enters this repository's Git or a build:

- The dev server refuses a folder inside the repository.
- A build ignores the variable, with a warning, and bundles no private level.
- Only the folder named is added to what the dev server may serve. Its refusals, such as `.env`, still apply.

To check private levels without a browser, run the registry's test with the same variable. It validates every level it finds:

```sh
VANAHALV_PRIVATE_LEVELS=/absolute/path/to/levels npx vitest run src/lib/level/registry.test.ts
```

To typecheck them where they live, give that folder a `tsconfig.json` that maps `@vanahalv/level` to this checkout's `src/lib/level/index.ts` under `paths`. A new file needs a restart of the dev server.

## Fixtures and tests

Add an invented level as `fixtures/ID.level.ts`. The registry finds it, and its test validates it. Keep fixtures invented or cleared, with nothing from the tale corpus.

| Test | Covers |
| --- | --- |
| [state.test.ts](state.test.ts) | Starting, offers, a mechanic of a level's own, repeat presses, failure and restore, ending, bad behaviour, saving and restoring across revisions |
| [practiceYard.test.ts](practiceYard.test.ts) | The fixture played through: the hut, the carried bell, a failed jump, the vanes in both winds, a resume and the ending |
| [validate.test.ts](validate.test.ts) | A valid level, an older format, and broken references, assets, geometry, state, checkpoints, endings, variations and strings |
| [place.test.ts](place.test.ts) | Locations and their margins, checkpoint areas and the offer in reach |
| [registry.test.ts](registry.test.ts) | Finding and loading levels, and validating every one |
| [privateLevels.test.ts](privateLevels.test.ts) | The private folder on the dev server, its absence from a build and its refusal inside the repository |
| [text.test.ts](text.test.ts) | Strings, fallbacks and the page's options |

## Not yet

The runtime has no doors to open, moving figures, touch controls, timed behaviour or local saves. A level can't draw its own models beyond boxes and the asset library. A carried object is held at Elli's chest and put down where she stands. Reach stops at a location's edge, an open doorway included, so Elli steps into a room to reach what lies just inside it. These come with the shared work on doors and interiors, objects, guidance, traversal and saving.
