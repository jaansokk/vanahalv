# Notes from players

A player can leave a short note in the game. It is kept by the service that takes the [analytics](analytics.md), and apart from them: with an endpoint, a switch and a file of its own.

By the owner's decisions of 2 January 2027:

- Notes go to the same service and process as the events, through a separate endpoint and into a separate file.
- They are kept for one year. No email is asked for or sent.
- They need no consent to the analytics, because the player chooses to send each one.
- They must never be matchable to anybody's play data. [What is stored](#what-is-stored) says how far that holds.

Notes are [backed up](#backups). The [form's](game-client.md#a-tales-ending) Estonian is a model's draft, which the owner found good enough for now on 2 January 2027.

## In the game

The player can leave a note from a tale's ending, from the full tale and from the menu. A build with `VITE_NOTES=on` asks the service as each page loads whether it takes notes, without telling it anything, and shows the way to the form only after a yes. After a no or no answer it asks again when the menu or an ending opens, at most every 30 seconds.

- **The form tells the player** that the Estonian Literary Museum and the game's makers can read the note, that it is kept for one year, and that where they were in the game, the language, the game's version and the day go along. Change that text when what is sent or stored changes.
- **Nothing is sent before Send is pressed.** Until the service has taken a note, its words stay in the tab's session storage under `vanahalv:note`. Any other answer than `ok` or `copy` counts as not sent, and the form says so.
- **The form can be closed while a note is on its way.** Then a line at the top of the screen says for eight seconds whether it arrived, over whatever the player has gone on to. A form opened again meanwhile says it itself. The page can be left too: the note still goes, and its words wait on the next page in case it didn't get there.
- **The ID** is made for the note, and kept beside its words under `vanahalv:note:sent`. Sending the same words again keeps it, on a later page too, so a note whose answer got lost is kept once. Changed words get a new one.

See [notes.ts](../src/lib/notes/notes.ts), [NoteForm.tsx](../src/ui/NoteForm.tsx) and [NoteNews.tsx](../src/ui/NoteNews.tsx). To try it, start the [service](#settings), and then the game from the repository's root:

```bash
VITE_NOTES=on npm run dev
```

## The endpoint

| Call | Answer |
| --- | --- |
| `GET /api/notes` | 200 `{"on": true, "version": 1, "days": 365}` while notes are taken, and 404 otherwise. The game offers to take a note only after this yes. |
| `POST /api/notes` | 200 `{"result": "ok"}`, or `"copy"` for a note whose ID is there already. That one stays as it first came, so words that were changed need a new ID. |
| | 422 `{"detail": "refused: words, level"}` for what doesn't fit, with the names of the fields and nothing of what was sent. The log gets no more than that either. |
| | 413 for a body over 32 KB. |
| | 429 with `Retry-After`, in seconds, when the address has sent too many. That can be an hour. |
| | 503 with `Retry-After` when the file is full. |

After a 429, a 503 or no answer the game keeps the words and tells the player.

A note is JSON with all of these fields and no other:

| Field | |
| --- | --- |
| `version` | 1 |
| `id` | A random ID that the device makes for this note alone. It must never be a dream's or a page load's. |
| `words` | 1 to 2,000 characters after trimming, counted as Unicode code points. Line ends become line feeds and tabs spaces. Any other control character is dropped, and so is half an emoji, so that one odd character doesn't cost a person their words. |
| `from` | Where the form was opened: `ending`, `tale` or `menu`. |
| `level`, `ending`, `checkpoint` | IDs as the level has them, or null. They are checked by the shape of an ID only. A service older than the game mustn't refuse a note over a level it hasn't heard of. |
| `language` | `en` or `et` |
| `build` | The game's commit, or `dev`. |

[app.py](../backend/analytics/notes/app.py) is the check.

## What is stored

The fields above but for `version`, and the day the note arrived, in UTC. Nothing else: no address, no dream's or page load's ID, no time of day, and no row number that would tell which of a day's notes came first. The service logs no calls, and the web server in front must keep them out of its log too, as with the events.

So nothing in a note names a playthrough. Two things can still point to one:

- **Few players.** Where one recorded playthrough alone fits a note's day, level, ending, checkpoint, language and build, somebody who may read both files can guess that it is the same player.
- **The words.** People may write who they are.

The time the file was last changed is that of the latest note. Only the service's user and root can see it.

## Settings

They are read as the service starts, beside the [analytics' own](analytics.md#the-service). Either feature works with the other switched off.

| Setting | Default | |
| --- | --- | --- |
| `NOTES_ENABLED` | off | Off, no notes are taken. Those in `NOTES_PATH` are still deleted once their days are over, so keep the service running until then. |
| `NOTES_PATH` | none | The file with the notes. The service doesn't take any without it. Keep it outside the folder of any release, and in a folder of its own. It can't be the events' file. |
| `NOTES_DAYS` | 365 | What arrived earlier is deleted at the start and once an hour. Days are counted from midnight UTC, so nothing stays longer. |
| `NOTES_MOST` | 20,000 | Notes in all. Past it the service answers 503. |
| `LIMIT_NOTES_PER_HOUR` | 60 | Notes from one address, refused ones too. It is enough for a class behind one address. |
| `LIMIT_CALLS_PER_MINUTE` | 120 | How often one address may ask whether notes are taken. It is counted apart from the events' calls. |

The proxies believed about an address are `ANALYTICS_PROXIES`, for both. To run it on your own computer, from `backend/`:

```bash
NOTES_ENABLED=1 NOTES_PATH=analytics/local/notes.sqlite uv run python -m analytics
```

## Reading and deleting

```bash
NOTES_PATH=analytics/local/notes.sqlite uv run python -m analytics.notes
```

It prints the notes, the newest day first. `--json` prints them for a program, and `--db` names the file instead. It opens the file only to read it. The words come from strangers, so what a terminal would act on, or what turns the order of letters around, is printed as its code, such as `<U+202E>`. The JSON is plain ASCII.

`--delete ID` deletes one note and prints what it was. It can be used while the service runs, and what it deletes is overwritten in the file. A player who asks for a deletion may not know the ID, so find the note by its day and its words.

On vanahalv.ee the release has the command as a script:

```bash
ssh -t www.vanahalv.ee sudo -u vanahalv-analytics /srv/vanahalv-analytics/current/notes
```

```bash
ssh -t www.vanahalv.ee sudo -u vanahalv-analytics /srv/vanahalv-analytics/current/notes --delete ID
```

## Backups

By the owner's decision of 2 January 2027 notes are backed up. The service copies them itself, once a day, to `copies/notes-YYYY-MM-DD.sqlite` in the folder they are in, and keeps each copy for 30 days. Only the service's user can read that folder.

- **No copy outlives a note's year.** The hourly deletion takes what is past its days out of the copies too.
- **Nor somebody's request.** `--delete` takes the note out of every copy as well, also where the notes themselves no longer have it.
- **They are on the same disk.** So they help where the file is damaged or a note is lost by mistake, and not where the whole host is. A copy elsewhere has to follow the same two rules. Whoever backs up the host as a whole should know that it holds `/var/lib/vanahalv-notes/`, and that the events' folder mustn't be kept.

To go back to a copy, stop the service, put the copy in the place of `notes.sqlite` and start it again:

```bash
ssh -t www.vanahalv.ee 'sudo systemctl stop vanahalv-analytics && sudo -u vanahalv-analytics cp /var/lib/vanahalv-notes/copies/notes-YYYY-MM-DD.sqlite /var/lib/vanahalv-notes/notes.sqlite; sudo systemctl start vanahalv-analytics'
```

See [copies.py](../backend/analytics/notes/copies.py).

## On vanahalv.ee

The service is [set up with the analytics](analytics.md#on-vanahalvee). A host set up before the notes needs these once, **in this order**. The service can't start with notes switched on and no folder for them, and then it takes no events either.

1. Copy `deploy/analytics/` to the host and run `install.sh` again, as root. The unit it puts in gives the service its second folder.
2. Add these lines to `/etc/vanahalv-analytics.env`, which `install.sh` leaves alone:

   ```bash
   NOTES_ENABLED=1
   NOTES_PATH=/var/lib/vanahalv-notes/notes.sqlite
   ```

3. Deploy a release that has the notes, with `bash deploy/analytics/deploy.sh`. It restarts the service with the new settings.
4. Send `/api/notes` to the service in the web server's settings, and keep those calls out of its log. They are in the landing page's repository.

To switch notes off or on later, change `NOTES_ENABLED` and run `sudo systemctl restart vanahalv-analytics`. An earlier release that knows no notes takes none, and deletes none either.
