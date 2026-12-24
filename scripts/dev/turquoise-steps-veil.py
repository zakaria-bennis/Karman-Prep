"""Turns the threads of the turquoise steps' falls into water as a camera sees it: veils, thick and thin, a haze of spray at
their feet and white water where they strike the lake. The fine streaks in them are the page's own (scene.ts), which lets
them fall. It also wets the stones along the waterline.
Before scripts/dev/turquoise-steps-mask.py and plate.py, once for the day and once for the night.

    python scripts/dev/turquoise-steps-veil.py <render.exr> <veiled.exr>        (reads <render.exr>.falls.npz)
"""
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter, gaussian_filter1d, map_coordinates, median_filter

file = OpenEXR.File(sys.argv[1])
layers = {k: c for p in file.parts for k, c in p.channels.items()}
find = lambda word: next(c for k, c in layers.items() if word in k and "Noisy" not in k)
picture = find("Combined")
light = picture.pixels[..., :3].astype("f4")
number = find("Object Index").pixels
where = np.stack([find("Position." + a).pixels for a in "XYZ"], -1)
fall, lake = (number > 1.5).astype("f4"), ((number > 0.5) & (number < 1.5)).astype("f4")
h, w = fall.shape
one = w / 1920  # sizes below are in dots of the full picture
y, x = np.mgrid[0:h, 0:w].astype("f4")

# how long the water has been falling there, smooth between the threads
dams = np.load(sys.argv[1] + ".falls.npz")["falls"][:, 2:]
mid = (dams[:, 0].min() + dams[:, 0].max()) / 2
_, (i, j) = distance_transform_edt(fall < 0.5, return_indices=True)
back = where[..., 1] > mid
lip = np.where(back, dams[dams[:, 0] > mid][0, 1], dams[dams[:, 0] < mid][0, 1])
since = gaussian_filter(np.sqrt(2 * np.clip(lip - where[..., 2], 0, None) / 9.81)[i, j], 4)
size = one * np.where(gaussian_filter(back[i, j].astype("f4"), 3) > 0.5, 0.45, 1.0)  # the far dam is drawn that much smaller


def noise(seed, a, b):
    """Smooth noise read at a, b (one lattice step is 1)."""
    grid = np.random.default_rng(seed).random((512, 1024)).astype("f4")
    return map_coordinates(grid, [b % 512, a % 1024], order=1, mode="wrap")


# streaks: narrow across, long along the fall; they wander a little and break up lower down
wander = (noise(1, x / 40 / size, since * 6) - 0.5) * 7 * size
across = (x + wander) / size
streak = sum(m * noise(s, across / wide, since * often) for s, wide, often, m in ((2, 9.0, 2.0, 0.40), (3, 4.5, 3.5, 0.38), (4, 2.2, 6.0, 0.22)))
streak = np.clip((streak - 0.5) * 2.4 + 0.5, 0, 1)

blur = lambda a, sy, sx: gaussian_filter1d(gaussian_filter1d(a, sy * one, 0), sx * one, 1)
dense = np.where(size < 0.7 * one, blur(fall, 4, 1.6), blur(fall, 9, 3.4))
own = blur(light * fall[..., None], 9, 4) / np.maximum(blur(fall, 9, 4), 1e-3)[..., None]
grey = own.mean(-1, keepdims=True)
own = grey + (own - grey) * 0.75

# what stands behind, where threads hid it: from its open neighbours
thread = binary_dilation(fall > 0.5, iterations=3)  # with the soft rim the render gave each thread
open_ = 1 - thread.astype("f4")
seen = gaussian_filter(open_, 2.5)
near_ = gaussian_filter(light * open_[..., None], (2.5, 2.5, 0)) / np.maximum(seen, 1e-4)[..., None]
wide_ = gaussian_filter(light * open_[..., None], (12, 12, 0)) / np.maximum(gaussian_filter(open_, 12), 1e-4)[..., None]
filled = (near_ * seen[..., None] + wide_ * 0.06) / (seen[..., None] + 0.06)
behind = np.where(thread[..., None], filled * 0.88, light)

# wet stone: dark, with a ragged upper edge, a hand to a knee above the lake
_, (i, j) = distance_transform_edt(thread, return_indices=True)  # what stands behind the threads
where, number = where[i, j], number[i, j]
high = where[..., 2]
shore = (number < 0.5) & (where[..., 1] > 20) & (where[..., 1] < 70)
ragged = 0.35 + 0.55 * noise(12, where[..., 0] * 1.6, where[..., 1] * 1.6) + 0.25 * noise(13, where[..., 0] * 6, high * 6)
behind *= (1 - 0.55 * np.clip((ragged - high) * 6, 0, 1) * shore)[..., None]

