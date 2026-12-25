"""Real filmed surf for a coast (the founder, December 23: "Yes, use real film."): takes the strip of sea out of a clip
from a camera that stood still, levels its horizon, and closes it into a loop with no jump and no dissolve.

    curl -L -o clip.mp4 https://www.pexels.com/download/video/855987/
    python scripts/dev/coasts-surf.py clip.mp4 <out folder> <top> <bottom> <horizon left> <horizon right> [seconds] [begin]
    python scripts/dev/coasts-surf.py clip.mp4 /tmp/surf 660 960 673 695

`begin`: the second that becomes the first picture, which is also the still.
`top`, `bottom`: the rows of the clip to keep; `horizon left`, `right`: its row at both edges. Waves never repeat, so the
end is joined to the beginning patch by patch: for a few seconds both takes run, and every patch of water changes over
at its own moment, when the two look most alike there, mostly in the quiet between two waves.
Writes <out>/0000.png ... and prints where the join was made.
"""
import os
import subprocess
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d

clip, out, top, bottom, left, right = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7])
FPS, OVER = 25, 5.0  # pictures a second; how long the two takes run side by side
os.makedirs(out, exist_ok=True)
w, h = map(int, subprocess.check_output(f"ffprobe -v error -select_streams v -show_entries stream=width,height -of csv=p=0 {clip}".split()).decode().strip().split(",")[:2])
raw = subprocess.run(f"ffmpeg -v error -i {clip} -r {FPS} -f rawvideo -pix_fmt rgb24 -".split() + [], stdout=subprocess.PIPE, check=True).stdout
film = np.frombuffer(raw, "u1").reshape(-1, h, w, 3)
turn = np.array([[1, 0, 0], [(left - right) / w, 1, (right - left) / 2]], "f4")  # a shear is a turn, this small
level = lambda n: cv2.warpAffine(film[n], turn, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)[int(top) : int(bottom)]  # noqa: E731
small = np.stack([cv2.resize(level(n), (w // 8, int(bottom - top) // 3), interpolation=cv2.INTER_AREA).astype("f4").mean(-1) for n in range(len(film))])
over = int(OVER * FPS)
lengths = [float(sys.argv[7])] if len(sys.argv) > 7 else np.arange(15, 25.1, 0.4)
begin = int(float(sys.argv[8]) * FPS) if len(sys.argv) > 8 else 0
best = (1e9,)
for seconds in lengths:
    long = int(seconds * FPS)
    for start in range(0, len(film) - long - over, 5):
        apart = np.abs(small[start : start + over : 5] - small[start + long : start + long + over : 5])
        score = float(np.percentile(apart.min(0), 90) + apart.min(0).mean())
        best = min(best, (score, start, long))
score, start, long = best
apart = (small[start : start + over] - small[start + long : start + long + over]) ** 2
apart = np.stack([gaussian_filter(a, (1.5, 5)) for a in apart])  # a patch changes as one
apart = gaussian_filter1d(apart, 3, axis=0)
edge = 6
when = apart[edge:-edge].argmin(0).astype("f4") + edge
when = gaussian_filter(when, (1.0, 3.0))
when = cv2.resize(when, (w, int(bottom - top)), interpolation=cv2.INTER_CUBIC)[..., None]
for n in range(long):
    c = level(start + n)
    if n < over:
        share = np.clip((n - when) / 5 + 0.5, 0, 1)  # a fifth of a second, for each patch at its own time
        c = (c * share + level(start + long + n) * (1 - share) + 0.5).clip(0, 255).astype("u1")
    cv2.imwrite(f"{out}/{(n - begin) % long:04d}.png", c[..., ::-1])
print(f"{long / FPS} s from {start / FPS} s, unlike by {score:.1f}; {long} pictures, {w} x {int(bottom - top)}")
