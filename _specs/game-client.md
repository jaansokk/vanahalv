# Game client

Vanahalv is a 3D playable search game. Elli explores short scenes built from Seto tale episodes. The player's choices and the exit they take steer the search for the next episode. This spec describes the current game.

## Client and service

- The client renders the service's scenes and sends the options picked and exits taken. The service owns the signals, episode selection, scene composition and quest state. The [backend guide](../backend/README.md#what-is-in-it) links to the shared scene and signal schemas.
- A normal page load starts one service session, including under React StrictMode. The client identifies itself as `client: "3d"` and sends no text-playtest cohort. It sends the starting `time_of_day` for replay.
- The [invented demo](../src/lib/fixtures.ts) requires `?fixtures`. The title marks it as invented. Each route takes two jumps and demonstrates either reaching the goal or using up the jump allowance. A failed service call keeps the player in the live game and offers recovery.

### The walk

- The dream shows the service's opening line and goal cards. Picking a card opens the first scene.
- The scene panel shows the place, prompt, last outcome and available actions. Its excerpt gives the Seto passage, the English reading with its review status, the match explanation and the archive reference.
- Approach a marked figure or item and press **E** to open dialogue. The bar shows the full prompt and options. Choose a numbered option with a number key or click. Some options are actions in the world, such as walking away or stepping into a hiding place. If options share a verb, the bar lets the player choose which one they mean. Opening the bar commits no choice.
- Open exits appear as lit paths. Walking onto a path commits that exit. Option and exit labels stay readable around the title, goal and menu. The bar closes on Escape, after moving out of reach, or when the service updates the scene. The reach for closing the bar comes before the distance that commits a walk-away choice.
- The walk ends on reaching a matching tale, using the last jump, or taking an exit with no next tale. A match on the last jump counts as reaching the goal. The ending shows the service's message and a list of visited tales with archive references. The player can read the final excerpt and answer or skip the arrival question when offered. The form says that submitted answers are kept in the game log. **Dream again** opens a new quest.

See [dialogue](../src/lib/dialogue.ts), [ending](../src/lib/ending.ts) and the [excerpt panel](../src/ui/ScenePanel.tsx).

### Moving between scenes

Picking a goal or taking an exit fades to a loading veil and suspends input. The first or next tale appears only after the screen is dark. Elli, camera, light and backdrop cut to the new scene under the veil. The side view waits up to the [backdrop readiness limit](../src/lib/readiness.ts) for the plate or its fallback. A request that returns without a scene can end the move immediately.

The goal stays below the title. From the second scene on, the meter can show the estimated jumps remaining, the best chance available on the next jump and the trend from the previous scene. It describes the walk without recommending a particular exit. Missing or unfamiliar fields read as unknown and play continues.

The veil shows the walk as a constellation of visited and estimated future tales, with the goal as its final star. A new reading adds the goal facets the tale carries and stays visible long enough to read, counting only time while the page is visible. The same information is available as text for screen readers. A final tale lights its star and shows its reading before the ending. An exit that reaches no new tale adds no star.

See [transition timing](../src/lib/move.ts) and [goal meter](../src/lib/meter.ts).

### Recovering from errors

- If the service cannot start a quest, the dream offers **Try again**. In a quest, a failed call puts a plain message under the title. Technical details go to the console.
- The driver checks the current service view after a refusal. If an earlier request advanced or ended the walk, the client plays that state. It ignores responses for a quest the player has left and does not thank the player for a refused arrival answer.
- An expired or lost session offers **Dream again**. A timed-out or refused action that did not advance offers **Try again** and, during a walk, **Dream again**. A rate limit uses the service's `Retry-After` when available. At the daily model cap, the service continues with template text.
- An unresolved error blocks automatic re-submission, including when Elli is still on the exit. **Try again** sends one request. The [driver](../src/lib/driver.ts) allows longer for goals and exits than for picks. Keep its move timeout above two consecutive scene-model calls if the service timeout changes.

