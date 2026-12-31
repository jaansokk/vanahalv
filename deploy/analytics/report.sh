#!/bin/sh
# Prints the report on what was collected, on the host, as the only user who may read it:
#   ssh -t www.vanahalv.ee sudo -u vanahalv-analytics /srv/vanahalv-analytics/current/report
# With --json it is for a program. Every release has this file, named report.
set -eu
cd "$(dirname "$0")"
set -a
. /etc/vanahalv-analytics.env
set +a
PYTHONPATH="$PWD/packages" PYTHONDONTWRITEBYTECODE=1 exec python3 -m analytics.report "$@"
