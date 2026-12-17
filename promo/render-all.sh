#!/usr/bin/env bash
# Render every frame of the film in parallel: promo/render-all.sh <outdir> <dpr> [workers]
set -euo pipefail
cd "$(dirname "$0")/.."
out=$1; dpr=$2; n=${3:-3}
frames=$(node -e "console.log(Math.round(require('fs').readFileSync('promo/film.js','utf8').match(/DURATION = ([0-9.]+)/)[1]*60))")
mkdir -p "$out"
chunk=$(( (frames + n - 1) / n ))
pids=()
for ((k = 0; k < n; k++)); do
  from=$((k * chunk)); to=$(( (k + 1) * chunk )); (( to > frames )) && to=$frames
  node promo/render.cjs frames "$out" "$dpr" "$from" "$to" > "$out/worker$k.log" 2>&1 &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
echo "rendered $(ls "$out"/f*.jpg | wc -l) of $frames frames"
