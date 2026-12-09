#!/bin/bash
# Repaint each scene plate for each time of day, from the plate itself, with one image model.
#
#   OPENAI_API_KEY=... ./generate-times.sh [PLATE.TIME ...]
#
# Each variant is an edit of its plate in ../, so it keeps the plate's composition. Its prompt is
# prompts/times/TIME/PLATE.txt, written by compose-times.py. The result lands in out/PLATE.TIME.jpg,
# which git ignores, and the call's token usage is added to usage.json. Copy a result you keep to
# ../TIME/PLATE.jpg and credit it. With names, only those variants are generated, such as
# lake.night. The dream's night sky has no variants.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
model=gpt-image-2.6-sunburst
times=(early-morning sunrise daytime sunset evening night)
tail -n +2 "$here/plates.tsv" | while IFS=$'\t' read -r plate setting _refs; do
  [ "$setting" = dream ] && continue
  for time in "${times[@]}"; do
    name="$plate.$time"
    if [ $# -gt 0 ] && [[ " $* " != *" $name "* ]]; then continue; fi
    "$here/generate.sh" "$model" "$name" "$here/prompts/times/$time/$plate.txt" "$here/../$plate.jpg" || echo "FAILED $name"
  done
done
