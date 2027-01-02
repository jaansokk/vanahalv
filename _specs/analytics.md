# Analytics

The game can record what happens in play, to show where players stop, what they never find and how smoothly the levels run. It is **off** unless three things are so: the game was built with it, the service takes events, and the player has said yes. The public game is built with it, so there the service's setting is the switch.

By the owner's decisions of 31 December 2026:

- The Estonian Literary Museum is responsible for the data, and Jaan Sokk is the contact.
- The museum and the game's makers may read it, as the notice tells the player.
- It is kept for 90 days.
- The wording of the question and of the notice is approved, in both languages. It is in the [catalogue](../src/lib/language/catalogue.ts), under `ask.*`. On 2 January 2027 the owner asked for the notice to mention [notes](notes.md), since a player can now write one. Claude worded that, in both languages, and the owner hasn't seen it yet.

- Collecting on the public site may start once the service is there.

**Not checked yet:** a real phone, with what recording costs its frame rate, and one session through all three levels.

## Asking

A first-time player is asked over the camp, once it is there to be seen. Who comes straight to a level is asked there, and play waits for the answer. The question says what is kept, why, by whom and for how long, and leads to the language settings, to the other language and to the whole notice. Its two answers have the same size.

- **Nothing is recorded, kept or sent before a yes.** The game asks the service whether it takes events, without telling it anything, and asks the player only if it does.
- **Closed without an answer** counts as no. It asks again on the next visit: in a new tab or once the browser has been closed.
- **The answer** is kept on the device under `vanahalv:analytics`. Where a new answer can't be kept, the old one is dropped, so that an old yes never outlives a no, and the next page asks again. Raise `ASKED_VERSION` in [kept.ts](../src/lib/analytics/kept.ts) when more is kept than the question says, and everybody is asked anew.
- **Your play data**, in the menu, shows the notice and the answer so far, and changes it. It is there while the service takes events, and after a yes always, also offline. A no stops recording, empties what waits on the device, and deletes what the dream under way, or the page outside one, has sent. With a dream goes what its page at the camp told of the device before the dream had begun. Where the service can't be reached, the deletion is asked for again every 30 seconds and on later page loads. A yes after that no is sent only once the old is gone. Earlier dreams stay until their 90 days are over. The notice names the contact, and after a yes the ID of the dream or page under way, so that a player can ask for its deletion later.

See [AskFirst.tsx](../src/ui/AskFirst.tsx).

## What is recorded

Events, as they happen. Times and counts are worked out in the report, so a new question can be put to old data. The one exception is frame times, which the device sums up in samples of five seconds.

Each event has a random ID, the dream's random ID or none, a random ID for the page load, its number in that page load, milliseconds since the page load's ID was given, the device's time, the game's commit, and the level with its revision. The dream's ID is the session. Outside a dream the page load is. Nothing links one dream to another: a page that sees one dream left and another begun goes on under a new page load's ID, counted from its own beginning, and the service keeps only the day an event arrived. The device's times stay, so two dreams played one after the other can look it.

| Event | When |
| --- | --- |
| `page` | The page loads: screen, language, touch, system, browser, screen size, and the model where the browser tells it. Chrome and its kin on Android do. iPhones and Firefox don't, so they are told apart by screen size. |
| `dream-began`, `dream-left`, `dream-ended`, `level-began`, `level-ended` | The dream's steps. |
| `begin`, `checkpoint`, `entered`, `moved`, `solved`, `failed`, `returned`, `ended` | The playthrough's, from its [lifecycle](../src/lib/level/lifecycle.ts). `begin` is `joined` when the player says yes after some of it has been played. Nothing from before the yes is told, but where play stands and what holds it. |
| `hold`, `release` | Play stops and goes on: the menu, a hidden page, a failure shown, a staged moment, a book, and loading. |
| `offered`, `acted` | Something Elli could do came within reach, the first time in a page load, and what she did. |
| `arrived`, `staged` | An arrival happened, and a moment was staged, with what set it off: something Elli did, an arrival, a book or what caught her. |
| `frames` | Five seconds of frame times in a location, from its first second and again once a minute has been played there. |
| `lost` | How many events the device had to let go. |

Every value is one of a list, a name the level has, a number within bounds, or yes or no. The phone's model is the only free one, held to 40 plain characters. No name, no typed words and none of Elli's coordinates can be stored. [events.py](../backend/analytics/events.py) is the list, and [events.ts](../src/lib/analytics/events.ts) the game's side of it. A test compares their event names.

[levels.json](../backend/analytics/levels.json) holds each level's names, and which of its interactions, arrivals and moments its shortest way (`through.ts`) goes through. The rest counts as optional. [names.test.ts](../src/lib/analytics/names.test.ts) fails when it is out of date:

```bash
npx vitest run src/lib/analytics/names.test.ts -u
```

## Sending

