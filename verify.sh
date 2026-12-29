#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
for f in site/src/*.mjs site/sw.js; do
  [[ -f "$f" ]] && node --check "$f"
done
node --test tests/*.test.mjs
echo "job-application-tracker verify.sh: OK"
