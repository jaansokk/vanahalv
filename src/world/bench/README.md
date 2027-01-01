# Measuring how fast a place runs

`?bench` times play where Elli stands, then tries changes one at a time and shows what each saves. It works in any level and in the regular game, but not at the camp. Use it on the device in question, before and after a change that should make the game faster.

## Running it

1. Open the page over **https**, or on the same computer. Safari turns its fast compilers off on plain `http` pages, such as a dev server's address on the local network, and the figures are then of no use. The report says when this has happened.
2. On a phone, turn Low Power Mode off, let the phone cool if it is warm, and hold it as it is played. To compare two runs, start both with the phone in the same state.
3. Choose what to find out:
   - **Measure here** tries changes one at a time, about two minutes a place, to see what is heavy.
   - **Time the plans** plays each [plan](#plans) for a minute after a rest of half a minute, about eight minutes in all, to see whether the device stays quick.
4. Leave the page as it is until the report shows. Taps do nothing in play meanwhile.
5. Tap **Copy**, and paste the report where it is needed. Nothing is sent anywhere.

| Address | What it measures |
| --- | --- |
| `?level=ID&bench` | Where the player's save opens, or wherever Elli has walked to since. |
| `?level=ID&bench=CHECKPOINT` | At one of the level's checkpoints, with the rest of the level as it starts. The same each time, so it suits comparing two builds or two phones. |
| `?level=ID&bench=ONE,TWO` | At several checkpoints, one after another, in one report. The page reloads between them. |
| `?walk&bench` | The regular game, which is the search walk. Add `&fixtures&mode=scene` for an invented scene without the service. |

A name the level doesn't have shows the ones it has. At a checkpoint opened this way, companions who would have joined by then are missing. To measure with them, play there and use `?bench` alone.

A player's save is read and never changed. What is played with `?bench` in the address isn't kept.

## Reading the report

- **In play** is what the player sees: how long each picture stays before the next. The screen shows a picture only at its own beat, so a device that keeps up shows 16.7 ms whatever is changed, and only the **drawing** columns tell the changes apart.
- **The device slowed down** stands where the same picture took much longer later in the run than at first. A phone may start quick and then slow its graphics down within a minute, to save power or heat. An iPhone 16 went from 30 ms a frame to over 100 this way.
- **The game's code** is all of the game's own work in a frame: play, the physics and handing the picture over. The physics catches up with the time gone by, so slow frames take several steps each.
- **The graphics chip is done** some time after the last drawing call. It is known to within a few ms.
- **Back to back** runs frames without waiting for the screen, with the game's code and as drawing alone. When play takes much longer than whole frames do back to back, the time goes on something neither of them has, such as getting the picture onto the screen.
- **Each change** is beside the game **without** it, just before and just after. Where those two differ by more than 15%, the device slowed down or recovered meanwhile. The saving then has a **?** and is a guess.
- **None found here** stands where a change had nothing to act on. The ground and the plants are recognised only in a level with a landscape, so the regular game's grass counts among the plain surfaces and not as plants.
- **The least drawing** is no smooth edges, no shadows, no last touches, plain surfaces and a pixel ratio of 1, all at once. If play is still slow with it, drawing less won't help.

The changes are for measuring only. Some look wrong on purpose, and none is a proposal for the game.

## Plans

A plan is several changes together. The buttons at the top switch between them while playing, with the frames a second beside them, so the look can be judged as well as the speed. They are in [plans.ts](../../lib/bench/plans.ts):

- **Plan A:** a pixel ratio of 1, no smooth edges, and a lens 1.2 times as long. Thin grass, edges and textures flicker as the camera moves.
- **Plan C:** Plan A with smooth edges and calmer patterns, against that flicker.
- **Plan D:** Plan C at a pixel ratio of 1.25.
- **Plan E:** Plan C without shadows, bloom, grading and grain. On a Mac, half of what Plan C costs is left even with next to no pixels, and the shadows are the largest part of it.

The same phone can give very different figures. An iPhone 16 held Plan A at 41 to 48 frames a second one time, and two hours later it fell from 32 to 16. So don't judge a plan by one run.

Calmer patterns stop where they would be finer than the pixels ([steady.ts](../steady.ts)): the ground's gravel and needles, and the grain of wood and stone. Finer than that they are only noise, which changes as the camera moves.

**Time the plans** gives the frames a second in every ten seconds, so a slowdown shows as it happens. It also gives how often the browser let the page draw when nothing was being drawn. That is about 60 on most phones. **The page was held back** stands where it was about 30, as Safari does in Low Power Mode, and the figures then don't show what the phone can do. The graphics rest for 30 seconds before each plan, with the last picture left standing. The game as it is comes last, so its heat isn't left over for the others.

A plan is a trial. The game's own hints still reckon with the usual lens, so one may point at something just out of sight.

## Which builds have it

The dev server always has it. A build has it only when made with `VANAHALV_BENCH=1`, as for a test site. Any other build has none of its code, which [a test](../../lib/bench/bundle.test.ts) checks.

## Adding a change to try

Add it to `changesFor` in [changes.ts](changes.ts), with a `set` that turns it on and puts everything back. Change what the canvas holds and not the game's own code, so that measuring needs little in the game itself: `BENCH` in `App.tsx` and `LevelApp.tsx`, and the composer kept in [drawing.ts](../drawing.ts). The calmer patterns are the exception: they are in the shaders of the ground and the surfaces, which are made without them unless a plan turns them on, so the game doesn't pay for them. The sums and the report are in [src/lib/bench](../../lib/bench/figures.ts), with their tests.
