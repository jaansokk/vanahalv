#!/bin/bash
# Generate one backdrop with the OpenAI image API.
#
#   OPENAI_API_KEY=... ./generate.sh MODEL NAME PROMPT_FILE [REF.jpg ...]
#
# With reference photos it calls the image edits endpoint, and the photos serve as
# inspiration. Without any it calls the generations endpoint, from the prompt alone.
# The result and the API response land in out/, which git ignores, and the call's
# token usage is added to usage.json. Copy a result you keep to ../ and credit it.
set -euo pipefail
model=$1; name=$2; prompt=$3; shift 3
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$here/out"
if [ $# -gt 0 ]; then
  args=()
  for r in "$@"; do args+=(-F "image[]=@$r"); done
  curl -s https://api.openai.com/v1/images/edits \
    -H "Authorization: Bearer $OPENAI_API_KEY" \
    --form-string "model=$model" "${args[@]}" \
    --form-string "prompt=$(cat "$prompt")" \
    --form-string "size=1536x1024" --form-string "quality=medium" \
    --form-string "output_format=jpeg" --form-string "n=1" \
    -o "$here/out/$name.json"
else
  python3 -I -c 'import json, sys; print(json.dumps({"model": sys.argv[1], "prompt": open(sys.argv[2]).read(),
    "size": "1536x1024", "quality": "medium", "output_format": "jpeg", "n": 1}))' "$model" "$prompt" |
  curl -s https://api.openai.com/v1/images/generations \
    -H "Authorization: Bearer $OPENAI_API_KEY" -H "Content-Type: application/json" \
    --data-binary @- -o "$here/out/$name.json"
fi
python3 -I - "$here/out/$name.json" "$here/out/$name.jpg" "$here/usage.json" "$name" <<'PY'
import json, os, sys, base64
response, image, usage_file, name = sys.argv[1:]
d = json.load(open(response))
if "data" not in d:
    print("ERROR", name, json.dumps(d.get("error", d))[:400]); sys.exit(1)
open(image, "wb").write(base64.b64decode(d["data"][0]["b64_json"]))
usage = json.load(open(usage_file)) if os.path.exists(usage_file) else {}
usage[name] = {"usage": d.get("usage"), "created": d.get("created")}
json.dump(dict(sorted(usage.items())), open(usage_file, "w"), indent=2)
open(usage_file, "a").write("\n")
print("ok", image, "usage:", json.dumps(d.get("usage")))
PY
