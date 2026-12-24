"""A fall as high as it must be: filmed water at its edge, and from there on gravity.

    python scripts/dev/streams-tallfall.py <film number> <name> <metres> <metres already fallen at the top> <metres wide> [<seed>]

A film of a 2.5 m fall that hangs in a 15 m one comes down in 0.6 s where water needs 1.8, and the cliff looks like a toy.
Here only one line across the filmed fall is used: how much water really crossed it, moment after moment. There it lets go,
as clots, threads and drops. Each falls freely (z = v t + g t t / 2), keeps the small push sideways it left with, is held back a
little by the air the finer it is, and is drawn out by a shutter that is open for a 28th of a second.
What strikes the pool is thrown up again, two or three metres a second, and falls back. So the whole speeds up,
thins, frays and tears as a fall of that height does; nothing is slowed down. Writes PLACE_ASSETS/water/<film>-<name>.mp4:
how much the water hides (first row: the top, last: the foot), for streams-photo.py.
"""
import os
import subprocess
import sys

import cv2
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, map_coordinates

WATER = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "water")
G, FPS, WIDE, TALL, SECONDS, SHUTTER = 9.81, 25, 640, 1400, 13.0, 1 / 28
LINE = {"10008516": (530, 512, 838)}  # the row of the film, and its water's left and right edge there
START = 0.9  # metres a second with which it leaves the edge
# clots, threads, drops: how many leave in a second, half as wide (m), how much each hides, its own push sideways (m/s), held back by the air
KINDS = ((1700, 0.052, 1.0, 0.03, 0.00), (5000, 0.028, 0.8, 0.06, 0.00), (14000, 0.012, 0.42, 0.10, 0.02), (34000, 0.0045, 0.22, 0.20, 0.07))


@njit(cache=True)
def draw(out, x, z, long, half, much):
    """Every piece as the shutter saw it: a soft streak, as long as it fell meanwhile."""
    rows, cols = out.shape
    for i in range(len(x)):
        top, foot = z[i] - long[i], z[i]
        if foot < 0 or top >= rows:
            continue
        h, reach = half[i], 2.2 * half[i]
        size = much[i] / max(long[i], 1.0)
        for r in range(max(0, int(top - 1)), min(rows, int(foot) + 2)):
            t = (r - top) / max(foot - top, 1.0)
            if t < -0.05 or t > 1.05:
                continue
            taper = min(1.0, max(0.0, t) * 1.6) ** 1.8  # a round head, a tail that thins to nothing
            if t > 0.65:
                taper *= max(0.0, 1 - ((t - 0.65) / 0.38) ** 2)
            if taper < 0.002:
                continue
            for c in range(max(0, int(x[i] - reach)), min(cols, int(x[i] + reach) + 2)):
                d = (c - x[i]) / (h * (0.45 + 0.55 * taper))
                out[r, c] += size * taper * np.exp(-d * d)


