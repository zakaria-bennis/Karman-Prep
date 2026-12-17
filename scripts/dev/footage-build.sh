#!/usr/bin/env bash
# Cuts the filmed descent behind the site and the portals (founder, 2026-12-08: "option 1", real footage on
# scroll; approved 2026-12-09).
#
#   scripts/dev/footage-build.sh <footage-folder> [out-folder]
#
# <footage-folder> holds the downloaded clips (kept outside the repo; see public/footage/CREDITS.md):
#   nasa/iss_red_camera_2015_1080p.mp4   raw/18307489.mp4   raw/40193250.mp4
#   raw/28499216.mp4                     raw/35327857.mp4
# Writes, per mode (dark, light) and size (desktop 1280x720, phone 540x960), one WebP per frame:
#   <out>/<mode>-<size>/0001.webp ...   and a 1920x1080 master MP4 of each mode beside the footage, to watch.
# Needs ffmpeg (with libx264) and cwebp.
set -euo pipefail

SRC=${1:?footage folder}
OUT=${2:-public/footage}
WORK="$SRC/cuts"
mkdir -p "$WORK" "$OUT"

FPS=24
X="-v error -y"
ENC="-c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -an"

# seg <name> <input> <start> <end> <seconds out> <filters after retime>
seg() {
  local name=$1 in=$2 a=$3 b=$4 d=$5 vf=$6
  ffmpeg $X -ss "$a" -to "$b" -i "$in" \
    -vf "setpts=(PTS-STARTPTS)*$d/($b-$a),fps=$FPS,$vf,setsar=1" -t "$d" $ENC "$WORK/$name.mp4"
}

# A slow push-in: the frame grows from 1x to (1+z)x over d seconds, centred (or pinned top-left with tl).
push() { echo "scale=w='trunc(1920*(1+$1*t/$2)/2)*2':h=-2:eval=frame:flags=lanczos,crop=1920:1080${3:-}"; }

# ---- the shots ----------------------------------------------------------------------------------------
# Space: NASA ISS 4K camera, 2015, the limb over cloud tops (public domain). The top rows of the shot are
# pure black sky, so the frame is extended upward with black and the camera tilts down from open space, the
# Earth only a glowing edge at the foot of the screen, to the cloud tops (eased in and out). Slightly deeper
# and a little less blue.
SPACE_TILT="pad=1920:2160:0:1080:black,crop=1920:1080:0:'236+844*(1-cos(PI*min(t/2.3\,1)))/2'"
seg space "$SRC/nasa/iss_red_camera_2015_1080p.mp4" 113.6 125 2.5 \
  "$SPACE_TILT,$(push 0.35 2.5),eq=gamma=0.9:brightness=-0.03:saturation=0.9"

# Dark mode, the high air: a drone over a golden sea of cloud at sunrise (Pexels 18307489).
# The sun is a clipped white disc in this shot: the highlights are pressed down and warmed, so it glows
# rather than glares (founder, 2026-12-09: soften the very bright sun a little).
SOFT_SUN="curves=r='0/0 0.7/0.7 1/0.93':g='0/0 0.7/0.68 1/0.83':b='0/0 0.7/0.63 1/0.7'"
seg sea_dark "$SRC/raw/18307489.mp4" 0 36 1.9 "$(push 0.35 1.9),eq=gamma=0.95,$SOFT_SUN"

# Light mode, the upper air at dawn: cloud tops under a pale sky (Pexels 40193250). Pinned top-left so the
# few lights far below at the bottom right stay out of the frame.
seg sea_light "$SRC/raw/40193250.mp4" 0 11.3 2.4 \
  "scale=2304:-2,crop=1920:1080:0:0,$(push 0.55 2.4),eq=brightness=0.03:gamma=1.08:saturation=0.95"

# Through the cloud, and out over forest (Pexels 28499216). Stops before the fields show.
CLOUD_DARK="colortemperature=temperature=4300:mix=0.55,eq=brightness=-0.08:gamma=0.88"
seg cloud_dark "$SRC/raw/28499216.mp4" 0 19 1.9 "$(push 0.12 1.9),$CLOUD_DARK"
seg cloud_light "$SRC/raw/28499216.mp4" 0 19 1.9 "$(push 0.12 1.9),eq=brightness=0.02:saturation=1.05"

