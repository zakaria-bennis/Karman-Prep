"""A real fall made as high as it must be: filmed water, carried down by gravity.

    python scripts/dev/streams-tallfall.py <film number> <name> <metres> [<metres already fallen at the top>]

A film of a 2.5 m fall that hangs in a 15 m one comes down in 0.6 s where water needs 1.8, and the cliff looks like a toy.
Here only three lines across the filmed fall are used, moment after moment: what really crossed them. Each such slice then
falls freely (t = sqrt(2 z / g)), so it speeds up, is drawn out and thins as in a fall of that height; lower down the slices of
the lower lines take over, so the water also changes as it falls. Writes PLACE_ASSETS/water/<film>-<name>.mp4, whose first
row is the top and whose last the foot, for streams-photo.py. Nothing is slowed down.
"""
import os
import subprocess
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

WATER = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "water")
G, FPS, WIDE, TALL, SECONDS = 9.81, 25, 420, 1300, 13.0
# the lines: which row of the film, its water's left and right edge there, and seconds since the first of them
LINES = {"10008516": [(530, 512, 838, 0.0), (700, 508, 824, 0.121), (850, 494, 812, 0.195)]}
START = 0.9  # metres a second with which it leaves the edge


def fall_time(z):
    return (np.sqrt(START**2 + 2 * G * z) - START) / G


def main(film, name, metres, above=0.0):
    v = cv2.VideoCapture(f"{WATER}/{film}.mp4")
    rate, slices = v.get(cv2.CAP_PROP_FPS), [[] for _ in LINES[film]]
    while True:
        ok, picture = v.read()
        if not ok:
            break
        for (row, left, right, _), out in zip(LINES[film], slices):
            band = picture[row - 3 : row + 4, left:right].astype("f4").mean(0)
            out.append(cv2.resize(band[None], (WIDE, 1), interpolation=cv2.INTER_AREA)[0])
    slices = [np.array(x) for x in slices]  # moments x across x colour
    r = np.random.default_rng(3)
    down = np.linspace(0, metres, TALL)
    late = fall_time(above + down) - fall_time(above)
    # no two threads fall quite alike: the air holds some of them back
    lanes = gaussian_filter(r.normal(size=(1, WIDE)), (0, 26))
    lanes = 1 + 0.022 * (lanes / lanes.std() + 0.4) * np.clip((above + down[:, None]) / 8, 0, 1)
    late = late[:, None] * lanes
    share = np.stack([np.interp(down, [0, metres * 0.45, metres], w) for w in ((1, 0, 0), (0, 1, 0), (0, 0, 1))])[..., None]
    xs = np.broadcast_to(np.arange(WIDE, dtype="f4"), late.shape)
    first = float(late.max()) + 0.3
    if first + SECONDS > len(slices[0]) / rate - 0.3:
        raise SystemExit("the film is too short for so high a fall")
    thin = np.clip((above + down) / 18, 0, 1)[:, None]
    to = f"{WATER}/{film}-{name}.mp4"
    pipe = subprocess.Popen(
        f"ffmpeg -y -v error -f rawvideo -pix_fmt bgr24 -s {WIDE}x{TALL} -r {FPS} -i - -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p {to}".split(), stdin=subprocess.PIPE
    )
    for k in range(int(SECONDS * FPS)):
        picture = 0
        for (_, _, _, since), slice_, much in zip(LINES[film], slices, share):
            when = (first + k / FPS - late + since) * rate
            picture = picture + much[..., None] * np.stack([map_coordinates(slice_[..., c], [when, xs], order=1, mode="nearest") for c in range(3)], -1)
        level = picture.min(-1) / 255
        # as it is drawn out it tears: what was thin lets the rock show, what was thick holds together
        torn = np.clip(1 - thin * np.clip((0.60 - level) / 0.35, 0, 1), 0.05, 1)
        pipe.stdin.write(np.clip(picture * torn[..., None], 0, 255).astype("u1").tobytes())
    pipe.stdin.close()
    pipe.wait()
    print(f"{to}: {metres} m in {fall_time(above + metres) - fall_time(above):.2f} s")


main(sys.argv[1], sys.argv[2], *map(float, sys.argv[3:5]))
