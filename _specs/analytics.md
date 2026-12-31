# Analytics

The game can record what happens in play, to show where players stop, what they never find and how smoothly the levels run. It is **off** unless three things are so: the game was built with it, the service takes events, and the player has said yes.

By the owner's decisions of 31 December 2026:

- The Estonian Literary Museum is responsible for the data, and Jaan Sokk is the contact.
- The museum and the game's makers may read it, as the notice tells the player.
- It is kept for 90 days.
- The wording of the question and of the notice is approved, in both languages. It is in the [catalogue](../src/lib/language/catalogue.ts), under `ask.*`.

**Before collecting on the public site:** the museum's approval of asking this way, whether the web server's log keeps visitors' addresses, and a try on a phone.

## Asking

A first-time player is asked over the camp, once it is there to be seen. Who comes straight to a level is asked there, and play waits for the answer. The question says what is kept, why, by whom and for how long, and leads to the language settings, to the other language and to the whole notice. Its two answers have the same size.

- **Nothing is recorded, kept or sent before a yes.** The game asks the service whether it takes events, without telling it anything, and asks the player only if it does.
- **Closed without an answer** counts as no. It asks again on the next visit: in a new tab or once the browser has been closed.
- **The answer** is kept on the device under `vanahalv:analytics`. Raise `ASKED_VERSION` in [kept.ts](../src/lib/analytics/kept.ts) when more is kept than the question says, and everybody is asked anew.
- **Your play data**, in the menu, shows the notice and the answer so far, and changes it. A no stops recording, empties what waits on the device, and deletes what the dream under way, or the page outside one, has sent. Earlier dreams stay until their 90 days are over. The notice names the contact, and after a yes the ID of the dream or page under way, so that a player can ask for its deletion later.

See [AskFirst.tsx](../src/ui/AskFirst.tsx).

## What is recorded

Events, as they happen. Times and counts are worked out in the report, so a new question can be put to old data. The one exception is frame times, which the device sums up in samples of five seconds.

Each event has a random ID, the dream's random ID or none, a random ID for the page load, its number in that page load, milliseconds since the page loaded, the device's time, the game's commit, and the level with its revision. The dream's ID is the session. Outside a dream the page load is. Nothing links one dream to another.

| Event | When |
| --- | --- |
| `page` | The page loads: screen, language, touch, system, browser, screen size, and the model where the browser tells it. Chrome and its kin on Android do. iPhones and Firefox don't, so they are told apart by screen size. |
| `dream-began`, `dream-left`, `dream-ended`, `level-began`, `level-ended` | The dream's steps. |
| `begin`, `checkpoint`, `entered`, `moved`, `solved`, `failed`, `returned`, `ended` | The playthrough's, from its [lifecycle](../src/lib/level/lifecycle.ts). `begin` is `joined` when the player says yes with play under way. |
| `hold`, `release` | Play stops and goes on: the menu, a hidden page, a failure shown, a staged moment, a book, and loading. |
| `offered`, `acted` | Something Elli could do came within reach, the first time in a page load, and what she did. |
| `arrived`, `staged` | An arrival happened, and a moment was staged. |
| `frames` | Five seconds of frame times in a location, from its first second and again once a minute has been played there. |
| `lost` | How many events the device had to let go. |

Every value is one of a list, a name the level has, a number within bounds, or yes or no. The phone's model is the only free one, held to 40 plain characters. No name, no typed words and none of Elli's coordinates can be stored. [events.py](../backend/analytics/events.py) is the list, and [events.ts](../src/lib/analytics/events.ts) the game's side of it. A test compares their event names.

[levels.json](../backend/analytics/levels.json) holds each level's names, and which of its interactions, arrivals and moments its shortest way (`through.ts`) needs. The rest counts as optional. [names.test.ts](../src/lib/analytics/names.test.ts) fails when it is out of date:

```bash
npx vitest run src/lib/analytics/names.test.ts -u
```

## Sending

[recorder.ts](../src/lib/analytics/recorder.ts) keeps what waits in local storage and sends it every 30 seconds and as the page is hidden, at most 100 events at a time. Play never waits for it. What fails is tried again after 1 second, then longer, up to 5 minutes. A later page load sends what an earlier one left. After a week, or past 2,000 events, the oldest are let go, frame samples first.

## The service

[`backend/analytics/`](../backend/analytics/__init__.py) is started apart from the search service, and needs no tales and no model. From `backend/`:

```bash
ANALYTICS_ENABLED=1 uv run python -m analytics
```

It listens on `127.0.0.1:8010`. Then the game, from the repository's root:

```bash
VITE_ANALYTICS=on npm run dev
```

| Setting | Default | |
| --- | --- | --- |
| `ANALYTICS_ENABLED` | off | Off, every call gets 404, and the game asks and sends nothing. |
| `ANALYTICS_PATH` | `backend/analytics/local/events.sqlite` | Git ignores the folder, and the dev server refuses it. |
| `ANALYTICS_DAYS` | 90 | What arrived earlier is deleted at the start and once an hour. |
| `ANALYTICS_MOST` | 2,000,000 | Events in all. Past it the service answers 503, and the game keeps what waits. |
| `ANALYTICS_PROXIES` | `127.0.0.1` | The proxies believed about a visitor's address. |
| `LIMIT_CALLS_PER_MINUTE` | 120 | Calls from one address, as in the search service. |

To delete a player's data at their request, with the ID they sent, run this on the service's host. It answers how many events went.

```bash
curl -X DELETE http://127.0.0.1:8010/api/analytics/sessions/ID
```

The service neither stores nor logs addresses. The web server in front of it may, so check its log before the notice says anything about them.

`VITE_ANALYTICS=on` has to be set in the build that is deployed, and the web server has to pass `/api/analytics` on to the service. Without it the build has none of this and makes no request.

## The report

```bash
uv run python -m analytics.report
```

`--json` prints it for a program, and `--db` reads another file. It has totals only, by level:

- how many played and finished, and the last checkpoint and objective of those who stopped;
- the time between checkpoints, and from each required act to the next checkpoint, as medians. *Play s* leaves out every stop. *With scenes s* counts moments and books. A stretch that a reload cut is counted, but its time isn't;
- for everything optional: who did it, who got there and didn't, and who never got there. For an interaction, getting there is having been offered it. For an arrival it is having been in its location, which says little of an arrival that waits for something else;
- frames each second by location and device, and the share of frames over 34 ms.