def main(film, name, metres, above, wide, seed=3):
    row, left, right = LINE[film]
    v = cv2.VideoCapture(f"{WATER}/{film}.mp4")
    rate, crossed = v.get(cv2.CAP_PROP_FPS), []
    while True:
        ok, picture = v.read()
        if not ok:
            break
        crossed.append(picture[row - 2 : row + 3, left:right].astype("f4").mean((0, 2)))
    crossed = np.array(crossed) / 255  # moments x across
    crossed = np.clip((crossed - np.percentile(crossed, 12)) / np.ptp(np.percentile(crossed, [12, 97])), 0.02, 1) ** 1.6
    r = np.random.default_rng(int(seed))
    field = 2.0 * wide  # what is drawn is twice as wide as the water at the edge: room to stray
    per, down = WIDE / field, TALL / metres
    longest = (np.sqrt(START**2 + 2 * G * (above + metres)) - START) / G * 1.12
    span = SECONDS + longest
    if span > len(crossed) / rate:
        raise SystemExit("the film is too short for so high a fall")
    # neighbours leave with much the same push: so ropes form, part and cross
    sways = [gaussian_filter(r.normal(size=(int(span * 30), 160)), k) for k in ((7, 7), (2, 3))]
    sway = sum(s / s.std() * w for s, w in zip(sways, (0.10, 0.07)))
    # it does not leave evenly either: it comes in surges, some lanes thick and others nearly dry
    surge = [gaussian_filter(r.normal(size=(int(span * 60), 200)), k) for k in ((22, 9), (5, 4), (2, 1.5))]
    surge = np.exp(sum(s / s.std() * w for s, w in zip(surge, (0.75, 0.55, 0.35))) - 0.5)
    pieces = []
    for many, half, hides, push, air in KINDS:
        n = int(many * span * 2.2)
        when, u = r.uniform(0, span, n), r.uniform(0, 1, n)
        much = map_coordinates(crossed, [when * rate, u * (crossed.shape[1] - 1)], order=1)
        much = much * map_coordinates(surge, [when * 60, u * 199], order=1, mode="nearest")
        ok = r.uniform(size=n) < much
        when, u = when[ok], u[ok]
        n = len(when)
        side = map_coordinates(sway, [when * 30, u * 159], order=1, mode="nearest") + r.normal(0, push, n) + (u - 0.5) * 0.16
        pieces.append((when, (u - 0.5) * wide, side, half * r.lognormal(0, 0.35, n), hides * r.uniform(0.5, 1.4, n), 1 + air * r.exponential(1, n)))
    n = int(26000 * span)
    born, about = r.uniform(0, span + 1, n), r.normal(0, 0.42, n) * wide
    up, aside, fine = np.abs(r.normal(0, 1.9, n)) + 0.4, r.normal(0, 0.75, n) + about * 0.9, 0.006 * r.lognormal(0, 0.6, n)
    to = f"{WATER}/{film}-{name}.mp4"
    pipe = subprocess.Popen(
        f"ffmpeg -y -v error -f rawvideo -pix_fmt gray -s {WIDE}x{TALL} -r {FPS} -i - -c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p {to}".split(), stdin=subprocess.PIPE
    )
    for k in range(int(SECONDS * FPS)):
        now, thick = longest + k / FPS, np.zeros((TALL, WIDE), "f8")
        for when, x, side, half, hides, held in pieces:
            t = (now - when) / held
            on = (t > 0) & (t < longest)
            t = t[on]
            z = START * t + G * t * t / 2 - above
            fast = (START + G * t) / held[on]
            seen = (z > -0.6) & (z < metres + 0.6)
            draw(thick, (x[on] + side[on] * t)[seen] * per + WIDE / 2, z[seen] * down, (np.maximum(fast * SHUTTER, 1.5 * half[on]) + 0.5 * half[on] * fast / START)[seen] * down,  # its head falls faster than its tail
                 half[on][seen] * per, hides[on][seen] * 26.0)
        t = now - longest + 0.9 - born  # the splash
        z = metres - up * t + G * t * t / 2
        on = (t > 0) & (z < metres + 0.05)
        speed = np.abs(G * t - up)[on]
        draw(thick, (about + aside * t)[on] * per + WIDE / 2, z[on] * down, np.maximum(speed * SHUTTER * down, 5.0), fine[on] * per, np.full(on.sum(), 0.32 * 26.0))
        hidden = 1 - np.exp(-0.44 * thick * np.clip(np.minimum(np.arange(WIDE), np.arange(WIDE)[::-1]) / 70, 0, 1) ** 1.5)
        light = 0.62 * hidden  # streams-photo.py reads light; the file holds what a screen shows
        shown = np.where(light <= 0.0031308, 12.92 * light, 1.055 * np.maximum(light, 1e-6) ** (1 / 2.4) - 0.055)
        pipe.stdin.write((np.clip(shown, 0, 1) * 255 + 0.5).astype("u1").tobytes())
    pipe.stdin.close()
    pipe.wait()
    fall = lambda z: (np.sqrt(START**2 + 2 * G * z) - START) / G  # noqa: E731
    print(f"{to}: {metres} m in {fall(above + metres) - fall(above):.2f} s; hides {hidden.mean():.2f} of its field at the end")


main(sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7]))
