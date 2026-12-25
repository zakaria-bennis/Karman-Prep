"""Takes two level lines out of the poppy hills' packed pictures (the edges of an aerial photograph laid on the land), so
that the hills need no new drawing. Run it once after plate.py, then sky.py and place-stills.mjs.

    scripts/dev/places/cloud.sh py scripts/dev/poppies-mend.py
"""
import cv2
import numpy as np
from PIL import Image

FOLDER = "public/places/poppies"
LINES = ((1500, 2560, 789, 5), (1780, 2440, 777, 5))  # from, to, about which row, how far it strays: in points of the picture
REACH = 16  # rows over which a step is spread, on either side


def path(edge):
    """The row of the strongest unbroken line through a strip."""
    cost = edge.max() - edge
    for x in range(1, cost.shape[1]):
        before = np.pad(cost[:, x - 1], 1, constant_values=1e9)
        cost[:, x] += np.minimum(np.minimum(before[:-2], before[2:]) + 0.02, before[1:-1])
    rows = [int(cost[:, -1].argmin())]
    for x in range(cost.shape[1] - 1, 0, -1):
        y = rows[-1]
        near = [k for k in (y - 1, y, y + 1) if 0 <= k < cost.shape[0]]
        rows.append(min(near, key=lambda k: cost[k, x - 1] + 0.02 * (k != y)))
    return np.array(rows[::-1])


def mend(picture):
    c = np.log(picture.astype("f4") + 4)
    for left, right, row, stray in LINES:
        part = cv2.GaussianBlur(c[:, left:right], (0, 0), sigmaX=10, sigmaY=0.6)
        above = np.arange(row - stray, row + stray + 1)
        edge = np.stack([np.abs(part[y + 1 : y + 3].mean(0) - part[y - 2 : y].mean(0)).mean(-1) for y in above])
        line = np.round(cv2.GaussianBlur((path(edge) + row - stray)[None].astype("f4"), (0, 0), 6)[0]).astype(int)
        x = np.arange(right - left)
        side = lambda rows: np.mean([c[line + k, left + x] for k in rows], 0)
        step = cv2.GaussianBlur((side(range(2, 6)) - side(range(-5, -1)))[None], (0, 0), sigmaX=9, sigmaY=0.01)[0]
        ends = np.clip(np.minimum(x + 1, right - left - x if right < c.shape[1] else 1e9) / 60, 0, 1)[:, None]
        for k in range(-REACH, REACH + 1):
            share = 0.5 * (1 - abs(k) / REACH) ** 1.5 * np.sign(k)
            c[line + k, left + x] -= step * ends * share
        # the row of the edge itself: what stands above and below it, with their grain
        c[line, left + x] = (c[line - 1, left + x] + c[line + 1, left + x]) / 2
        print(f"  a step of {np.abs(step).mean() * 100:.0f}% taken out near row {row}")
    return np.clip(np.exp(c) - 4 + 0.5, 0, 255).astype("u1")


for light, whole, small in (("day", 90, 88), ("night", 94, 92)):  # the qualities of plate.py
    picture = Image.fromarray(mend(np.asarray(Image.open(f"{FOLDER}/{light}.webp").convert("RGB"))))
    picture.save(f"{FOLDER}/{light}.webp", quality=whole, method=6, use_sharp_yuv=True)
    picture.resize((1920, 1200), Image.LANCZOS).save(f"{FOLDER}/{light}-small.webp", quality=small, method=6, use_sharp_yuv=True)
