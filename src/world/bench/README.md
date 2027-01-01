# Measuring how fast a place runs

`?bench` shows how many finished pictures a second reach the screen, and times two minutes of play while somebody plays. It works in any level and in the regular game. Use it on the device in question, before and after a change that should make the game faster.

## Running it

1. Open the page over **https**, or on the same computer. Safari turns its fast compilers off on plain `http` pages, such as a dev server's address on the local network, and the figures are then of no use. The report says when this has happened.
2. On a phone, turn Low Power Mode off and hold it as it is played. To compare two runs, start both with the phone in the same state.
3. Press **Time two minutes of play** and walk about. Tap **It flickered** whenever it does.
4. When the report shows, tap **Copy** and paste it where it is needed. Nothing is sent anywhere.

| Address | Where play opens |
| --- | --- |
| `?level=ID&bench` | Where the player's save is. |
| `?level=ID&bench=CHECKPOINT` | At one of the level's checkpoints, with the rest of the level as it starts. The same each time, so it suits comparing two builds or two phones. |
| `&solved=ID,ID` | With these solved as well. |
| `&joined` | With everyone who goes with Elli in the level already beside her. |
| `&late` | With each picture written out only as it is handed over, so the chip waits for that. To compare. |
| `?walk&bench` | The regular game, which is the search walk. Add `&fixtures&mode=scene` for an invented scene without the service. |

A name the level doesn't have shows the ones it has. A player's save is read and never changed. What is played with `?bench` in the address isn't kept.

## Reading the report

- **Finished pictures a second** counts only what has reached the screen, in every ten seconds, so a slowdown shows as it happens.
- **The game's work while the chip draws** is play, the physics and all that moves, worked out for the next picture while the graphics chip draws this one ([pace.ts](../gpu/pace.ts)). **Writing the next picture out** for the chip comes after it, in the same time.
- **The chip draws on after that** is how long the chip alone holds the picture up. Where it is near 0, the game's work and the writing take the longest, and a picture with fewer points won't help.
- **The chip waits** is the time it has nothing to do. Keep it short: an iPhone 16 slows its chip down when it waits for a few ms in every picture, and then draws less than half as many.

## Which builds have it

The dev server always has it. A build has it only when made with `VANAHALV_BENCH=1`, as for a test site. Any other build has none of its code, which [a test](../../lib/bench/bundle.test.ts) checks.
