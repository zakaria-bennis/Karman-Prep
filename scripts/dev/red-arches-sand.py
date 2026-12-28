"""Turns one streak under the red arches back into sand, in the packed pictures: the rock's dark varnish showed through
there, where the wind would have laid sand. It takes the colour of the sand around it and keeps a little of its ripples.
After scripts/dev/deserts-plate.py.

    python scripts/dev/red-arches-sand.py public/places/red-arches
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

FOLDER = sys.argv[1]
ROOM = {"day": 780_000, "night": 780_000, "day-small": 440_000, "night-small": 440_000}  # as in deserts-plate.py
# the streak, in dots of the picture 2560 wide, and the ground around it that is looked at
STREAK = [(553, 1420), (688, 1440), (828, 1440), (998, 1406), (1078, 1420), (1098, 1463), (958, 1488), (878, 1506), (778, 1542), (698, 1533), (628, 1496)]
LEFT, TOP, RIGHT, BOTTOM = 400, 1370, 1290, 1599


def sanded(picture):
    k = picture.shape[1] / 2560
    streak = np.zeros(picture.shape[:2], "f4")
    cv2.fillPoly(streak, [np.round(np.array(STREAK) * k).astype("i4")], 1.0)
    here = np.s_[int(TOP * k) : int(BOTTOM * k), int(LEFT * k) : int(RIGHT * k)]
    light = (picture / 255.0) ** 2.2
    old = light[here]
    much = cv2.GaussianBlur(streak, (0, 0), 13 * k)[here][..., None]
    outside = cv2.dilate(streak[here], np.ones((9, 9))) < 0.5
    level = old @ np.array([0.3, 0.55, 0.15], "f4")
    low, high = np.percentile(level[outside], [30, 80])  # neither the bushes nor what the sun reaches
    sand = (outside & (level > low) & (level < high)).astype("f4")
    wide = lambda what: cv2.GaussianBlur(what, (0, 0), 55 * k)
    colour = np.dstack([wide(old[..., c] * sand) for c in range(3)]) / (wide(sand)[..., None] + 1e-6)
    ripples = (old / np.maximum(cv2.GaussianBlur(old, (0, 0), 9 * k), 1e-4)).mean(-1, keepdims=True)
    light[here] = old + (colour * (1 + 0.42 * (ripples - 1)) - old) * much
    return np.round(np.clip(light, 0, 1) ** (1 / 2.2) * 255).astype("u1")


for name, room in ROOM.items():
    file = f"{FOLDER}/{name}.webp"
    done = Image.fromarray(sanded(np.asarray(Image.open(file).convert("RGB"), "f4")))
    for quality in (98, 96, 94, 92, 90, 88, 85, 82):
        done.save(file, quality=quality, method=6, use_sharp_yuv=True)
        if os.path.getsize(file) <= room:
            break
    print(f"{name} at quality {quality} {os.path.getsize(file) // 1000} KB")
