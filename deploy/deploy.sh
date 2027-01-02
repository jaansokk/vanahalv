#!/bin/bash
# Builds the commit that is checked out, and puts the game on https://www.vanahalv.ee/p/.
#   bash deploy/deploy.sh
#
# The commit has to be merged. Up to three releases stay on the host: the one in use, which a link
# points at, and the two uploaded last before it. To go back to one, name it:
#   bash deploy/deploy.sh --back-to <release>
# The host's folder and its Caddyfile come from the landing page's repository, which has the root.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
host=www.vanahalv.ee
site=/srv/vanahalv-game
base=/p/

# Points the link at a release, in one step, so that no visitor meets a page without its files.
use() {
	ssh "$host" "set -e; cd $site; test -f 'releases/$1/index.html'; echo \"Before: \$(readlink current || echo none)\"; ln -sfn 'releases/$1' current.new; mv -T current.new current; echo \"Now: \$(readlink current)\""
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

# With analytics and notes built in. Nobody is asked and nothing is recorded, and no way to leave a note is
# shown, unless the service on the host takes them: see _specs/analytics.md and _specs/notes.md. And without the measuring mode, which is for a test site, whatever the shell has set.
VITE_ANALYTICS=on VITE_NOTES=on VANAHALV_BENCH= VANAHALV_BASE=$base npm run build

COPYFILE_DISABLE=1 tar --no-xattrs -C dist -czf - . | ssh "$host" "set -e; cd $site; rm -rf 'releases/$release.new'; mkdir 'releases/$release.new'; tar -xzf - -C 'releases/$release.new'; chmod -R a+rX 'releases/$release.new'; if [ -e 'releases/$release' ]; then rm -rf 'releases/$release.new'; else mv 'releases/$release.new' 'releases/$release'; fi; touch 'releases/$release'"
use "$release"

# The page and its script, as a player gets them.
page=$(curl -fsS -m 20 "https://$host$base")
script=$(grep -o "${base}assets/index-[^\"]*\.js" <<<"$page" | head -1)
if [ -z "$script" ] || ! grep -qF "$script" dist/index.html || ! curl -fsS -m 60 -o /dev/null "https://$host$script"; then
	echo "https://$host$base doesn't serve $release. Go back with --back-to and the release named under Before." >&2
	exit 1
fi

# Only now the older ones go: all but the one in use and the two uploaded last before it.
ssh "$host" "set -e; cd $site/releases; ls -1t | grep -vxF '$release' | tail -n +3 | while IFS= read -r old; do rm -rf -- \"./\$old\"; echo \"Removed: \$old\"; done"
echo "https://$host$base serves $release."
