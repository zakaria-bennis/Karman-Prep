#!/usr/bin/env bash
# Cuts the filmed descent behind the site and the portals (founder, 2026-12-08: "option 1", real footage on
# scroll; approved 2026-12-09). Re-cut 2026-12-09 afternoon (founder: "very fluid and not dissolve from one
# to another... actually appear like a video"): each shot plays at close to its own speed, about three times
# the frames of the first cut, and no shot dissolves into the next. Every join passes through cloud: the
# camera pushes into it, a haze thickens, and the next shot comes out of the same haze, still in cloud. The
# haze never covers the picture: real cloud moves under it on every frame.
#
#   scripts/dev/footage-build.sh <footage-folder> [out-folder]
#
# <footage-folder> holds the downloaded clips (kept outside the repo; see public/footage/CREDITS.md):
#   nasa/iss_red_camera_2015_1080p.mp4   raw/18307489.mp4   raw/40193250.mp4
#   raw/28499216.mp4                     raw/35327857.mp4
# Writes, per mode (dark, light) and size (desktop 1280x720, phone 540x960), one WebP per frame:
#   <out>/<CUT>/<mode>-<size>/0001.webp ...   and a 1920x1080 master MP4 of each mode beside the footage.
# The frames live in a folder named for the cut (CUT), so a visitor's cached frames from an older cut are
# never mixed with this one's. Needs ffmpeg (with libx264) and cwebp.
set -euo pipefail
SRC=${1:?footage folder}
OUT=${2:-public/footage}
CUT=film-2
WORK="$SRC/cuts"
mkdir -p "$WORK" "$OUT"
FPS=24
X="-v error -y"
ENC="-c:v libx264 -crf 12 -preset slow -pix_fmt yuv420p -an"

