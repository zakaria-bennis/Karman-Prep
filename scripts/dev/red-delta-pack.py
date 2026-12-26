"""Between a drawing of the red delta and plate.py: what the picture needs beside itself.

    python scripts/dev/red-delta-pack.py land <render.exr> <out.exr>     land 200 km off counts as 50, or the page takes it for sky
    python scripts/dev/red-delta-pack.py maps <render.exr> <mask.png> <flow.webp>    where the river and the bay are
        (plate.py's $PLACE_MASK), and which way each arm runs (red-delta-maps.py), as the picture sees it, for scene.ts:
        red: metres to the right, green: metres ahead, blue: how fast; a half is still
"""
import json
import math
import os
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import map_coordinates

EYE, EAST, NORTH, FACE, LAST = 4000, 661000, 8230500, math.radians(302), 50000


def channels(path):
    return {f"{part.name() or ''}.{key}": c.pixels for part in OpenEXR.File(path).parts for key, c in part.channels.items()}


def where(every):
    return np.stack([next(v for k, v in every.items() if "Position." + a in k) for a in "XYZ"], -1).astype("f8")


what, source, *out = sys.argv[1:]
every = channels(source)
p = where(every)
land = np.abs(p).sum(-1) > 1e-3
if what == "land":
    # the ground was laid a hair too narrow for the picture's lowest corners: they take what lies beside them
    light = next(v for k, v in every.items() if "Combined" in k).astype("f4")[..., :3].copy()
    for r in range(land.shape[0] // 2, land.shape[0]):
        on = np.flatnonzero(land[r])
        if len(on) < land.shape[1]:
            first, last = on[0] + 4, on[-1] - 4
            for side, take in ((slice(0, first), 2 * first - np.arange(first)), (slice(last, None), 2 * last - np.arange(last, land.shape[1]))):
                light[r, side], p[r, side] = light[r, take], p[r, take]
    land = np.abs(p).sum(-1) > 1e-3
    way = p - [0, 0, EYE]
    size = np.linalg.norm(way, axis=-1, keepdims=True)
    true = p[..., 1].copy()
    p = np.where(land[..., None], way * np.minimum(1, LAST / np.maximum(size, 1)) + [0, 0, EYE], 0).astype("f4")
    # far out at sea the satellite had thin cloud, and what is left of its edges reads as land: dark slashes on the water
    y = true
    glow = np.log(light @ np.array((0.3, 0.5, 0.2), "f4") + 1e-4)
    level = cv2.GaussianBlur(cv2.medianBlur(glow, 5), (0, 0), 70, sigmaY=2.5)
    dark = ((glow < level - 0.13) & land & (y > 62000)).astype("u1")
    _, spots, about, _ = cv2.connectedComponentsWithStats(dark)
    small = (about[spots, cv2.CC_STAT_AREA] < 2500) & (about[spots, cv2.CC_STAT_AREA] > 12) & (spots > 0)  # a headland is larger
    spot = cv2.dilate(small.astype("f4"), np.ones((7, 15)))
    spot *= np.clip((p[..., 0] / np.maximum(p[..., 1], 1) + 0.15) / 0.05, 0, 1)  # left of there the coast itself is as thin
    clean = ((spot < 0.01) & land).astype("f4")
    around = cv2.GaussianBlur(light * clean[..., None], (0, 0), 40, sigmaY=4) / np.maximum(cv2.GaussianBlur(clean, (0, 0), 40, sigmaY=4), 1e-3)[..., None]
    light += (around - light) * cv2.GaussianBlur(spot, (0, 0), 2)[..., None]
    # past the edge of the finest map a few trees were set down in open water: they go, and their mirror pictures with them
    root = f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/betsiboka"
    at, seen = json.load(open(f"{root}/space.json")), np.load(f"{root}/space.npy", mmap_mode="r")
    full = where(every)
    x, y = full[..., 0], full[..., 1]
    e, n = EAST + y * math.sin(FACE) + x * math.cos(FACE), NORTH + y * math.cos(FACE) - x * math.sin(FACE)
    g, short = np.asarray(seen[..., 1]), np.asarray(seen[..., 4])
    water = map_coordinates(((g - short) / (g + short + 1e-3) > 0).astype("f4"), [(at["north"] + at["half"] - n) / 10 - 0.5, (e - at["east"] + at["half"]) / 10 - 0.5], order=1, mode="constant") > 0.5
    lost = land & (y > 11000) & ((e < 639500) | (e > 661500) | (n > 8250500)) & (full[..., 2] + (x * x + y * y) / 14.9e6 > 0.6)
    drowned = cv2.GaussianBlur((lost & water).astype("f4"), (0, 0), 9) > 0.02  # where any stand, the whole of that water is made anew
    clean = (water & land & ~cv2.dilate((lost & water).astype("u1"), np.ones((3, 3), "u1")).astype(bool)).astype("f4")
    even = cv2.GaussianBlur(light * clean[..., None], (0, 0), 16, sigmaY=3) / np.maximum(cv2.GaussianBlur(clean, (0, 0), 16, sigmaY=3), 1e-3)[..., None]
    over = cv2.GaussianBlur((drowned & (water | lost)).astype("f4"), (0, 0), 0.8)[..., None] * (cv2.GaussianBlur(clean, (0, 0), 16, sigmaY=3) > 0.05)[..., None]
    light += (even - light) * over
    print("trees out of the water", round(float(over.mean()), 4))
    print("mended", round(float(spot.mean()), 4))
    keep = {"Combined": np.ascontiguousarray(light)}
    keep |= {"Position." + a: np.ascontiguousarray(p[..., k]) for k, a in enumerate("XYZ")}
    OpenEXR.File({"type": OpenEXR.scanlineimage, "compression": OpenEXR.ZIP_COMPRESSION}, keep).write(out[0])
    sys.exit()
root = f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/betsiboka"
at, seen, flow = json.load(open(f"{root}/space.json")), np.load(f"{root}/space.npy"), np.load(f"{root}/flow.npy")
x, y = p[..., 0], p[..., 1]
e, n = EAST + y * math.sin(FACE) + x * math.cos(FACE), NORTH + y * math.cos(FACE) - x * math.sin(FACE)
r, c = at["north"] + at["half"] - n, e - at["east"] + at["half"]
look = lambda f, step: map_coordinates(f.astype("f4"), [r / step - 0.5, c / step - 0.5], order=1, mode="nearest")  # noqa: E731
g, s = seen[..., 1], seen[..., 4]
water = ((g - s) / (g + s + 1e-3) > 0).astype("u1")
_, spots = cv2.connectedComponents(water, connectivity=4)
water = (water > 0) & (np.bincount(spots.ravel())[spots] > 30000)
wet = look(water, 10) > 0.5
full = json.load(open(f"{root}/far.json")), np.load(f"{root}/far.npy")
g, s = full[1][..., 1], full[1][..., 4]
off = map_coordinates((((g - s) / (g + s + 1e-3) > 0) | (g == 0)).astype("f4"), [(full[0]["north"] - n) / 40 - 0.5, (e - full[0]["west"]) / 40 - 0.5], order=1, mode="constant", cval=1) > 0.5
known = (np.minimum(r, c) > 100) & (np.maximum(r, c) < 2 * at["half"] - 100)
high = p[..., 2] + (x * x + y * y) / 14.9e6  # a tree or a hill
wet = np.where(known, wet, off) & land & (high < np.where(y < 20000, 1.2, 30))
soft = cv2.GaussianBlur(cv2.erode(wet.astype("f4"), np.ones((3, 3))), (0, 0), 1.0)
cv2.imwrite(out[0], (np.clip(soft, 0, 1) * 255).astype("u1"))
fe, fn, speed = (look(flow[..., k], 40) for k in range(3))
right, ahead = fe * math.cos(FACE) - fn * math.sin(FACE), fe * math.sin(FACE) + fn * math.cos(FACE)
fast = np.clip(0.35 + 0.65 * speed, 0, 1.4) / 1.4 * known * (speed > 0)
q = np.stack([right * fast, ahead * fast, fast], -1)  # BGR for cv2 is turned below
q = np.where(wet[..., None], q, 0)
w = cv2.GaussianBlur(wet.astype("f4"), (0, 0), 6)  # the banks take the water's own way, so nothing tears there
q = np.where(wet[..., None], q, cv2.GaussianBlur(q.astype("f4"), (0, 0), 6) / np.maximum(w, 1e-3)[..., None] * (w > 0.02)[..., None])
small = cv2.resize(q.astype("f4"), (960, 600), interpolation=cv2.INTER_AREA)
small = np.dstack([small[..., 2], small[..., 1] * 0.5 + 0.5, small[..., 0] * 0.5 + 0.5])
cv2.imwrite(out[1], (np.clip(small, 0, 1) * 255 + 0.5).astype("u1"), [cv2.IMWRITE_WEBP_QUALITY, 92])
print("water", round(float(wet.mean()), 3))
