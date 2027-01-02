"""Short notes that players write in the 3D game, each sent because its writer chose to.

They are taken by the same service as the events, and kept apart from them: a switch, a file and limits
of their own, and nothing in a note that names a dream, a page load or an address.

- ``app`` takes them in, for ``analytics.app`` to put beside its own routes.
- ``store`` keeps them in SQLite for as many days as agreed.
- ``python -m analytics.notes`` prints them, and deletes one when somebody asks for it.
"""
