"""What players do in the 3D game, stored as it happens, for those who said yes to it.

- ``events`` holds the list of events the game may send, and checks each against it.
- ``store`` keeps them in SQLite, one row for each event, for as many days as agreed.
- ``app`` takes them in, and is started by ``python -m analytics``.
- ``report`` works out times and counts from the rows. Nothing but a frame sample arrives summed up.
- ``notes`` takes the short notes players write, and keeps them in a file of their own, apart from all this.
- ``levels.json`` names what each level has, written from the levels by the game's own tests.
"""