# seg <name> <input> <start> <end> <frames out> <filters after retime>
seg() {
  local name=$1 in=$2 a=$3 b=$4 n=$5 vf=$6
  local d; d=$(echo "$n / $FPS" | bc -l)
  ffmpeg $X -ss "$a" -to "$b" -i "$in" -map 0:v:0 \
    -vf "setpts=(PTS-STARTPTS)*$d/($b-$a),fps=$FPS,$vf,setsar=1" -frames:v "$n" $ENC "$WORK/$name.mp4"
}
# The camera moves in: the frame grows from 1x by z over the shot, and by e more over its last f seconds
# (flying into the cloud at a join), anchored at (ax, ay) as shares of the spare width and height; and, coming
# out of a join, it starts o bigger, close in on the cloud, and settles over the first g seconds.
push() {
  local z=$1 d=$2 e=${3:-0} f=${4:-1} ax=${5:-0.5} ay=${6:-0.5} o=${7:-0} g=${8:-1}
  local k="(1+$z*t/$d+$e*pow(max(0\,(t-($d-$f))/$f)\,2)+$o*pow(max(0\,1-t/$g)\,2))"
  echo "scale=w='trunc(1920*$k/2)*2':h=-2:eval=frame:flags=lanczos,crop=1920:1080:'(iw-1920)*$ax':'(ih-1080)*$ay'"
}
# halfway between two colours (0xRRGGBB): a join's haze takes its colour from the two shots it sits between
mix() {
  printf '0x%02x%02x%02x' $(( (0x${1:2:2} + 0x${2:2:2}) / 2 )) $(( (0x${1:4:2} + 0x${2:4:2}) / 2 )) $(( (0x${1:6:2} + 0x${2:6:2}) / 2 ))
}
# The mean colour of one frame of a rendered shot (first or last), as 0xRRGGBB.
colour() {
  local at="-ss 0"
  [ "$2" = last ] && at="-sseof -0.05"
  echo "0x$(ffmpeg -v error $at -i "$WORK/$1.mp4" -frames:v 1 -vf "scale=1:1:flags=area" \
    -f rawvideo -pix_fmt rgb24 - | xxd -p)"
}
# fog <shot> <colour> <in: seconds at the start coming out of it> <out: seconds at the end going into it>
# A haze thickens as the camera enters a cloud (lowest part first, the cloud rising into view) and clears as
# it leaves (lowest part first, the ground showing). Eased. At its thickest, on the frame either side of a
# join, it is still only HAZE of the way to its colour: the cloud's own texture shows through and moves on
# every frame, so the screen is never one flat colour.
HAZE=0.6
fog() {
  local name=$1 c=$2 fin=$3 fout=$4
  local n d last
  n=$(ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$WORK/$name.mp4" | head -1)
  d=$(echo "$n / $FPS + 1" | bc -l)
  last=$(echo "($n - 1) / $FPS" | bc -l)
  local kin="0" kout="0"
  if [ "$fin" != 0 ]; then
    kin="pow(st(0\,clip(1-T/$fin\,0\,1))*ld(0)*(3-2*ld(0))\,1+1.4*Y/H)"
  fi
  if [ "$fout" != 0 ]; then
    kout="pow(st(1\,clip((T-($last-$fout))/$fout\,0\,1))*ld(1)*(3-2*ld(1))\,1+0.9*(1-Y/H))"
  fi
  ffmpeg $X -i "$WORK/$name.mp4" -filter_complex \
    "[0:v]format=yuv444p[v];color=c=$c:s=1920x1080:r=$FPS:d=$d,format=yuv444p[c];[v][c]blend=shortest=1:all_expr='A+(B-A)*$HAZE*max($kin\,$kout)'" \
    $ENC "$WORK/$name-fog.mp4"
}

# ---- the shots ----------------------------------------------------------------------------------------
# The frame counts keep the first part of each film (space, the upper air) at the same share of the descent
# as the first cut, so the guided forms' resting points (HELLO_AT, BRIGHT_FROM, RESERVE_GAP_AT) land on the
# same pictures. The cloud is short: inside it the picture is mostly one grey. Dark 480 = space 192, sea
# 130, cloud 40, valley 118; light 325 = air 125, cloud 50, valley 150. No shot is slowed below its own
# speed, so no frame repeats.
#
# Space: NASA ISS 4K camera, 2015, the limb over cloud tops (public domain). The top rows of the shot are
# pure black sky, so the frame is extended upward with black and the camera tilts down from open space, the
# Earth only a glowing edge at the foot of the screen, to the cloud tops (eased in and out, ending where the
# first cut's tilt ended, at 37% of the descent). Then it flies into the cloud tops. Slightly deeper and a
# little less blue. Played at 1.4 times its speed.
SPACE_TILT="pad=1920:2160:0:1080:black,crop=1920:1080:0:'236+844*(1-cos(PI*min(t/7.36\,1)))/2'"
seg space "$SRC/nasa/iss_red_camera_2015_1080p.mp4" 113.6 125 192 \
  "$SPACE_TILT,$(push 0.3 8 0.6 1),eq=gamma=0.9:brightness=-0.03:saturation=0.9"
# Dark mode, the high air: a drone over a golden sea of cloud at sunrise (Pexels 18307489), at 3.2 times its
# speed, then down into the cloud below the sun. The sun is a clipped white disc in this shot: the
# highlights are pressed down and warmed, so it glows rather than glares (founder, 2026-12-09).
SOFT_SUN="curves=r='0/0 0.7/0.7 1/0.93':g='0/0 0.7/0.68 1/0.83':b='0/0 0.7/0.63 1/0.7'"
seg sea_dark "$SRC/raw/18307489.mp4" 14 28 130 "$(push 0.25 5.42 0.9 1.1 0.5 0.8 0.7 1.4),eq=gamma=0.95,$SOFT_SUN"
# Light mode, the upper air at dawn: cloud tops under a pale sky (Pexels 40193250), at 2.2 times its speed.
# Pinned top-left so the few lights far below at the bottom right stay out of the frame, then down into the
# cloud tops.
seg sea_light "$SRC/raw/40193250.mp4" 0 11.3 125 \
  "scale=2304:-2,crop=1920:1080:0:0,$(push 0.45 5.21 0.9 1.2 0.4 0.75),eq=brightness=0.03:gamma=1.08:saturation=0.95"
# Through the cloud (Pexels 28499216): its wisps, with the dark tops of the forest showing under its base
# (8.5 to 13.5 s: before that the clip is one flat grey, and after it the cloud thins over terraced fields).
# The cloud moves and the ridges show through it on every frame, so the join never rests on a blank screen.
CLOUD_DARK="colortemperature=temperature=4300:mix=0.55,eq=brightness=-0.08:gamma=0.88"
seg cloud_dark "$SRC/raw/28499216.mp4" 8.5 13.5 40 "$(push 0.1 1.67),$CLOUD_DARK"
seg cloud_light "$SRC/raw/28499216.mp4" 8.5 13.5 50 "$(push 0.1 2.08),eq=brightness=0.02:saturation=1.05"
# The valley (Pexels 35327857): out of the cloud's base, the camera tilts up from the river to level as it
# settles. A 1440x810 window, kept left of the village on the right bank, slides from low to high with an
# ease-out. A band of dusk mist lies over the far valley floor, where a small town sits, so nothing man-made
# shows (founder, 2026-12-09; no cleaner valley shot was found among the free ones). The same five seconds
# of the shot as the first cut, so its last frame, the portals' resting picture, is unchanged.
MIST="split[m0][m1];[m1]boxblur=24:2,eq=brightness=0.06:saturation=0.55,format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='235*exp(-pow((Y-640)/70\,2))'[m2];[m0][m2]overlay=format=auto"
TILT="$MIST,crop=1440:810:80:'270*pow(1-min(t/4.2\,1)\,2)',scale=1920:1080:flags=lanczos"
VALLEY_DARK="colortemperature=temperature=3600:mix=0.7,eq=gamma=0.8:brightness=-0.05"
seg valley_dark "$SRC/raw/35327857.mp4" 0 5 118 "$TILT,$VALLEY_DARK"
# Light mode stays longer in the valley (founder, 2026-12-09), so its tilt is slower too.
TILT_LIGHT="${TILT//4.2/5.3}"
seg valley_light "$SRC/raw/35327857.mp4" 0 5 150 "$TILT_LIGHT,eq=brightness=0.02:gamma=1.04:saturation=1.05"

# ---- the joins: each one inside cloud -------------------------------------------------------------------
# Dark: space flies into the cloud tops and comes out over the golden sea (through the sea's own cloud
# colour, darker than white so the dark page never flashes); the sea dives into the cloud below it; the
# cloud's base clears over the valley.
# Each side of a join is about half a second, and its haze is halfway between the two shots' own colours.
# The sea starts close in on its cloud and settles, so the first frames out of the join are cloud too.
J1=$(mix "$(colour space last)" "$(colour sea_dark first)")
J2=$(mix "$(colour sea_dark last)" "$(colour cloud_dark first)")
J3=$(mix "$(colour cloud_dark last)" "$(colour valley_dark first)")
fog space "$J1" 0 0.6
fog sea_dark "$J1" 0.5 0
fog sea_dark-fog "$J2" 0 0.6 && mv "$WORK/sea_dark-fog-fog.mp4" "$WORK/sea_dark-fog.mp4"
fog cloud_dark "$J2" 0.4 0
fog cloud_dark-fog "$J3" 0 0.5 && mv "$WORK/cloud_dark-fog-fog.mp4" "$WORK/cloud_dark-fog.mp4"
fog valley_dark "$J3" 0.9 0
# Light: the upper air dives into the cloud tops and comes out under the cloud; its base clears over the
# valley.
J1=$(mix "$(colour sea_light last)" "$(colour cloud_light first)")
J2=$(mix "$(colour cloud_light last)" "$(colour valley_light first)")
fog sea_light "$J1" 0 0.7
fog cloud_light "$J1" 0.4 0
fog cloud_light-fog "$J2" 0 0.5 && mv "$WORK/cloud_light-fog-fog.mp4" "$WORK/cloud_light-fog.mp4"
fog valley_light "$J2" 1 0

# join <out> <shot>... : the shots end to end, with no transition
join() {
  local o=$1; shift
  local inputs=() graph="" n=0
  for s in "$@"; do inputs+=(-i "$WORK/$s-fog.mp4"); graph+="[$n:v]"; n=$((n + 1)); done
  ffmpeg $X "${inputs[@]}" -filter_complex "${graph}concat=n=$n:v=1:a=0[v]" -map "[v]" $ENC "$WORK/$o.mp4"
}
join dark space sea_dark cloud_dark valley_dark
join light sea_light cloud_light valley_light

# ---- frames ----------------------------------------------------------------------------------------------
rm -rf "$OUT"/dark-desktop "$OUT"/dark-phone "$OUT"/light-desktop "$OUT"/light-phone "$OUT/$CUT"
for mode in dark light; do
  for size in desktop phone; do
    dir="$OUT/$CUT/$mode-$size"; png="$WORK/png-$mode-$size"; mkdir -p "$dir" "$png"
    if [ $size = desktop ]; then vf="scale=1280:720:flags=lanczos"; q=72; else vf="crop=608:1080,scale=540:960:flags=lanczos"; q=74; fi
    rm -f "$png"/*.png
    ffmpeg $X -i "$WORK/$mode.mp4" -vf "$vf" "$png/%04d.png"
    ls "$png"/*.png | xargs -P 4 -I{} sh -c 'cwebp -quiet -q '"$q"' -m 6 -sharp_yuv "$1" -o "'"$dir"'/$(basename "$1" .png).webp"' _ {}
    echo "$mode-$size: $(ls "$dir" | wc -l | tr -d ' ') frames, $(du -sh "$dir" | cut -f1)"
  done
done
# The page reads the cut, the frame counts and the sizes from here.
printf '{"cut":"%s","dark":%d,"light":%d,"width":{"desktop":1280,"phone":540},"height":{"desktop":720,"phone":960}}\n' \
  "$CUT" "$(ls "$OUT/$CUT/dark-desktop" | wc -l)" "$(ls "$OUT/$CUT/light-desktop" | wc -l)" > "$OUT/manifest.json"
cat "$OUT/manifest.json"
# and the home page's tiny inlined first picture, from the new frames
node scripts/dev/footage-placeholders.mjs
