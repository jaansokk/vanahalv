#!/bin/bash
# Puts the analytics service of the commit that is checked out on the host of https://www.vanahalv.ee.
#   bash deploy/analytics/deploy.sh
#
# The commit has to be merged. A release brings the Python packages that uv.lock names, so the host
# needs only its own python3. Writing to a file there restarts the service, which install.sh sets up.
# Up to three releases stay on the host. To go back to one, name it:
#   bash deploy/analytics/deploy.sh --back-to <release>
# The events and the notes are in folders of their own, and no release touches them.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
host=${VANAHALV_HOST:-www.vanahalv.ee}
site=/srv/vanahalv-analytics

# Points the link at a release in one step, has the service restarted, and waits for it to answer.
# It answers 200 while it collects and 404 while it doesn't, either way as uvicorn. Whether it takes
# notes is another switch, and not asked here.
use() {
	ssh "$host" "RELEASE='$1' SITE='$site' bash -s" <<'HOST'
set -euo pipefail
cd "$SITE"
test -d "releases/$RELEASE/analytics" || { echo "There is no release $RELEASE on the host." >&2; exit 1; }
started() { systemctl show vanahalv-analytics.service -p ExecMainStartTimestampMonotonic --value; }
before=$(started)
echo "Before: $(readlink current || echo none)"
ln -sfn "releases/$RELEASE" current.new
mv -T current.new current
echo "$RELEASE" >deployed
for _ in $(seq 40); do
	sleep 0.5
	[ "$(started)" != "$before" ] || continue
	said=$(python3 - <<'ASK'
import http.client
try:
    call = http.client.HTTPConnection("127.0.0.1", 8010, timeout=2)
    call.request("GET", "/api/analytics")
    reply = call.getresponse()
    print(reply.status if reply.getheader("server") == "uvicorn" else "")
except OSError:
    print("")
ASK
)
	case $said in
	200) echo "Now: $(readlink current), which collects." && exit ;;
	404) echo "Now: $(readlink current), with collection switched off." && exit ;;
	esac
done
echo "The service doesn't answer on $RELEASE. See: sudo journalctl -u vanahalv-analytics -n 50" >&2
exit 1
HOST
}

if [ "${1:-}" = --back-to ]; then
	use "${2:?Name the release to go back to.}"
	exit
fi

if [ -n "$(git status --porcelain)" ]; then
	echo "There are changes that aren't committed. A release has to be a commit." >&2
	exit 1
fi
git fetch -q origin main
if ! git merge-base --is-ancestor HEAD origin/main; then
	echo "This commit isn't merged into main. Its checks run in its pull request, so merge it first." >&2
	exit 1
fi
release=$(git rev-parse --short HEAD)

read -r python machine < <(ssh "$host" "test -w $site/releases || { echo 'Run install.sh on the host first.' >&2; exit 1; }; python3 -c 'import platform, sys; print(\"%d.%d\" % sys.version_info[:2], platform.machine())'")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/release"
git archive HEAD backend | tar -xf - -C "$work/release" --strip-components 1 --exclude 'backend/tests' --exclude 'backend/client'
git show HEAD:deploy/analytics/report.sh >"$work/release/report"
git show HEAD:deploy/analytics/notes.sh >"$work/release/notes"
chmod 755 "$work/release/report" "$work/release/notes"
# The search service's own packages stay behind.
uv export -q --project backend --frozen --no-dev --no-emit-project --prune numpy --prune openpyxl -o "$work/requirements.txt" >/dev/null
uv pip install -q --target "$work/release/packages" --python-version "$python" --python-platform "$machine-manylinux_2_28" --only-binary :all: --require-hashes -r "$work/requirements.txt"

# Tried on the host before anything points at it.
COPYFILE_DISABLE=1 tar --no-xattrs -C "$work/release" -czf - . | ssh "$host" "set -e; cd $site; new='releases/$release.new'; rm -rf \"\$new\"; mkdir \"\$new\"; tar -xzf - -C \"\$new\"; chmod -R a+rX \"\$new\"; (cd \"\$new\" && PYTHONPATH=packages PYTHONDONTWRITEBYTECODE=1 python3 -c 'import analytics.__main__, analytics.report, analytics.notes.__main__') || { rm -rf \"\$new\"; echo 'This release does not start. The one before it goes on.' >&2; exit 1; }; if [ -e 'releases/$release' ]; then rm -rf \"\$new\"; else mv \"\$new\" 'releases/$release'; fi; touch 'releases/$release'"
use "$release"

# Only now the older ones go: all but the one in use and the two uploaded last before it.
ssh "$host" "set -e; cd $site/releases; ls -1t | grep -vxF '$release' | tail -n +3 | while IFS= read -r old; do rm -rf -- \"./\$old\"; echo \"Removed: \$old\"; done"