# The valley (Pexels 35327857): the camera tilts up from the river to level as it settles. A 1440x810
# window, kept left of the village on the right bank, slides from low to high with an ease-out. A band of
# dusk mist lies over the far valley floor, where a small town sits, so nothing man-made shows (founder,
# 2026-12-09; no cleaner valley shot was found among the free ones).
MIST="split[m0][m1];[m1]boxblur=24:2,eq=brightness=0.06:saturation=0.55,format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='235*exp(-pow((Y-640)/70\,2))'[m2];[m0][m2]overlay=format=auto"
TILT="$MIST,crop=1440:810:80:'270*pow(1-min(t/1.4\,1)\,2)',scale=1920:1080:flags=lanczos"
VALLEY_DARK="colortemperature=temperature=3600:mix=0.7,eq=gamma=0.8:brightness=-0.05"
seg valley_dark "$SRC/raw/35327857.mp4" 0 5 1.4 "$TILT,$VALLEY_DARK"
# Light mode stays longer in the valley (founder, 2026-12-09), so its tilt is slower too.
TILT_LIGHT="${TILT//1.4/2.4}"
seg valley_light "$SRC/raw/35327857.mp4" 0 5 2.4 "$TILT_LIGHT,eq=brightness=0.02:gamma=1.04:saturation=1.05"

# ---- the cut: every join hides inside cloud or haze ------------------------------------------------------
# chain <out> <shot> [<transition> <shot>]... : xfade each next shot over the last 0.5 s of what came before.
chain() {
  local o=$1; shift
  local inputs=() graph="" last="0" total n=0 t=0.5
  inputs+=(-i "$WORK/$1.mp4"); total=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/$1.mp4"); shift
  while [ $# -gt 0 ]; do
    local tr=$1 shot=$2; shift 2; n=$((n + 1))
    inputs+=(-i "$WORK/$shot.mp4")
    local off; off=$(echo "$total - $t" | bc -l)
    graph+="[$last][$n]xfade=transition=$tr:duration=$t:offset=$off[v$n];"; last="v$n"
    total=$(echo "$off + $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/$shot.mp4")" | bc -l)
  done
  ffmpeg $X "${inputs[@]}" -filter_complex "${graph%;}" -map "[$last]" $ENC "$WORK/$o.mp4"
}
# Dark: space dissolves into the golden sea, the sea into cloud, the cloud into the valley. (A cut through
# pure white was tried first: in dark mode it flashed.)
chain dark space fade sea_dark fade cloud_dark fade valley_dark
# Light: the upper air through white into cloud (no flash on a light page), then a dissolve into the valley.
chain light sea_light fadewhite cloud_light fade valley_light

# ---- frames ----------------------------------------------------------------------------------------------
for mode in dark light; do
  for size in desktop phone; do
    dir="$OUT/$mode-$size"; rm -rf "$dir"; mkdir -p "$dir" "$WORK/png-$mode-$size"
    if [ $size = desktop ]; then vf="scale=1280:720:flags=lanczos"; q=72; else vf="crop=608:1080,scale=540:960:flags=lanczos"; q=70; fi
    rm -f "$WORK/png-$mode-$size"/*.png
    ffmpeg $X -i "$WORK/$mode.mp4" -vf "$vf" "$WORK/png-$mode-$size/%04d.png"
    for f in "$WORK/png-$mode-$size"/*.png; do
      cwebp -quiet -q $q -m 6 -sharp_yuv "$f" -o "$dir/$(basename "$f" .png).webp"
    done
    echo "$mode-$size: $(ls "$dir" | wc -l | tr -d ' ') frames, $(du -sh "$dir" | cut -f1)"
  done
done

# The page reads the frame counts from here.
printf '{"dark":%d,"light":%d,"width":{"desktop":1280,"phone":540},"height":{"desktop":720,"phone":960}}\n' \
  "$(ls "$OUT/dark-desktop" | wc -l)" "$(ls "$OUT/light-desktop" | wc -l)" > "$OUT/manifest.json"
cat "$OUT/manifest.json"
