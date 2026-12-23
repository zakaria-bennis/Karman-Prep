"""Turns the river's water pictures (river-scene.py ... film) into the film the site plays (src/lib/places/loop.ts).

    python scripts/dev/river-film.py <day|night> <folder of pictures> <pictures a second> <top row> <height> <brightness>
"""
import glob
import json
import subprocess
import sys

import numpy as np
import OpenEXR

light, folder, rate, first, height, bright = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7])
place = "public/places/river"
info = json.load(open(f"{place}/plate.json"))
files = sorted(glob.glob(f"{folder}/[0-9]*.exr"))
order = files + files[: int(rate) + 1]  # and a second more of the same, for the handover


def light_of(path):
    layers = {k: c.pixels for p in OpenEXR.File(path).parts for k, c in p.channels.items()}
    return next(v for k, v in layers.items() if "Combined" in k and "Noisy" not in k)[..., :3].astype("f4")


h, w = light_of(files[0]).shape[:2]
h -= h % 2
to = subprocess.Popen(
    f"ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgb24 -s {w}x{h} -r {rate} -i - -c:v libx264 -preset veryslow -crf 23 "
    f"-vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 "
    f"-color_trc bt709 -color_range tv -movflags +faststart -an {place}/water-{light}.mp4".split(),
    stdin=subprocess.PIPE,
)
for path in order:
    q = np.sqrt(np.clip(light_of(path)[:h] * bright / info["top"][light], 0, 1))
    to.stdin.write((q * 255 + 0.5).astype("u1").tobytes())
to.stdin.close()
if to.wait():
    raise SystemExit("ffmpeg failed")
info["water"] = {"band": [first / height, (first + h) / height], "seconds": len(files) / rate}
json.dump(info, open(f"{place}/plate.json", "w"))
print(len(files), "pictures", w, h, info["water"])