[recorder.ts](../src/lib/analytics/recorder.ts) keeps what waits in local storage and sends it every 30 seconds, at each checkpoint and ending, and as the page is hidden, at most 100 events at a time. What is on its way already isn't sent again as the page closes. Play never waits for it. What fails is tried again after 1 second, then longer, up to 5 minutes. A later page load sends what an earlier one left. After a week, or past 2,000 events, the oldest are let go, frame samples first.

## The service

[`backend/analytics/`](../backend/analytics/__init__.py) is started apart from the search service, and needs no tales and no model. From `backend/`:

```bash
ANALYTICS_ENABLED=1 ANALYTICS_PATH=analytics/local/events.sqlite uv run python -m analytics
```

It listens on `127.0.0.1:8010`. The same process can take [players' notes](notes.md), which have a switch and a file of their own and don't depend on these settings. Then the game, from the repository's root:

```bash
VITE_ANALYTICS=on npm run dev
```

| Setting | Default | |
| --- | --- | --- |
| `ANALYTICS_ENABLED` | off | Off, no events are taken, and the game records nothing. What `ANALYTICS_PATH` holds from before can still be deleted, and is once its days are over, so keep the service running until then. |
| `ANALYTICS_PATH` | none | The file with the events. The service doesn't start collecting without it. On a server, put it outside the folder of any release, such as `/var/lib/vanahalv-analytics/events.sqlite`: a new release's folder starts empty, and an old one is deleted. Git ignores `backend/analytics/local/`, and the dev server refuses it. Only one process may write to it. |
| `ANALYTICS_DAYS` | 90 | What arrived earlier is deleted at the start and once an hour. Days are counted from midnight UTC, so nothing stays longer. |
| `ANALYTICS_MOST` | 2,000,000 | Events in all. Past it the service answers 503, and the game keeps what waits. |
| `ANALYTICS_PROXIES` | `127.0.0.1` | The proxies believed about a visitor's address. |
| `LIMIT_CALLS_PER_MINUTE` | 120 | Calls from one address, as in the search service. |

To delete a player's data at their request, with the ID they sent, run this on the service's host. It answers how many events went.

```bash
curl -X DELETE http://127.0.0.1:8010/api/analytics/sessions/ID
```

The service neither stores nor logs addresses. It counts calls by them, in memory, for its limit. A web server in front of it may log them, and an address beside the time of a call could tell whose playthrough is whose. So keep these calls out of its log, as the one on vanahalv.ee does. The notice says nothing about addresses.

A build without `VITE_ANALYTICS=on` has none of this and makes no request.

### On vanahalv.ee

[`deploy/analytics/`](../deploy/analytics/) puts the service on the host of [www.vanahalv.ee](https://www.vanahalv.ee/).

- **Once, as root:** copy the folder to the host and run `install.sh` there, with the address of the proxy in front of the host. It makes a user of its own for the service, which also takes the [notes](notes.md#on-vanahalvee), the folder for its releases, the settings in `/etc/vanahalv-analytics.env` and the systemd units. Run it again when a file in the folder changes. It leaves the settings alone.
- **For each release, without `sudo`:** `bash deploy/analytics/deploy.sh`. It takes a merged commit with the Python packages that `uv.lock` names, tries it on the host, switches to it and waits for the service to answer. `--back-to` goes back to an earlier one.
- **The route** is in the web server's settings, in the landing page's repository.
- **The events** are in `/var/lib/vanahalv-analytics/`, which only the service's user can read. No release touches them. A backup of the host would keep them past their 90 days, so leave that folder out of it. The [notes](notes.md#backups) are copied in their own folder.

To switch collection off or on, change `ANALYTICS_ENABLED` in the settings and restart the service:

```bash
sudo systemctl restart vanahalv-analytics
```

Switched off, the game asks nobody and records nothing from the next page on, and the service still deletes what is due.

## The report

```bash
ANALYTICS_PATH=analytics/local/events.sqlite uv run python -m analytics.report
```

`--json` prints it for a program, and `--db` names the file instead. It reads one session at a time, so it can run beside the service on a small server. On vanahalv.ee the release has it as a script:

```bash
ssh -t www.vanahalv.ee sudo -u vanahalv-analytics /srv/vanahalv-analytics/current/report
```

It counts the dreams, with the levels opened outside one, and their devices. A visit to the camp alone isn't counted, since whoever says yes there or comes back after a dream would be counted again. The rest is totals by level:

- how many played and finished, and the last checkpoint and objective of those who stopped. A finished level that is only opened again isn't counted;
- the time between checkpoints, and from each required act to the next save, also at the checkpoint she has already, as medians. *Play s* leaves out every stop. *With scenes s* counts moments and books. A stretch that a reload cut is counted with all its failures, but its time isn't;
- for everything optional: who did it, who got there and didn't, and who never got there. For an interaction, getting there is having been offered it. For an arrival it is having been in its location, which says little of an arrival that waits for something else. For a moment it is getting to anything that has set it off, in anybody's play, so a moment that nobody has set off is unknown for all;
- frames each second by location and device, and the share of frames over 34 ms.
