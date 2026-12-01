#!/bin/bash
# Generate every plate in plates.tsv, or the plates named, with both models.
#
#   OPENAI_API_KEY=... INSPO_DIR=/path/to/landscapes ./generate-all.sh [PLATE ...]
#
# INSPO_DIR holds the Unsplash reference photos. They are not in this repository and
# must never be committed. Each is scaled to 1536 px on the long side into out/refs/,
# which git ignores. Each plate's prompt is prompts/PLATE.txt. Needs macOS for sips.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
models=(gpt-image-2.6-flare gpt-image-2.6-sunburst)
mkdir -p "$here/out/refs"
tail -n +2 "$here/plates.tsv" | while IFS=$'\t' read -r plate _setting refs; do
  if [ $# -gt 0 ] && [[ " $* " != *" $plate "* ]]; then continue; fi
  scaled=()
  for r in $refs; do
    [ -f "$here/out/refs/$r" ] || sips -Z 1536 "$INSPO_DIR/$r" --out "$here/out/refs/$r" >/dev/null
    scaled+=("$here/out/refs/$r")
  done
  for m in "${models[@]}"; do
    "$here/generate.sh" "$m" "$plate-${m##*-}" "$here/prompts/$plate.txt" ${scaled[@]+"${scaled[@]}"}
  done
done
