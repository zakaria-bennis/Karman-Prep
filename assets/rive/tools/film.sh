#!/bin/sh
# tools/film.sh <option folder> <seconds> <out.mp4>: renders the scene headless frame by frame
# (`rive --screenshot`, no sign-in needed) and joins the frames into a 60 fps video, so the motion
# can be watched before the .riv exists. The browser recordings replace these once it does.
set -e
dir=$(mktemp -d)
n=$(( $2 * 60 ))
i=0
while [ $i -lt $n ]; do
  rive "$1/rive" --screenshot="$dir/$(printf %05d $i).png" --advance=$((i + 1)) >/dev/null 2>&1
  i=$((i + 1))
done
ffmpeg -loglevel error -y -framerate 60 -i "$dir/%05d.png" -vf "scale=iw*2:ih*2:flags=lanczos" \
  -c:v libx264 -pix_fmt yuv420p -crf 18 "$3"
rm -r "$dir"
echo "wrote $3"
