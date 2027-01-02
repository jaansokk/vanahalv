#!/bin/sh
# Prints the notes players have left, on the host, as the only user who may read them:
#   ssh -t www.vanahalv.ee sudo -u vanahalv-analytics /srv/vanahalv-analytics/current/notes
# With --json it is for a program, and --delete ID deletes one. Every release has this file, named notes.
set -eu
cd "$(dirname "$0")"
set -a
. /etc/vanahalv-analytics.env
set +a
PYTHONPATH="$PWD/packages" PYTHONDONTWRITEBYTECODE=1 exec python3 -m analytics.notes "$@"
