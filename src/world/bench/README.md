# Measuring how fast a place runs

`?bench` times play where Elli stands, then tries changes one at a time and shows what each saves. It works in any level and in the regular game. Use it on the device in question, before and after a change that should make the game faster.

## Running it

1. Open the page over **https**, or on the same computer. Safari turns its fast compilers off on plain `http` pages, such as a dev server's address on the local network, and the figures are then of no use. The report says when this has happened.
2. On a phone, turn Low Power Mode off and hold the phone as it is played.
3. Tap **Measure here**, and leave the page as it is until the report shows. A place takes about two minutes. Taps do nothing in play meanwhile.
4. Tap **Copy**, and paste the report where it is needed. Nothing is sent anywhere.

| Address | What it measures |
| --- | --- |
| `?level=ID&bench` | Where the player's save opens, or wherever Elli has walked to since. |
| `?level=ID&bench=CHECKPOINT` | At one of the level's checkpoints, with the rest of the level as it starts. The same each time, so it suits comparing two builds or two phones. |
| `?level=ID&bench=ONE,TWO` | At several checkpoints, one after another, in one report. The page reloads between them. |
| `?bench` | The regular game. Add `&fixtures&mode=scene` for an invented scene without the service. |

A name the level doesn't have shows the ones it has. At a checkpoint opened this way, companions who would have joined by then are missing. To measure with them, play there and use `?bench` alone.

A player's save is read and never changed. What is played with `?bench` in the address isn't kept.

## Reading the report

- **In play** is what the player sees: how long each picture stays before the next. The screen shows a picture only at its own beat, so a device that keeps up shows 16.7 ms whatever is changed, and only the **drawing** column tells the changes apart.
- **The game's code** is all of the game's own work in a frame: play, the physics and handing the picture over. The physics catches up with the time gone by, so slow frames take several steps each.
- **The graphics chip is done** some time after the last drawing call. It is known to within a few ms.
- **Back to back** runs frames without waiting for the screen, with the game's code and as drawing alone. When play takes much longer than whole frames do back to back, the time goes on something neither of them has, such as getting the picture onto the screen.
- **Each change** is weighed against play just before and just after it, so a phone growing warm doesn't count as a loss. The last line says how far play wandered by itself. A smaller saving says nothing.
- **None found here** stands where a change had nothing to act on. The ground and the plants are recognised only in a level with a landscape, so the regular game's grass counts among the plain surfaces and not as plants.
- **The least drawing** is no smooth edges, no shadows, no last touches, plain surfaces and a pixel ratio of 1, all at once. If play is still slow with it, drawing less won't help.

The changes are for measuring only. Some look wrong on purpose, and none is a proposal for the game.

## Which builds have it

The dev server always has it. A build has it only when made with `VANAHALV_BENCH=1`, as for a test site. Any other build has none of its code, which [a test](../../lib/bench/bundle.test.ts) checks.

## Adding a change to try

Add it to `changesFor` in [changes.ts](changes.ts), with a `set` that turns it on and puts everything back. Change what the canvas holds and not the game's own code, so that measuring needs nothing in the game but the three places that let it in: `BENCH` in `App.tsx` and `LevelApp.tsx`, and the composer kept in [drawing.ts](../drawing.ts). The sums and the report are in [src/lib/bench](../../lib/bench/figures.ts), with their tests.
