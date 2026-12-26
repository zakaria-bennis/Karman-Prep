#!/bin/bash
# Making places on a cloud machine (Linux, no Mac needed). Everything large stays in $PLACE_HOME, outside the repository.
#   scripts/dev/places/cloud.sh setup                                       Blender as a Python module, npm packages
#   scripts/dev/places/cloud.sh assets <1k|2k|8k|16k> <id> ...              scans and skies from Poly Haven
#   scripts/dev/places/cloud.sh draw <light> <name> <scene.py> <w> <h> <samples>    one picture: out/<name>.exr, .log, .jpg
#   scripts/dev/places/cloud.sh py <script.py> ...                          any of the place scripts
#   scripts/dev/places/cloud.sh film <place> <out.mp4>                      7 s of day, 7 of evening, from the live page
# The network must allow api.polyhaven.com and dl.polyhaven.org. The guide: prototypes/places/GUIDE.md
set -e -o pipefail
HOME_=${PLACE_HOME:-/tmp/places}
PY=$HOME_/py/bin/python
export PLACE_ASSETS=$HOME_/assets PLACE_KEPT=$HOME_/kept
[ -x /opt/pw-browsers/chromium ] && export PW_CHROME=${PW_CHROME:-/opt/pw-browsers/chromium}
mkdir -p "$HOME_"/{assets,kept,out}
what=$1
shift
case $what in
  setup)
    [ -x "$PY" ] || python3 -m venv "$HOME_/py"
    # the versions the places were drawn with: numpy's random numbers place every tree, so another one grows another land
    "$PY" -m pip install -q bpy==5.3.1 numpy==2.5.5 numba==0.68.1 scipy==1.18.1 pillow==13.0.0 OpenEXR==3.5.5 opencv-python-headless scikit-image rasterio
    [ -d node_modules ] || npm ci --no-audit --no-fund
    "$PY" -c "import bpy, numpy; print('Blender', bpy.app.version_string, 'numpy', numpy.__version__)"
    ;;
  assets) "$PY" -I scripts/dev/places/assets.py "$@" ;;
  py) "$PY" "$@" ;;
  draw)
    to=$HOME_/out/$2
    start=$SECONDS
    "$PY" "$3" "$1" "$to.exr" "$4" "$5" "$6" >"$to.log" 2>&1 || { tail -20 "$to.log"; exit 1; }
    "$PY" scripts/dev/places/peek.py "$to.exr" "$to.jpg" 1 $([ "$1" = day ] && echo 1 || echo 0)
    echo "$to.jpg in $((SECONDS - start)) s"
    ;;
  film)
    frames=$(mktemp -d)
    for light in 1 0; do
      list=()
      for i in $(seq 0 167); do list+=("$(printf 'f%03d' "$i"),$light,$(awk "BEGIN{print 4+$i/24}")"); done
      node scripts/dev/place-look.mjs "$1" "$frames/$light" 1440x900 "${list[@]}" >/dev/null
    done
    ffmpeg -y -loglevel error -framerate 24 -i "$frames/1/f%03d.jpg" -framerate 24 -i "$frames/0/f%03d.jpg" \
      -filter_complex "[0][1]concat=n=2:v=1,scale=960:-2,format=yuv420p" -crf 23 -preset slow -movflags +faststart "$2"
    rm -r "$frames"
    ;;
  *) sed -n 2,9p "$0" && exit 1 ;;
esac
