#!/usr/bin/env bash
# Makes the site's music files (public/music/) from the founder's source tracks.
#
# The sources are the 3-minute tracks made on 2026-12-09 (prototypes/descent-bg-2026-12-09/music/*.mp3,
# not in the repo). Each one is cut to its steady part, its last seconds are blended into its first so it
# loops with no seam, it is levelled to about -18 LUFS, and it is written twice, small:
#   <name>.webm  Opus, 48 kb/s (Chrome, Firefox, Edge, newer Safari)
#   <name>.m4a   AAC, 64 kb/s (every Safari, the fallback)
#
# Usage: scripts/music/make-loops.sh <folder with arrival.mp3, day.mp3, night.mp3>
set -euo pipefail
SRC="${1:?folder with the source mp3 files}"
OUT="$(cd "$(dirname "$0")/../.." && pwd)/public/music"
mkdir -p "$OUT"

# name  start  end  blend  gain(dB)
TRACKS=(
  "arrival 0 176 6 0.5"
  "day 2 174 8 -3"
  "night 0 170 8 -4"
)

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

for t in "${TRACKS[@]}"; do
  read -r name s e n g <<<"$t"
  # body runs from the end of the blend to the cut; the head (the first n seconds) is blended over the
  # body's last n seconds, so the file's end flows straight into its start
  ffmpeg -v error -y -ss "$(echo "$s + $n" | bc)" -to "$e" -i "$SRC/$name.mp3" "$TMP/b.wav"
  ffmpeg -v error -y -ss "$s" -to "$(echo "$s + $n" | bc)" -i "$SRC/$name.mp3" "$TMP/h.wav"
  ffmpeg -v error -y -i "$TMP/b.wav" -i "$TMP/h.wav" -filter_complex \
    "[0:a][1:a]acrossfade=d=${n}:c1=qsin:c2=qsin,volume=${g}dB,alimiter=limit=0.89:level=false[o]" \
    -map "[o]" "$TMP/loop.wav"
  ffmpeg -v error -y -i "$TMP/loop.wav" -c:a libopus -b:a 48k -vbr on -application audio \
    -map_metadata -1 "$OUT/$name.webm"
  ffmpeg -v error -y -i "$TMP/loop.wav" -c:a aac -b:a 64k -movflags +faststart -map_metadata -1 \
    "$OUT/$name.m4a"
  echo "$name: $(stat -c %s "$OUT/$name.webm") bytes webm, $(stat -c %s "$OUT/$name.m4a") bytes m4a"
done
