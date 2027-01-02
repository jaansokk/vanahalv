#!/bin/bash
# Prepares a host for the analytics service. Needed once, and again when a file in this folder changes.
# Copy the folder to the host and run it there as root, from the account that will deploy:
#   sudo bash vanahalv-analytics-setup/install.sh [address of a proxy in front of the host]
#
# It makes a user without a login for the service, /srv/vanahalv-analytics for the releases, which the
# deploying account may write to, and the settings, where there are none yet. The events go to
# /var/lib/vanahalv-analytics and players' notes to /var/lib/vanahalv-notes, which systemd makes for the
# service. deploy.sh then brings a release and starts it. The web server's routes are not set here.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
name=vanahalv-analytics
site=/srv/$name
settings=/etc/$name.env
units=/etc/systemd/system
front=${1:-}
owner=${SUDO_USER:?Run this with sudo, from the account that will deploy.}

if [ -n "$front" ] && ! python3 -c 'import ipaddress, sys; ipaddress.ip_network(sys.argv[1])' "$front" 2>/dev/null; then
	echo "$front isn't an address." >&2
	exit 1
fi
systemd-analyze verify "$here/$name.service" "$here/$name-restart.service" "$here/$name-restart.path"

if ! getent passwd "$name" >/dev/null; then
	useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$name"
fi
install -d -m 755 -o "$owner" -g "$(id -g "$owner")" "$site" "$site/releases"
if [ ! -e "$site/deployed" ]; then
	install -m 644 -o "$owner" -g "$(id -g "$owner")" /dev/null "$site/deployed"
fi

if [ -e "$settings" ]; then
	echo "Kept the settings in $settings."
else
	install -m 644 "$here/settings.env" "$settings"
	if [ -n "$front" ]; then
		sed -i "s|^ANALYTICS_PROXIES=.*|&,$front|" "$settings"
	fi
fi

install -m 644 "$here/$name.service" "$here/$name-restart.service" "$here/$name-restart.path" "$units/"
systemctl daemon-reload
systemctl enable --quiet "$name.service" "$name-restart.path"
systemctl restart "$name-restart.path"
if [ -e "$site/current" ]; then
	systemctl restart "$name.service"
	echo "Ready, and restarted on $(readlink "$site/current")."
else
	echo "Ready. Now deploy a release: bash deploy/analytics/deploy.sh"
fi
