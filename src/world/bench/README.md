# Measuring how fast a place runs

`?bench` shows how many finished pictures a second reach the screen, and times two minutes of play while somebody plays. It works in any level and in the regular game. Use it on the device in question, before and after a change that should make the game faster.

## Running it

1. Open the page over **https**, or on the same computer. Safari turns its fast compilers off on plain `http` pages, such as a dev server's address on the local network, and the figures are then of no use. The report says when this has happened.
2. On a phone, turn Low Power Mode off and hold it as it is played. To compare two runs, start both with the phone in the same state.
3. Press **Time two minutes of play** and walk about. Tap **It flickered** whenever it does.
4. Or press **Weigh its parts** and leave the phone alone for two minutes. The picture is drawn without one of its parts at a time, and as it is in between, so the report says what each costs on this very device.
5. When the report shows, tap **Copy** and paste it where it is needed. Nothing is sent anywhere.

| Address | Where play opens |
| --- | --- |
| `?level=ID&bench` | Where the player's save is. |
| `?level=ID&bench=CHECKPOINT` | At one of the level's checkpoints, with the rest of the level as it starts. The same each time, so it suits comparing two builds or two phones. |
| `&solved=ID,ID` | With these solved as well. |
| `&joined` | With everyone who goes with Elli in the level already beside her. |
| `&sharp=1.5` | The same, with the picture drawn at that many points to each of the page's own, and not at the game's 2. To compare. |
| `&cap=30` | The same, with no more than that many pictures a second. A phone that works less warms less, so it may keep its pace for longer. To compare. |
| `&cold` | The same, as on a first visit: no shader is used that the device made before. In WebGPU only. To see how long a first visit takes to open. |
| `&pages=2` | The same, with that many hidden pages making shaders in Safari while the world opens, from 0 to 8, and not the game's own number ([sideBySide.ts](../gpu/sideBySide.ts)). To compare, with `&cold`. |
| `?walk&bench` | The regular game, which is the search walk. Add `&fixtures&mode=scene` for an invented scene without the service. |

A name the level doesn't have shows the ones it has. A player's save is read and never changed. What is played with `?bench` in the address isn't kept.

## Reading the report

- **Open after** is how long the world took to open, from the page's beginning. It also shows beside the buttons, before anything is timed.
- **Finished pictures a second** counts only what has reached the screen, in every ten seconds, so a slowdown shows as it happens.
- **The game's work while the chip draws** is play, the physics and the handing over of the picture after, all done while the graphics chip draws the one before ([pace.ts](../gpu/pace.ts)).
- **The chip draws on after that** is how long the chip alone holds the picture up. Where it is near 0, the game's work takes the longest, and drawing less won't help.
- **The load before this one was cut off** means the page was started anew without being left, as Safari does when a page runs out of memory or its graphics fail. It says how far that load had come.
- **Shaders first made during play** are named with when they came. The chip is held up for each, the first time a device meets it, so there should be none ([standIns.ts](../gpu/standIns.ts)). Those made behind the veil between two scenes of the regular game are only counted: nobody sees a picture wait there. It is a longest wait all the same, and brings the least in ten seconds down.
- **The chip waits** is the time it has nothing to do. Keep it short: an iPhone 16 slows its chip down when it waits for a few ms in every picture, and then draws less than half as many.

## Which builds have it

The dev server always has it. A build has it only when made with `VANAHALV_BENCH=1`, as for a test site. Any other build has none of its code, which [a test](../../lib/bench/bundle.test.ts) checks.
