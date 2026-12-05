#!/usr/bin/env bash
# Makes the web copies the How-to page streams: public/tutorials/<slug>.mp4 (540×960, small) + <slug>.jpg poster.
# Usage: tools/tutorials/web.sh [folder with the full-size <n>-<slug>.mp4 files]   (default: out/videos)
# Firebase Hosting on the Spark plan allows ~360 MB of downloads a day, so keep these small.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="${1:-$HERE/out/videos}"
WEB="$HERE/../../public/tutorials"
FF="${FFMPEG:-ffmpeg}"
mkdir -p "$WEB"

for f in "$SRC"/[1-6]-*.mp4; do
  slug="$(basename "$f" .mp4)"
  slug="${slug#*-}"
  "$FF" -y -loglevel error -i "$f" -vf "scale=540:960:flags=lanczos,format=yuv420p" \
    -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
    -c:v libx264 -preset slow -crf 28 -tune stillimage -an -movflags +faststart "$WEB/$slug.mp4"
  # The poster is the title card, about 2 seconds in.
  "$FF" -y -loglevel error -ss 2.2 -i "$f" -frames:v 1 -vf "scale=540:960:flags=lanczos" -q:v 5 "$WEB/$slug.jpg"
  echo "$slug.mp4 $(( $(wc -c < "$WEB/$slug.mp4") / 1024 )) KB, poster $(( $(wc -c < "$WEB/$slug.jpg") / 1024 )) KB"
done
