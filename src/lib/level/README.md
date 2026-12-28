# Level modules

A level is one playable place and its story, written by hand as a TypeScript module on the runtime's shared primitives. It launches directly, plays without the service or any request once loaded, keeps its playthrough on the device, and signals when it ends. The regular game is unchanged by it.

- `?level=mjp01006` plays *Room for six*, the first [level made from a telling](#levels-made-from-tellings), `?level=practice-yard` the invented practice level, `?level=traversal-course` the invented course of every traversal action, `?level=hang-crossing` the invented crossing where Elli goes along boughs and edges hand over hand, `?level=encounter-trail` the invented trail of encounters, failures and checkpoints, `?level=sluice-crossing` the invented crossing of camera turns, lanes and story light, `?level=ferry-landing` the invented landing where Elli picks up, uses and puts down one thing at a time, `?level=cottage-yard` the invented yard of doors and rooms in both views, `?level=guided-wood` the invented wood of environmental guidance, a rule taught where it is safe, and a watcher seen before it is met, `?level=figure-yard` the invented measuring yard where Elli finds what she can hop onto, catch, reach, pass under and wade, `?level=mist-causeway` the invented causeway where five figures follow her, wait, are lost in the mist and come back, `?level=animal-meadow` the invented meadow and lane where the library's animals stand, seen from above and from the side, `?level=reading-yard` the invented yard of [books](#books) to read, `?level=rope-yard` the invented yard of a rope that [sweeps](#sweeps) over the ground, to jump over and to peg down, `?level=work-yard` the invented yard where Elli [works with her whole body](#interact), striking, heaving and boring, lifts a gate by hanging from its pole, and things act in staged moments, and `?level=country-road` the invented lane and meadow of the [landscape](#landscape). `?level=borrowed-house` plays the invented yard that tries [buildings in levels](#buildings-in-levels), `?level=made-yard` the invented yard of everything [built in code](../made/README.md), each thing in a level once, and `?level=walk-ID` the invented yard and lane round one building of the catalogue, such as `?level=walk-house-two-rooms`. `?level` alone lists the levels, [those made from tellings](#levels-made-from-tellings) first.
- A level resumes the playthrough kept on the device. `?fresh` starts a new one instead, and drops itself from the address so a reload resumes. See [The playthrough](#the-playthrough).
- `?lang=et` starts in Estonian, and the menu switches language during play. See [Text and languages](#text-and-languages).
- Esc, P or the menu button pauses the level and opens its menu: Resume, the passages so far, back to the last safe place, the language, fullscreen where the browser offers it, and Start the level again, which asks first. Hiding the page, as a phone does when it switches app, opens it too.
- `?fog=off` clears the fog in a test level that has a fog switch. See [a walk level](#a-walk-level).
- `?vary=time:evening,wind:west` chooses its variations for a new playthrough. A resumed one keeps those it was saved with. Choices that no longer fit the level give way to its defaults when the player starts again.
- `?touch` shows the touch controls with a mouse, and `?touch=0` hides them on a touch device.
- `?debug` exposes `window.vanahalvLevel` (validation, state, location, offer, hands, traversal, language, passages, objective, lifecycle, save, showing, timings, movers with where each stands, how long each has waited for its way to clear and whose eyes are open, sweeps (`now`, as an interaction reads each, and `fair`, how near its root one starts to catch her), shot, light, `fog` (how dense it is now), the light sources shining now, each room's light (`rooms`: whether it has existing light, the best light the player could get in it, the offers that lead there, and why, in words), each source's share of its strength for what glows with it (`glows`), companions with where each stands and who is still to come in, the staged moment, the book being read (`reading`), faded, concealment, hidden, doors, closed, guidance, render) and `window.vanahalvPlayer`. `vanahalvLevel.advance(seconds)` moves the active clock on, as that much play would, for checks of guidance; it does nothing while play is held. `faded` counts the room shapes faded out now. `concealment` says whether Elli counts as fully concealed, how strong her glow is, from 0 to 1, and how many of her body's points are hidden. `hands` shows her gesture, whether what it does is still on its way (`pending`), and where she holds what she carries. `?stats`, `?start` and `?hold` work as in the game.

A level module is `ID.level.ts`, whose default export is a `LevelModule` ([contract](contract.ts)). Write it with `defineLevel` from `@vanahalv/level`. The [practice yard](fixtures/practice-yard.level.ts) is a complete example.

## Elli's measures

Elli is a child of six, 1.15 m tall, and hers is the body every level is played with and validated with ([body.ts](../traversal/body.ts) `ELLI`). By the owner's decision levels are designed for her: place what she must reach, catch, pass under or wade by these numbers, with room to spare. Each is a trial value. The code writes its constants as a grown woman's, the grown Elli's, 1.66 m tall, and sizes them to her where a rule runs ([How the rules measure her](#how-the-rules-measure-her)), so the numbers here are worked out from those constants and her height, and the last column says from which.

| Measure | Elli | In the code, as the grown Elli's |
| --- | --- | --- |
| Her body, a capsule: height and radius | 1.15 m, 0.19 m | `HEIGHT`; 1.66 m, 0.28 m |
| Walks, runs, creeps in a stealth pace | 1.08 m/s, 2.83 m/s, 0.58 m/s | `SPEED` 1.3 and 3.4 m/s, `STEALTH_SPEED` 0.7 m/s |
| How high a jump lifts her feet | 1.1 m, or 0.68 m wading | `JUMP` 5.6 m/s, 1.6 m; `WADE_JUMP` 4.4 m/s |
| How far a jump carries her on level ground | about 2.7 m at a run, 1 m at a walk | 3.9 m, 1.5 m |
| An edge she catches, above her feet | 0.83 m to 1.45 m, or from 0.28 m when she is in water | `CATCH_LOW` 1.2 m, `CATCH_HIGH` 2.1 m, `CATCH_LOW_IN_WATER` 0.4 m |
| So the highest edge caught from the ground | 2.56 m; the fixtures keep 0.1 m spare | 3.7 m |
| How near her hands must come to catch | within 0.31 m of a ledge's face, 0.42 m of a branch's axis | `CATCH_REACH` 0.45 m, `BRANCH_REACH` 0.6 m |
| Reach above her feet, to the point 0.3 m above a target | 1.52 m flat-footed, 1.65 m on her toes | `REACH_HIGH` 2.2 m, `TIPTOE` |
| So a target's place, above the ground she stands on | up to 1.22 m, or 1.35 m on her toes; keep 0.05 m spare | up to 1.9 m |
| A target's place below the ground she stands on | down to 0.99 m | `REACH_LOW`; down to 1.3 m |
| Where she stands from a target with the default reach, 1.2 m | within 0.98 m | `reachOf`; within 1.2 m |
| Moves along what she hangs from | 0.4 m/s | `SHUFFLE` 0.48 m/s |
| How far below an edge her feet hang | 1.39 m | `HANDS` 2 m |
| How far her hands reach without a step | 0.48 m | `ARM` 0.7 m |
| Where she puts a carried thing down | 0.42 m ahead, on a top up to 0.8 m above her feet or 0.24 m below | `PUT_AHEAD` 0.6 m, `PUT_CHEST` 1.15 m, `PUT_STEP` 0.35 m |
| Where she holds what she carries | its base 0.64 m above her feet and 0.21 m ahead; a taller thing lower, its top no higher than 0.89 m and its base no lower than 0.43 m | `HOLD` 0.93 m and 0.3 m, `CARRY` |
| Wades, swims, dives in water at least | 0.17 m, 0.83 m, 1.39 m deep | `WADE_FROM` 0.25 m, `SWIM_FROM` 1.2 m, `DIVE_FROM` 2 m |
| Carrying something, how near water she would swim in she wades | her middle 0.19 m from it, so she stands whole in the shallows | her radius; `heldToShallows` |
| Swimming, how far under the surface her feet float | 0.76 m | `FLOAT` 1.1 m |
| Swims, dives | 1 m/s, 0.92 m/s | `SWIM_SPEED` 1.2 m/s, `DIVE_SPEED` 1.1 m/s |

A target that ends a level, or anything `consequential`, is offered on a lane only while she faces it within 50°, so stand it on the lane or within about 0.6 m of it: a post 0.9 m off the lane is never within both her reach and that cone. Validation measures with her body, but it doesn't ask whether every target is within her reach: [fitted.test.ts](fitted.test.ts) does that for the fixtures, and [stature.test.ts](stature.test.ts) and [../traversal/stature.test.ts](../traversal/stature.test.ts) state these numbers rule by rule. [The figure yard](fixtures/figure-yard.level.ts), `?level=figure-yard`, is where to try them in play.

## The module

**Identity.** Every location, shape, actor, object, interaction, hazard, checkpoint and ending has an id unique within the level: lowercase letters, digits and single hyphens, starting with a letter. Name each thing for what it is, such as `store-hut` or `by-the-gate`, never by an episode or scene number, so a save and other references survive a change of numbering or order. The level's id is its file's name.

**Format and revision.** `format` names the level format the module was written for. This runtime reads format 1 and refuses others plainly. `revision` is a whole number from 1. Raise it when a change could break a save. `restores` lists the earlier revisions whose saves still restore, each with an optional `upgrade` of the saved world.

**Data.**

- `locations`: rectangles on the ground, each `exterior` or `interior`, with the camera's `view` while Elli is in it (`iso` or `side`). The smallest location holding Elli wins, as a room within a yard. Crossing between two views changes the camera, and walking back changes it back. Elli has to be half a metre past a boundary before her location changes, so she can stop or turn on a sill without flicker. A side view's `lane` is the z she walks along, 0 by default, and a location's `distance` brings its camera closer or further at the same angle and field of view. An interior lists its `doors`, and the library models it `needs`. See [Locations, turns and light](#locations-turns-and-light) and [Doors and rooms](#doors-and-rooms).
- `turns`: where the camera turns between two locations' views over clear ground, beginning and settling where the level says.
- `lights`: changes of light at story events and landmarks.
- `sources`: hearths, windows, lamps and candles, which light the level's rooms, interiors with a `ceiling`. See [A room's light](#a-rooms-light).
- `shapes`: rough boxes for ground, walls and roofs. `hiddenFrom` hides a shape while Elli is in the named locations, as a room's roof and the walls that face the camera. A hidden shape still blocks her and still casts its shadow. `fades` is accepted and has no effect: nothing fades because it stands between the camera and Elli (see [Seeing Elli](#seeing-elli)). A shape can also be traversal terrain: `water`, a `grip` to catch, or a `slope`, `slippery` or not. See [Traversal](#traversal).
- `landscape`: what the country looks like over and beyond the shapes, as land, roads, water, plants and backdrops. Only drawn. See [Landscape](#landscape).
- `actors`: figures from the asset library, as `library:ID`, or [built in code](#things-places-and-people-built-in-code), as `made:ID`, turning to face Elli, an animal with its head first and then step by step: see [How animals turn](#how-animals-turn). Each is a body that Elli and other characters can't pass through: see [Movers](#movers).
- `objects`: a library model, rough boxes, or a thing or place [built in code](#things-places-and-people-built-in-code). Each has a state (`rest` by default), a turn and a place. `carry` lets Elli pick it up, and `hands` says where her palms go on it, as along a handle, instead of on its sides. `prevents` names what she can't do while she carries it. `solidIn` and `hiddenIn` name the states in which it blocks or vanishes. `fades` is accepted and has no effect, as for a shape.
- `interactions`: what Interact (E) does with an actor, an object, a place or a sweep. `consequential` marks one that gives away or spends what she carries, or leaves the level. `gesture` says how she does it where a reach wouldn't show it: `strike`, `heave` or `bore`. See [Interact](#interact).
- `hazards`: where an attempt fails, such as a ditch's floor, optionally below a height, and `as`, how the failure shows (see [Failures](#failures)). Falling 2 m below the level's lowest shape fails an attempt too, as `@fell`, so Elli can't be stranded outside the level.
- `paces`: areas where the level sets Elli's pace, `pursuit` or `stealth`, with an optional `active` check like a hazard's.
- `encounters`: the steps to solve, in order, each an id and an `area`. Its id is the work its success solves. Walking into its area enters it, and a failure there counts as a try at it. The first unsolved encounter is the current objective.
- `movers`: rough boxes that walk a `path` back and forth at a `speed`, stopping short of whatever is in their way, and may catch Elli within a `reach`. A mover is a body she can't walk through, and can have `eyes` that open and shut and a `patience`. See [Movers](#movers).
- `sweeps`: long things that lie on the ground and sweep over it from a root, like the hand of a clock, for Elli to jump over. See [Sweeps](#sweeps).
- `companions`: figures, from the library or built in code, that go with Elli, wait, leave and come back. See [Companions](#companions).
- `arrivals`: what happens once as Elli reaches an area, lands in it, or hangs there from a grip. See [Arrivals](#arrivals).
- `moments`: short staged moments, in which companions and objects act while Elli stands still. See [Staged moments](#staged-moments).
- `guidance`: cues that lead the player to the current step without solving it. See [Guidance](#guidance).
- `checkpoints`: safe places. Walking into `reach` saves there. `start` names the first.
- `endings`: at least one. Reaching one completes the level.
- `variations`: options chosen once per playthrough and kept in its saves. The runtime itself reads `time` (a time of day) and `weather`. A level reads its own, such as the practice yard's `wind`. With `localTime`, a new playthrough's `time` follows the player's own time of day where it is one of the options. `changes` lists the movers and objects a variation may change, and the validator holds it to them: see [Bounded variation](#bounded-variation).
- A box's `glow` is a CSS colour it gives off, as a lamp or a pair of eyes, bright enough to read in any light. It casts no shadow. With `glowsWith`, the id of a light source, it glows on every face as that source shines now: fully, dimly while the source is dimmed, as a banked fire, and not at all while it is out, when it shows its `colour`. A thing that gives light looks lit on every side it shines from, so give a lamp's pane, a fire, an oven's mouth or a lantern a glow with its source (see [A room's light](#a-rooms-light)).
- `languages` and `strings`: the level's authored text by key, in the interface's language ids (`en`, `et`, `seto`), the default first. Every listed language must cover every key. `review` says, by language, whether a person has reviewed them: `{ status: "unreviewed" }`, the default, or `{ status: "reviewed", by, on }`.
- `passages`: passages of the tale, each shown once Elli acts out its moment, or read in a book. See [Text and languages](#text-and-languages).
- `books`: books Elli picks up and reads. See [Books](#books).

**Behaviour.** Functions that read a frozen `LevelContext` and return what changes: `act` and `offered` on an interaction, `act` and `active` on an arrival, `read` on a book, `active` on a hazard, a pace, a mover's catch or a sweep, `held` on a sweep, `begin` to set up a playthrough for its variations, and `upgrade` on a restore. An `Outcome` can say a line, set facts, change objects and companions, stage a moment first, mark work solved, save at a checkpoint, fail the attempt, with `as` for how the failure shows, or end the level. Write a level's own mechanics this way, in the module, with any state they need in `facts` or the objects' states. The practice yard's vanes are an example that needed no change to the format. Move behaviour into the runtime only once a second level needs it.

## Things, places and people built in code

*A proposal: the contract's additions below have not been agreed.*

Some assets are built in code for the tales: a bench that splits, a bridge, a farmer. The [guide to them](../made/README.md) lists where they are, and the gallery shows them under "Built for levels". A level writes one with a helper, so its size and its body always come from the asset:

```ts
import { defineLevel, placeMade, placePerson } from "@vanahalv/level";

const bench = placeMade("splitting-bench", { id: "bench", name: "bench", location: "clearing", at: { x: 4, z: 1 }, yaw: 90 });

export default defineLevel({
  // …
  objects: [bench.object],
  shapes: [...bench.shapes],
  actors: [{ id: "farmer", name: "farmer", ...placePerson("man-plain", "sit"), location: "yard", at: { x: 2, z: 3 }, yaw: 90 }],
});
```

- **States.** The object's `state` names one of the asset's own states, and its parts move there: an interaction changes it as any object's, with `objects: { bench: { state: "split" } }`. A box with `in` is there only in the states it lists, so the body changes with the drawing. In a state the asset hasn't, a name of the level's own, it is drawn as in its first state and blocks as in it: `placeMade` writes the asset's `states` for that.
- **Ground of its own.** A bridge or a river bank brings slopes, ledges and water as `shapes`. They are `undrawn`, since the asset draws them, and block, hold and wet as any shape does. They are there in every state, as shapes are: what comes and goes, such as a strip of dry ground over a pond, is a box of the object. Such a place turns by quarters only.
- **People.** `placePerson` takes one of a figure's movements, such as `sit`, and `yaw` turns the figure to face one way. Without `yaw` it turns to face Elli. One who ends on the ground, as in `lie` or `fall`, has a low `body` there, so she walks round their legs and not into a post over their hips. A figure can also be a companion. It can't be a guide yet.
- **Looks.** A thing shows in its own colours, as a heritage building does. A person shows as a plain dark figure, as the library's figures do.

A building stands as scenery with a body. Going into its rooms isn't wired to doors and roofs yet.

## State

A playthrough's `LevelState` is plain, frozen JSON with the level's id, revision, the variations chosen, the last checkpoint, and two worlds. `world` is the world now. `saved` is the world at the last checkpoint. A `WorldState` holds what Elli carries and, while she carries it, where she last picked it up with the state and turn it had there (`pickedUp`), each object's place, state and turn, what each companion does and where one waits (`companions`), the arrivals that have happened (`arrived`), the books read to their end (`read`), the solved work, the level's facts and the ending. A level without companions, arrivals or books keeps none of them, so its saves are as they were. `kept` holds what the player knows and what a restore keeps: failed attempts by what failed them (`attempts`), and by the encounter Elli was in (`tries`), how many times a checkpoint was restored, and the passages seen.

The steps in [state.ts](state.ts) are pure: `startLevel`, `offers`, `offerAt`, `interact`, `arrivalAt`, `arrive`, `commitStaged`, `letGo`, `footing`, `reach`, `failAttempt`, `returnToCheckpoint`, `paceAt`, `encounterAt`, `objective` and `restartPoint`. Each returns the next state and the events it caused, or what Elli's position means. An offer that isn't open, such as a spent mechanism, changes nothing. `footing` resolves a failure before a checkpoint, so no checkpoint saves the step that failed. A failed attempt brings back the saved world and keeps the attempt. If a level's behaviour throws, names something the level lacks or returns a value that a save can't hold, such as a non-finite number, the runtime reports it as an event and changes nothing for that part.

`snapshot(state)` gives the last safe state as a `LevelSave`, never the world between checkpoints. `restoreSave(module, data)` takes it back. It refuses, with a reason, a save for another level or format, an earlier revision the module doesn't restore, one that names something the revision lacks, or one without a supported option for every variation. It reads a `kept` part without `tries` or `passages` as having none, and a world that doesn't say where a carried thing was picked up as not knowing, and drops passages and encounters the revision no longer has. An arrival the revision no longer has stays in the list and does nothing. Companions are held to as objects are: a save must say what each of the level's companions does and name no other, so a revision that adds or removes one gives an `upgrade` for older saves. The caller keeps the save it had.

### Things that appear

An object with `appears: true` that goes from a state it is `hiddenIn` to one it isn't comes into being before the player's eyes: a puff of smoke rolls out over the ground, glowing at first, and the thing fades in within it, all light and then as it is. It takes 2.6 s, or as many as `appears: { seconds }` says, from 0.5 to 6. A book placed `hidden` does so by default. Give it to what comes by magic, and not to what somebody brings.

- It is only shown. The thing is there at once for all else: it can be taken or read while it still smokes.
- It happens once, as it appears in play or in a [staged moment](#staged-moments). A restore finds the thing there, without smoke.
- Under reduced motion the smoke only comes and goes where it is.
- It costs one draw call more while the smoke lasts, and nothing after.

How the smoke goes is pure and tested in [bursts.ts](bursts.ts), and it is drawn in [Appearing.tsx](../../world/Appearing.tsx).

## Interact

Interact picks up, uses and puts down one visible thing at a time. There is no inventory and nothing to hold down. The rules are pure and tested in [reach.ts](reach.ts), [gesture.ts](gesture.ts) and [state.ts](state.ts), and played through in the [ferry landing](fixtures/ferry-landing.level.ts).

**What she can reach.** A target is in reach within its interaction's `reach` on the ground, 1.2 m by default, which she stands within 0.98 m of since her arm is shorter than the grown arm a `reach` is written for (`reachOf` in [reach.ts](reach.ts)), placed from 0.99 m below her feet to 1.22 m above them, along a clear line from her shoulders, 0.9 m up, to 0.3 m above it. Shapes block that line, hidden ones included, and so do solid objects as they stand now, in their state, place and turn. A target's own boxes don't block it, and neither does the one shape or box it lies inside, as a hook set into a post. Another box of the same object still blocks. A location's edge doesn't stop her hand, so she reaches through an open doorway, never through a wall or a shut gate. `worldTerrain(module, world)` gives this geometry: the level's shapes, with each solid object's boxes, placed and turned, as traversal terrain. A box's id is its object's, `#` and its index, as `wicket#0`. She makes an effort for what is a little above that: standing on the ground, she rises on her toes and stretches, which adds 0.12 m, her heels 0.07 m up and her stretch the rest, so a target up to 1.35 m above her feet (`TIPTOE` and `tiptoeGain` in [reach.ts](reach.ts), trial values). Her heels come up only for what is above her flat-footed reach, and not in the air or in water.

**What Interact means.** Of the targets in reach, the nearest, where one in front of her counts up to 1 m nearer than one behind. Between two, turning to one chooses it. The one offered stays until another counts 0.1 m nearer, so standing between two doesn't flicker. A `consequential` interaction is offered only while she faces its target, within 50°, so a gift or a departure never wins by being a step nearer. Mark every interaction that ends the level `consequential`. The prompt names the target, and Elli looks at it. With nothing in reach she may glance at the nearest thing on offer that she can see within 4 m. A glance commits nothing.

**A press.** A key or a touch acts once as it goes down, and not again until it is let go. Interact asks again from where she stands and the way she faces, so the prompt, her gaze and the action agree. She turns to the target and reaches for it (see [Picking up and putting down](#picking-up-and-putting-down) below). If it is beyond her hands, 0.48 m, she first takes a short step of up to 0.6 m towards it, across the world as it stood when she reached, so opening a door never steps her through it, only over level ground that is dry, safe, inside a location and roomy enough for her body, and only along the lane in a side view. Moving cancels the step, not the reach. A press during her reach does nothing. While she hangs or climbs, Interact does nothing.

**Carrying.** With empty hands, a carryable thing in reach is picked up, unless it is hidden in its state. She holds it in both hands in front of her, 0.21 m ahead of her middle at 0.64 m, turned with her as she stands, walks, runs, turns, jumps and wades (`HOLD` and `heldAt` in [gesture.ts](gesture.ts)). The things she carries are a grown person's size, so she carries a tall one lower, by how tall it is: its top no higher than her collar, 0.89 m, so that it never hides her face and a lamp isn't against it, down to a lowest hold, 0.43 m, that keeps a tall thing off her knees, and far enough ahead that its near side clears her; her hands hold its two sides (`CARRY`, `holdOf` and `gripsAt` in [gesture.ts](gesture.ts), trial values; a thing's size is read from the boxes it has in its state, or a model's from its `size`, by `carriedOf` in [reach.ts](reach.ts)). The 0.36 m basket rides with its base 0.53 m up and its top at her collar, where at 0.64 m its top would be 1 m up, before her face. Facing away from the camera, her body hides it, as a person's would. While she carries it, an interaction offered for it uses, gives or places it there, and elsewhere she puts it down: 0.42 m ahead, or at her feet if ahead won't do, on ground or a top up to her chest, 0.8 m above her feet, and no more than 0.24 m below them (`putHigh` in [reach.ts](reach.ts)), out of water and hazards, with room for it and apart from any other carried thing, along the lane in a side view. Any interaction in reach wins over putting down, so to put something down beside one she steps away from it. A thing that is solid in its state goes down only where it clears her body, so ahead or not at all: as far ahead as its clearance needs, since its width is its own while her arms are hers, so she can put down any solid thing she can pick up. A solid thing so wide that its middle, set down clear of her, would lie beyond her reach isn't offered to her to pick up (`liftable` in [reach.ts](reach.ts)): one reaching 0.72 m from its middle. No fixture has a solid thing to carry. Where it would be lost, as while she wades or at an edge, she keeps it: she lowers it a little, looks where it would go and draws it back. So what she carries can always be put down where she can pick it up again.

**Carrying and water.** By the owner's decision Elli doesn't swim while she carries something: she wades with it, and swims and dives with empty hands. How that plays is a trial:

- *Deep water stops her.* Wading with her hands full, she is held back where the next step would bring her to water deep enough to swim in, 0.83 m, as by a wall: her middle stops her own radius, 0.19 m, short of it, so she stands whole in the shallows, and she slides along it as along a wall (`heldToShallows` in [step.ts](../traversal/step.ts)). She turns to the deep as she presses on, lifts what she carries and looks at it, once for each press however long the direction is held, and the controls' line says to put it down on dry ground, for as long as the deep is within 0.4 m the way she pushes or faces. Every way that doesn't lead into the deep is free, so she can always turn back. Since nothing goes down in water, she carries it back to dry ground, puts it down there and then swims. The depth she is held at is the one she would start to swim at, and with her hands full she never starts, so nothing flickers at the boundary.
- *Falling in, she lets go.* If she comes into water that deep another way, by a jump or a fall from a bank, a jetty or a ledge, or by a jump from the shallows that lifts her feet clear of the water, where nothing holds her back, she lets go at once and swims with empty hands. The thing goes back to the place she last picked it up from, in the state and the turn it had there, a line says so and names it, and its light goes with it. Nothing is lost and no level can be stuck by it, but she has to fetch it again. The world keeps that place while she carries (`pickedUp`), a checkpoint saved with a thing in her hands saves it too, and one saved after she let go saves the thing where it went. Where the place no longer holds the thing, now under water, on a hazard that holds now, inside a solid object such as a gate since shut, or in a state it isn't seen in, it goes where the playthrough first had it, and failing that onto the last checkpoint (`letGo` in [state.ts](state.ts)). A level's shapes don't move, so a hook set into a post still holds.
- *Swimming, she picks nothing up.* A thing within reach of the water isn't offered to her while she swims or dives. What the level offers there still is, as the rope she frees under water at the ferry landing.

**Picking up and putting down.** What she does takes effect as her hand arrives, not as the key goes down. A press works the interaction out, and if it would do something, starts her movement; as her hand arrives the interaction is asked again of the world as it is then and applied, once. So the thing changes hands at one instant: until then it rests where it was, the prompt still offers it, and nothing is saved; from then it is hers. She squats to take a thing from, or put it down at, a place below her hips, as far as it is low, and only reaches for one at her hips or above. A thing she takes rests until her hand gets there and comes up with her hand into her hold, turning from its own turn to hers; one she puts down or places goes with her hand from her hold to where it comes to rest, and stays there. Where it rests higher than she holds it, as on a table at her chest, it is lifted beside her first and then goes across, and comes off the same way, so it passes over the edge and not through it. Using something, as opening a gate, and giving a thing away are reaches; what she gives goes from her hands towards the one who takes it, no lower than her hold. An action that fails, as giving the lamp to the ferryman, fails as her hand arrives. Her movement follows what the failure shows (`worldShown` in [state.ts](state.ts)), not the checkpoint it goes back to, so the lamp is held out to him even where the checkpoint has it on its post. One that would do nothing says so at once, without a movement. A failure, a restore or an ending drops what her hand was on its way to do, and what was changing hands stays where it was. A pause stops the movement where it is. The trial values are in `MOVE` in [gesture.ts](gesture.ts), its lengths the grown Elli's and sized to her: the hip at 0.62 m, a full squat at 0.21 m; a reach takes 0.45 s, her hand arriving at 0.15 s; a squat takes 0.8 s, her hand arriving at 0.35 s, her hips 0.26 m lower and a lean of 0.95 rad, part at her hips and the rest in her back. The squat and the reach are stand-ins posed by code over the clips: her hips lowered with her feet kept where they stand and her knees forward, and her arm aimed. Clips will replace them.

**Work.** An interaction with a `gesture` is done with her whole body instead of a reach. She turns to it and steps up as for any other, stands where she is while it lasts, and what it does takes effect once, at one instant: an outcome that stages a moment starts it then, and the pose finishes over it. Further presses wait. A push after the effect has her straighten at once, and before it she goes on. It lasts as long under reduced motion. The rules are in [work.ts](work.ts), its lengths the grown Elli's and sized to her, and [workPose.ts](../workPose.ts) lays them on her bones, a stand-in over the clips like the squat. All the values are trials:

| `gesture` | What she does | Lasts, takes effect | Set it up so |
| --- | --- | --- | --- |
| `strike` | What she carries goes up over her head in both hands, and comes down hard. With empty hands, her two fists do | 1.25 s, at 0.66 s, as it lands | Its top 0.15 to 0.6 m up for an axe or her fists, and from the floor to 0.2 m for a nail. She steps up to 0.44 m from its middle |
| `heave` | She takes hold low before her with both hands, hangs her weight on it in two tugs, and rocks far back as it gives | 1.95 s, at 1 s, as it gives | Its top where her hands are to take hold, 0.14 to 0.5 m up. She steps up to 0.3 m from it |
| `bore` | Both hands on a level crossbar at her chest, she leans in and turns it, takes it anew and turns it again | 1.95 s, at 1.42 s, as the second turn ends | The bar about 0.67 m up, square to the way she faces and at least 0.3 m long, its place under its middle. She steps up to 0.24 m from it |

A blow lands on the top of its target: of the boxes over its middle in the state it is in, or, for a place or a thing without boxes, on the place itself. A heave takes hold there too. `library:item_axe_hand` is swung by its handle, edge down, and `made:long-nail` driven down point first, 0.1 m into what it strikes, held by its upper half (`toolOf`). Anything else she carries is raised and brought down by its two sides. Say in `offered` what she must have in her hands, or that they must be empty: a `strike` uses whatever she carries. A `heave` or a `bore` takes both hands, so with something in them she plays a reach, and so does any of them while she is in water. What she heaves at doesn't move with her hands. Its next state shows where it has come to, so let a made thing take about 0.3 s to get there, as she rocks back. The [work yard](fixtures/work-yard.level.ts) has them all.

**Restrictions.** `prevents: ["climb"]` on a carryable thing stops her catching a ledge or a branch while she carries it. Instead she lifts what she carries and looks at it. Putting it down lifts the restriction. Whatever else she carries, she can catch, hang, pull up and drop with it, but not move along what she hangs from, which takes both hands in turn: asked to, she stays where she is and lifts it to show why. Only `climb` can be ruled out: swimming and diving need no ruling out, since she does neither with her hands full, whatever she carries, and `prevents: ["dive"]`, which a lamp once had, is refused. Show why in the level too, as a full bucket that would spill.

**Keeping hold.** While `keeps` holds for what she carries, Interact doesn't offer to put it down. Give it to a thing whose one use comes and goes, such as a nail for a sweep that lies still only now and then: the button would otherwise say "Put down" for as long as she waits, as if she stood in the wrong place. Make sure that she needs her hands for nothing else meanwhile.

**Designing for it.** Deep water is a wall to whatever she carries, so give a carried thing's way dry ground or shallows no deeper than 0.8 m, or have the thing wait on the far side. Where she must swim or dive partway, give her a place for the thing first and a reason to leave it there, as the landing's post, where the lamp has to hang before the ferry comes. Prefer puzzles about when and where to use the thing over finding it. Give a wrong place a visible result she can take back from, as the landing's low mooring post. A temporary ability follows what she carries: a light's or an interaction's `active` or `offered` can read `ctx.world.carrying`. What she has learnt goes in `facts`, which outlive what she carries, and surfaces where it matters through `offered`, as the ferryman's name where she calls across the river. Mark a spent mechanism visibly, by its object's state with `hiddenIn` swapping its boxes, or a new place or turn, and withdraw only the spent interaction with `offered`, so the bell beside a spent crank still rings. Who owns what is the world's `carrying` and each object's place, saved and restored exactly: a checkpoint saved while she carries something restores it to her hands.

The validator refuses `prevents` on a thing she can't carry or with anything but `climb`, a `consequential` that isn't true or false, a carryable thing that starts in water or out of reach of anything under it, and, in a level with anything to carry, a checkpoint that would put her in water deep enough to swim in, where a restore with a thing in her hands would have her let go of it at once. It doesn't look for a way: whether a carried thing can get where it is needed without a swim is for the level's own test and play.

## The playthrough

A playthrough starts when the player starts a level. Walking into a room, a failure and a resume continue it. Completing the level and choosing Play again, or Start the level again in the menu, starts a new one. `?fresh` does too.

**Local saves.** [saves.ts](saves.ts) keeps each level's playthrough in the browser's local storage, under `vanahalv:level-save:ID`, apart from the language preference. The record is `{ version, playthrough, started, saved, state }`: `version` is the save's own (`SAVE_VERSION`, 1), `playthrough` counts the level's playthroughs on the device, and `state` is `snapshot`. No sign-in, server or dream is involved, and nothing is sent anywhere.

- A new playthrough is saved at once, and again whenever its last safe state changes: a checkpoint, a failure, a solved step whose passage is now seen, the ending. Hiding the page writes anything still unwritten. Between checkpoints nothing needs writing, since a save never holds the world between them.
- Opening a level resumes the record if `restoreSave` takes it, with the variations it was saved with. A resumed playthrough begins on its checkpoint, says "Back where you left off", and keeps any ending: a completed level reopens on its ending, which isn't announced again.
- A record that can't resume, from a revision the level doesn't restore, a newer save version or unreadable, is copied to `vanahalv:level-save:ID:set-aside` before a new playthrough replaces it. If that copy fails, the new playthrough plays without saving, and the record stays.
- A write that fails, as when local storage is full or a private window offers none, leaves the record before it untouched. Play goes on, a note says progress isn't being kept, and the next change tries again. A reload then resumes the last good save.
- Raise the level's `revision` when a change could break a save, and list in `restores` the revisions whose saves still restore, with an `upgrade` of the world where needed. Raise `SAVE_VERSION` only when the record's own shape changes so an older runtime can't read it.
- Two tabs on one level each write their own playthrough, and the later write wins.

**Restoring.** A failure brings back the checkpoint's world at once, in the state, so an interruption during its showing loses nothing. Elli goes back to the checkpoint's spot, in its location, on its lane in a side view, so the camera takes that location's view. Objects come back with their identity, place, state and owner, so nothing is doubled or lost. Movers start their rounds again from where the checkpoint puts them. The companions present in the checkpoint's world, and only they, stand by her or where they wait (see [Companions](#companions)). The light is the one designed for the checkpoint's world, worked out again under the failure's veil (see [Light](#light)). Until then a room's light and what glows with it follow the world the failure shows, as the objects do, so a lamp given away takes its light with it. The objective follows from the restored world. A restored player has a reaction window: movers wait and catch no one for 1.5 s of play, and hazards and checkpoints wait 0.6 s while Elli is put back. What the player knows stays: failed attempts, tries, restores and passages seen.

**Designing for it.** Save before a risk, with a checkpoint's `reach` at the approach, and after a solved step, with the outcome's `checkpoint`. A checkpoint must be a state the player can win from. Withdraw a spent mechanism's prompt with `offered`, so a solved step can't be redone or doubled. Back to the last safe place, in the menu, restores the last checkpoint without counting a failure, as a way out of a step that can't be won from where Elli stands.

### Failures

A hazard's or an outcome's `as` says how a failure shows. Every one shows its line, if it has one, and then plays from the checkpoint. None plays a sound. [presentation.ts](presentation.ts) holds the timings, which are trial values.

| `as` | For | What shows | Control back after |
| --- | --- | --- | --- |
| `slip`, the default | A missed jump, a fall | A moment, then a dip to dark and back on the checkpoint | 1.0 s |
| `capture` | Being caught | As a slip | 1.0 s |
| `consequence` | A wrong turn whose outcome is inevitable | The outcome's facts and objects for 1.4 s, then the dip. None of it is kept. | 2.0 s |
| `dead-end` | A narrative dead end the level chose | Elli sits on a stone, the view comes close to her eyes, they close, and she wakes at the checkpoint before the view returns. Met again, a blink. | 3.7 s, or 0.75 s as a blink |

Under reduced motion the view doesn't move and no eyelids close: the screen darkens and clears, and a first dead end takes 2.1 s. The stone, the seat and the eyelids are rough stand-ins.

**Showing what happened instead of saying it.** `fail: true` fails the attempt without a line. With `stage`, a hazard and a sweep's `catches` first play a [staged moment](#staged-moments), as an outcome with `stage` and `fail` does, and the failure follows as it ends. Give it 3 to 10 seconds. It changes nothing in the state before then, so a reload during it is back at the checkpoint.

### Movers

A mover walks its way from its first point to its last and back. It moves only while play runs. Where it is isn't saved: `restart` names, by checkpoint, how far along its way it stands when play restarts there, 0 by default. After a restart it waits through the reaction window, then moves on. `catches` fails the attempt as a capture within `reach` metres of Elli, measured from the mover's spot, while its `active` check holds. That check reads where Elli stands as `at`, so a level can let her hide, as the sluice crossing's elk doesn't catch her in its shed. A mover can also enact a `{ failed }` passage.

**Bodies.** No character passes through Elli, another character or a solid thing. The rules are pure and tested in [movers.ts](movers.ts) (`stepRounds`) and [bodies.ts](bodies.ts).

- A mover's boxes are a body Elli can't walk through, from the front, the side or behind, and so is each of the level's figures, a rounded post 0.3 m in radius and as tall as the figure, or for one less than 0.6 m tall half its height in radius. A made figure that lies on the ground has a low box where it lies instead.
- A mover stops short of whatever is in its way, by `BODY.gap`, 0.1 m: Elli and what she carries, another mover, a figure, a companion, a solid shape, an object solid in its state (a shut door, a shut gate) and a thing that can be carried, wherever it rests, by its boxes or, for a model, as a post as wide and tall as its `size`. The ground under it and what isn't solid, as an open door's leaf or a model that can't be carried, don't stop it. It stands and waits there, and walks on as soon as its way clears.
- If its way is still blocked after its `patience`, 2 s of play by default (`MOVERS.patience`), it turns back the way it came, from where it stands. It turns only where its body, turned about, comes no nearer than the gap to anything, or no nearer than it is: a body that reaches further one way than the other never swings its longer end into Elli in front of it, or into what stands behind it. Until there is room it waits on, and turns as soon as there is. A level can set a mover's `patience` from 0, to turn back at once, to 10 s. There is no choice to wait for ever: a mover that held a doorway or a corridor could shut Elli in. With the patience, a mover that stops where it would corner her leaves within a few seconds, and two movers that meet turn back or follow one another. One whose body reaches further behind its spot than ahead can't turn while she stands right in front of it, so where a mover could corner her, give it a body that reaches no further behind than ahead.
- It only ever stops: it never pushes Elli, so it can't put her off safe ground, into water or a hazard or through a wall. Moving away from something it touches, or along it, is never held up, so one that a restart leaves against her walks off.
- A mover too low to reach her doesn't catch her: while she hangs, pulls up or stands on something, one whose boxes end below her feet leaves her alone, however near it is over the ground. In a jump, height counts for nothing, so she can't leap one. Its height is its boxes', so give a creature that should reach her as she hangs boxes taller than her feet are up, and a low one boxes no taller than it looks. One with `eyes` catches by sight, so its height doesn't matter.
- Being in its way is no catch. A mover that catches catches by its own `reach`, so give a catching mover a reach longer than its body reaches ahead of its spot, plus 0.38 m, the gap and the 0.28 m radius of a body the grown Elli's size, which a mover's reach is written to, or it can't catch her standing in its way: the trail's goose, whose beak stops 0.82 m from the middle of such a body, reaches 1 m. Elli's body is 0.09 m narrower, so both come that much nearer her middle: the goose stops 0.73 m from it and catches within 0.91 m.
- Movers step in the level's order, each seeing those before it where they have just gone. Every rule reads the same rounds (`roundsAt`): what is drawn, its body in the physics, catches, watchers, her glow and the debug readout. A watcher's eyes keep to the clock, whatever is in its way. A mover that `waits` for one walks only while its eyes are shut, and stops short of what is in its way as any other.
- A restart, a failure, a resume and a new playthrough put each mover where `restart` says, with its wait forgotten.

The validator refuses a mover's way that its body, turned along its way, couldn't walk in either direction, through a solid shape or a figure, as `bad-mover`, and a `patience` outside 0 to 10 s. A door or another object across its way is allowed, since it may stand open: the mover stops at it in play and turns back.

**Guides keep clear.** A guide is a body too, a post 0.2 m in radius and 0.5 m tall, for keeping clear only: nothing acts on it and it acts on nothing, and neither Elli nor a mover is stopped by it. It never runs into Elli, what she carries, a mover, a figure or anything solid. With one in its way it stands, and if its way stays blocked for `GUIDE.giveWay`, 1 s, it gives way and fades where it stands, so it never becomes an obstacle or a second target. It gives way at once where Elli, or a mover, walks into it from any side, as she catches it from behind or walks up against it at a stop. Coming near one that waits for her doesn't: it runs on.

**Watchers.** A mover's `eyes` are boxes shown while they are open, with how many seconds they stay `open` and `shut`. They start shut at every restart, so each try has the same rhythm. A mover with eyes catches only while they are open. `catches.moving` catches only while Elli moves, so she can stand still in plain sight. `catches.harmless` never fails her: the eyes flare and its line says it saw her, at most every 2.5 s, as a rule taught where it is safe. Another mover that catches her in the same moment still does. A mover that `waits` for a watcher moves only while that watcher's eyes are shut, as a mouse that crosses while an owl's eyes are closed. The [guided wood](fixtures/guided-wood.level.ts) teaches its watcher's rule this way on safe ground before the strip where it counts.

### Sweeps

A sweep is a danger to jump over: something long and low, as a rope, that lies on the ground from its root to its tip and turns about the root like the hand of a clock. It lies still at one end of its arc, goes across to the other, lies still there and comes back. The rules are pure and tested in [sweeps.ts](sweeps.ts), and it is drawn in [LevelSweeps.tsx](../../world/LevelSweeps.tsx). The [rope yard](fixtures/rope-yard.level.ts) plays one through.

```ts
sweeps: [{
  id: "rope", name: "rope", location: "yard",
  root: { x: 0, z: -1.95 },   // the hole it comes out of, its middle 0.25 m up unless `y` says
  length: 2.7,                // from its root to the end of its tip, 1.5 to 6 m
  from: -75, to: 75,          // the ends of its arc, as yaws, 30 to 180 degrees apart; at `from` first
  catches: { fail: "rope-hits" },
  active: (ctx) => !ctx.solved("quiet-the-yard"),
  held: ({ world }) => world.facts.pegged ? { angle: 75, along: 1.7, pulls: 0 } : null,
}],
```

It can also have a `floor`, the height of the ground it lies on, a `thick`, how wide it is at its root and tip, a `pass` and a `rest` in seconds, and a `colour`. The numbers it has without them are trial values in `SWEEPS`: 0.3 m wide at the root and 0.17 m at the tip, half as high as it is wide, a pass of 2.4 s and a rest of 1.8 s.

- *Its rhythm.* The last 0.6 s of each rest its tip lifts, as the sign to get ready. The tip trails a little behind as it goes. The lift is only shown: it catches as if it lay flat.
- *What catches.* With `catches`, touching it is a capture, by its body against hers, height included: with her feet above its top she is clear, in a jump or standing on something. It catches while it lies still too, so she can't walk through it. It touches no one while it is held, comes out or draws back, and none without `catches`. A sweep can enact a `{ failed }` passage.
- *Fair to jump.* Where she has at least 0.35 s to begin a jump that clears it, it catches. Nearer its root it passes too slowly for any jump, so it catches no one whose middle is nearer than `fairFrom(def)`: 0.95 m for one 2.8 m long over 150° at the defaults, and 0.72 m with a pass of 1.8 s. So close to its root is a safe place, which a level can use or build over. A thinner or quicker one is harmless over less. One harmless over more than half its length is refused, as one shorter than about 1.8 m is at the defaults. [sweeps.test.ts](sweeps.test.ts) steps her own jump against it every 0.1 m of the rest.
- *No body.* It never stops, pushes or is stopped by anything, so keep its arc clear of everything solid, over level, dry ground. A thing to carry may lie in it, and it passes over. For one that comes out during play, the level check doesn't count an object that has a state in which it blocks nothing: see to it that it is in that state by then.
- *Its clock.* It goes only while play runs, and stands still in the menu, on a hidden page, in a staged moment, while a failure shows and while she reads. Where it is isn't saved. After any restart it is in its root through the reaction window, comes out at `from` over 0.6 s, and starts the same rhythm again, so give no checkpoint a place where it first lies.
- *Coming and going.* `active` says whether it is there. It comes out as that begins to hold and draws back into its root as it stops, 0.6 s each. An inactive one is away even if `held` says otherwise.
- *Held.* `held` reads the world and returns how it lies, or null. Held, it goes to that `angle` and lies still in a loose bend, fixed `along` metres from its root, near its tip by default. `taut: true` pulls it straight for as long as it says so, and each one more in `pulls` pulls it straight for 0.6 s. A restore finds it held at once. Let go, it draws back and starts again. With `dead: true` it goes limp, dries and falls to dust over 4.2 s of play or of a moment, and there is nothing left of it after. Have `active` stop holding for it by then.

**A whip.** `whip: true` has it go like a whip or a snake, in the same rhythm. Its tip comes well behind its root, waves run out along it, and its tip shoots past the end of its arc and is drawn back. While it rests, its body lies still enough to be struck, and its last metre lifts, feels about and tastes the air, and rears before the next pass. Held, the part beyond where it is fixed slaps about and can't get away. All of it is in the one spine that is drawn and that catches her, so what she sees is what catches her. `fairFrom` reckons with every bend of it, and at the defaults it can be jumped wherever a plain one can. Its numbers are trial values in `WHIP`. Leave it clear ground a little past both ends of its arc: the validator looks at it as it goes, there and back.

**Interacting with one.** `target: { sweep: "rope" }` is the point of its middle line nearest Elli, at least 0.5 m from its root, and not in the restless last metre of a whip. `reach: [from, to]` narrows that to a part of its length, for one that has to be struck where there is room to work at it. It is offered only while it lies still, and not while its tip lifts, or for as long as it is held. Once her hand is on its way, it lies still until the hand arrives. `offered` and `act` read it with `ctx.sweep("rope")`: `out`, `resting`, `telling`, `held`, `angle` and `near`, the place of that point with how far `along` it is. `near` is null in `offered`. So an outcome keeps the angle and the place, and puts there what holds it:

```ts
act: (ctx) => {
  const { angle, near } = ctx.sweep("rope")!;
  const { along, ...place } = near!;
  return { facts: { pegged: { angle, along } }, objects: { peg: { place: "gone" }, "driven-peg": { place, state: "driven" } } };
},
```

**Elli and a sweep in a staged moment.** The rules are pure and tested in [grapple.ts](grapple.ts).

- *She hauls at it.* A beat's `elli: { haul: { sweep: "rope" } }` has her step up to one that is held, stand between where it is fixed and its root, stoop to it, take it in both hands and lean back on it. Each later beat that says so again is one more pull, and with `hard: true` she pulls with all her strength, on and on. She lets go at `haul: null` or as the moment ends. Allow 1.8 s before the first pull shows. Raise `pulls` in the outcome.
- *It takes her.* A beat's `elli: { taken: "rope" }` has it wind round her from where it touched her, lift her, and drag her to its root by the end of the moment. Give it 3.5 to 5 s, with `catches: { fail: true, stage: "MOMENT" }`. What she carries stays in her hand, and in the world.

The validator refuses as `bad-sweep` one with numbers out of range, a tip wider than its root, one harmless over more than half its length, and an arc that in any playthrough's starting state meets something solid or a figure, leaves its location or isn't over level, dry ground, and as `bad-checkpoint` a checkpoint where it first lies. The first 0.5 m from its root is left out, so its hole can be in a wall. It doesn't see what a level makes solid later, a mover's way or things to carry.

### Companions

A companion is a figure that goes with Elli, such as a friend, or five of them in file. The rules are pure and tested in [companions.ts](companions.ts), over the ground as [ground.ts](ground.ts) finds it, and played through in the [mist causeway](fixtures/mist-causeway.level.ts). [LevelCompanions.tsx](../../world/LevelCompanions.tsx) steps and draws them. Every number is a trial value, in `COMPANIONS` and `WALKS`.

**What a level supplies.** `companions`, nearest her first as they set out: an id, a `name`, an `asset`, a `height`, and what each does as a playthrough `starts`: `following` by default, `waiting` at `waits`, or `away`. After that the level's outcomes say, by id, in `companions`:

- `{ doing: "waiting" }` has it wait where it stands, or walk to a `place` and wait there. It stays however far Elli goes, and through a restore.
- `{ doing: "following" }` has it follow. One that was away comes in at `from`, as out of a doorway, or without one from just outside the frame. Where `from` isn't clear, as with a door shut there, it comes in as soon as it is, one after another, and after 6 s from outside the frame instead.
- `{ doing: "away" }` takes it out of the level, fading where it stands.

A level gives no route and no timing: how each walks there is the runtime's.

**Following.** A follower keeps to the way Elli came, about 1 m behind her or behind the one before it, at her walk or her run. It stands when she stops, and when she turns back and comes towards it. By the owner's decision the group never waits for a straggler: one more than 2 m behind its place hurries at 4 m/s until it is back in it, and one more than 10 m from her and out of the frame for 2 s is moved to clear ground just outside the frame and walks in from there. It is never moved while the player can see where it is or where it would be. It walks round what stands in its way, over level, dry, safe ground with room for it: up a step of 0.3 m and down one of 0.4 m, and through water up to 0.25 m deep. A fixed figure or a thing put down is in its way however low it is. It doesn't jump, climb or swim. Where Elli goes on by a way it can't, it waits at the edge and comes in again out of sight.

**Never in her way.** A companion is a body, a post 0.3 m in radius and as tall as it is, so it passes through no one and nothing, and no one through it.

- In a side view it keeps 0.75 m to a side of her lane, behind it where there is ground there, so she can turn back past the whole file. It crosses the lane only where she isn't coming. By the owner's decision it is off her lane, not aside for her: her lane is hers.
- In an isometric view it steps aside for her as she walks towards it, out of the line she walks, or where she slides along a wall she pushes at, out of that line. One that has no room to step aside, as in a passage, goes on before her, round its corners, until it has. Whoever stands where another must go makes way too, the furthest first, so a whole file backs out before her.

**Who is present.** The world records what each does, so a checkpoint saves it. A restore or a resume brings back exactly those present, each once: one that waits stands where it waited, or by the checkpoint where something solid is there now, and the followers stand by the checkpoint, behind her, on clear ground off her lane. Where a follower had got to isn't saved.

**Designing for it.** Give followers passages at least 1.3 m wide, so that she and one of them pass each other. They follow her through one down to 0.8 m and make way for her there, but look for a way round only through what is a metre wide or more. In a narrow dead end one can stand in the last metre with nowhere to go, so put nothing there that she needs. In a side view give the ground 1.1 m on one side of her lane, and don't put what she uses there. Give every checkpoint room for all of them. A file of five is about 5 m long: on an upright phone, which shows about 2 m to either side of her in a side view, most of it is off screen, so say in the line what the player must know.

A figure whose model has no walk of its own swings its legs and arms by code ([stride.ts](../stride.ts)), as a stand-in, and spreads them in a leap.

### How animals turn

An animal of the library never turns about its own axis without a step, whether it is one of the `actors`, a companion or a guide. The rules are pure and tested in [turning.ts](../turning.ts), and [footing.ts](../footing.ts) lays the bend and the steps over the figure's clips. Every number is a trial value.

- **Standing,** it looks with its head first, as far as its neck goes: 65° for a wolf, 55° for a cow, 120° for an owl. Only once that isn't enough does its body come round, at 45° to 200° a second, the larger the slower. Its chest leads its hips, and each foot stays where it stands until the animal lifts it and sets it down again: diagonal feet together, a hare's in hops, a beetle's three at a time.
- **Going,** it turns round an arc no tighter than 0.6 of its height, wider the faster it goes, and slows into a sharp turn. Facing more than 70° off its way, it steps round before it sets off. A guide begins its turn before a corner of its path.
- **On the wing,** as a stork or a guide that `flies`, it leans into its turn, as far as balances its speed and the arc it goes round: tan(lean) is speed² / (9.8 × radius). It holds its head nearly level. At its ease it leans 35° and at most 45°, so the faster it flies, the wider it turns: an owl at 3.5 m/s sweeps round a corner on an arc of 1.8 m. A larger bird leans over more slowly. One that stays in one place leans as it turns there too, as if flying at 1.9 m/s times the root of its height ([banking.ts](../banking.ts)).
- **In the water,** as a duck or a ruffe, it turns as it likes. A snake has no feet to step with, and crawls as it turns.
- **Made to give way,** an animal steps to the side, still facing where it did or on its way round.

An animal stands on the same post as any figure, so a long one, such as a cow, needs clear ground about it to turn in. Give a large animal's guide a path with wide corners. A bird rounds the corners of its path by itself, on a tighter arc where the ways to and from one are short, and leaves a corner sharp where the arc would touch something.

### Arrivals

An arrival happens once, as Elli reaches a place: her feet in its `area`, or with `landed` her feet on the ground there, as after a jump, however she came. While `active` doesn't hold it waits. Its `act` returns an outcome, which can do whatever an interaction's can. The world records in `arrived` that it happened, together with what it changed, so an arrival whose outcome saves a checkpoint never happens again after a restore from it, and one from before that checkpoint does. One that fails the attempt isn't recorded. A hazard and a checkpoint at the same spot come first. Where one waits for her to land, or stages a moment, a jump pressed just before she lands goes off a frame after it, so she can't jump on past it. The rules are in [state.ts](state.ts) (`arrivalAt`, `arrive`).

**By hanging.** `hangs` names a shape with a `grip`, and the arrival happens as Elli hangs from it with her feet over `area`: once she has hung there for 0.8 s, her swing settling (`HANGS_S`, a trial value), and keeps to one place on it. It doesn't happen as she catches it, jumps through or moves along, and letting go or pulling up sooner leaves it to come. This is how a child does what is too heavy for her arms, as pulling down the end of a beam. A moment it stages finds her hanging and leaves her hanging, and then she can move along, pull up or let go. The area may cover only part of the grip, as a beam's far end. Leave `landed` out. The grip itself is a shape, which never moves: where the thing she pulls gives, let what is drawn dip by no more than about 0.1 m, or her hands no longer meet it. The [work yard](fixtures/work-yard.level.ts) has one.

### Staged moments

An outcome with `stage` first plays a moment in which companions and objects act while Elli stands still. The rules are pure and tested in [moments.ts](moments.ts).

A moment is a list of `beats`, each some `seconds` long. As a beat begins it can `say` a line, have companions `enter` at a spot, `walk` to one, or `run` there, `leap` by so much along x and z, `vanish`, and turn to `face` a spot. A walk goes on into the next beats until it is done. A leap or a vanishing takes its beat, also for one that enters in it. One that enters where Elli or another stands comes in on the nearest clear ground within 3 m, or if there is none, after the moment. A leap goes no further than something solid lets it. Those who leap in one beat go as far as each other, or one behind comes up against one before it in the air and falls short. Two rows and different heights keep a file from looking like one figure.

**Things act too.** A beat's `objects` gives the state each object shows from then on, as `objects: { gate: { state: "ajar" } }`, the same shape an outcome uses but the state alone: where a thing stands changes only with the outcome. A made thing moves from state to state in its own time ([moving.ts](../made/moving.ts)), so give the beat at least as long. What she carries leaves her hands once a beat shows it in a state it is `hiddenIn`, as a nail struck home. A light source tied to the object follows what it shows, and so does what glows with it. It is only shown: what is solid, what the level's functions read, the story's light and the save are the world's, which changes when the moment ends, with the outcome. So name in the outcome the states the moment leaves things in: a thing the outcome doesn't name goes back to what it was. Where the outcome fails the attempt, the moment's states stay for the failure only with `as: "consequence"` and the same `objects`.

**The picture.** A beat's `camera: SPOT` moves the picture to halfway between Elli and that spot from then on, 5 m at most, so that what comes at its edge is seen and she stays in it. It goes there and back slowly, and back once the moment is over. It is only for what a player would miss.

**Elli watches.** A beat's `elli: { face: SPOT }` turns her to a spot and has her look at it, at its `y`, or 0.8 m above her feet without one, until a later beat gives her another or the moment ends. She finishes what her hands were doing first, and hanging, she only looks.

**Sitting down.** A beat's `elli: { sit: SEAT }` has her walk to a seat, round its end if she stands behind it, turn her back to it and sit down, and `sit: { ID: SEAT }` the same for companions. A seat is `{ x, y, z, yaw }`: the middle of the front edge where that one sits, how high the top is, and the way they face, out over the edge. Give each about 0.45 m of a bench. Hers can be 0.15 to 0.6 m over the ground before it, and she needs room to stand there. A companion must be a made person with a `sit` movement, so not one from the library, on a seat as high as that movement's, 0.45 m, and have walked to within a metre before it. They stay seated through the later beats, under an ending too, and get up as play goes on. A return, a retry or Play again finds everyone standing. Leave about 3 s for her and 4 s for a companion. They are only drawn seated: for everything else each stands before the seat. The rules are in [sitting.ts](sitting.ts). She can also haul at a [sweep](#sweeps) or be taken by one. Nothing else of hers can be asked for.

**The place shakes.** A beat's `shake`, above 0 and at most 1, is a blow as the beat begins: the picture jolts and is still again within about a second, and in a room dust falls from the ceiling. Under reduced motion only the dust falls. It is for what is felt and never seen.

- *Elli is held.* She takes no movement and no Interact, and the prompt is hidden. A direction held through the moment moves her again as it ends. Jump held through it is no new press, so she doesn't jump. A moment that an arrival stages begins only once she stands on the ground, or for one [by hanging](#arrivals), as she hangs. Then she hangs on through it.
- *The rest of play is held too.* Movers stand, no one is caught, and guidance doesn't count its seconds: the lifecycle is on hold for `moment`.
- *Its time is its own.* The menu and a hidden page freeze it, with its line. It lasts as long under reduced motion, by the owner's decision, since the player loses control for as long. It lasts as long on a slow device too, down to 4 frames a second.
- *It is all or nothing.* Everything else in the outcome takes effect as the moment ends, and nothing before. So nothing is saved halfway: a reload or a return to the last safe place during it resumes from before it, and one after it from after it. Those the outcome leaves following or waiting stand where the moment left them. One that vanished and isn't sent away comes back in out of sight.
- *It always ends.* A moment is over when its beats are, however far a walk got, and lasts at most 20 s. Where the level has no moment by that name, the outcome takes effect at once and the runtime reports it.
- *Not from everywhere.* An interaction or an arrival can stage one. A door can't, since a door only opens and shuts, and neither can `begin`.

Keep it short, and to what the player must see. Say in the outcome what the moment shows: companions that vanish in it are `away` in the outcome, and objects have the states its last beats gave them.

### Books

Elli picks a book up, opens it, reads its passages' lines and puts it back where it was. It is the same book in every level, and works the same in both views. The rules are in [reading.ts](reading.ts) and [state.ts](state.ts), the words over the scene in [BookPage.tsx](../../ui/BookPage.tsx), and the [reading yard](fixtures/reading-yard.level.ts) has one on the ground, one on a table, one that appears and one on a lane.

`placeBook` writes a book's object and its entry in `books` together. The level says where it lies, which passages it holds in what order, and what happens once it is read:

```ts
const diary = placeBook({
  id: "diary",
  name: "diary",
  location: "yard",
  at: { x: 2.6, z: 3, y: 0.45 },
  hidden: true, // out of sight until an outcome shows it
  passages: ["first-page", "second-page"],
  read: () => ({ solve: "diary-read", say: "gate-opens", checkpoint: "by-the-gate" }),
});
// objects: [diary.object], books: [diary.book]
// passages: [{ id: "first-page", original: "…", … }, …], with no `after`
// It appears: { objects: { diary: { state: "closed" } } }
```

**Where it lies.** On the ground or on anything she can reach over: she squats for one below her hips and only reaches for one at her hips or above, as for [anything she takes](#interact). At a `yaw` of 0 its foot is towards -z, where whoever reads it stands. It never stands in her way.

**Reading.** Interact beside it, with her feet on the ground, picks it up. Play is held until it is back in its place, so danger waits. She turns a little aside from the camera and holds it open before her, her palms and fingers flat under its boards, and the camera comes nearer and has her lower on the screen (`READING` in [gesture.ts](gesture.ts), `BOOK_VIEW` in [turns.ts](turns.ts), trial values). A passage is a page. Its original comes up out of smoke one to three words at a time, midway between the top of the screen and the lower third she stands in, over a light dark that takes 3.5 seconds to come and to go. Nothing else is written there but the key that turns the page, once the words are all up. Who made the reading, its review, its source and its credit are with the passage in the menu. Interact brings up the rest of the page at once, then turns the page, and after the last closes the book. A direction pushed, or Esc, closes it at any time. A direction still held from the way there doesn't, until it is let go or turned another way. It opens at the first page she hasn't seen, or at its first once she has seen them all.

**Turning a phrase.** A phrase runs as far as a comma or its sentence's end. While the pointer is over one, it turns into its reading in the player's language, through the same smoke and at the same pace as the words first came, and it turns back once the pointer has left. On a phone a tap turns it, and a second tap or a tap on another turns it back. On the keys, Tab moves from phrase to phrase. Until the player has turned one, the phrases of each page turn by themselves once its words are all up, one after another down the page and each back once there has been time to read it, to show that they do and so that nobody misses what the page says (`SHOWS_HOW` in [BookPage.tsx](../../ui/BookPage.tsx)). Each phrase keeps the room of the longer of its languages, so nothing else on the page moves.

The reading needs as many phrases as the original, in the same order. Its own commas and ends give them where they fall alike. Where they don't, cut the reading with `phrases`, which joined are its text:

```ts
original: "Üks tüdruk läks üle välja, ja leidis raamatu.",
readings: { en: { text: "A girl went over a field and found a book.", phrases: ["A girl went over a field ", "and found a book."], … } }
```

The validator refuses a page where the numbers differ. It can't tell whether each pair says the same, so read them side by side.

**Its pace.** The words follow how long they are, with a pause at each stop (`WORDS` in [reading.ts](reading.ts), trial values). `pace` from 0.5 to 2 makes a book slower or faster than the usual 1.

**What comes next.** `read` returns an `Outcome`, as an arrival's `act` does, which applies once she has seen every page, in however many sittings, and has put the book back. The world keeps that she has (`read`), so reading it again does nothing more. A restore from before it brings back the world without it, and then opening the book and putting it back does it again. She needn't read it all again, since the pages she has seen are kept.

**A book that appears.** Place it `hidden`, and have an outcome or a beat set its state to `closed`. Nothing is offered there before. It comes out of a puff of smoke, as [anything can](#things-that-appear), unless it has `appears: false`.

**With her hands full.** A book takes both hands, so it isn't offered while she carries something. Beside one, the prompt says to put down what she carries in order to read. It goes down clear of the book, on her lane in a side view, and the next press reads.

**Nothing is lost.** Where she is with a book is never saved. The menu and a hidden page stop the words where they are. After a reload, or back at the last safe place, the book lies where it lay and she holds nothing. A page counts as seen as its last words come up, is kept at once with the passages acted out, through any failure, and is listed in the menu.

**Without motion, and aloud.** Under reduced motion the words only fade in and out, without blur or smoke. A screen reader hears each page's reading whole as it is turned to, and none of the words as they come. A reading not yet in the player's language is marked so there and in the menu.

**Designing for it.** Keep a page to a few lines: 240 characters is the most in any of its languages, and eight lines of about 50, so that a phone held sideways shows all of it above her (`PAGE_MOST`, `PAGE_LINES`). Phrases share a line only where they fit whole, so a verse, or a page of middling phrases, runs out of lines first. A phrase of more than about 60 characters in either language takes two lines on a phone. Split a longer telling into more passages. Leave her room to stand by the book, on the lane in a side view, and don't put anything she may carry within half a metre of it.

### What guidance follows

[lifecycle.ts](lifecycle.ts) tells anything that follows play, such as guidance, what the playthrough is doing. The runtime keeps one `Lifecycle` per page and emits these `Transition`s in order:

| Transition | When | Carries |
| --- | --- | --- |
| `begin` | A playthrough begins, `new` or `resumed` | The checkpoint, the current objective, and the ending of a completed playthrough reopened on it, which doesn't run |
| `hold`, `release` | Play stops or goes on for a reason: `menu` (a pause), `hidden` (the background), `presentation` (a failure being shown), `moment` (a [staged moment](#staged-moments)) or `reading` (a [book](#books)) | The reason |
| `checkpoint` | A save at a checkpoint | The checkpoint and the objective |
| `entered` | Elli walks into an encounter | The encounter |
| `moved` | Elli walks into another location, half a metre past its edge, as through a doorway. It ends, selects, saves and spends nothing, and a cue stays current. | Where from and where to |
| `solved` | Work solved | The id and the next objective |
| `failed` | An attempt failed and the checkpoint's world came back | What failed it, `as`, whether it is a repeat, the encounter, the checkpoint and the restored objective |
| `returned` | The player chose to go back to the checkpoint | The checkpoint and the objective |
| `ended` | The level ended | The ending |

Its `watch` says where play stands: `begun`, `ended`, the `objective`, the reasons it is `held`, `active` seconds of play, which pass only while play runs, and `step`. `begin` gives the objective before any second counts, and a failure gives the restored objective while its showing still holds play. `step` goes up on `begin`, `solved`, `failed`, `returned` and `ended`. A cue made with `cueFor(watch)` may show only while `isCurrent(cue, watch)`: play runs and nothing since could have made it obsolete. Pausing and hiding freeze play without making a cue obsolete. Guidance subscribes with `subscribe(listener)` and schedules its own cues. With `?debug`, `vanahalvLevel.lifecycle` shows the watch and the log.

## Guidance

Guidance leads the player to the current step without solving it. It is optional: a level without `guidance` plays as before. The rules are pure and tested in [guidance.ts](guidance.ts), on the active clock, and played through in the [guided wood](fixtures/guided-wood.level.ts). [LevelGuidance.tsx](../../world/LevelGuidance.tsx) only draws what they say. Every cue is seen, never heard, and nothing plays a sound.

**What a level supplies.** `guidance.steps`, each for one encounter, its `objective`, while its optional `when` holds, as before or after part of the encounter is done. The first step in order that holds is the current one. Each step gives:

- `target`: where the cues lead, as an interaction's target. An actor or an object is a target only while something it offers is offered.
- `clue`: the persistent clue, ids of shapes and objects that mark the way from the start, as a line of pale stones and a lamp on a gatepost. It is the level's own geometry, so it is there whether or not the player sees a cue.
- `stir`: the small movement near the relevant place, a few leaves that twirl up `at` a spot, or with `drift` one leaf that floats from there along its points.
- `guides`: the permitted guides, by id, in order. `guidance.guides` defines them: a library figure or boxes, on the ground or flying, a `path` from where it appears to where it waits nearest the target, `stops` where it looks back, `leave` points out of sight, and a `speed`. A library figure walks, runs or flies as fast as it goes, slower into a corner, so its feet keep up with the ground ([moves.ts](../moves.ts)).
- `discoveries`: the relevant first discoveries and first visits, each an `area` for Elli's feet or a `when` check, or both. A discovery can `reveal` a guide at once.

**When cues come.** Seconds count only while play runs: on the active clock, frozen by the menu, a hidden page, a failure being shown and a staged moment. Each step starts with only its clue. With no progress, the stir comes after 15 s, the first guide after 30 s, and the next permitted guide once more at 60 s, and then nothing more: no cue escalates further. These are trial values, in `GUIDANCE_TRIAL`, and a level can tune them with `guidance.timing`. One cue runs at a time, so a cue due while another runs waits for it to end. There is no automatic solution, no hint setting and no skip.

**What resets them.** Progress starts the step's cues afresh: solved work, or a change of step as a `when` turns. A cue that is running is cancelled where it stands, a guide in mid-run included, and fades. A cue also ends once its target offers nothing, as a door just opened, and none starts while it offers nothing. After the last step, nothing is queued.

**What postpones them.** A discovery counts the first time in a playthrough. The first in a stage, the wait for one cue, holds that cue until 10 s after it (`postpone`), if it would come sooner. A second discovery in the same stage, or one already made, doesn't, so circling or checking again can't hold the cues back. With every stage postponed, the repeat still comes by 90 s.

**A side path.** A discovery that `reveals` a guide starts it as soon as no cue runs and its way can be seen, before any timer. It doesn't count as a stage's cue. A failure or a return that cuts it short gives it again after the grace. A timed guide that leads first stands in for it.

**Failure and return.** A failure or a return to the last safe place cancels any cue, and restores the stage the restored step had reached in this page's play, with a grace of 5 s (`grace`) before its next cue. A cue cancelled before it ran 3 s doesn't count, and comes again after the grace. A retry moves to the next permitted guide, so a guide that was missed is not the one shown again. Nothing about the challenge changes. A new or resumed playthrough starts every step afresh: the stage isn't saved.

**Where a cue starts.** A cue starts only where the player can see it: within the camera's frame, clear of its edges, with nothing shown in between. A roof or a wall faded out over the room Elli is in doesn't block the view. A guide starts at the first point of its way the player sees. Until then the cue waits, and the clock goes on. A stir or a guide not seen by the time the next cue is due is passed over, so it can't hold the next back. The repeat is never passed over: it waits until it can be seen. A guide whose library model can't load gives way to the next permitted guide; with none left, the clue and the stir remain, and the rest of the level plays on.

**Where a guide may lead.** A guide never acts on anything, and nothing acts on it. It keeps clear of Elli, the characters, companions among them, and anything solid, and gives way where one stays in its way (see [Movers](#movers)). It never leads to a target that offers nothing now, never into a closed room, and never through a wall, a hazard or a shut door. A shut door that offers something ends its way there, where it waits and fades. A door that offers nothing holds the cue back. After waiting at a stop until Elli comes within 3 m, or 6 s passes, it runs on, and after its last stop it leaves by its `leave` points and is gone. It never stays as a second target.

**Bounded variation.** A variation that lists `changes` may change only those movers and objects, never an actor. The validator compares each of its options with its default, with every other variation's choice held, in every combination: no other object, mover's catch, fact or solved work may start differently. A variation without `changes` isn't checked this way. In the guided wood, which side of the clearing a cart stands is the only change. A retry changes only which permitted guide leads.

**Foreshadowing.** A returning character or a background action, as a mover that can't reach Elli and catches no one, shows a later encounter before it is met. The guided wood's watcher paces a ridge above the clearing, with the same look and rhythm as the one over the strip. It is missable.

**Validation.** The validator refuses a step for an encounter the level lacks, a target nothing targets or carries, a clue or stir that names nothing or stands outside the level, a guide or a revealed guide that isn't defined, a guide's way through a solid shape or, on the ground, across any part of a hazard, and timings out of order, as `bad-guidance` or the problem's usual code. It refuses `changes` that name an actor or anything but a mover or an object, and a variation that changes more than it lists, as `bad-variation`.

**Designing for it.** Make the clue enough on its own: a player who misses every cue should still find the way. Put a discovery where exploring is relevant, not on every step. Give each guide a way the player can see from where they are likely to stand, ending where it can wait in sight of the target. Teach a dangerous rule first where it is safe, as a `harmless` watcher, and keep what an encounter demands the same on every try.

## Locations, turns and light

A level is one continuous place. Elli walks from one location to the next over ground the player sees, the camera turning where the level says, and the light changing at the story's events and landmarks, never with the clock. The rules are pure and tested in [turns.ts](turns.ts), [light.ts](light.ts) and [occlusion.ts](occlusion.ts). The [sluice crossing](fixtures/sluice-crossing.level.ts) is the invented example.

### Lanes and wider areas

A side view keeps Elli on one lane, a line along x at its location's `lane`, 0 by default, within the location's area. A checkpoint in a side view stands on its lane, where a restore puts her. An isometric view is a wider area she crosses freely. Without a turn, walking from one view into the other changes the camera at once and eases it over about a third of a second, as before, and she is led onto the lane at up to 2.5 m/s rather than put on it.

### Turns

A turn is where the camera turns from one location's view to another's: `{ id, from, to, area, begins, settles }`. It begins at `begins`, in `from`, where the camera is all `from`'s, and settles at `settles`, in `to`, where it is all `to`'s. On a side view's end, that point lies on its lane. Between them the camera follows how far along the line from one to the other Elli is, not how long since she crossed something, so:

- standing still holds it still, on the boundary or anywhere in the turn, and walking back turns it back the way it came;
- it swings round her, blending the two views' angles, distance, height and field of view, so Elli stays in the frame throughout;
- past `settles` the location's own camera takes over with no change, even before her location changes half a metre past its edge, and likewise back past `begins`.

Elli is led onto a side lane through the turn: a band around the lane narrows as she nears where the turn settles, and widens again as she walks off it, so she glides onto the lane rather than snapping to it. Once she is on it, she is held there. Build fences that funnel her into the band. Keep every fence's end outside it, or she can be caught on one: the band is `(1 − blend) × span` either side of the lane, where `span` is how far the turn's area reaches from the lane and `blend` eases from 0 to 1 along the turn.

Her movement follows the view nearer her in the turn. A direction held as the view changes carries on the way it last took her until the player lets go or asks for another, onto the lane the same way along it, off the lane the same way into the wider area. A carried direction never asks for up or down on a lane, so it can't dive or drop. A stick may wander 25° and still hold its direction.

Where the two views differ, a turn is clear ground: the validator refuses a hazard, water, a slide, a grip or an encounter on its area, and a turn overlapping another. An encounter keeps one view: its area lies in locations of one view. A turn between two locations of one view, as over a sill into a closer interior, may lie anywhere.

Name each end by a landmark the player can see from both views, as the crossing's alder and milestone. Make the turn long enough for the camera to swing gently: the crossing's first turn is 7 m, its second 4.5 m.

### What an interior uses

An interior is a location of its own, smaller than the one around it, in the same space as the yard or lane around it. Its `distance`, from 0.5 to 1.25 of its view's, brings the camera closer at the same angle and field of view, and `hiddenFrom` hides its roof and the walls that face the camera while Elli is inside. A turn of one view over its sill moves the camera closer as she crosses, and back as she walks out the same way. Those shapes start to fade out as she steps onto the sill, and back in as she leaves it. Without a turn, the camera eases closer and the fade starts as her location changes, half a metre past the sill. The sluice crossing's open shed and the practice yard's hut show both. See [Doors and rooms](#doors-and-rooms) for doors.

Make a sill's turn as wide as its doorway and about a metre deep, from the door's line inwards, so a shut door holds Elli before it begins and walking along the wall inside doesn't cross it. A checkpoint partway through a turn is refused: a restore or a resume puts her where every view is settled.

### Doors and rooms

The rules are pure and tested in [doors.ts](doors.ts) and played through in the [cottage yard](fixtures/cottage-yard.level.ts), in the iso view and on a side lane.

**A door** is an object of boxes in its room's wall, listed in the room's `doors`. Write it shut: in a state of its `solidIn`, so it blocks Elli's body, her reach and her sight, in every movement: walking, running, jumping and catching. A mover sees her only where the level's `active` check says, so keep a hiding place's check in step with its doors. Open it with an ordinary interaction whose outcome changes its state, place or turn, as a leaf swung aside and not solid. Opening alone leaves Elli on her side, and she walks over the sill herself, both ways. A door is never `consequential`, and the validator refuses one that is: no door gives, spends, selects or leaves anything, and none saves, ends or counts as a choice. An interaction with a door changes only doors, facts, solved work and what is said. Any ending, save, failure or change to another object it returns is refused with an error event, and the rest applies.

**Usable or not.** A door is usable while an interaction for it is offered. Elli then looks at it as she comes near, and the prompt names it. A door the level never offers, as one barred, shows nothing and draws no look, so give it a look of its own, as boards across it. An open door offers nothing more. `doorStates(module, state)` says, for each door, its room, whether it is shut and which interactions it offers, for guidance to read.

**Between two rooms, a door or an open doorway.** This is the designer's choice, doorway by doorway, and it decides how the two rooms are seen. With a door, the wall it hangs in stays while Elli is in either room, on the camera's side too, so she never stops at a door that doesn't show. Behind that wall her glow shows her. Left open, the wall between them goes with the others that face the camera, the two are seen as one, and she walks through with nothing to press. Prefer an open doorway to a narrow room behind the wall, where she would be a glow most of the time. A building from the catalogue follows from the doors you give it (see [Buildings in levels](#buildings-in-levels)). In a level's own walls, leave `hiddenFrom` off a wall with a door between rooms: the validator refuses one hidden from either.

**A blocked doorway** is the level's own: a solid object or shape across its far side holds Elli in the doorway without moving her, as the barn's crates.

**What fades.** A room's hidden shapes, its roof and the walls that face the camera, fade out as Elli steps onto the sill rather than vanishing, and keep casting their shadow. So do its doors, listed in `doors`, with their shadow, so that none is left standing without its wall. A shut one goes and comes back with the wall it hangs in, which is found by what stands on either side of it and over it, and she can still open it from inside; one in a wall that stays, stays. A door between two rooms always stands in one that stays (see below). An open one stands out into the room, so it goes in every room of the same building: with the walls as she walks in, or as soon as she opens it from inside. Nothing fades before a door has opened: with one shut over the sill, the room stays closed while she is outside it, though the camera already turns from a porch's edge, and opening it starts the fade. Where she is only sets a fade going: it then takes 0.5 s, whether she walks on, stops or runs, and turns round partway if she does. The values are in `FADE` ([fading.ts](fading.ts)). In a room with a `ceiling` that shadow no longer decides anything inside, since sun and sky don't light it (see [A room's light](#a-rooms-light)); it still falls outside the room, as the building's shadow on the yard. Nothing else fades, whatever stands between the camera and Elli, so a room's walls never show what is inside before she enters it. Where something hides all of her, her glow shows her instead (see [Seeing Elli](#seeing-elli)). Fading is only seen: a faded wall still blocks what it blocked.

**A room that can't load.** `needs` lists the library models a room can't be entered without, as its oven. They load with the level, before play, as every model does. If one fails, the room is closed for the page: its doors stay shut as written and offer nothing, nothing inside it is offered, and Elli is put outside its first door wherever she would be put inside it, on a resume, a restore or at once if she is there. Seen from the side, that is on the lane. Put nothing the rest of the level needs inside a room that can close. The save is unchanged, so with the model back she resumes inside. Every other model that fails shows nothing in its place, and play goes on. The validator checks that a room's doors are in its walls, and that Elli can stand outside its first door.

### Seeing Elli

Nothing fades because it stands between the camera and Elli: not shapes, objects' boxes or models, figures or movers, outdoors or indoors. When something hides all of her from the camera, a pale glow of her own figure fades in where she is hidden, and fades out once any part of her shows. Partly hidden, she shows as she is. This is a trial ([occlusion.ts](occlusion.ts)).

**When she is fully concealed.** About sixteen points of her body, her joints and the top of her head, and the point where she holds what she carries, are each tested along the line from the camera. A point is hidden when a shape, the crown of a tree that a [landscape](#landscape) draws a shape as, an object's box, a library model's or a figure's bounds, what a thing built in code draws, or a mover's boxes cross that line; a room shape or an open door that is faded, even a little, doesn't count. She is concealed when every point is hidden, with a margin across the line of 0.05 m to become concealed and none to stop being so, held for 0.25 s to start and 0.1 s to stop, so the glow never flickers at an edge or as she passes a post. The glow fades in over 0.5 s and out over 0.3 s. These trial values, and its colour, `#cfe6ff`, its fill, 0.22, and its rim, 0.8, are in `CONCEALMENT`.

**How it is drawn.** A copy of her body and hair, sharing their bones, is drawn only where something nearer the camera hides her, after the world and before her, in a cool pale fill with a brighter rim, without fog. What she carries glows with her and never hides her. The glow is for the player only: what hides her still hides her from movers, catches are unchanged, and a room kept whole still keeps what is inside unseen, because her glow shows only her.

### Light

A playthrough's light starts from its `time` and `weather`. A level's `lights` change it, each `{ id, time | later, dim, area, active }`:

- At a story event: `active` reads the world, as `(ctx) => ctx.solved("race")`. The light holds while it does. A restore from before the event brings back the light before it, and a save brings it back as it was, since the light is worked out from the world, never saved.
- At a landmark: `area`, where Elli's feet are, as the shade under a great tree. Walking back out undoes it.
- `time` brings a time of day, and `later` the time of day that many steps after the playthrough's own, never past night. `dim`, from 0 to 0.8, darkens it as shade does. The latest light's time wins, and the deepest shade.

The weather never changes within a playthrough. Change light only at an event or a landmark: elapsed time is for a timed challenge only, and the runtime offers none yet. The light eases over about a second as it changes in play, and cuts to the one designed for the checkpoint under a failure's veil and on a resume.

Don't shade a room with a `dim` over its area: give it a `ceiling` and its sources (see below). `dim` is for shade outdoors, as under a tree, and darkens everything in view.

A `time` variation with `localTime: true` starts a new playthrough at the player's own time of day, from the device's clock and time zone, when it is one of the options, and at the default otherwise. `?vary` overrides it. A resume keeps its own time.

### A room's light

An interior with a `ceiling`, its height in metres, is a room. Sun and sky don't light what is in its area below the ceiling, beyond a low floor of light, `ROOM_LIGHT.floor`, a fifth of it: the level's `sources` in the room do. A room the player has no way to light is never left dark: it has existing light (see below). Its walls' outer faces, its roof and the yard round it keep the daylight or the evening, so a room reads from the yard and the yard reads from the room, through a doorway. An interior without a ceiling, as an open shed or the practice yard's hut, takes the light outside as before.

**Light a room true to its setting.** Give each room the light that belongs there: a window or a doorway by day, a hearth, an oven, a lantern or a candle by night, up to four. A room may start dark only where the player can light it, as the ferry landing's boathouse is dark until Elli takes up the lamp. Check each room at every time of day the level can reach, its `time` options and any `later` or `time` its lights bring, with `?debug` and `vanahalvLevel.rooms`. Existing light is a safety net for a room the player has no way to light, not the way to light one.

A source is `{ id, at | object, colour, strength, reach, states, window, active }`:

- `at` is where it shines from, 1 m up unless it gives a `y`. With an `object` and no `at`, it shines from where the object is: from the middle of the object's boxes that glow with it, as the ferry lamp's pane, turned with it, or else 0.3 m above it. That holds where it rests and in Elli's hands, where she holds it in front of her, so a lamp carried into a room lights it from its pane, and carried out lights the yard round her.
- `colour` is `#rrggbb`. `strength`, from 0 to 20, is how bright it is: about 4 lights the floor round it as daylight does. `reach`, from 0.5 to 12 m, is how far it lights, fading to nothing there.
- `states` gives a share of its strength in each of its object's states, from 0 to 1: the cottage's hearth glows at 0.2 once banked, and a doorway's light is 0 while its door is shut. It is out while its object is hidden or gone.
- `window: true` follows the time of day: full by day, half at sunset, 0.15 in the evening and none at night (`WINDOW_LIGHT`). A doorway is a window too.
- `active` reads the world, as a light's does, with `at` null: the ferry's lamp is lit once Elli has taken it up.

A source lights what is near it, facing it, in its own room only, or outside every room if it stands outside. It casts no shadow, so it lights its room through any wall inside it, and a light in one room never shows in another. A lit window seen from the yard is a shape with a `glow` in the wall, as the cottage's, which glows with the hearth's light behind it, low once the fire is banked.

**What gives light looks lit.** A box that glows with a source (`glowsWith`) shows on every face as strongly as the source shines, by the same shares: by its object's state, its check and, for a window, the time of day. So the ferry lamp's pane is dull on its bench and glows all round once Elli takes it up, the cottage hearth's fire glows low once banked, and the bake-house oven's mouth and the barn's lantern glow with their fires. Every source glows as it shines, whether or not it is among those that light the scene now. `?debug` shows each source's share as `vanahalvLevel.glows`.

**Existing light.** A room has existing light when no light the player could get reaches `ROOM_LIGHT.enough` in it, 4, what lights the floor round it as daylight does. The rule is `roomsLit` in [roomLight.ts](roomLight.ts):

- It counts one source at a time, at its strength after its shares: a window at dusk or a banked fire counts for what it gives then.
- It looks for the light the player could get from the world as it is: what shines now, and what would shine after anything the player can do, in any order, by the level's own rules. That is taking up what can be carried, putting it down where the level first set it, and every interaction the level offers, as it is offered. A failure or an ending leads nowhere.
- A light that shines while Elli carries it counts in every room, since she can carry it in. Putting it down in another room isn't tried. So a light she can carry that shines only at rest, as a candle that goes out in her hands, counts only in the room it rests in now, the one the level first set it in, and any an interaction sets it in. Another room has existing light, even where she could light it by putting that light down there.
- The time of day is taken as it is now. A window at night lets nothing in, whether its door can be opened or not, and a later time a story event may bring isn't counted.
- Where Elli stands doesn't count, and nor does where she could walk.
- It looks through at most `ROOM_LIGHT.explore`, 512, states of the world, as if nothing further lit the room, and stops as soon as every room is found to be lit. Each world is worked out once for what a check can read with it: what the player knows, as failed attempts, the variation and the time of day.

So a room with no source has existing light, and so does one with only a window at night, or only a doorway at night, open or shut. So does one whose door nobody can open, or whose lamp is gone. The ferry landing's boathouse has none: Elli can take the lamp up and carry it in, at any time of day.

Existing light is a soft, warm light all through the room, from no one place, `ROOM_LIGHT.existing`: `#d9c7a8` at 1.2, measured as the sky's light is. It is added to the floor of sun and sky, so a room is a little brighter by day than at night, and whatever weaker light the room has, as a window at dusk, adds to it. It is enough to see Elli, the characters and what she can use, and still reads as an interior. It changes at once, as a source does. In the invented fixtures only the cottage, once its fire is banked, has it. It already has the four sources a room may have.

**Limits.** Every room keeps its light wherever Elli goes, so one seen from the yard or from the next room never goes dark as she walks away. At most `ROOM_LIGHT.most`, four, sources shine at once in one room, and four outside every room. Where there would be more, as with a lamp carried into a room with four of its own, the nearest to her shine. The validator refuses more than four sources starting in one room, and more than eight rooms. It finds a source's room as play does (`sourceRoom`), from where it shines as a playthrough starts, so one above a room's ceiling is outside it. Sources aren't three.js lights: every lit material in the level's scene is taught the rooms' light as it is first drawn ([RoomLight.tsx](../../world/RoomLight.tsx)), with one set of uniforms they share. It has a place for each room's four and looks only at those of the room it is drawing, so a level's many sources cost no more to draw than one room's. The number of programs doesn't change, and no source adds a shadow pass, as each point light's shadow would with six. In the cottage yard, in headless Chrome on a production build, the yard and each room kept 88 to 90 geometries, 22 textures and 14 to 16 programs, as before, frames held 16.7 ms on average and 16.8 ms at the 95th percentile, the main thread's work stayed within 1.6 to 3.5 ms a frame, as before, and the heap was unchanged. Which sources shine, and how strongly, is worked out each frame from the world, the time of day and where Elli stands, never saved, so a restore and a resume show the light designed for them. A source changes at once, as a door opens.

## Landscape

*A proposal: the level's `landscape` has not been agreed.*

A level's ground is plain boxes. With `landscape` ([contract](landscape/contract.ts)) the player sees land instead: one uneven surface over the boxes and far beyond them, with roads, water, woods and a painted backdrop. The boxes stay what Elli walks on. Everything here is only drawn: it is never solid and never saved, and a level without it is drawn as before. The [country road](fixtures/country-road.level.ts), `?level=country-road`, is an example of all of it.

| Field | What it says |
| --- | --- |
| `ground` | Which shapes are land, and of what: `meadow`, `forest`, `road`, `mud`, `stream-bed`, `sand` or `cinders`. Their boxes and slopes aren't drawn. A ledge keeps the pale strip that shows it can be caught. |
| `around`, `patches` | What the land beyond them is, `meadow` by default, and stretches of another kind over any land. Kinds blend into each other with broken edges. |
| `roads` | A `line` of spots, whose corners are rounded off, and a `width` from 0.3 to 12 m. From 1.8 m wide it has two ruts with grass between them, unless `ruts` is false. They run on into a road that starts where it ends and goes on the same way, and past a footpath, but stop where another road with ruts crosses. Where it crosses a stream's bed, the stones show through. |
| `rises` | Hills, banks and hollows beyond play. Along its `line` the land comes to each spot's height, `y`, and its sides run out over `spread`. One spot is a knoll. |
| `water` | A `shape` of the level's, drawn as ragged-edged water in place of its box, or a stretch beyond play, `{ in, y }`, under which the land goes down. `shore` is `mud` by default. |
| `planting` | What grows `in` one or more stretches: `density`, how many to 100 m², and a `mix` with shares of `spruce`, `pine`, `birch`, `alder`, `bush`, `tall-grass`, `reeds`, `stone` and `fallen-wood`. `size` is `[0.8, 1.25]` of the usual by default. |
| `standing` | Solid shapes drawn as a tree, a bush, a stone or a fallen trunk. A stone, a bush and a trunk fit their boxes, so a row of bushes is a hedge just as wide as it blocks; a tree has its own `size`, and its box is its trunk. |
| `bounds` | Solid shapes that only hold Elli in. They aren't drawn and hide nothing. |
| `borders` | A low thicket right `along` some of the `bounds`, so that what stops her is something she sees. It has bushes with tall grass between them unless its `mix` says otherwise, of `bush`, `tall-grass`, `reeds` and `stone`, and the `size` of what stands right at the wall is `[0.5, 0.75]`, which leaves her in the picture when she stands against it. Behind that it is up to 3 m deep here and thin there, its bushes up to 1.75 times as large, where she can't get to: that is worked out from the checkpoints and the solid shapes ([borders.ts](landscape/borders.ts)). It leaves out roads and water, and covers no object. |
| `keepClear`, `gaps` | Where nothing is planted, as before a landmark, and where no land is drawn, as under a made place that has its own ground. |
| `grass` | How thick the meadows' short grass is, from 0 to 2: 1 by default. |
| `places` | For each location: a side view's `backdrop`, a plate of [backdrops.ts](../backdrops.ts) shown in its variant for the time of day; `open`, where the land falls away before that plate, as from a brow or over a lake, so that it shows down to its foot, and lower, its far ground below her eye; `foreground`, dark plants close to a side view's camera; `mist` and `fog`, from 0.25 to 2 of the time of day's; and `light`, from 0.5 to 3 of its own light, which leaves its sky, its fires and its lamps as they are. |
| `seed` | A whole number that picks where each plant stands. The same level looks the same on every load. |

A stretch of ground is an area, `{ at, radius }` or `{ line, width }`.

**What it keeps to.** These rules are in [land.ts](landscape/land.ts), [planting.ts](landscape/planting.ts) and [borders.ts](landscape/borders.ts), and tested over every place Elli can stand in the country road:

- Where anyone can stand, the land lies within 3 cm of what is walked on, so no foot sinks or floats. That is all of an iso location, 1.3 m to either side of a lane, and round every actor and object. At a step up, its side slopes out by 0.19 m, about as near as her body comes. Where nobody stands, the edge of a step of 0.4 m or more wanders and has slid out by up to 0.9 m (`LAND.slump`), so a stream's banks aren't cut straight. By a lane the edge stays: something like the `torn-bank` can break it there.
- The land goes on for 85 m to the sides and behind, and 17 m towards the camera, so no edge shows in either view.
- Land and plants beyond play stay below the camera's line to Elli's feet, wherever she can be, and nothing is planted where she walks, on a road, in water or in a building. So she is never behind a planted tree, and planting never counts as hiding her. A `standing` shape is solid and can be in play: its box counts, and so does its tree's crown, so her glow shows behind it. In a side view the land also falls away towards the camera from a hill, so that she stands on it rather than behind it.
- The dark `foreground` stays under that line too, and all but its grass has its foot below the picture.
- Through a turn, the backdrop and the foreground give way with the camera, and the fog thins with it. Between two side views, one plate fades into the next as Elli crosses. From above there is no backdrop.
- A night is drawn dark for a large screen. On a phone out of doors little of it can be seen, so give a place played by night more `light`, about 2, and look at it at 667 × 375.
- `mist` and `fog` never clear a sky: the floors of [atmosphere.ts](../atmosphere.ts) hold. Mist thins where it lies before her.
- Under reduced motion the grass and the water are still.

**How to lay out a landscape.**

1. Build the way in plain boxes and slopes, and play it. Keep a side view's hills to about 2.5 m, as the camera follows only part of the way up.
2. Name the boxes in `ground`, and the invisible walls at the edges in `bounds`. A level's edge needs a reason the player can see, so give each bound one of the `borders`, or raise a bank or lay water there. `planting` alone leaves a bare step beside the wall, and she would stop at nothing.
3. Run the roads through the whole level and on past both ends. A road drawn beyond where she can go says that the country goes on.
4. Put `rises` behind and beside the way, 40 to 70 m off and 7 to 13 m high, higher where a location should feel shut in and lower where it should open. In a side view nearer land hides the backdrop's foot, so the two meet in fog.
5. Plant in layers, as seen from the lane: trees from 7 m behind it, 5 to 100 m² for a wood and 1.5 for a scattered edge; bushes from 2.4 m behind it, 7; tall grass at its sides, 60; a few stones and trunks. Leave gaps between woods, and `keepClear` the line to each landmark.
6. Make a pond's or a lake's shore a slope, not a step, so that the waterline can wander, and let a stretch of `{ in, y }` water carry it on beyond play, overlapping the level's own.
7. Inside an iso location nothing is scattered. Place its trees, stones and trunks as solid shapes and name them in `standing`.
8. Give each side view a backdrop, and set its mood with `mist` and `fog`. By day keep them at 1 or under where Elli has to be seen from far off.
9. Walk all of it by day, at sunset and at night, in both directions.

**What it costs.** Everything is instanced or merged, in pieces 30 to 60 m long that are drawn only in view. At 1280 × 800 the country road draws in 84 to 94 calls and 470,000 to 780,000 triangles, and an invented level 200 m long in 79 to 96 calls and up to 1.1 million, against 57 to 62 calls and 670,000 to 860,000 in the scenes of the start page. On the laptop they were measured on, all of them take 4 to 5 ms a frame. A level can ask for at most 12,000 plants.

**What validation says.** `bad-landscape` for a kind, plant or plate there isn't, a stretch, line or number that makes no sense, a shape drawn two ways, ground that isn't solid, a bound that can be climbed, too many plants, and a backdrop or a foreground in a location seen from above. A name of no shape or location is an `unknown-reference`.

**Limits.** All its values are trials. There is one plant of each kind, turned, sized and shaded differently. Trees further than 17 m from play are simpler and cast no shadow, and tall grass and reeds are simpler from 2 m. Water doesn't flow and mirrors only the sky's colour, well above the horizon's glow. Land over a ledge's own side is a steep bank, not an overhang, and the land has no caves. A turn's area has to be flat enough to walk, as before.

## Buildings in levels

The project owner agreed to this on 23 December 2026. [The borrowed house](fixtures/borrowed-house.level.ts), `?level=borrowed-house`, tries what a designer can do with a building, and each building of the catalogue has a [walk level](#a-walk-level) of its own.

The catalogue of buildings is an offer. A level may use one as it is, change it, build its own from rough boxes, or propose one that isn't built yet because it fits the setting or the story better. All four are as good as each other to the runtime and the validator. The heritage buildings are pending an expert's review. Until then they are not for villains, beyond the two exceptions their [credits](../../../assets/heritage/CREDITS.md#farm-buildings) name.

### For a level's designer

**Put one down.** `placeBuilding` writes a building out as the level's own data. Spread its lists into the level's:

```ts
const farmhouse = placeBuilding("heritage_farmhouse", {
  id: "farmhouse",
  at: { x: -4, z: -5 },          // where its middle stands
  yaw: 0,                        // its entrance faces +z; 90 faces +x, 180 and 270 the others
  outside: "yard",               // the location its outer doorways open onto
  rooms: { room: { id: "farmhouse-room", name: "farmhouse", view: "iso" } },
  doors: { entrance: { id: "farmhouse-door", name: "farmhouse-door" } },
});
// buildings: [...farmhouse.buildings], and the same for locations, turns, sources, shapes and objects
```

You get a location for each room you name, a camera turn over each doorway's sill, the light of its windows and doorways, its walls and furniture as shapes, each already hidden from the rooms it would hide, and a door, written shut, for each doorway you name in `doors`. The others stand open. Between two rooms, the wall stays if you name its doorway and goes if you don't, with what stands beyond it (see [Doors and rooms](#doors-and-rooms)). Write the interaction that opens a door yourself, with `farmhouse.opened["farmhouse-door"]` as what it changes. A door of two leaves is two objects that open together: `openDoors(farmhouse, "open")` writes the interactions for every door. Leave `rooms` out for a building nobody enters. In a side view, stand the building so that its doorways are on the lane.

**Change it.** What you get is plain data, and yours from then on:

- Leave a part out with `without(farmhouse.shapes, "parapet")`. It is then neither solid nor drawn.
- Swap a part by leaving it out and adding shapes of your own, with `of: { building: "farmhouse" }` so the validator knows they belong to the building. The borrowed house swaps a back wall for one with a doorway.
- Add furniture as any shape or object. `inBuilding(farmhouse.buildings[0]!, [x, y, z])` gives a place in the building's own frame as one in the level's.
- Change a room's location, a turn or a light as you would your own: map over the list, or write another.

A changed doorway needs its own turn, and its own entry in the building's `doorways` if the validator is to check it.

**Hold a place for one that isn't built.** Write rough boxes, locations and turns as levels always have, and one entry that says what you want and why:

```ts
buildings: [{ id: "net-shed", proposed: "A net shed on posts, open to the water: it fits a fishing yard better than a barn.", at: { x: 6.25, z: -7.25 }, area: { x: [4.5, 8], z: [-8.5, -6] } }]
```

Validation lists it under `temporary`. That is a note and never a problem, so the level plays. Rough boxes with no entry in `buildings` stay fully supported too, and nothing is said of them.

### For a building's author

Give one file in [../walkIn/](../walkIn/) with one `WalkIn`, add it to `WALK_INS` in [../walkIn/index.ts](../walkIn/index.ts), and give it a [walk level](#a-walk-level). The type, with a comment on every field, is in [../walkIn/building.ts](../walkIn/building.ts). Everything about a new building is in its own file. The catalogue loads with the levels, not with the game's first page: what the first page draws takes [../walkIn/building.ts](../walkIn/building.ts) and its neighbours directly, never [../walkIn/index.ts](../walkIn/index.ts). The heritage farmhouse is older: its outside is described in [../buildings.ts](../buildings.ts), and its file takes the walls, roof and boards from there.

| Field | What to give | Needed |
| --- | --- | --- |
| `id`, `front`, `log`, `roof` | Its name, the turn that brings its entrance to +z, its log style and its roof | Yes, `roof` if it has one |
| `about` | What it is and follows, every source with its maker, licence and what was taken, what was changed and what was guessed. The gallery shows it, and its entry in [CREDITS.md](../../../assets/heritage/CREDITS.md) is written from it | Yes, for every building but the farmhouse |
| `coverings` | The roof coverings that suit it, its usual one first | Yes, if it has a roof |
| `parts` | The building cut into named parts. Give the roof and each outer wall one of its own, since each is hidden as a whole. Cut the rest as it comes | Yes |
| `rooms` | Each room's ground, floor and ceiling. Any number | Only to be entered |
| `doorways` | Each doorway's opening, in any wall, the room it leads into, and the room or the outside it leads from. A `porch` where covered ground lies before it, `door` for how its door looks, with one leaf or two, and `open` for an opening that never had a door. `arch` in `door` cuts its boards to an arch | Only to be entered |
| `lights` | Windows, open doorways and hearths | One to four for each room |

A part is made of `pieces` in the words of [../buildings.ts](../buildings.ts), or of anything else its own `draw` returns, or both. Its solid boxes are worked out from its pieces, with a gap at each doorway. Give `boxes` where that is wrong: a `ramp` over a step, or the sides and vault of an oven Elli walks into. A part with only a `draw` needs `boxes` too: a level draws a part where its boxes stand, so without them it shows in the gallery and in no level. Give it `solid: false` if it shouldn't block Elli. Give the part a chimney stands in `smoke` if a fire burns under it, as on both smithies' roofs: the middle of the opening, its size, and, where a plate covers it, how far the plate reaches past its sides, so the smoke comes out from under that. The smoke fades with the part and is never solid. Mark a stand-in with `temporary`, and every level that uses it says so.

**Shapes and surfaces.** `draw` returns geometry, each piece in a surface by name. [../walkIn/shapes.ts](../walkIn/shapes.ts) has boxes, boards, rods, polygons and tints. [../walkIn/surfaces.ts](../walkIn/surfaces.ts) has the surfaces: add one there when a building needs a material that isn't in it, as brick, whitewash or iron, with what its colour follows. No surface is a photo of a source. Merge what shares a surface, since each surface of each part is drawn on its own. [../walkIn/stonework.ts](../walkIn/stonework.ts) lays walls of fieldstones in mortar, with brick round their openings. [../walkIn/looseLogs.ts](../walkIn/looseLogs.ts) lays thin logs with open gaps between them, as a hay barn's, and [../walkIn/hay.ts](../walkIn/hay.ts) heaps loose hay, free, in a corner or against a wall.

**Coverings.** Thatch, shingle and plank are each made once, in [../walkIn/coverings/](../walkIn/coverings/), and a part with `pieces.roof` is drawn in whichever the level picks. Their sources are credited once for all buildings, in [../walkIn/coverings/sources.ts](../walkIn/coverings/sources.ts). All the buildings of one location take the same. A `draw` is given the covering too, for a lean-to that takes the same one.

**What to share.** A door, a window, an oven or a bench is drawn after the building's own source. Take one from another building only where the source shows nothing distinct, and say so in `about.shared`.

Elli walks up a sill of 0.15 m or less and a slope of up to 40°. Anything higher on the way in needs a `ramp`, which can lie unseen over drawn steps. A room needs at least 3 m² of ground she can reach.

**Light.** A room is lit only by its own lights, never by the next room's, so give each its own, or make two with a wide opening between them one room. Judge a room's light with the fog off, by day and at night. A light set in front of a post or a beam leaves it black to the camera, so set a lantern's light between the lantern and what it should show.

**What hides a room.** In both views, a part that hangs over the room Elli is in, or stands between it and the camera, goes away while she is in it. What stays is what rises too little above that room's floor to hide it: 1 m seen from above, 0.4 m from the side, where the camera is low. So a nearer room's furniture goes away in a side view. Don't hide it by hand.

Look at the building from inside, against the light. Walls with an `offset` of half a course start that much higher than the walls they cross, and the gap over the plinth shows as a bright strip until something fills it.

[walkIns.test.ts](../walkIn/walkIns.test.ts) checks every building with an `about` alike. After changing an `about`, write the credits with `UPDATE_CREDITS=1 npx vitest run src/lib/walkIn`. In the gallery, `?dev&gallery=ID`, a building stands with a picker for its roof and a box to look inside.

### A walk level

Each building has an invented level that tries it, `fixtures/walk-ID.level.ts`, with hyphens for the underscores of its id:

```ts
import { walkLevel } from "../walkLevel";

export default walkLevel("house_one_room");
```

The building stands in a yard seen from above, with every room and door, and again across a lane seen from the side, turned so that Elli walks straight in at its first doorway. `lane` names the rooms the lane goes through, the one behind the first doorway by default, and `covering` its roof. The page's `time` variation is daytime, evening or night.

Fog hides what a building is made of, so each invented test level with a building has a switch at the top right that turns it off and on. Look at a building both ways: without fog to see its make, and with fog as players will. The switch is for checking only. A level for players has none, since no scene of the game stands under a clear sky.

### What validation says

- `missing-asset`: the catalogue has no such building.
- `bad-building`: two buildings stand on the same ground, a solid shape stands across a building's wall, or Elli can't walk through a doorway, with what is in her way and where. A fence may end at a wall, and furniture may stand inside.
- `unknown-reference`: a shape's `of` names a building or a part that isn't there.
- `temporary`, apart from the problems: places held, and stand-in parts in use.

### Why it is written out, and what was turned down

The alternative was to keep a building as a thing of its own in the level, which the runtime would read or expand as the level loads. A level would be shorter, and a later fix to a building's rules would reach it in the same way. But collisions, reach, sight, fading, the camera, light and validation would each have to learn of buildings, or work on a copy the designer never sees. Each change a designer wants would also need a word in the contract, as leave out, swap or add, and a change nobody had thought of would have none. Written out, a building is shapes, locations and turns, which every system already reads and a designer can already change. The runtime's one addition is to draw a part in place of its box.

### Limits

- A building turns by quarters only, since shapes and locations lie along the axes.
- A level can use only one of two rooms that lie one over the other. Locations are told apart by the ground they cover, so using both needs a height on a location, which would change the runtime for every level. So a loft or an upper floor is built and seen, and Elli keeps to the ground floor. The project owner decided this on 23 December 2026.
- A roof made of `pieces` is not solid, though it counts as hiding Elli.
- In a side view Elli keeps to the lane, so the validator refuses a slope that falls across it, however far behind the lane. The step of some buildings has one, when they face the lane or turn their back to it. For a building nobody enters, make the step level: `shapes: house.shapes.map(({ slope: _, ...shape }) => shape)`. It looks the same.
- The validator checks a doorway for 0.6 m on either side, not the whole way to it, and takes doors as open.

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

**Passages.** A passage is acted out, or read in a [book](#books). One that is acted out names the action that enacts it in `after`: work solved (`{ solved }`), an ending (`{ ending }`), or an attempt failed by a hazard, an interaction or a mover (`{ failed }`). Once enacted, the playthrough keeps it in `kept.passages`, so `experienced(module, state)` gives every passage seen, a failure that restores a checkpoint from before the action leaves it listed, and a save brings it back. Redoing the action doesn't show it again. A step that enacts passages shows them 2.5 seconds later, so that the moment itself is seen first, at the side of the screen or along the top of a phone, one after another in the level's order, each until it is closed or for about as long as it takes to read, and the menu lists them all. A book, a staged moment and the open menu put it by, and it comes back after with the rest of its time ([passageShow.ts](passageShow.ts)). An ending shows alone, so a passage that an ending enacts, or one still waiting then, is found only in the menu: enact what the player should see before the ending. One in a book has no `after`, and joins the others as Elli sees its page. A new playthrough starts with none.

**What a passage shows.** Under `permission: "text"`, the original, kept byte for byte from the module to the screen: no trimming, change of case, Unicode normalisation or typographic tidying, with its spaces and line breaks, and with the reading, who made it and its review. Under `permission: "reference"`, what can be said of it instead: why the text isn't shown, its source and its credit. Such a passage carries no original and no readings, which the validator checks, so text that may not be shown never sits in a module. A placeholder marked `invented` says so on screen. Every public fixture's passages are invented, and the registry's test checks that.

**Where real passages go.** Only in a [level made from a telling](#levels-made-from-tellings), under `tellings/`, never in a fixture. There none is marked `invented`, and each has its place in the archive, its credit and `permission: "text"`.

## Traversal

Every level has the whole movement set: walking and running, jumping, wading and swimming, diving in a side view, catching a ledge or a branch, hanging, moving along it hand over hand, pulling up, dropping, and sliding down a slippery slope. A level doesn't switch an action on. It builds the terrain that calls for it, and a level without water or slopes simply never asks for those actions. Movement, Jump and Interact stay the only controls. The rules are pure and tested in [../traversal/](../traversal/step.ts). The player controller drives Elli's physics body from them ([traverse.ts](../../world/traverse.ts)). The regular game doesn't use them, and its walk is unchanged.

Format 1 gained these fields as optional additions. A level without them reads, validates and saves exactly as before.

| Field | What it makes |
| --- | --- |
| `water: true` on a shape | A body of water whose top is the surface. It isn't solid, so put ground under it. Where her feet are more than 0.17 m under, Elli wades at 0.6 of her pace and jumps lower. Where it is at least 0.83 m deep she swims at the surface, without gravity, with empty hands: carrying something, she is held back in the shallows (see [Interact](#interact), Carrying and water). Where it is at least 1.39 m deep in a side view, she can dive. |
| `grip: "ledge"` on a solid shape | Its four top edges can be caught. They show as pale strips. |
| `grip: "branch"` on a solid shape | Its long axis can be caught from below or beside. She hangs at the side she came from, or a side view's near side, with her hands over the edge of its top. Leave her 0.42 m of room beside it there, as well as under it. |
| `slope: { down, degrees }` on a solid shape | The box tilts about its centre so its top falls towards `down`: `+x`, `-x`, `+z` or `-z`. A plain slope is walkable up to 40°, and Elli stands still on it when she stops. |
| `slippery: true` with a slope | Standing on it starts a slide downhill, gathering speed to at most 5.5 m/s, on slopes up to 60°. In the isometric view she can steer a little across it. In a side view she can't. She can't jump or climb back up it. |
| `paces: [{ id, area, pace, active? }]` | `pursuit` has her run whenever she moves, and `stealth` caps her at 0.58 m/s, Shift included. `active` reads the state, so a chase can start once a fact is set. Nothing about a pace is saved. |

The validator refuses what the runtime can't play, with the code `bad-terrain`. That covers water that is solid, caught or sloped, a grip on a shape that isn't solid or is tilted, a slide without a slope or on a shape that isn't solid, and a slope across the lane in a side view. A slope too steep to walk or slide is `bad-geometry`, as is a pace area outside every location. A pace's id follows the id rule.

### Controls

| | Keys | Touch |
| --- | --- | --- |
| Move | WASD or the arrows. Elli walks, and after 1.2 s of steady movement gathers into a run over 0.8 s. A stop or a turn back starts over. | The stick appears where the thumb comes down on the left of the screen. A light push creeps, 70% walks, and past 85% runs. Easing back below 70% walks again. The stick doesn't gather into a run. |
| Run | Shift, at once. It stays until precise positioning on ledges has been checked on a real device. | Push the stick far. |
| Jump | Space | The Jump button |
| Interact | E | The Act button, lit when something is in reach |
| While hanging | A and D, or left and right, move along. W or up, or Space, pulls up. S or down lets go. In the isometric view, two keys together, as W and D, move along an edge the way it slants on screen. | The stick to the left or right, or along the edge as it slants on screen, moves along. Straight up, or Jump, pulls up. Straight down lets go. |
| Swimming | Space by a bank hops to catch its edge, where it has one in her reach. Hold S or down to dive. | Jump by a bank hops to catch its edge, where it has one in her reach. Hold the stick down to dive. |
| Under water | The keys steer. Let go to float up. | The stick steers. Let go to float up. |
| Wading with her hands full, where it gets too deep | E on dry ground puts the thing down. Then she swims. | Act on dry ground puts the thing down. Then she swims. |

A held key or button acts once, and a tap acts even if it is shorter than a frame. Nothing needs a hover, and the only two things held together are the stick and a tap of Jump. While Elli hangs, swims or dives, a line above the prompt says what the controls do, in the words of the controls the player last used. Hanging, it names moving along and climbing only where she can. Swimming, it says how to climb out only where a hop would bring an edge into her hands, there or within a stroke of it (`climbsOut` in [catch.ts](../traversal/catch.ts)): in a pool with no edge to catch it says nothing of climbing. Wading with her hands full to where she would swim, it says that she can't swim so, and to put the thing down on dry ground.

### How each action works, and how to teach it

Give each action a first use where a mistake costs nothing, and say what it does at that spot, as the course's signs do. Then use it where it matters. A hazard or checkpoint comes after the first use, never before it.

| Action | How it works | Teach it | Collision | Figure |
| --- | --- | --- | --- | --- |
| Walk, run, stop | Walk by default and stop at once on release. Taps move a hand's breadth. Run as under Controls. | Open, flat ground | Shapes and solid objects block her. The side view keeps her on the lane. | Walk and run clips, matched to her speed |
| Jump | 4.66 m/s up, about 1.1 m high. A press up to 0.12 s after leaving an edge, or before landing, still jumps. She steers in the air. | A low block, 0.9 m or less, she can hop onto. Running jumps further. | A capsule 1.15 m tall and 0.19 m in radius | Jump clips. A soft shadow on the ground below shows where she will land. |
| Catch a ledge | In the air, rising slower than 1.25 m/s, facing the face within about 66°, and with her hands within 0.31 m of it. The edge is 0.83 m to 1.45 m above her feet, or from 0.28 m when she is in water. Never within 0.1 m of an edge's end. | A ledge over open, safe ground, so a miss lands her where she jumped | Refused through another shape, without room to hang or for her hands on the edge, or where she would hang in a hazard. A roof or a hazard on top doesn't stop a catch, only the pull-up. | Stand-in over the jump's loop: her hands on the edge, flat on its top, her body hung close to the face with her legs down. Her feet meet the face and her knees fold |
| Catch a branch | Jumping into reach under or beside a branch, within 0.42 m of its axis | A branch over flat ground | As for a ledge. The rules keep her under its middle, so what is near her is measured from there, and she is drawn beside it. | As for a ledge |
| Catch a ledge beside the lane | In a side view, an edge that runs along the lane and faces the camera, its face up to 0.5 m from the middle of the lane. She turns to it as she jumps, whichever way she faces. | A wall beside plain ground, before one over a drop | As for a ledge, and clear between the lane and the edge. She stays on her lane, so she can't pull up there: its top is off it. | As for a ledge, her arms reaching across |
| Hang | She stays where she caught until asked, and up or down held since before the catch doesn't count. A push to a side held through the catch carries on along it. | With the ledge | Her body doesn't collide while she is held, so a branch can't push her off. | As caught. The rules hang her feet 1.39 m below the edge, further than her arms reach, so she is drawn as much higher as puts her hands on it. Her palms lie on the top, and her head hangs far enough out that her hair clears the edge whichever way she turns it |
| Move along | A push to a side, or along the edge as it slants on screen, 0.4 m/s at any pace. A direction held goes on along it, in the isometric view round a ledge's corners as well, until she lets go of it. She stops 0.1 m short of the hold's end. In a side view the end of the lane's side is the end of the hold, and she can't move along what crosses the lane. With her hands full she stays put. | A hold over plain ground, then one over the drop it is for | Stops before anything solid in her way, or on the edge where her hands go, 0.1 m short of a figure, a companion or a mover her body would meet, and before ground that rises more than 0.05 m under her feet. Where low ground falls away she comes down to hang full length. | Stand-in: see [How she hangs](#how-she-hangs-and-what-it-is-drawn-from) |
| Pull up | Up or Jump, pressed afresh 0.2 s or more after the catch. Up or down counts too where a push turned to it from another direction, held there 0.25 s: a thumb needn't leave the stick. She rises past the edge, then steps in onto the top, in 0.7 s. | With the ledge. A checkpoint on top saves the climb. | Checked as she asks, where she hangs then: room to rise, to move in and to stand on top, and no hazard there. Otherwise she stays, heaves once and looks up. | Stand-in: her hands stay on the edge as her body rises past it, and let go as she steps in over the top. Out of water it is the same pull-up |
| Drop | Down. She falls straight and won't catch the same edge again until she lands or swims. | With the ledge | | Jump loop |
| Wade | Feet more than 0.17 m under the surface. With her hands full she wades no further than 0.19 m short of where she would swim, and a press on is refused once: she lifts what she carries and looks at it. | A shallow shelf before deep water. A visible step down marks where swimming starts, and where a carried thing stops. | Water doesn't block. With her hands full, water she would swim in does, from the shallows, like a wall | Walk clip at the slower pace |
| Swim | Water at least 0.83 m deep, with empty hands. She floats with her feet 0.76 m under the surface. She stands again under 0.73 m. Coming into it with her hands full, as off a jetty, she lets go, and the thing is back where she picked it up. | Deep water with a shallow way back, and dry ground before it to put a carried thing down on | A wall reaching below the surface stops her | Stand-in: tipped forward, arms ahead. With a bank or a wall within 0.76 m ahead she comes upright and her arms go out to her sides, so they don't reach into it |
| Dive and surface | With empty hands, as she swims. Only in a side view, only in water at least 1.39 m deep, and only with down held for 0.3 s within 30° of straight down: on the stick, past 60% of its reach. She steers in both directions. With no input she floats up, and back at the surface she swims. No breath limit and no drowning. | A deep pool with nothing to fail on, then a reason to dive, as a wall to pass under | Water's floor and walls block her. She stays 1.15 m tall in the physics, so a gap to dive through needs 1.2 m or more. | Stand-in: tipped along her path |
| Slide | A slippery slope underfoot takes over. Its speed and path are the same each time. Off the slope, her speed fades over 0.35 s. | A short chute onto flat ground in full view, and a plain slope beside it as the way back | The slope's tilted box | Stand-in: leaning back, arms out |
| Pursuit, stealth | A pace area, as above | Say why, as the course's dog and race do | | Run or slow walk |

The constants are in [intent.ts](../traversal/intent.ts), [step.ts](../traversal/step.ts), [catch.ts](../traversal/catch.ts), [shuffle.ts](../traversal/shuffle.ts) and [swing.ts](../traversal/swing.ts). Elli has walk, run and jump clips only. The other actions are stand-in poses laid over a borrowed clip ([Elli.tsx](../../world/Elli.tsx)). Clips for hanging, climbing, swimming, diving and sliding would replace them.

**A crossing to hang along.** What a level gives it:

- *Room.* Her feet hang 1.39 m below the edge, 0.23 m out from a ledge's face or a bough's side, her body 0.19 m in radius around that, and her hands need the first 0.12 m in from the edge clear, to 0.08 m above it. Bushes or a rail on a ledge stand further in than that. An edge 2.4 m up has her feet 1 m above the ground.
- *Time.* There is no limit: she can hang as long as she likes. At 0.4 m/s a 5 m crossing takes over 12 s, so keep one short, or give the player something to watch.
- *What is under it.* A hazard takes her by her feet at any height unless it has a `below`: give the drop under a crossing one lower than her feet hang. A mover takes her only if it is tall enough: see [Movers](#movers).
- *Its ends.* She goes round a block's outer corners only in the isometric view. Two shapes end to end are two holds, and so are two that meet in an inner corner: she doesn't go from one to the other, so make a crossing one shape. A side view's end needs ground to drop onto under it.
- *No way up.* A top she can't stand on, as one with thorns or under a roof, keeps the crossing a crossing. The controls' line leaves out climbing there.

### How she hangs, and what it is drawn from

The rules hold her still where she hangs. Her swing, her weight and her hands are drawn from [swing.ts](../traversal/swing.ts) and [shuffle.ts](../traversal/shuffle.ts), and change nothing she can reach or do. They are stand-ins posed by code, as trial values. They were tuned by eye from films, read frame by frame to about 10 degrees and 0.05 s. No measurements of a sideways hang, and no film of a child of six doing one, were found, so what is fitted to her size is an estimate, by the square root of her height as a pendulum's time goes.

- **Catching it.** She is drawn from where she caught it to her place on it over a third of a second, to its side first and then up, her hands round its edge, so that she doesn't come up through a bough.
- **Swinging on a bough.** She swings in under it about her shoulders, as her arms are over its edge and stop there, and out again with her arms too. She carries on the way she came: under 10 degrees from a jump straight up, about 25 from a walk, 45 from a run, there and back in 1.8 s, and about half of that is left after each swing. Her legs trail as she comes and lead as she goes up in front, and her arms give a little as they take her weight. The films have 35 to 45 degrees from a standing jump forward and 60 to 70 from a run, and one child keeps three quarters of each swing, by kicking. She settles sooner so that play goes on: a choice, not a measure. From children catching a bar ([1](https://www.youtube.com/watch?v=VYju1svpujk), [2](https://www.youtube.com/watch?v=tvntmhPK4Yo)).
- **Against a ledge.** Her feet meet the face, her knees fold for a moment, and she is still within a second and a half, with no swing back. From a child of seven and a grown climber catching a ledge ([3](https://www.youtube.com/watch?v=LSkOis5wBBM), [4](https://www.youtube.com/watch?v=V5-IQDsVDjY)).
- **Moving along.** The hand on the side she goes towards moves first, the other follows, and both are on the hold about half the time, with no shift back before the first. Her chest leads and her hips and feet lag, her body leaning 4 to 10 degrees, most as the hand behind lets go. A whole turn of both hands takes 0.73 s for 0.29 m. Grown people filmed take 0.87 to 1.25 s, and a child of twelve 1.65 to 1.8 s. Hers is the quickest of these at her size, so that a crossing doesn't drag. From two grown people and a child of twelve ([5](https://www.youtube.com/watch?v=_Z18-Gs7rQ4), [6](https://www.youtube.com/watch?v=65JZkOoAjII), [7](https://www.youtube.com/watch?v=4P7oymYIv5g)).

### How the rules measure her

The measures in this document are Elli's, as [Elli's measures](#ellis-measures) lists them. The code writes each constant as the grown Elli's, a woman 1.66 m tall whom the game can still draw in a scene that needs her, and each rule measures from Elli's body where it runs ([body.ts](../traversal/body.ts) `sized` and `paced`), as trial values:

- A length that belongs to her body goes with her height: her capsule, how high and low she reaches and catches, her arm, her shoulders and her eyes, where she holds what she carries, the depths at which she wades, swims and dives, and how near the deep she wades with her hands full.
- A speed of hers goes with the square root of her height: walking, running, creeping, swimming and leaving the ground. So a jump rises and carries in proportion to her.
- The world keeps its measures: a level's shapes, a mover's body and its reach, the speed of a slide, and every time and angle. A mover's reach is written to the middle of a body as wide as the grown Elli's, so Elli's middle comes nearer by the 0.09 m her body is narrower. Where she is put outside the door of a closed room keeps room for a body that wide too ([doors.ts](doors.ts) `OUTSIDE`).
- An interaction's `reach` shortens only by what her arm is shorter, and her arm is at most 0.48 m of it, for the 0.7 m it is written with ([reach.ts](reach.ts) `reachOf`). What lies beyond her arm is the target's own, as the water between a jetty and a ferryman, and stays.
- Validation measures with her body, as play does, and a save holds nothing of her size.
- How she looks and moves changes none of this. Her build and the child's lines given to her body reshape what is drawn ([reshape.ts](../reshape.ts), [sculpt.ts](../sculpt.ts)) and leave her height and the capsule the rules measure from as they are. Her own clips ([gait.ts](../gait.ts)) change how she moves and not her speeds: her walk covers `paced(SPEED.walk)`, 1.08 m/s, on a step lengthened from the kit's 0.41 m to 0.47 m, so about 140 steps a minute where the kit's walk took 160, and her run covers `paced(SPEED.run)`, 2.83 m/s, on steps shortened from 0.86 m to 0.72 m, about 234 a minute where the kit's run took 198.
- She makes an effort a body the grown Elli's size wouldn't need: on her toes for what is a little above her reach, and a carried thing lifted onto a top up to her chest. And she carries lower, by how tall the thing is. See [Interact](#interact).
- The game never puts another body in play. A test of a rule's arithmetic may, with `setBody`, to state the rule in the numbers the code writes it in.

The fixtures are fitted to her numbers: the hanging crossing's boughs are 2.3 m up and its edges 2.4 m; the traversal course's loft is 2.4 m high, its finish post stands on the lane and stops her, and its two signs are 0.7 m off the lane; the ferry landing's landing hook hangs the lamp 0.85 m up and its carved beam is 1.55 m up, each of which has her on her toes; the practice yard's bell hangs 1 m up, on an arm 1.45 m up; the cottage yard's hearth is banked from 1.5 m; and the guided wood's hare stops short of its gate, within her reach of it.

## Validation

`validateLevel(module, { file })` checks a module without trusting its types: its format, revision and restores, every id and reference, its assets against the library's manifest, geometry, the light source each glowing box glows with, doors and the models a room needs, traversal terrain and paces, encounters, movers, their ways, restarts, patience and eyes, sweeps, their numbers and arcs, companions, arrivals and moments, rooms' ceilings and light sources, kinds of failure, facts, checkpoints (one to start at, none inside a hazard), endings, variations and what they may change, guidance, a [landscape](#landscape), every string in every listed language, and [buildings](#what-validation-says). Once the data holds together, it starts a playthrough with every combination of the variations' options and asks every check about the initial state.

The result, `LevelValidation`, is plain data for one level revision: `ok`, each problem with its code, path and message, and the languages, variations and endings the level supports. The runtime refuses a level with problems and lists them. An eligibility check can combine the result with availability and permissions. It refuses, as `bad-companion`, a companion with no room beside Elli at any checkpoint, for all of them at once, and one that waits where it can't stand or on her lane, and as `bad-moment` a moment without beats, with a beat that isn't more than 0 s long, longer than 20 s in all, or with someone coming in or walking to where they can't stand, or two coming in on one spot at once. It refuses an interaction whose `gesture` isn't one of the three. It refuses a beat that names an object the level lacks or changes more of one than its state, and an arrival that `hangs` from a shape that isn't there or has no grip, waits for her to land too, or has its area where her feet never hang. It refuses, as `bad-book`, a book that isn't the one `placeBook` places, or that can be carried, one without pages or with a page of another's, a page that is also acted out, may not show its text or is longer than 240 characters or eight lines in any language, a `pace` out of range, one lying in the level that `books` doesn't list, and, in any playthrough its variations can begin, one in water, one where Elli can't stand and reach it, whether or not she can see it yet, and one in the same place as another she can see. It asks what each interaction, each arrival and each book's end would do as the playthrough starts, with Elli there, and refuses one that names a moment, companion, object, location, checkpoint or ending the level lacks. It can't see what one would do later. Validation doesn't play the level. Whether each ending can be reached and each failure recovered from is checked in play.

## Levels made from tellings

A level made from a telling is committed here as `tellings/ID.level.ts` and goes into every build, with the passages it shows and their translations. That can be the whole telling, if the level shows it once it is completed. The [registry](registry.ts) finds it by its file's name, as a fixture, with the origin `telling`, and `?level` lists it before the fixtures under a heading of its own.

- **Which tellings.** Any recorded before 1975 may be used. Check the year first.
- **What each passage carries.** Its `ref`, which is its place in the archive, and its `credit` to the archive, `permission: "text"`, its original, and for each reading who made it and its review. None is marked `invented`. The [tellings' test](tellings.test.ts) checks this for every level in the folder, and that the level validates. The annotations and translations are still being reviewed. A level needn't wait for that, but a reading no person has reviewed says so.
- **What stays out.** The rest of the corpus, annotation runs, reviewers' notes and private research notes, in comments too.
- **Unfinished levels.** One may be merged and built before it is finished. `?level` alone lists every level in the build, so players can find it.
- **Licence.** The code's licence doesn't cover the passages or their translations. Theirs isn't decided yet: see [Licence](../../../README.md#licence).

The folder holds only such levels, and `fixtures/` none, so the test that fixtures quote no tale still holds.

**One level, many files.** A whole telling is too long for one file. [mjp01006.level.ts](tellings/mjp01006.level.ts), *Room for six*, joins its scenes from [a folder beside it](tellings/mjp01006/), one file each, in the order they are played:

| File | What it holds |
| --- | --- |
| `way.ts` | What the scenes share: the seams, where one hands Elli over to the next at a fixed height on flat, clear ground, and the light, by story event |
| `scene.ts` | What a scene is, lists of the level's own parts and its share of the landscape, and `join`. Every line stands in it in both languages, each key once in the whole level |
| `six.ts` | The companions |
| `passages.ts` | The passages, with their readings, review and credit, which names who told it and who wrote it down |
| `bridge.ts`, `camp.ts`, `pond.ts`, `clearing.ts`, `forest.ts`, `shore.ts`, `smithy.ts` | A scene each, with a test beside it that plays it by its rules, in order and out of it, using `playing.ts` |
| `through.ts` | The whole telling by its rules alone, one step after another. Its test checks that every scene hands her on to the next, that every passage is shown, and that each step can be resumed |

Scenes with fixed seams can be written side by side, and one can be laid out afresh without touching the others.

## Private levels

A level that isn't to be public can stay in a folder outside this repository. Name the folder when starting the dev server:

```sh
VANAHALV_PRIVATE_LEVELS=/absolute/path/to/levels npm run dev
```

The dev server then lists every `*.level.ts` in that folder and its subfolders after the fixtures, and serves them on this machine alone. A private module imports `@vanahalv/level` like a fixture. It never enters this repository's Git or a build:

- The dev server refuses a folder inside the repository.
- A build ignores the variable, with a warning, and bundles no private level.
- Only the folder named is added to what the dev server may serve. Its refusals, such as `.env`, still apply.
- [bundle.test.ts](bundle.test.ts) builds for production with a private folder named, and finds none of its level's text in the output.

To check private levels without a browser, run the registry's test with the same variable. It validates every level it finds:

```sh
VANAHALV_PRIVATE_LEVELS=/absolute/path/to/levels npx vitest run src/lib/level/registry.test.ts
```

To typecheck them where they live, give that folder a `tsconfig.json` that maps `@vanahalv/level` to this checkout's `src/lib/level/index.ts` under `paths`. A new file needs a restart of the dev server.

## Fixtures and tests

Add an invented level as `fixtures/ID.level.ts`. The registry finds it, and its test validates it. Keep fixtures invented, with nothing from the tale corpus. A level made from a telling [goes elsewhere](#levels-made-from-tellings).

| Test | Covers |
| --- | --- |
| [state.test.ts](state.test.ts) | Starting, offers, a mechanic of a level's own, repeat presses, failure and restore, ending, bad behaviour, saving and restoring across revisions; where a carried thing was last picked up, kept while she carries it and through a save; letting go of it: back to that place as it was there, or where the playthrough first had it when that place is under a hatch since shut, on a hazard or unseen, or the world doesn't say, and onto the last checkpoint failing both; a checkpoint afterwards; nothing offered to pick up while she swims |
| [encounterTrail.test.ts](encounterTrail.test.ts) | The encounter trail: the objective step by step, a dead end in full and as a blink, a consequence, a solved encounter and a death after it, a capture outside the reaction window, the goose stopping short of Elli in its way and catching her there, what a restore and a resume bring back, a chosen return, backtracking and repeated attempts, and the whole trail with no request |
| [saves.test.ts](saves.test.ts) | Local saves: saved at once, resumed after a reload with its variations, the last good save through a failed write, an incompatible revision, a newer or unreadable record and no storage, completion and a new playthrough |
| [lifecycle.test.ts](lifecycle.test.ts) | The transitions guidance follows: their order, holds, the active clock, that a hint made for a solved, failed or reloaded step never shows, and that walking between locations changes nothing |
| [presentation.test.ts](presentation.test.ts), [movers.test.ts](movers.test.ts) | Each failure's phases and timings, under reduced motion too; a mover's way, its restart and the reaction window; a watcher's eyes, a mover that waits for them, a catch of movement only and a harmless one, which never hides a real catch; a mover as a body: the same rounds as the clock alone with nothing in its way, stopping short of Elli from the front, the side and behind and never into her, waiting, going on or turning back after its patience, waiting on while its longer end has no room to turn, stopping at a wall, a shut gate, a thing put down, a figure and another mover, walking off her after a restart, and no catch for being in its way; a mover below her feet as she hangs, stands above it or jumps |
| [sweeps.test.ts](sweeps.test.ts), [ropeYard.test.ts](ropeYard.test.ts) | A sweep's rhythm, its clock, its coming and going, what it touches at what height, held, slack and taut, and read by an interaction; her own jump clearing it at every 0.1 m of its length begun anywhere in a window of 0.35 s, both ways across and with five sets of numbers, two of them whips; a whip's bends, its searching tip, the end that slaps about, and its dying; every reason one is refused; and the rope yard played: caught, back and caught no sooner, twelve jumps over twelve passes, the peg, the pulls, the gate, and a save with the rope pegged |
| [grapple.test.ts](grapple.test.ts), [bursts.test.ts](bursts.test.ts) | Elli hauling at a sweep: her way there, both hands on it, her weight at each pull, and letting go; the coils of one that has caught her, wound from its root and never through the ground, her way to its root, and what she carries kept in her hand; the smoke a thing appears out of, dust from a shaken ceiling, and the picture's jolt |
| [bodies.test.ts](bodies.test.ts) | How far apart a post and a box, two posts and two turned boxes are; heights that don't meet; a step held up only when it comes nearer; what stands in a character's way |
| [companions.test.ts](companions.test.ts) | Companions behind a stand-in for Elli, checked at every frame for passing through anyone or anything, for being seen to jump and for coming onto her lane: following at a walk and a run, doubling back, both views and the turn between them, corners, ditches and dead ends, a wall she slides along, a passage hardly wider than they are with her turning back in it at random, long walks to places drawn from a seed, one that waits, one far behind and out of the frame, one blocked, coming in at a doorway one after another and out of sight, leaving, and who stands where after a restore; and animals, which keep up as others do, go the way they face, and step round before they set off the other way |
| [ground.test.ts](ground.test.ts) | The ground they walk: steps, room, hazards, water and edges, a way round and none, and Elli's lane |
| [moments.test.ts](moments.test.ts) | Arrivals and staged moments: once each, landing, hanging from a grip, before and after a restore, a failure; what objects show and Elli watches from beat to beat, and the world untouched by it; an outcome held back until its moment ends; walks, leaps, entrances and vanishings; the same length whatever the frames; the lifecycle's hold |
| [reading.test.ts](reading.test.ts), [readingYard.test.ts](readingYard.test.ts), [BookPage.test.tsx](../../ui/BookPage.test.tsx) | A page's words in groups that lose nothing, and when each comes up; what a press, Esc and a pushed direction do at each step of reading; a book offered, one that appears, and one come to with full hands; its end once, through restores, staged moments, errors and saves; every reason a book is refused; and the page as it renders, with the original byte for byte and the whole page for a screen reader |
| [mistCauseway.test.ts](mistCauseway.test.ts) | The mist causeway: five follow, wait at the flag and come on, a missed jump with all five back, the landing that loses them, saved so, and the bell that brings back two and then three |
| [../stride.test.ts](../stride.test.ts) | The stand-in walk: a figure at rest standing as its model does, the legs and arms swung one against the other, the knee that bends as its leg comes forward, and a longer stride the faster it goes, and the way into a leap's pose and out of it |
| [guidance.test.ts](guidance.test.ts) | Guidance on an injected clock: a guide that stands short of Elli in its way and gives way, or at once where she walks into it, from behind and at a stop too, though not for her coming near; a still player's cues at 15, 30 and 60 s and none after; frozen by the menu, a hidden page and a failure's showing; tuned timings; a solved step retiring a guide in mid-run; the last step leaving nothing queued; postponement once per stage, never by circling, and an explorer's last cue by 90 s; a side path's guide, waiting until it can be seen and given again after a return; guides that can't be drawn; a target that stops offering anything; a returning player's stage with its grace and the next guide; a cue cut short given again; a resume afresh; cues that wait until they can be seen and are passed over, but never the repeat; the camera's frame and a faded roof; targets that offer nothing; doors and closed rooms on a guide's way; a guide's run; and a guide that is an animal, which steps round to Elli and back, and begins to turn before a corner |
| [guidedWood.test.ts](guidedWood.test.ts) | The guided wood: its clue, cues and side path; a gate opened while a guide runs; the owl's rule taught where it is safe, then the watcher's; a retry with the same difficulty and only the permitted guide changed; the watcher on the ridge seen first; the cart the only variation; the end with nothing queued |
| [animalMeadow.test.ts](animalMeadow.test.ts) | The animal meadow: that it is valid, shows every animal made or reshaped for the game in both views, and turns the camera a little with each step wherever she comes to its lane or walks off it |
| [cottageYard.test.ts](cottageYard.test.ts), [doors.test.ts](doors.test.ts) | The cottage yard: which doors can be used, a door opened without moving Elli, a shut door that holds her walking and jumping and an open one that doesn't, the roof, walls, camera and location agreeing over a sill in both views, a pause and a turn back there, the sack, the doors and the light kept across it, the room lit by its own sources, hiding behind the dresser and the bale, the housekeeper stopping short of Elli in the room and inside the side door, the blocked doorway, a room whose model can't load, and restores and a resume on either side; where a door stands and what a closed room holds back |
| [practiceYard.test.ts](practiceYard.test.ts) | The fixture played through: the hut, the carried bell, a failed jump, the vanes in both winds, a resume and the ending |
| [ferryLanding.test.ts](ferryLanding.test.ts) | The ferry landing: the lamp picked up, its light carried into the dark boathouse and read by, its pane glowing only while its light shines, which comes from the pane in her hands and on the post, put down and placed badly then well; the nearer cord behind a plank wall; a target behind a shut gate; competing targets, a gift and a departure among them; two remembered gifts; a spent crank beside a bell; a gift held out to the one it is given to, its light gone with it while the failure shows; who owns the lamp after failures, restores and a resume; and the river: walked off the jetty with the lamp, she lets go on the first frame she swims and it is back on its bench unlit, or on the post she took it from, still burning, with the ferry still to be boarded; back where she last picked it up, or on the bench when the wicket has shut over that; through a checkpoint and a resume; and nothing to pick up from the water |
| [fitted.test.ts](fitted.test.ts) | The fixtures fitted to Elli: every interaction and every thing to pick up, in all of them, offered to her from a stretch of lane 0.3 m long or 0.1 m² of ground, with 0.05 m of her reach to spare, a thing to pick up from where she stands and never from the water; the check telling a level written for the grown Elli's reach from a fitted one; the hook and beam she needs her toes for; the loft's edge in her catch; the finish post on the lane |
| [reach.test.ts](reach.test.ts), [gesture.test.ts](gesture.test.ts) | The rules in the grown Elli's numbers, as the code writes them, with her body set for the test, and at Elli's size: how low Elli carries each thing the fixtures have, her hands on its sides; on her toes; a thing lifted beside her onto what is higher than her hold; a solid thing put down at either size. Solid objects as terrain, turned and in their state; reach through a doorway and not through a wall; which target Interact means; where a carried thing goes down; the short step; one action a press; the reach and the hesitations, over a climb, over the deep and over keeping a thing; where she holds what she carries, in front of her and turned with her; a squat for what is low and a reach for the rest; the instant the thing changes hands, once; where it is drawn along the movement |
| [traversalCourse.test.ts](traversalCourse.test.ts) | The traversal course: every action where it teaches it, its paces, the ditch and the ending |
| [sluiceCrossing.test.ts](sluiceCrossing.test.ts) | The sluice crossing: the race refused until the sluice opens, the same water and log changed for both views, a return by the race, the basket carried onto the lane, the elk on the path and the hidden shed, and the gate |
| [turns.test.ts](turns.test.ts) | Each location's lens, a closer interior, where a turn begins and settles, a camera that moves a little with each step and holds still or reverses with her, the view movement follows, the band that leads her onto a lane without a snap, and what hides as far as the camera has turned |
| [countryRoad.test.ts](countryRoad.test.ts), [landscape.test.ts](landscape/landscape.test.ts) | The country road, walked and played to its end, and every kind of landscape the validator refuses. Its land, true to what is walked on, under the camera's line to Elli's feet, and out of the picture's edges; kinds, water and gaps; plants the same on every load, off the roads, out of the way and out of sightlines; standing shapes and what hides Elli; the dark foreground; and each place's plate, mist and fog, with a sky that never clears |
| [light.test.ts](light.test.ts) | The light at an event and a landmark, its return as designed through a restore and a save, a permitted variation, shade that never clears the sky, and the player's local time |
| [roomLight.test.ts](roomLight.test.ts), [roomShaders.test.ts](../../world/roomShaders.test.ts), [sourceGlow.test.ts](../../world/sourceGlow.test.ts) | A level's rooms and what is in them; a source's place, strength, room and window by the time of day; a lamp's light from the middle of its glowing panes, turned with it, resting and in her hands; each source's share for what glows with it, and a box's glow following it; one dimmed by its object's state, out while it is hidden or gone, or while its check doesn't hold; a lamp carried into a room and out; every room's light kept wherever Elli goes, no more than four in one place, the nearest first; the banked hearth; existing light for a room the player has no way to light: one with no source, a window too weak or a doorway at night, open or shut, a door nobody can open, a lamp gone, while a lamp she can carry in, a fire lit in two steps or a check she can meet leaves it dark, a failure or an ending that lights nothing, the look's limit, worked out once and again as what a check reads changes, and the fixtures' rooms at each time of day; and the rooms' light fitting three's shaders for each lit material, existing light included |
| [fading.test.ts](fading.test.ts) | A room's walls and doors fading at a set pace however fast Elli goes, stopping on the sill, turning back partway, no flicker where a fade starts; which doors go, from which rooms; and a shut one that goes with its wall and stays in one that stays, in every building of the catalogue |
| [occlusion.test.ts](occlusion.test.ts) | What hides a point of Elli from the camera, in both views, and what doesn't; when she counts as fully concealed, with no flicker at an edge or past a post, and never when partly hidden; a room shape faded over her doesn't hide her |
| [compat.test.ts](compat.test.ts) | A level without traversal terrain validates as before, saves as before but for the kept part's two new lists and where a carried thing came from, and restores a save made before them |
| [workYard.test.ts](workYard.test.ts) | The work yard played through: the bench split at the second blow, only shown until its moment ends and whole again after a reload in it; the lid, the barrel and its trough, the nail that leaves her hands as it lands, the peg and the bar; the pole that dips once she hangs still from it, not as she catches it or goes along it, and the gate it lifts |
| [work.test.ts](work.test.ts), [workPose.test.ts](../workPose.test.ts) | Work with her whole body: one effect, after her step; where a blow lands with the axe, the nail, anything else and her fists, both hands on the tool all the way; the heave's hold and the bore's turns; and, on her own bones, her hands within 2 cm of where they should be, her feet where they stand, her elbows and hands clear of her body and head, and no joint that jumps |
| [hangCrossing.test.ts](hangCrossing.test.ts) | The hanging crossing, played by the rules: the bough over plain ground; along the thorny block over the ditch and round its corner to the landing with one direction held; the lane's boughs, the second over the hedgehog, which never catches her there; the wall beside the lane from bank to bank, and into the ditch where she lets go |
| [../traversal/shuffle.test.ts](../traversal/shuffle.test.ts), [../traversal/swing.test.ts](../traversal/swing.test.ts) | Moving along a hold: both ways in both views, on keys and stick, round every corner with a direction held, ends, solids in the way, a roof, falling ground, hands full; each hand planted while the other moves, and her weight between them. The swing: from a run, a walk and a standing jump, her legs behind and then ahead, a ledge's face, what she would swing into, and how long until she is still |
| [../traversal/](../traversal/step.test.ts) | The traversal rules frame by frame with a toy physics, in the grown Elli's numbers, as the code writes them, with her body set for the test: pace on keys and stick, forgiving jumps, water and dives, catches and misses, hanging, climbing, dropping, slopes and slides, and the terrain's geometry; a direction held across a change of view; her hands full: held at a shelf's edge and on a bed that slopes into the deep, in both views, still there for 400 frames, turning back, sliding along the deep, refused once for each press, and letting go when she walks off a jetty or jumps from the shallows, where empty hands swim |
| [figureYard.test.ts](figureYard.test.ts) | The figure yard: its blocks, ledges, rails, pool steps, doorway, table and shelf are the sizes they say; what Elli manages at each, well inside her limits, with the sack as far as the pool's third step and no further, and off its bank without it; and a flat, dry way from the start past the hut to the bell. |
| [stature.test.ts](stature.test.ts), [../traversal/stature.test.ts](../traversal/stature.test.ts) | Each rule at Elli's size beside the grown Elli's numbers it is written in: her capsule, pace and jump, the depths she wades, swims and dives at, the edges she catches, what she reaches, flat-footed and on her toes, sees, steps to, holds, lifts a thing onto and fits under, the camera on her, a level's validity measured with her body, and what holds nothing of her size: where she is put outside a door, and a save |
| [validate.test.ts](validate.test.ts) | A valid level, an older format, and broken references, assets, geometry, terrain, paces, state, checkpoints, endings, variations, strings, lanes, turns, lights, rooms' ceilings and light sources, boxes that glow with a source, doors, guidance, companions with no room, assets built in code and what they can do, arrivals and moments that name what isn't there or can't finish, an arrival by hanging where she can't, watchers, a mover's way through a wall or a figure and its patience, what a variation may change, a thing's `prevents` beyond a climb, and a checkpoint in water deep enough to swim in beside something to carry |
| [place.test.ts](place.test.ts) | Locations and their margins, checkpoint areas and the offer in reach |
| [registry.test.ts](registry.test.ts), [LevelIndex.test.tsx](../../ui/LevelIndex.test.tsx) | Finding and loading levels, validating every one, and listing those made from tellings first |
| [tellings.test.ts](tellings.test.ts) | What a telling's passages must carry, tried on invented ones, and every level made from a telling |
| [privateLevels.test.ts](privateLevels.test.ts) | The private folder on the dev server, its absence from a build and its refusal inside the repository |
| [text.test.ts](text.test.ts) | A level's strings in each language, the marked fallback, the runtime's prompts, the controls' hints, the deep's among them, the line for a thing she let go of, and the page's options |
| [passages.test.tsx](passages.test.tsx) | Passages experienced and kept through a restore and a save, gone with a new playthrough, the ones on screen after each step, what each shows in each mode with who made the reading and its review, the metadata view, the fallback mark, and the original byte for byte through validation, the view and the rendered card |
| [passageShow.test.ts](passageShow.test.ts) | When a passage just acted out comes up and how long it stays, on an injected clock: with another waiting, closed, put by for a moment, behind the menu, and in a new playthrough |
| [borrowedHouse.test.ts](borrowedHouse.test.ts) | Buildings in levels, played: into the farmhouse and out, and along the lane through the changed one, without a jump; the shut door; walls and furniture; what fades and what stays; the rooms' light by day, evening and night; what is temporary; a save inside |
| [building.test.ts](building.test.ts), [heritageParts.test.ts](../../world/heritageParts.test.ts) | A building written out, turned each way, with gaps at its doorways and each part hidden from the right rooms; an invented one with several rooms, a loft, an oven to walk into and a drawing of its own; what the validator says of buildings; and the farmhouse in parts drawing what the whole one does |
| [../walkIn/walkIns.test.ts](../walkIn/walkIns.test.ts) | Every building of the catalogue alike: its sources and credits, its geometry and what it costs to draw, doors included, under each covering, no stand-ins, its walk level, each room's height and light, and that Elli reaches every room through open doors and none through a shut one |
| [bundle.test.ts](bundle.test.ts) | A production build carries no private level's text, and does carry the fixtures' placeholders |
| [../turning.test.ts](../turning.test.ts), [../footing.test.ts](../footing.test.ts) | How an animal turns, and every animal of the library turned right about on its own model: no foot slides or leaves its leg, half of them stay on the ground, and it stands again after |
| [../moves.test.ts](../moves.test.ts) | A figure's own clips as it goes: it stands, walks and runs, each at the pace it goes at; a beetle, which has no idle, stops and crawls on; a fish keeps swimming where it stops, and a bird of the air flying |
| [../language/language.test.ts](../language/language.test.ts) | The modes, the interface copy in every language and its review status, the fallback, and the kept preference |

## Not yet

The runtime has no moving figures beyond movers' rounds, sweeps, companions and guides, and no timed behaviour beyond a staged moment, so no light changes with time. Companions keep to the level ground: they don't jump, climb, swim or use a door by themselves, and only companions and objects act in a staged moment, not the level's fixed figures. A grip never moves, so what she hangs from can't carry her down. Nothing catches a companion, and only Elli hauls at a sweep. The gestures of her work are stand-ins posed by code: she never kneels, bends deep for what is on the floor, and her hands don't follow what she heaves at. They stand and walk only, with a stand-in stride where a model has no clips. Companions are checked by keyboard and in an emulated phone only. A mover only stops and turns back: it doesn't step aside or go round what is in its way, and a guide gives way rather than going round. A mover's body is its boxes, and a figure's a post, whatever their models' shapes. A sweep keeps one rhythm, whatever she does, and nothing but Elli minds it: a companion or a mover in its arc is passed over. Library models that can't be carried don't stop a mover, so keep a mover's way clear of them as of walls.

A room's light is a trial. Its sources cast no shadows and don't flicker, a window's colour is the one written rather than the sky's, and the floor of light, the strengths, the window's shares, existing light and what counts as enough light are trial values: in the cottage yard's evening, the cottage is dark away from its hearth, and once its fire is banked, the cottage on existing light is brighter than with its fire lit. Whether a room can be lit is judged by the level's rules alone, not by where Elli can walk or reach, so a light that shines as she carries it counts in a room she has no way into, and a room that can't load counts as any other. A side lane runs along x. Turns, lanes and light are checked in an emulated phone only. A room is always in the same space as the place around it: no door cuts to a separate set. A library model can't be solid, so a solid prop is boxes, or a box inside its model. On a phone held upright, a closer room shows little of its width. Doors and rooms are checked in an emulated phone only. A guidance stage isn't saved, so a resume starts its cues afresh. Guidance is checked by keyboard and in an emulated phone only, with no real players. The stir's leaves are flat stand-ins. Reduced motion stops the leaves spinning; the guides still run, since they are the cue. It has no ladders, pushing or narrow crawls, no breath limit, and no clips for the stand-in poses. Elli can't leap or reach from one hold to the next, or go round an inner corner. Moving along a hold is checked by keyboard and in an emulated phone only. Only a shape's `grip` can be caught, and the traversal rules, a catch's reach and room among them, take the solid objects as they stand. A level can't draw its own models beyond boxes and the asset library. Holding, reaching and hesitating are stand-in arm poses and her gaze, with no clips. A carried thing can rule out only climbing. The deep holds back a wader with her hands full, not a jump: one from the shallows over it lands her in the deep, where she lets go. Interact is checked by keyboard and in an emulated phone only. These come with the shared work on objects, guidance and traversal. Saves are checked in an emulated phone only. The menu has no card of the level's controls, and the list of levels and the page of a level's problems are in English only.

Her glow is a trial. Library models and figures count as hiding her by the bounds of each of their parts, so one with gaps, as a figure's arms, can count as hiding her where the player sees a little of her. A thing built in code counts by the cells of 0.2 m that its drawn pieces fill ([cover.ts](../made/cover.ts)): its roof or crown hides her though it isn't part of its body, and a rail or a pole alone doesn't. Her joints stand a few centimetres inside her outline. Where a room's shape is part way through fading, her glow doesn't show through it. A hiding place that hides most of her but not all, as behind a bale or a dresser, shows only what shows, with neither a fade nor a glow. The squat and the reach are posed by code over the clips, with no clip of their own: her hand comes near the thing, not onto it, and her back bends at one joint.