See [error messages](../src/lib/trouble.ts) and [service limits](../backend/README.md#limits-for-a-public-address).

## Stages

The setting picks the stage and the camera view. The side view serves road, field, water, sea, underworld and sky scenes. The others default to isometric. The dream has its own camp.

The place name picks a variant by generic English keywords, with a default for unmatched names. Stage, variant and layout are stable for an episode. A hash of the session seed and scene index picks one of the stage's matching backdrops, so it can vary between walks. The [stage definitions](../src/lib/stages.ts) hold the setting, variant and plate tables.

Scene spots share a layout per view, mirrored and offset deterministically per episode. Scenery, ledges and water leave all spots reachable in every layout. Items and their labels stay apart. Hiding comes within reach before walking away would commit a choice, and exits stand beyond that threshold. In the side view, when possible, simultaneously open exits lie on opposite sides so the nearer path does not block the farther one. See the [layout](../src/lib/stage.ts) and [stage tests](../src/lib/stages.test.ts).

### Casting

- Elli stands in for the player character. Other characters match library tags by type and gloss, with stand-ins of the appropriate kind and role. Generic cast use muted, faceless materials, with idle clips where available.
- Items match the noun named in the gloss first and fall back by function. An item named for an animal or person can use a figure of that kind. The [casting rules](../src/lib/casting.ts) own tag ranking, stand-ins and model sizes.
- A hide scene places a `hide_in` prop, including when Elli is the seeker. Whole-word keywords choose the prop from the hiding-place description, with specific objects ahead of larger places and a fallback for the setting. The [hiding-place table](../src/lib/hidingPlaces.ts) uses generic English.
- A figure, item or hiding place keeps its label while its model loads or if the load fails. The scene stays playable without box or other primitive placeholders.

## The menu

**Esc**, **P** and the menu button open the pause menu. Escape closes overlays newest first. The gallery handles its own close, and scene transitions suppress menu input. Leaving fullscreen opens the menu. Switching tabs or windows opens it during a scene.

The menu and gallery freeze world time and make the underlying page inert. A service answer already in flight can still update the scene. If dialogue was open, it hides until play resumes. The menu offers Resume, Controls, Language, Fullscreen where available, and Dream again during a walk. Dream again asks for confirmation before ending an active walk.

Menu buttons support arrows, Home, End, Tab, Enter and Space. Focus stays within the menu and returns to the appropriate control or the playing area when it closes. Text fields keep their input keys. First-scene hints show movement and menu controls, then run and jump, and yield to dialogue.

See [menu rules](../src/lib/menu.ts), [overlay order](../src/lib/overlays.ts) and [hints](../src/lib/hints.ts).

## Languages

The game has three language modes. **English** and **Estonian** are offered, each showing a Seto original with its reading in that language. **Entirely Seto** is prepared and not offered: its interface needs a Seto language specialist's advice first. The dev server previews it with `?lang=seto`, and a build never offers it. English is the default, so the game looks the same until a player chooses another.

- **Reach.** The language covers the menu, the hints and everything the level runtime shows. In the walk, the scene text the service composes stays in English, as do the dream's line, the scene panel, the dialogue, the ending and the error messages. A player who switches the walk to Estonian sees an Estonian menu and hints beside English scenes.
- **Choosing.** The menu's Language lists the offered modes by their own names. Choosing one applies at once, including in the middle of a level, and changes nothing else. The choice is kept in the browser's local storage under `vanahalv:language`, apart from any save. `?lang=et` overrides it for the page.
- **Text.** The [interface copy](../src/lib/language/catalogue.ts) holds every string of the menu, the hints and the level runtime, by language and key, with who wrote each language and the keys a person has reviewed. Estonian is a model's draft, every string unreviewed, and the menu marks it "Draft translation, not yet reviewed". A level keeps its own authored text, its original passages and their readings apart from it. See [Text and languages](../src/lib/level/README.md#text-and-languages).
- **Missing text.** A string a language lacks shows in English with a small "EN" after it. Hovering it, or a screen reader, says it isn't translated yet. Text carries the `lang` of the language it is in, and an original passage Seto's, `et-x-seto`, pending a specialist's advice.
- **Passages.** A level shows a passage of the tale once Elli has acted out its moment: the original exactly as the source spells it, its reading in the player's language with who made it and its review, and its source and credit. Where its permission covers only the reference, it says why the text isn't shown and gives the source and credit. Real passages stay in private levels, which no build carries.

## Levels

A level is one playable place and its story, written by hand as a TypeScript module on shared runtime primitives, separate from the walk above. `?level=ID` launches one directly and `?level` lists them. A level plays without the service and makes no request once loaded. It reuses Elli's movement, the cameras and the light, and adds locations whose view the camera follows, interaction, carrying, checkpoints, failed attempts and endings. Reaching an ending dispatches `vanahalv:level-end` on `window` with the level, its revision and the ending.

Every level has the full traversal set on top of walking and jumping: wading and swimming, diving in a side view, catching a ledge or a branch, hanging, pulling up, dropping, sliding down a slippery slope, and a pace a level can set for pursuit or stealth. A level builds the terrain an action needs, and teaches it where a mistake costs nothing. Movement, Jump and Interact stay the only controls. On the keys, Elli walks, gathers into a run after sustained movement, and runs at once with Shift. On a touch device, a stick that appears under the thumb on the left sets her pace by how far it is pushed, and Jump and Act buttons sit on the right. While she hangs, up or Jump pulls up and down lets go. Nothing needs a hover. `?touch` shows the touch controls with a mouse. The regular walk above keeps its own movement and has no touch controls. The [level modules guide](../src/lib/level/README.md#traversal) gives the terrain, the controls and the numbers.

**Locations, turns and light.** A level is one continuous place. A side view keeps Elli on a lane, and an isometric view is a wider area she crosses freely. A level names where the camera turns between two views, over clear ground between landmarks and never during a challenge: the camera follows how far along she is, so stopping holds it still and walking back turns it back, she is led onto a lane rather than snapped to it, and a direction held through the turn carries on. An interior can bring the camera a little closer at the same angle and field of view. Only a room's roof and camera-facing walls fade, over the sill as she enters, and come back as she walks out. Nothing else fades because it stands between the camera and Elli. When something hides all of her, a mover or a figure included, a pale glow of her own figure fades in, a trial, and fades out once any part of her shows; partly hidden, she shows as she is. The glow is for the player only: movers' sight and catches are unchanged. The light starts from the playthrough's time of day and weather and changes only at the level's story events and landmarks, never with the clock, and the weather never changes. A restore and a resume bring back the light designed for that moment. A level can start a new playthrough at the player's own time of day. See [Locations, turns and light](../src/lib/level/README.md#locations-turns-and-light).

Esc, P or the menu button pauses a level and opens its menu, with Resume, the passages so far, Back to the last safe place, Language, Fullscreen where available, and Start the level again, which asks first. Passages the player has just acted out show at the top of the screen one at a time, each until closed or for a while, and stay listed through any failure. See [Languages](#languages).

**Doors and rooms.** A room stands in the same space as the yard or lane around it. A door shows whether it can be used: a usable one is offered, named by the prompt and looked at, and an unusable one offers nothing. Interact opens a shut door without moving Elli, and she walks over the sill herself, both ways. Over the sill the camera comes a little closer and the roof and the walls facing the camera fade out, as far as she has crossed, so pausing holds them and turning back undoes them, and a hidden roof still shades its room. A doorway ends, saves, selects and spends nothing, and the playthrough, what she carries, the changed objects and the story's light carry on through it. A restore or a resume puts her where the view is settled, never on a sill. If a model a room needs can't load, the room stays shut for the page, Elli is put outside it, and the rest of the level plays on. There is no cut to a separate set. See [Doors and rooms](../src/lib/level/README.md#doors-and-rooms).

**Interact and carrying.** Interact picks up, uses and puts down one visible thing at a time, with no inventory and nothing to hold down. What it means is chosen from what Elli can reach along a clear line, never through a wall, a shut gate or other solid things, and from the way she faces: between two targets, turning to one chooses it, and a gift or a departure is offered only while she faces it. The prompt names it and she looks at it. A press, by key or touch, acts once until it is let go. She turns, takes a short safe step if it is beyond her hands, and reaches: a light squat for a place below her hips, a reach for one at her hips or above. What she does takes effect as her hand arrives, so the thing changes hands at one instant: it rests where it was until then, then comes up with her hand into her hold, and put down, goes with her hand to where it rests. She holds what she carries in front of her, turned with her. With something in her hands she uses it where a target takes it and otherwise puts it down a little ahead, on ground where she can pick it up again; where it would be lost, as in water, she keeps it and shows it with a hesitation. A level can say what a carried thing rules out, climbing or diving, and she shows that by lifting it instead. See [Interact](../src/lib/level/README.md#interact).

**Characters.** No character passes through Elli, another character or a solid thing. A level's movers and fixed figures are bodies Elli can't walk through, from any side, on the keys or by touch. A mover stops short of whatever is in its way: Elli and what she carries, another mover, a figure, a wall, a shut door or another solid object, and a thing that can be carried, wherever it has been put down. It waits there and goes on once its way clears, or turns back the way it came if its way stays blocked for its patience, 2 s by default, so it never holds her in a corner or a doorway. It never pushes her. Being in a mover's way is no catch: a mover that catches still catches by its own reach, and hiding works as before. A guide keeps clear of Elli, the characters and anything solid: it stands while one is in its way and gives way, fading where it stands, after a second or as soon as she walks into it, so it never becomes an obstacle or a second target. Where movers stand is worked out each frame from where they were, never saved, and a restart puts them back where the checkpoint says. See [Movers](../src/lib/level/README.md#movers).

**Saving and resuming.** A level keeps its playthrough in the browser's local storage, with no account or service, and a reload resumes it on its last checkpoint, with its variations, its solved work and what the player has seen. A completed level reopens on its ending, and Play again starts a new playthrough. Hiding the page, as a phone switching app does, pauses the level and opens its menu. A save the level can no longer resume is set aside rather than overwritten, and a failed write keeps the save before it, with a note that progress isn't being kept. The [level modules guide](../src/lib/level/README.md#the-playthrough) gives the save's version and rules.

**Failures.** A failed attempt shows why, then play goes on from the last checkpoint with solved work kept. A missed jump or a capture returns in about a second. A wrong turn with an inevitable outcome shows it briefly first. At a dead end the level chose, Elli sits on a stone, the view comes close, her eyes close and she wakes at the checkpoint; met again, she blinks. Under reduced motion the screen only darkens and clears. Nothing depends on sound. The runtime exposes pause, background, checkpoint, failure and resume transitions with the current objective, for guidance to follow.

**Guidance.** A level can lead the player to the current step without solving it, in silence. Each step starts with a persistent clue in the level itself, as a line of pale stones or a lamp. Counting only seconds of play, with no progress, a small movement such as a few leaves stirs near the relevant place after 15 s, a guide such as a hare or a bird leads the way after 30 s, and the next permitted guide does so once more at 60 s; then nothing escalates further. These are trial values a level can tune. Solving a step, or moving to another, cancels any cue, a guide in mid-run included, and starts afresh; after the last step nothing is queued. A relevant first discovery postpones the pending cue once per stage, so circling can't hold the cues back, and a side path can reveal a guide before any timer. A failure or a return keeps the step's stage with a short grace, and a retry moves to the next permitted guide while the challenge stays the same. A cue starts only where the player can see it, ends once its target offers nothing, never leads to a door that offers nothing or into a closed room, and never stays as a second target. A guide whose model can't load gives way to the next permitted guide, and the level plays on. Pause, background and a failure being shown freeze it, and a resume starts afresh, since the stage isn't saved. There is no hint setting, no skip and no automatic solution. A watcher's rule can be taught where it is safe first, and a returning character or background action can show a later encounter. A variation can be held to the movers and objects it lists. See [Guidance](../src/lib/level/README.md#guidance).

The runtime checks each level before it plays and refuses a broken one with the reasons. A level's state is plain data, so a checkpoint and a save are copies of it. Levels kept outside the repository load on the local dev server only. The [level modules guide](../src/lib/level/README.md) documents the contract, its validation, private levels and the tests. The [practice yard](../src/lib/level/fixtures/practice-yard.level.ts), the [traversal course](../src/lib/level/fixtures/traversal-course.level.ts), the [encounter trail](../src/lib/level/fixtures/encounter-trail.level.ts), the [sluice crossing](../src/lib/level/fixtures/sluice-crossing.level.ts), the [ferry landing](../src/lib/level/fixtures/ferry-landing.level.ts), the [cottage yard](../src/lib/level/fixtures/cottage-yard.level.ts), the [guided wood](../src/lib/level/fixtures/guided-wood.level.ts) and the [figure yard](../src/lib/level/fixtures/figure-yard.level.ts), a measuring yard for the character trial below, are invented examples.

## Developer mode

`?dev` enables the backdrop and light menus, view and screen switches, and the asset gallery. **V** switches view, **B** cycles backdrops, **T** cycles time of day and **M** switches between dream and scene. Shift reverses **B** and **T**. The regular Controls card includes these keys only in developer mode. See [developer controls](../src/lib/dev.ts).

The gallery opens from its button, with `?dev&gallery`, or at a specific asset with `?dev&gallery=animal_fox`. It shows library models, heritage assets and backdrop variants. Models share an orbit camera across their original materials and their in-game look. Credits show the source and licence. The gallery loads on demand and a hosted build carries its assets. Escape and Close work during loading and on error.

These URL options also work without `?dev`.

| Options | Effect |
| --- | --- |
| `?fixtures` | Run the labelled invented demo locally, without the service. |
| `?mode=scene`, `?view=side`, `?backdrop=lake` | Open on a scene, select a starting view or pick an initial backdrop. |
| `?stage=farmyard/sauna` | Pin a stage and optionally its variant. |
| `?time=night&weather=rain` | Pin time of day, weather or both for a walk. |
| `?debug`, `?stats`, `?heritage` | Show rig diagnostics, frame rate or heritage patterns. |
| `?start=x,z`, `?face=degrees`, `?hold=KeyD,ShiftLeft` | Set a starting position, heading or held keys for checks and screenshots. |
| `?level=ID`, `?vary=time:evening` | Play a [level](#levels) directly, with chosen variations for a new playthrough. |
| `?elli=6`, `8`, `10` or `adult`, `?outfit=nightgown` or `dark`, `?body=mesh` or `reshaped`, `?weight=slight` or `fuller` | *A trial of the character's design.* Play as the child Elli of that age, or the grown Elli, in that outfit, in a level or the regular game. A child's body is made one of two ways: the grown body reshaped on its rig, which is the default, or a child's own mesh, built from MakeHuman's base mesh and loaded only when it is chosen ([credits](../assets/elli/CREDITS.md)). A reshaped child has two builds: the fuller one, which is the default, tuned to the median body-mass index for a girl of six in the WHO 2007 growth reference, and the slight one the trial began with. The grown Elli and a child's own mesh ignore the weight. A level then shows a switch between the figures, with C for the next figure, O for the next outfit, B for the other body and F for the other build. The [figure yard](../src/lib/level/fixtures/figure-yard.level.ts), `?level=figure-yard`, opens as the figure the trial settled on, the child of six, reshaped, fuller, in her nightgown, when its address names none of these four; every other level and the regular game open as the grown Elli in her dark clothes. The [level guide](../src/lib/level/README.md#a-figure-of-another-size) says what follows her size. |
| `?gait=kit` | *The same trial.* Play the kit's own idle and walk on a reshaped child, to compare with hers. Without it a reshaped child stands and walks her own way ([gait.ts](../src/lib/gait.ts)): feet under her hips, facing ahead and upright with open hands, and a walk on a longer, lower step at a child's cadence. The grown Elli, a child's own mesh, the run and the jumps always play the kit's clips. No switch shows for it. |
| `?figures` | *The same trial.* Stand the four figures side by side in a plain light, with marks at their heights and a doorway. Add `&outfit=nightgown` to start in it, `&body=mesh` for the children's own meshes or `&body=both` to stand each child's two bodies side by side, labelled, and `&weight=slight` to start the reshaped children at the slight build. `&near=6`, `8`, `10` or `grown` starts the view close to that figure, and `&from=side` or `back` beside or behind her. `&strip=idle`, `walk`, `run`, `jump`, `fall` or `land` shows a film strip instead, to judge a figure's body and motion by: one figure, the child of six in her nightgown unless `&elli`, `&outfit`, `&body`, `&weight` and `&gait` say otherwise, as `&frames=8` copies in a row, each held still at an evenly spaced moment of that clip, with a line at the ground and one at her standing height, seen through a long lens `&from=front`, `side`, `back` or `above`, which is the play camera's angle. `&rows=2` lays the copies in two rows, which makes each larger, `&at=0.25` starts the first copy that far through the clip, and `&zoom=head`, `hands`, `body` or `feet` looks closely at that part, as on one copy with `&frames=1`. |
| `?fresh` | Start a level's new playthrough instead of resuming the saved one. |
| `?lang=et`, `?lang=en` | Start in a [language](#languages) for this page, over the player's kept choice. `?lang=seto` previews entirely Seto on the dev server only. |
| `?touch`, `?touch=0` | Show a level's touch controls with a mouse, or hide them on a touch device. |

## Hosting

`npm run build` produces a static client with base `/` by default. `VANAHALV_BASE` sets a subpath. The hosted client expects the service on the same origin at `/api`. During local development Vite proxies `/api` to `http://127.0.0.1:8000`, or to `VANAHALV_SERVICE` when set.

The deployment serves the 3D game at the root and the text client at `/proto/`. Legacy `/game/` links redirect to the root and keep their query. Legacy text links with `session`, `seed`, `cohort` or an episode-form `start` go to `/proto/`. Update the redirects before reusing those names in the 3D client. Its `start=x,z` sets a position.

## Examples and assets

Follow [AGENTS.md](../AGENTS.md) for invented examples, restricted material and licence requirements. The [asset library](../assets/library/README.md) documents the manifest, validation and generated credits. The [backdrops guide](../assets/backdrops/README.md) documents plate variants and generation. See the [heritage credits](../assets/heritage/CREDITS.md) for farm buildings, household props and textile sources.

The farmyard shows the buildings and household props. Museum textile patterns appear on a rail at their source scale with `?heritage` and in the gallery. The pieces await folklore review before use on figures.

## Look

- Use the side view and the dream to frame painted backdrops. The isometric view frames the stage's scenery. Check fog and mist from both gameplay cameras.
- The walk starts in one of six times of day. The browser estimates sunrise and sunset from its clock and time zone, with fixed-hour fallbacks where needed. It requests no geolocation and sends only the resulting time category.
- After the start, the session seed determines successive blocks of two to five scenes and each block's weather. Time and weather change only between scenes. A pinned walk overrides that sequence for development. The service log records the seed and starting time, so it can replay unpinned walks.
- Lighting follows time of day and weather. Stages can adjust the presets while preserving the overcast, foggy or rainy look. The dream has its own starry night. Load the relevant backdrop variants ahead of their use and fall back to the original plate if a variant is missing or fails.

See [daylight](../src/lib/daylight.ts), [time and weather blocks](../src/lib/blocks.ts) and [lighting presets](../src/lib/atmosphere.ts).