# bare filler between the scans becomes moss: tufts, light on their tops and dark between them
over = find("Denoising Albedo").pixels[i, j, :3] - np.float32([0.050, 0.066, 0.020])  # its own colour, and some gloss
bare = (np.ptp(over, -1) < 0.0035) & (over.mean(-1) > 0) & (over.mean(-1) < 0.09)
bare = np.clip(gaussian_filter(bare.astype("f4"), 0.8 * one) * 1.3 - 0.15, 0, 1)
near = 45 / np.clip(np.linalg.norm(where - [0, 0, 10.5], axis=-1), 25, 150) * one
tufts = noise(14, x / 7 / near, y / 5 / near) * 0.45 + noise(15, x / 3 / near, y / 2.4 / near) * 0.35 + noise(16, x / 1.4 / near, y / 1.4 / near) * 0.2
clumps = noise(17, x / 34 / near, y / 24 / near)
moss = np.clip((tufts - 0.27) * 3.2, 0.08, 1.9) * (0.35 + 0.9 * clumps)
hue = np.stack([0.80 + 0.45 * clumps, np.ones_like(clumps), 0.75 + 0.1 * clumps], -1)
behind *= 1 + bare[..., None] * (moss[..., None] * hue - 1)

# what the lake covers of the dam's stones has the lake's colour, a little of it where it is shallow
dry = np.clip(1.75 - behind[..., 1] / np.maximum(behind[..., 0], 1e-4), 0, 0.75) / 0.75 * gaussian_filter(lake, 0.7 * one)
behind *= 1 - dry[..., None] * np.float32([0.62, 0.10, 0.16])
# single dots left over beside the threads
dots = np.clip(gaussian_filter(thread.astype("f4"), 5 * one) * 6, 0, 1)[..., None]
behind += (np.stack([median_filter(behind[..., k], 5) for k in range(3)], -1) - behind) * dots * (np.abs(behind - gaussian_filter(behind, (2, 2, 0))).max(-1, keepdims=True) > 0.05)

# only where the water is really in front: not over the leaves and stones that stand before it
front = np.clip(blur(fall, 5, 2.2) * 5 - 0.35, 0, 1)
much = np.clip(dense * 1.75 - 0.42 + (streak - 0.5) * (0.55 + 0.5 * np.clip(since, 0, 1)), 0, 1) * front
much = np.clip(much, 0, 0.96)[..., None]
veil = own * (0.62 + 0.62 * streak)[..., None] * 1.12
out = behind + (veil - behind) * much

# spray and white water at the feet
foot = np.zeros_like(fall)
rows = np.where(blur(fall, 5, 2) > 0.22, y, -1)
last = rows.max(0)
strength = np.zeros(w, "f4")
for c in range(w):
    if last[c] > h * 0.47:
        strength[c] = dense[int(last[c] - 8 * one), c]
        foot[int(last[c]), c] = strength[c]
haze = gaussian_filter(foot, (9 * one, 16 * one)) * 2 * np.pi * 9 * one * 0.5
churn = 0.55 + 0.9 * noise(8, x / 26 / one, y / 15 / one) * noise(9, x / 11 / one, y / 7 / one) * 2
low = np.roll(gaussian_filter(foot, (9 * one, 12 * one)) * np.sqrt(2 * np.pi) * 9 * one, round(10 * one), 0)
foam = np.clip(low * 2.2 * np.clip(gaussian_filter(lake, 2 * one) * 1.4 - 0.2, 0, 1) * np.clip((noise(10, x / 7 / one, y / 2.6 / one) + noise(11, x / 3 / one, y / 1.4 / one)) * 1.1 - 0.45, 0, 1), 0, 0.85)
white = np.percentile(own[fall > 0.5].mean(-1), 80)
tint = np.median(own[fall > 0.5], 0)
tint = tint / tint.mean()
out += (white * 0.95 * tint - out) * foam[..., None]
out += (white * 0.62 * tint - out) * np.clip(haze * churn * 0.5, 0, 0.5)[..., None]
picture.pixels[..., :3] = out.astype(picture.pixels.dtype)
file.write(sys.argv[2])
print("falls", round(float(fall.mean()), 3), "white", round(float(white), 3), "haze", round(float(haze.max()), 2))
