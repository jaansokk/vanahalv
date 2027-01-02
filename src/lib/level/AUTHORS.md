# Making a level: start here

For whoever writes a level. The [guide](README.md) is the reference: open the section you need, as the [table below](#what-to-open-for-what) says, and leave the rest. Runtime authors need all of it. You don't.

**What a level is.** One TypeScript module, checked by a validator, with everything in it as data: places, ground, people, things, light. What happens is written as small functions that look at the world and say what changes (`act`, `offered`, `active`). They change nothing themselves, so a level can be played by its rules in a test, without a browser. The runtime owns movement, camera, saves, recovery and drawing.

## Start

Play the [starter](fixtures/starter.level.ts) at `?level=starter`, then read its files in [fixtures/starter/](fixtures/starter/). It is small and whole: two scenes, one thing to work out, somebody who comes along, a hint, a turn of the camera, a change of light and an ending. Copy it. With your level's id in place of `ID`:

```bash
cd src/lib/level
cp fixtures/starter.level.ts tellings/ID.level.ts && cp -r fixtures/starter tellings/ID
perl -pi -e 's/starter/ID/g' tellings/ID.level.ts tellings/ID/*.ts
```

It plays at once, at `?level=ID`. One test fails until the invented passage in `passages.ts` gives way to the telling's own.

Then read one real scene with its test, [clearing.ts](tellings/mjp01006/clearing.ts) and [clearing.test.ts](tellings/mjp01006/clearing.test.ts). The rest of [Room for six](tellings/mjp01006.level.ts) shows how a long level is put together. Follow its structure, and not its numbers: how long a moment lasts or how strong a light is was tuned to that place.

## In this order

1. **List what you need and the game lacks.** Try each thing against the [contract](contract.ts) and [Not yet](README.md#not-yet). Shared code comes first, in commits of its own.
2. **Seams and light** (`way.ts`): where one scene hands Elli to the next, on flat, clear ground, and which event changes the light. With these fixed, scenes can be written side by side.
3. **The whole way on bare ground**, with rough boxes for things. Write each scene's rules and its test together, and extend `through.ts` as you go.
4. **Made things** in place of the boxes, with [`placeMade`](../made/README.md#in-a-level) and [`placeBuilding`](README.md#for-a-levels-designer) for buildings.
5. **The land**, and each place's light, mist and backdrop.
6. **The hints**, tuned in play. Plan them with the scene.

## What to open for what

| You want | Open |
| --- | --- |
| To know what Elli can reach, jump, catch or wade | [Elli's measures](README.md#ellis-measures) |
| The name and meaning of a field | [The module](README.md#the-module), then its comment in [contract.ts](contract.ts) |
| Something she does with a thing, or carries | [Interact](README.md#interact) |
| A danger, a mistake, a loss | [Failures](README.md#failures), [Movers](README.md#movers), [Sweeps](README.md#sweeps) |
| Somebody who comes along, waits or leaves | [Companions](README.md#companions) |
| Something that happens where she comes to | [Arrivals](README.md#arrivals) |
| A short scene the player watches | [Staged moments](README.md#staged-moments) |
| The telling's words | [Books](README.md#books), [Text and languages](README.md#text-and-languages) |
| The camera to turn, or a side view | [Lanes and wider areas](README.md#lanes-and-wider-areas), [Turns](README.md#turns) |
| Light, by event or in a room | [Light](README.md#light), [A room's light](README.md#a-rooms-light) |
| A building she walks into | [For a level's designer](README.md#for-a-levels-designer) |
| Climbing, hanging, swimming | [How each action works, and the ground it suits](README.md#how-each-action-works-and-the-ground-it-suits) |
| Ground, roads, water, trees | [Landscape](README.md#landscape), above all *How to lay out a landscape* |
| Snow, a frozen puddle, footprints | [Landscape](README.md#landscape), step 9 of *How to lay out a landscape*, [Ice](README.md#ice), [Tracks](README.md#tracks), and `?level=frozen-lane` to try them |
| Hints that move | [Guidance](README.md#guidance), above all *Designing for it* |
| A new thing, person or place | [Made assets](../made/README.md) |
| What a problem code means | [Validation](README.md#validation) |
| What a telling's level must carry | [Levels made from tellings](README.md#levels-made-from-tellings) |

## What catches people out

- **Don't teach.** The levels are played in no set order, and the few controls are learned once. Give the player things to play with instead, even where nothing comes of them, such as [logs to split](tellings/mjp01006/clearing.ts).
- **Leave room beside the path.** From above, let Elli go 6 to 10 m off it before an invisible `bound` stops her, over ground that looks like the rest. Give an edge a [border](README.md#landscape) only where it comes near the path, as where the way narrows into a turn. What stands on open ground, a tree or a stone, is a solid shape named in `standing`.
- **Nothing taller than Elli between her and the camera.** From above the camera looks from +x and +z, so a wall across her way hides her as she comes up to it. A building takes its own walls away. A fence doesn't.
- **What can be climbed will be.** She catches edges up to 2.56 m from the ground. Something that has to hold her is higher, or a `bound` stands with it.
- **A jump carries her 2.7 m**, and 3.2 m downhill. A strip that has to catch her is deeper, and a ditch that has to stop her is wider.
- **A frozen puddle is no obstacle.** She glides only from a run-up on firm ground, and Interact still answers in the middle of a glide, so nothing should hang on her standing still on ice. Its streaks of light show only where lamp, ice and camera line up: look from the game's own camera, by evening and night.
- **Snow remembers.** Whoever comes along leaves prints wherever they walk in the picture. If a trail is a clue, or its absence is, plan where the companions go, or turn `tracks` off.
- **`consequential` needs her to face the thing.** On a lane she faces along it, so the prompt goes as she draws level. Keep it for a wider area, or for where another prompt or something she carries is in the way.
- **In reach by the rules can still be out of reach in play.** Add your level to [fitted.test.ts](fitted.test.ts), which tries every prompt with room to spare.
- **A wide `reach` for what she runs past.** The default, 1.2 m, shows a prompt for less than a second.
- **Whoever follows is about 1 m behind her.** Inside a doorway, leave that much more room before something waits for both. Ask where he is with `ctx.companion("id")`.
- **A scene that somebody waits for begins wherever she stands.** The player can't see the box it waits in, and nothing says that she has to come nearer. Give it the whole location as its `area`, and have the camera go to those it is about. Leave out only the ground they need, and have her step off that with `leaves`.
- **Save by what has happened.** Give a checkpoint in an outcome, as the starter does. One with a `reach` saves again whenever she passes it, on her way back too.
- **Declare every fact**, as null where it has no value yet.
- **One thing is one object** with states. Use several only where it must change between carried and fixed.
- **Adding an object breaks older saves,** even a decorative one. Raise `revision`, and give `restores` the missing object.
- **Night is darker on a phone.** Give a place more of its `light`, and look at it at 852 × 393.

## Tests that every level has

- [registry.test.ts](registry.test.ts) validates it, and [tellings.test.ts](tellings.test.ts) checks its passages and plays its `through.ts`, looking for names that the level doesn't have. Both find it by themselves. So does [fullTelling.test.ts](fullTelling.test.ts), which wants the [whole telling and its closing sentences](README.md#levels-made-from-tellings) and compares them with what the level quotes.
- [tellings.moments.test.ts](tellings.moments.test.ts) finds it too. It plays every staged moment from several places, and names whoever is in something, in a door's way or beside their seat, and whoever doesn't arrive. Elli also stands on each spot where somebody is sent, in a moment or between two, and it names what then waits for as long as she stays. What you leave as it is goes into its `KNOWN`, with the reason.
- [tellings.waiting.test.ts](tellings.waiting.test.ts) finds it too. Where somebody waits for a scene to begin, it puts Elli all over the location where they wait, a metre apart, and names the scene and the places from where it never begins. Widen its area, or write into its `KNOWN` what tells the player to come nearer, and how large a share of the places that may be.
- [tellings.offers.test.ts](tellings.offers.test.ts) prints where one step changes what the button does. Read what it prints: `npx vitest run src/lib/level/tellings.offers.test.ts`. A choice that costs something has a place of its own.
- [tellings.saves.test.ts](tellings.saves.test.ts) stands still at every save on the way for ten minutes, and fails if she is lost there. Where a press sets off something that goes by itself to a loss, save before the press.
- Copied with the starter: that it reaches its ending with everything solved, shows every passage, can be resumed at each step, and has no edge to walk off.
- One beside each scene, for what happens out of order: a mistake, a side way, going back. `through.ts` sees only the shortest way. To look at one scene in the browser, open the level at a step of `through.ts` with `?step=NAME`.
- With companions, `strolls` in [companionsTesting.ts](companionsTesting.ts), as [following.test.ts](tellings/mjp01006/following.test.ts) uses it: nobody is ever left stuck.

Tests say that a level can be played. Only play says whether it is clear, or good. Look at it often, with fog, from the game's own camera.

## Working side by side

- Scenes are separate files, and so are made things: two people can write them at once. [contract.ts](contract.ts), [validate.ts](validate.ts), [LevelApp.tsx](../../LevelApp.tsx) and the guide are shared, so make changes to those first.
- After a merge, write `CREDITS.md` anew with its command. Never merge it by hand.
- Move behaviour into the runtime once a second level needs it. Until then it stays in the level.
