"""Between a drawing of the red delta and plate.py: what the picture needs beside itself.

    python scripts/dev/red-delta-pack.py land <render.exr> <out.exr> <day|night>     the water made anew along its current; and land 200 km off counts as 50, or the page takes it for sky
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
from scipy.ndimage import distance_transform_edt, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from heights_above import cloudy  # noqa: E402
from red_delta_flow import current, drawn  # noqa: E402

EYE, EAST, NORTH, FACE, LAST = 4000, 661000, 8230500, math.radians(302), 50000


def channels(path):
    return {f"{part.name() or ''}.{key}": c.pixels for part in OpenEXR.File(path).parts for key, c in part.channels.items()}


def where(every):
    return np.stack([next(v for k, v in every.items() if "Position." + a in k) for a in "XYZ"], -1).astype("f8")


def river(light, p, land, at, seen, night):
    """The water made anew: its broad colours stay as drawn; what lay across the arms (curls by day, strokes of wind in the evening)
    goes, and in its place come fine veils drawn out along the current. And a soft wet bank between it and the land."""
    root = f"{os.path.realpath(os.environ.get('PLACE_ASSETS', '/tmp/place-assets'))}/betsiboka"
    west, north, step, side = 639000, 8251000, 5, 4600
    r0, c0 = int((at["north"] + at["half"] - north) / 10), int((west - at["east"] + at["half"]) / 10)
    g, s = (np.asarray(seen[r0 : r0 + side // 2, c0 : c0 + side // 2, k]) for k in (1, 4))
    water = ((g - s) / (g + s + 1e-3) > 0).astype("u1")
    _, spots = cv2.connectedComponents(water, connectivity=4)
    water = (water > 0) & (np.bincount(spots.ravel())[spots] > 20000)
    m = cv2.GaussianBlur(water.astype("f4"), (0, 0), 0.8) > 0.5
    shore = cv2.GaussianBlur((distance_transform_edt(m) - distance_transform_edt(~m)).astype("f4"), (0, 0), 1.0) * 10
    fe, fn, _ = current(np.load(f"{root}/flow.npy"), at, west, north, (side, side), step)
    veils = 0.55 * drawn(cloudy((side, side), 34, 4, 0.75), fe, fn, 40, 8.0) + 0.45 * drawn(cloudy((side, side), 6, 3, 0.8), fe, fn, 20, 4.0)
    x, y = p[..., 0], p[..., 1]
    e, n = EAST + y * math.sin(FACE) + x * math.cos(FACE), NORTH + y * math.cos(FACE) - x * math.sin(FACE)
    look = lambda f, d: map_coordinates(f, [(north - n) / d - 0.5, (e - west) / d - 0.5], order=1, mode="nearest")  # noqa: E731
    rim = np.minimum(np.minimum(e - west, west + side * step - e), np.minimum(north - n, n - north + side * step))
    here = np.clip(rim / 900, 0, 1) * land  # beyond the map the drawing stays
    bank = look(shore, 10)
    high = p[..., 2] + (x * x + y * y) / 14.9e6
    open_ = ((bank > 0) & (high < 1.0) & land).astype("f4")
    core = cv2.erode(open_, np.ones((5, 5)))
    rows = np.linspace(0, 1, light.shape[0])[:, None, None]
    logs = np.log(np.maximum(light, 1e-4))
    levels = [(0.12, 3), (0.30, 9), (0.55, 22), (1.0, 44)] if not night else [(0.10, 6), (0.25, 18), (0.50, 40), (1.0, 75)]
    done = []
    for _, size in levels:  # wider toward us, where the strokes are
        k = max(1, size // 8)
        small = lambda a: cv2.resize(a, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA)  # noqa: B023, E731
        w = cv2.GaussianBlur(small(core), (0, 0), size / k)
        v = cv2.GaussianBlur(small(logs * core[..., None]), (0, 0), size / k) / np.maximum(w, 1e-4)[..., None]
        done.append(np.exp(cv2.resize(v, light.shape[1::-1], interpolation=cv2.INTER_LINEAR)))
    even = done[0]
    for (a, _), (b, _), one in zip(levels, levels[1:], done[1:]):
        t = np.clip((rows - a) / (b - a), 0, 1)
        even = even * (1 - t) + one * t
    far = np.clip((y - 9000) / 26000, 0, 1)
    veil = look(veils.astype("f4"), step) * (1 - 0.7 * far)
    much = 0.13 if night else 0.17
    even = even * np.exp(np.clip(much * veil, -0.4, 0.4))[..., None]
    if not night:
        even = even * (1 + 0.05 * np.clip(veil, -2, 2)[..., None] * np.array((-0.2, 0.4, 1), "f4"))
    # shallows: over the last 60 m the mud comes up, and the trees stand in the water's mirror
    near_ = np.exp(-np.maximum(bank, 0) / 26)[..., None]
    dark = np.array((0.30, 0.34, 0.40), "f4") if night else np.array((0.62, 0.66, 0.70), "f4")
    even = even * (1 - near_ * (1 - dark))
    soft = cv2.GaussianBlur(open_, (0, 0), 1.6) * open_
    over = (soft * here)[..., None]
    print("river made anew", round(float(over.mean()), 3))
    return (light * (1 - over) + even * over).astype("f4")


def filled(water, at):
    """The satellite's water without its specks, past the finest map: a few dots of doubt there are neither islet nor tree."""
    _, spots, about, _ = cv2.connectedComponentsWithStats((~water).astype("u1"))
    r, c = np.mgrid[0 : water.shape[0], 0 : water.shape[1]]
    e, n = at["east"] - at["half"] + c * 10, at["north"] + at["half"] - r * 10
    past = (e < 639800) | (e > 661200) | (n > 8250200)
    return water | ((about[spots, cv2.CC_STAT_AREA] < 400) & (spots > 0) & past)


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
    water = map_coordinates(filled((g - short) / (g + short + 1e-3) > 0, at).astype("f4"), [(at["north"] + at["half"] - n) / 10 - 0.5, (e - at["east"] + at["half"]) / 10 - 0.5], order=1, mode="constant") > 0.5
    lost = land & (y > 11000) & ((e < 639500) | (e > 661500) | (n > 8250500)) & (full[..., 2] + (x * x + y * y) / 14.9e6 > 0.6)
    drowned = cv2.GaussianBlur((lost & water).astype("f4"), (0, 0), 9) > 0.02  # where any stand, the whole of that water is made anew
    clean = (water & land & ~cv2.dilate((lost & water).astype("u1"), np.ones((3, 3), "u1")).astype(bool)).astype("f4")
    even = cv2.GaussianBlur(light * clean[..., None], (0, 0), 16, sigmaY=3) / np.maximum(cv2.GaussianBlur(clean, (0, 0), 16, sigmaY=3), 1e-3)[..., None]
    over = cv2.GaussianBlur((drowned & (water | lost)).astype("f4"), (0, 0), 0.8)[..., None] * (cv2.GaussianBlur(clean, (0, 0), 16, sigmaY=3) > 0.05)[..., None]
    light += (even - light) * over
    print("trees out of the water", round(float(over.mean()), 4))
    print("mended", round(float(spot.mean()), 4))
    light = river(light, full, land, at, seen, out[1] == "night")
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
water = filled((water > 0) & (np.bincount(spots.ravel())[spots] > 30000), at)
wet = look(water, 10) > 0.5
full = json.load(open(f"{root}/far.json")), np.load(f"{root}/far.npy")
g, s = full[1][..., 1], full[1][..., 4]
off = map_coordinates((((g - s) / (g + s + 1e-3) > 0) | (g == 0)).astype("f4"), [(full[0]["north"] - n) / 40 - 0.5, (e - full[0]["west"]) / 40 - 0.5], order=1, mode="constant", cval=1) > 0.5
known = (np.minimum(r, c) > 100) & (np.maximum(r, c) < 2 * at["half"] - 100)
high = p[..., 2] + (x * x + y * y) / 14.9e6  # a tree or a hill
stray = (e < 639500) | (e > 661500) | (n > 8250500)  # past the finest map no tree in the water is a real one
wet = np.where(known, wet, off) & land & ((high < np.where(y < 20000, 1.2, 30)) | stray & known)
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
