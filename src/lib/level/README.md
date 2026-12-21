# Level modules

A level is one playable place and its story, written by hand as a TypeScript module on the runtime's shared primitives. It launches directly, plays without the service or any request once loaded, and signals when it ends. The regular game is unchanged by it.

- `?level=practice-yard` plays the invented practice level, and `?level=traversal-course` the invented course of every traversal action. `?level` alone lists the levels.
- `?lang=et` starts in Estonian, and the menu switches language during play. See [Text and languages](#text-and-languages).
- Esc, P or the menu button pauses the level and opens its menu: Resume, the passages so far, the language, and fullscreen where the browser offers it.
- `?vary=time:evening,wind:west` chooses its variations for the playthrough.
- `?touch` shows the touch controls with a mouse, and `?touch=0` hides them on a touch device.
- `?debug` exposes `window.vanahalvLevel` (validation, state, location, offer, traversal) and `window.vanahalvPlayer`. `?stats`, `?start` and `?hold` work as in the game.

A level module is `ID.level.ts`, whose default export is a `LevelModule` ([contract](contract.ts)). Write it with `defineLevel` from `@vanahalv/level`. The [practice yard](fixtures/practice-yard.level.ts) is a complete example.

## The module

**Identity.** Every location, shape, actor, object, interaction, hazard, checkpoint and ending has an id unique within the level: lowercase letters, digits and single hyphens, starting with a letter. Name each thing for what it is, such as `store-hut` or `by-the-gate`, never by an episode or scene number, so a save and other references survive a change of numbering or order. The level's id is its file's name.

**Format and revision.** `format` names the level format the module was written for. This runtime reads format 1 and refuses others plainly. `revision` is a whole number from 1. Raise it when a change could break a save. `restores` lists the earlier revisions whose saves still restore, each with an optional `upgrade` of the saved world.

**Data.**

- `locations`: rectangles on the ground, each `exterior` or `interior`, with the camera's `view` while Elli is in it (`iso` or `side`). The smallest location holding Elli wins, as a room within a yard. Crossing between two views changes the camera, and walking back changes it back. Elli has to be half a metre past a boundary before her location changes, so she can stop or turn on a sill without flicker.
- `shapes`: rough boxes for ground, walls and roofs. `hiddenFrom` hides a shape while Elli is in the named locations, as a room's roof and the walls that face the camera. A hidden shape still blocks her. A shape can also be traversal terrain: `water`, a `grip` to catch, or a `slope`, `slippery` or not. See [Traversal](#traversal).
- `actors`: figures from the asset library, as `library:ID`, turning to face Elli.
- `objects`: a library model or rough boxes. Each has a state (`rest` by default), a turn and a place. `carry` lets Elli pick it up. `solidIn` and `hiddenIn` name the states in which it blocks or vanishes.
- `interactions`: what Interact (E) does with an actor, an object or a place. The runtime offers the nearest interaction in reach, from the location its target stands in, so nothing is reached through a wall. A press acts on what is in reach as the key goes down. A key held down acts once.
- `hazards`: where an attempt fails, such as a ditch's floor, optionally below a height. Falling 2 m below the level's lowest shape fails an attempt too, as `@fell`, so Elli can't be stranded outside the level.
- `paces`: areas where the level sets Elli's pace, `pursuit` or `stealth`, with an optional `active` check like a hazard's.
- `checkpoints`: safe places. Walking into `reach` saves there. `start` names the first.
- `endings`: at least one. Reaching one completes the level.
- `variations`: options chosen once per playthrough and kept in its saves. The runtime itself reads `time` (a time of day) and `weather`. A level reads its own, such as the practice yard's `wind`.
- `languages` and `strings`: the level's authored text by key, in the interface's language ids (`en`, `et`, `seto`), the default first. Every listed language must cover every key. `review` says, by language, whether a person has reviewed them: `{ status: "unreviewed" }`, the default, or `{ status: "reviewed", by, on }`.
- `passages`: passages of the tale, each shown once Elli acts out its moment. See [Text and languages](#text-and-languages).

**Behaviour.** Functions that read a frozen `LevelContext` and return what changes: `act` and `offered` on an interaction, `active` on a hazard or a pace, `begin` to set up a playthrough for its variations, and `upgrade` on a restore. An `Outcome` can say a line, set facts, change objects, mark work solved, save at a checkpoint, fail the attempt or end the level. Write a level's own mechanics this way, in the module, with any state they need in `facts` or the objects' states. The practice yard's vanes are an example that needed no change to the format. Move behaviour into the runtime only once a second level needs it.

## State

A playthrough's `LevelState` is plain, frozen JSON with the level's id, revision, the variations chosen, the last checkpoint, and two worlds. `world` is the world now. `saved` is the world at the last checkpoint. A `WorldState` holds what Elli carries, each object's place, state and turn, the solved work, the level's facts and the ending. `kept` holds what a restore keeps: failed attempts by what failed them, and how many times a checkpoint was restored.

The steps in [state.ts](state.ts) are pure: `startLevel`, `offers`, `offerAt`, `interact`, `footing`, `reach`, `failAttempt`, `paceAt`. Each returns the next state and the events it caused, or what Elli's position means. An offer that isn't open, such as a spent mechanism, changes nothing. `footing` resolves a failure before a checkpoint, so no checkpoint saves the step that failed. A failed attempt brings back the saved world and keeps the attempt. If a level's behaviour throws, names something the level lacks or returns a value that a save can't hold, such as a non-finite number, the runtime reports it as an event and changes nothing for that part.

`snapshot(state)` gives the last safe state as a `LevelSave`, never the world between checkpoints. `restoreSave(module, data)` takes it back from storage. It refuses, with a reason, a save for another level or format, an earlier revision the module doesn't restore, one that names something the revision lacks, or one without a supported option for every variation. The caller keeps the save it had. Storing saves on the device comes later.

## Text and languages

A level's words come from four places, kept apart:

| Text | Where | Review |
| --- | --- | --- |
| Interface copy: "Pick up", the menu, the hints | [../language/catalogue.ts](../language/catalogue.ts), by language and key. Keys starting with @ are the level runtime's. | Per language: who wrote it, and the keys a person has reviewed. Estonian is a model's draft, all unreviewed. |
| Authored text: the level's names, prompts, lines and endings | The module's `strings` | The module's `review`, per language |
| Original passages | `passages[].original`, exactly as the source spells it | The source is the source. A passage carries its `ref`, `credit` and `permission`. |
| Translations of them | `passages[].readings`, by language | Each reading says who made it, a person or a model, and its review |

**Modes.** The interface speaks English or Estonian, each showing an original with its reading in that language. Entirely Seto is prepared but not offered: it shows an original alone, and its interface has no strings until a Seto language specialist has advised on them. The dev server previews it with `?lang=seto`. A build never offers it.

**Missing text.** A string the player's language lacks shows in English, or else in the level's default, with a small "EN" after it. Hovering it, or a screen reader, says it isn't translated yet. A key no language has shows as itself, marked. The same goes for a reading: an English reading stands in, marked, for a missing Estonian one. Text in another language than the player's carries its own `lang` attribute, and an original carries Seto's (`SETO_TAG`), or its passage's `lang`.

**Switching.** The language is a preference kept on the device, apart from every save. Switching during play changes the words and nothing else: Elli stays where she is, with what she carries, and the playthrough's state is untouched. `?lang` overrides the kept choice.

**Passages.** A passage names the action that enacts it in `after`: work solved (`{ solved }`), an ending (`{ ending }`), or an attempt failed by a hazard or an interaction (`{ failed }`). The state already records each, so `experienced(module, state)` gives the passages a playthrough has experienced, and a save brings them back without a field of its own. A step that enacts passages shows them at the top of the screen, one after another in the level's order, each until it is closed or for 20 seconds, and the menu lists them all. A failure that restores a checkpoint from before the action takes its passage away with the solved work, from the screen too, until it is redone. So save at a checkpoint in the outcome that enacts a passage, as a level saves after any step that matters.

**What a passage shows.** Under `permission: "text"`, the original, kept byte for byte from the module to the screen: no trimming, change of case, Unicode normalisation or typographic tidying, with its spaces and line breaks, and with the reading, who made it and its review. Under `permission: "reference"`, what can be said of it instead: why the text isn't shown, its source and its credit. Such a passage carries no original and no readings, which the validator checks, so text that may not be shown never sits in a module. A placeholder marked `invented` says so on screen. Every public fixture's passages are invented, and the registry's test checks that.

**Where real passages go.** Only in a private level, outside this repository (see [Private levels](#private-levels)). The [bundle test](bundle.test.ts) runs a production build with a private folder named and checks that none of its text reaches the bundle.

## Traversal

Every level has the whole movement set: walking and running, jumping, wading and swimming, diving in a side view, catching a ledge or a branch, hanging, pulling up, dropping, and sliding down a slippery slope. A level doesn't switch an action on. It builds the terrain that calls for it, and a level without water or slopes simply never asks for those actions. Movement, Jump and Interact stay the only controls. The rules are pure and tested in [../traversal/](../traversal/step.ts). The player controller drives Elli's physics body from them ([traverse.ts](../../world/traverse.ts)). The regular game doesn't use them, and its walk is unchanged.

Format 1 gained these fields as optional additions. A level without them reads, validates and saves exactly as before.

| Field | What it makes |
| --- | --- |
| `water: true` on a shape | A body of water whose top is the surface. It isn't solid, so put ground under it. Where her feet are more than 0.25 m under, Elli wades at 0.6 of her pace and jumps lower. Where it is at least 1.2 m deep she swims at the surface, without gravity. Where it is at least 2 m deep in a side view, she can dive. |
| `grip: "ledge"` on a solid shape | Its four top edges can be caught. They show as pale strips. |
| `grip: "branch"` on a solid shape | Its long axis can be caught from below or beside, and she hangs under it. Keep it under about 0.6 m thick, or she hangs into it. |
| `slope: { down, degrees }` on a solid shape | The box tilts about its centre so its top falls towards `down`: `+x`, `-x`, `+z` or `-z`. A plain slope is walkable up to 40°, and Elli stands still on it when she stops. |
| `slippery: true` with a slope | Standing on it starts a slide downhill, gathering speed to at most 5.5 m/s, on slopes up to 60°. In the isometric view she can steer a little across it. In a side view she can't. She can't jump or climb back up it. |
| `paces: [{ id, area, pace, active? }]` | `pursuit` has her run whenever she moves, and `stealth` caps her at 0.7 m/s, Shift included. `active` reads the state, so a chase can start once a fact is set. Nothing about a pace is saved. |

The validator refuses what the runtime can't play, with the code `bad-terrain`. That covers water that is solid, caught or sloped, a grip on a shape that isn't solid or is tilted, a slide without a slope or on a shape that isn't solid, and a slope across the lane in a side view. A slope too steep to walk or slide is `bad-geometry`, as is a pace area outside every location. A pace's id follows the id rule.

### Controls

| | Keys | Touch |
| --- | --- | --- |
| Move | WASD or the arrows. Elli walks, and after 1.2 s of steady movement gathers into a run over 0.8 s. A stop or a turn back starts over. | The stick appears where the thumb comes down on the left of the screen. A light push creeps, 70% walks, and past 85% runs. Easing back below 70% walks again. The stick doesn't gather into a run. |
| Run | Shift, at once. It stays until precise positioning on ledges has been checked on a real device. | Push the stick far. |
| Jump | Space | The Jump button |
| Interact | E | The Act button, lit when something is in reach |
| While hanging | W or up, or Space, pulls up. S or down lets go. | Stick up, or Jump, pulls up. Stick down lets go. |
| Swimming | Space by a bank hops to catch its edge. Hold S or down to dive. | Jump by a bank hops to catch its edge. Hold the stick down to dive. |
| Under water | The keys steer. Let go to float up. | The stick steers. Let go to float up. |

A held key or button acts once, and a tap acts even if it is shorter than a frame. Nothing needs a hover, and the only two things held together are the stick and a tap of Jump. While Elli hangs, swims or dives, a line above the prompt says what the controls do, in the words of the controls the player last used.

### How each action works, and how to teach it

Give each action a first use where a mistake costs nothing, and say what it does at that spot, as the course's signs do. Then use it where it matters. A hazard or checkpoint comes after the first use, never before it.

| Action | How it works | Teach it | Collision | Figure |
| --- | --- | --- | --- | --- |
| Walk, run, stop | Walk by default and stop at once on release. Taps move a hand's breadth. Run as under Controls. | Open, flat ground | Shapes and solid objects block her. The side view keeps her on the lane. | Walk and run clips, matched to her speed |
| Jump | 5.6 m/s up, about 1.6 m high. A press up to 0.12 s after leaving an edge, or before landing, still jumps. She steers in the air. | A low block, under 1 m, she can hop onto. Running jumps further. | A capsule 1.66 m tall and 0.28 m in radius | Jump clips. A soft shadow on the ground below shows where she will land. |
| Catch a ledge | In the air, rising slower than 1.5 m/s, facing the face within about 66°, and with her hands within 0.45 m of it. The edge is 1.2 m to 2.1 m above her feet, or from 0.4 m when she is in water. Never within 0.15 m of an edge's end. | A ledge over open, safe ground, so a miss lands her where she jumped | Refused through another shape, without room to hang, rise past the edge and move in over it, without room to stand on top, or onto a hazard | Stand-in: arms raised, borrowing the jump's loop |
| Catch a branch | Jumping into reach under or beside a branch, within 0.6 m of its axis | A branch over flat ground | As for a ledge. Her body passes through the branch as she climbs onto it. | As for a ledge |
| Hang | She holds still until asked, and a press made before the catch doesn't count. | With the ledge | Her body doesn't collide while she is held, so a branch can't push her off. | Arms raised |
| Pull up | Up or Jump, pressed afresh 0.2 s or more after the catch. She rises past the edge, then steps in onto the top, in 0.7 s. | With the ledge. A checkpoint on top saves the climb. | Checked when she catches | Stand-in: arms raised and a slight lean |
| Drop | Down. She falls straight and won't catch the same edge again until she lands or swims. | With the ledge | | Jump loop |
| Wade | Feet more than 0.25 m under the surface | A shallow shelf before deep water. A visible step down marks where swimming starts. | Water doesn't block | Walk clip at the slower pace |
| Swim | Water at least 1.2 m deep. She floats with her feet 1.1 m under the surface. She stands again under 1.05 m. | Deep water with a shallow way back | A wall reaching below the surface stops her | Stand-in: tipped forward, arms ahead |
| Dive and surface | Only in a side view, only in water at least 2 m deep, and only with down held for 0.3 s within 30° of straight down: on the stick, past 60% of its reach. She steers in both directions. With no input she floats up, and back at the surface she swims. No breath limit and no drowning. | A deep pool with nothing to fail on, then a reason to dive, as a wall to pass under | Water's floor and walls block her. She stays 1.66 m tall in the physics, so a gap to dive through needs 1.7 m or more. | Stand-in: tipped along her path |
| Slide | A slippery slope underfoot takes over. Its speed and path are the same each time. Off the slope, her speed fades over 0.35 s. | A short chute onto flat ground in full view, and a plain slope beside it as the way back | The slope's tilted box | Stand-in: leaning back, arms out |
| Pursuit, stealth | A pace area, as above | Say why, as the course's dog and race do | | Run or slow walk |

The constants are in [intent.ts](../traversal/intent.ts), [step.ts](../traversal/step.ts) and [catch.ts](../traversal/catch.ts). Elli has walk, run and jump clips only. The other actions are stand-in poses laid over a borrowed clip ([Elli.tsx](../../world/Elli.tsx)). Clips for hanging, climbing, swimming, diving and sliding would replace them.

## Validation

`validateLevel(module, { file })` checks a module without trusting its types: its format, revision and restores, every id and reference, its assets against the library's manifest, geometry, traversal terrain and paces, facts, checkpoints (one to start at, none inside a hazard), endings, variations, and every string in every listed language. Once the data holds together, it starts a playthrough with every combination of the variations' options and asks every check about the initial state.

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
- [bundle.test.ts](bundle.test.ts) builds for production with a private folder named, and finds none of its level's text in the output.

A level that quotes a tale's original, or a reading of it, belongs here. A public fixture uses invented placeholders.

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
| [traversalCourse.test.ts](traversalCourse.test.ts) | The traversal course: every action where it teaches it, its paces, the ditch and the ending |
| [compat.test.ts](compat.test.ts) | A level without traversal terrain validates and saves exactly as before |
| [../traversal/](../traversal/step.test.ts) | The traversal rules frame by frame with a toy physics: pace on keys and stick, forgiving jumps, water and dives, catches and misses, hanging, climbing, dropping, slopes and slides, and the terrain's geometry |
| [validate.test.ts](validate.test.ts) | A valid level, an older format, and broken references, assets, geometry, terrain, paces, state, checkpoints, endings, variations and strings |
| [place.test.ts](place.test.ts) | Locations and their margins, checkpoint areas and the offer in reach |
| [registry.test.ts](registry.test.ts) | Finding and loading levels, and validating every one |
| [privateLevels.test.ts](privateLevels.test.ts) | The private folder on the dev server, its absence from a build and its refusal inside the repository |
| [text.test.ts](text.test.ts) | A level's strings in each language, the marked fallback, the runtime's prompts and the page's options |
| [passages.test.tsx](passages.test.tsx) | Passages experienced from the state and a save, the ones on screen after each step, what each shows in each mode with who made the reading and its review, the metadata view, the fallback mark, and the original byte for byte through validation, the view and the rendered card |
| [bundle.test.ts](bundle.test.ts) | A production build carries no private level's text, and does carry the fixtures' placeholders |
| [../language/language.test.ts](../language/language.test.ts) | The modes, the interface copy in every language and its review status, the fallback, and the kept preference |

## Not yet

The runtime has no doors to open, moving figures, timed behaviour or local saves. It has no ladders, pushing or narrow crawls, no breath limit, and no clips for the stand-in poses. A catch checks the level's shapes, not its objects, and the physics still keeps her out of a solid object. A level can't draw its own models beyond boxes and the asset library. A carried object is held at Elli's chest and put down where she stands. Reach stops at a location's edge, an open doorway included, so Elli steps into a room to reach what lies just inside it. These come with the shared work on doors and interiors, objects, guidance, traversal and saving. The menu has no card of the level's controls, and the list of levels and the page of a level's problems are in English only.
